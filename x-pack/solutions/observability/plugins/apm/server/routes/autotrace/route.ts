/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import Boom from '@hapi/boom';
import type { ISavedObjectsRepository } from '@kbn/core/server';
import { z } from '@kbn/zod/v4';
import { AUTOTRACE_STATE_SAVED_OBJECT_TYPE } from '../../../common/autotrace/constants';
import { ApmFeatureFlagName } from '../../../common/apm_feature_flags';
import { renderInstallScript } from '../../../common/autotrace/render_install_script';
import type {
  AutotraceStatus,
  AutotraceTarget,
  DesiredState,
  InventoryItem,
} from '../../../common/autotrace/types';
import { validateDesiredState } from '../../../common/autotrace/validate_desired_state';
import { createApmServerRoute } from '../apm_routes/create_apm_server_route';
import type { APMRouteHandlerResources } from '../apm_routes/register_apm_server_routes';
import {
  COMPONENT_VERSIONS,
  HOST_INSTALL_TEMPLATE,
  K8S_INSTALL_TEMPLATE,
} from './install_script_templates';
import { getSeedInventory, getSeedStatus } from './seed_inventory';
import { getTargetState, putDesiredState, putInventory, putStatus } from './state_store';

// The API key is never part of server-side rendering: the UI substitutes it client-side.
const API_KEY_PLACEHOLDER = '{{API_KEY}}';
const DEFAULT_ENDPOINT = 'https://<your-otlp-ingest-endpoint>';
const DEFAULT_KIBANA_URL = 'http://localhost:5601';

const assertEnabled = ({ featureFlags }: Pick<APMRouteHandlerResources, 'featureFlags'>): void => {
  if (!featureFlags[ApmFeatureFlagName.AutotraceEnabled]) {
    throw Boom.notFound('AutoTrace is disabled');
  }
};

// Internal repository: the external poller's API key does not need saved object privileges.
const getRepository = async (
  resources: APMRouteHandlerResources
): Promise<ISavedObjectsRepository> =>
  (await resources.core.start()).savedObjects.createInternalRepository([
    AUTOTRACE_STATE_SAVED_OBJECT_TYPE,
  ]);

const targetSchema = z.enum(['host', 'k8s']);
const shortString = z.string().max(1024);

const targetQuery = z.object({ query: z.object({ target: targetSchema }) });

const inventoryItemSchema = z.object({
  id: shortString.min(1),
  name: shortString.min(1),
  language: shortString.min(1),
  target: targetSchema,
  host: z
    .object({
      name: shortString,
      unit: shortString.optional(),
      exe: shortString.optional(),
      cmdline: z.string().max(8192).optional(),
      containerised: z.boolean(),
    })
    .optional(),
  k8s: z
    .object({
      namespace: shortString,
      kind: shortString,
      workload: shortString,
      containers: z.array(shortString).max(100),
      annotations: z.record(shortString, z.string().max(4096)),
    })
    .optional(),
  instrumentation: z.object({ obi: z.boolean(), agent: z.boolean() }),
});

const statusSchema = z.object({
  componentVersions: z.record(shortString, shortString),
  appliedRevision: z.number().int().min(0),
  lastError: z.string().max(8192).nullable(),
  restartNeeded: z
    .array(z.object({ app: shortString, reason: shortString, command: z.string().max(4096) }))
    .max(500),
  reportedAt: z.string().max(64),
});

const installScriptRoute = createApmServerRoute({
  endpoint: 'GET /internal/apm/autotrace/install-script',
  params: z.object({
    query: z.object({ target: targetSchema, endpoint: z.string().max(2048).optional() }),
  }),
  security: { authz: { requiredPrivileges: ['apm'] } },
  handler: async (resources): Promise<{ script: string; apiKeyPlaceholder: string }> => {
    assertEnabled(resources);
    const { target, endpoint } = resources.params.query;
    const kibanaUrl = resources.core.setup.http.basePath.publicBaseUrl ?? DEFAULT_KIBANA_URL;
    const result = renderInstallScript(
      target === 'host' ? HOST_INSTALL_TEMPLATE : K8S_INSTALL_TEMPLATE,
      {
        ENDPOINT: endpoint || DEFAULT_ENDPOINT,
        KIBANA_URL: kibanaUrl,
        API_KEY: API_KEY_PLACEHOLDER,
        INJECTOR_VERSION: COMPONENT_VERSIONS.injector,
        OBI_VERSION: COMPONENT_VERSIONS.obi,
        OPERATOR_VERSION: COMPONENT_VERSIONS.operator,
        DEMO_AGENT_VERSION: COMPONENT_VERSIONS.demoAgent,
      }
    );
    if (!result.ok) {
      throw Boom.internal(`Install script is missing parameters: ${result.missing.join(', ')}`);
    }
    return { script: result.script, apiKeyPlaceholder: API_KEY_PLACEHOLDER };
  },
});

const getDesiredStateRoute = createApmServerRoute({
  endpoint: 'GET /internal/apm/autotrace/desired-state',
  params: targetQuery,
  security: { authz: { requiredPrivileges: ['apm'] } },
  handler: async (resources): Promise<DesiredState> => {
    assertEnabled(resources);
    const state = await getTargetState(
      await getRepository(resources),
      resources.params.query.target
    );
    return state.desiredState;
  },
});

const putDesiredStateRoute = createApmServerRoute({
  endpoint: 'PUT /internal/apm/autotrace/desired-state',
  params: z.object({
    query: z.object({ target: targetSchema }),
    body: z.record(z.string(), z.unknown()),
  }),
  security: { authz: { requiredPrivileges: ['apm', 'apm_settings_write'] } },
  handler: async (resources): Promise<DesiredState> => {
    assertEnabled(resources);
    const { query, body } = resources.params;
    const validation = validateDesiredState(body);
    if (!validation.valid) {
      throw Boom.badRequest(validation.errors.join('; '));
    }
    if (validation.value.target !== query.target) {
      throw Boom.badRequest(
        `body.target must match the "target" query parameter (${query.target})`
      );
    }
    return putDesiredState(await getRepository(resources), query.target, validation.value);
  },
});

const postStatusRoute = createApmServerRoute({
  endpoint: 'POST /internal/apm/autotrace/status',
  params: z.object({ query: z.object({ target: targetSchema }), body: statusSchema }),
  security: { authz: { requiredPrivileges: ['apm', 'apm_write'] } },
  handler: async (resources): Promise<{ ok: true }> => {
    assertEnabled(resources);
    const { query, body } = resources.params;
    await putStatus(await getRepository(resources), query.target, body satisfies AutotraceStatus);
    return { ok: true };
  },
});

const postInventoryRoute = createApmServerRoute({
  endpoint: 'POST /internal/apm/autotrace/inventory',
  params: z.object({
    query: z.object({ target: targetSchema }),
    body: z.object({ items: z.array(inventoryItemSchema).max(1000) }),
  }),
  security: { authz: { requiredPrivileges: ['apm', 'apm_write'] } },
  handler: async (resources): Promise<{ ok: true; count: number }> => {
    assertEnabled(resources);
    const { query, body } = resources.params;
    const items: InventoryItem[] = body.items;
    await putInventory(await getRepository(resources), query.target, items);
    return { ok: true, count: items.length };
  },
});

export interface AutotraceInventoryResponse {
  target: AutotraceTarget;
  items: InventoryItem[];
  desiredState: DesiredState;
  status: AutotraceStatus | null;
  inventoryUpdatedAt: string | null;
}

const getInventoryRoute = createApmServerRoute({
  endpoint: 'GET /internal/apm/autotrace/inventory',
  params: targetQuery,
  security: { authz: { requiredPrivileges: ['apm'] } },
  handler: async (resources): Promise<AutotraceInventoryResponse> => {
    assertEnabled(resources);
    const { target } = resources.params.query;
    const { inventory, desiredState, status, inventoryUpdatedAt } = await getTargetState(
      await getRepository(resources),
      target
    );
    return { target, items: inventory, desiredState, status, inventoryUpdatedAt };
  },
});

const seedInventoryRoute = createApmServerRoute({
  endpoint: 'POST /internal/apm/autotrace/dev/seed-inventory',
  params: targetQuery,
  security: { authz: { requiredPrivileges: ['apm', 'apm_write'] } },
  handler: async (resources): Promise<{ ok: true; count: number }> => {
    assertEnabled(resources);
    const { target } = resources.params.query;
    const items = getSeedInventory(target);
    const repository = await getRepository(resources);
    await putInventory(repository, target, items);
    const { desiredState } = await getTargetState(repository, target);
    await putStatus(repository, target, getSeedStatus(desiredState.revision));
    return { ok: true, count: items.length };
  },
});

export const autotraceRouteRepository = {
  ...installScriptRoute,
  ...getDesiredStateRoute,
  ...putDesiredStateRoute,
  ...postStatusRoute,
  ...postInventoryRoute,
  ...getInventoryRoute,
  ...seedInventoryRoute,
};
