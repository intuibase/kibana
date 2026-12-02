/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { i18n } from '@kbn/i18n';
import { EuiButtonGroup, EuiSpacer, EuiTitle } from '@elastic/eui';
import type {
  AutotraceTarget,
  DesiredState,
  InventoryItem,
} from '../../../../../common/autotrace/types';
import { isAgentEnabled } from '../../../../../common/autotrace/apply_item_toggles';
import { useApmPluginContext } from '../../../../context/apm_plugin/use_apm_plugin_context';
import { callApmApi } from '../../../../services/rest/create_call_apm_api';
import type { AutotraceInventoryResponse } from '../../../../../server/routes/autotrace/route';
import { ApplicationsTable } from './applications_table';
import { ConfigFlyout } from './config_flyout';
import { InstallPanel } from './install_panel';
import { getRestartCommand, RestartBanner, type RestartCommand } from './restart_banner';

const REFRESH_INTERVAL_MS = 5000;

export function Autotrace() {
  const { toasts } = useApmPluginContext().core.notifications;
  const [target, setTarget] = useState<AutotraceTarget>('host');
  const [selected, setSelected] = useState<InventoryItem | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const [data, setData] = useState<AutotraceInventoryResponse | undefined>();

  // Polling with direct calls: useFetcher would toggle the global page loading state on every tick.
  const refetch = useCallback(async () => {
    try {
      setData(
        await callApmApi('GET /internal/apm/autotrace/inventory', {
          signal: null,
          params: { query: { target } },
        })
      );
    } catch (error) {
      // keep the previous data; the next tick retries
    }
  }, [target]);

  useEffect(() => {
    setData(undefined);
    refetch();
    const id = setInterval(refetch, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refetch]);

  const items = useMemo(() => data?.items ?? [], [data]);

  const { restartNeededApps, commands } = useMemo(() => {
    const apps = new Set<string>();
    const cmds: RestartCommand[] = [];
    if (data) {
      // Agent change requested in the desired state but not yet reflected in the inventory.
      items.forEach((item) => {
        if (isAgentEnabled(data.desiredState, item) !== item.instrumentation.agent) {
          apps.add(item.name);
          cmds.push({ app: item.name, command: getRestartCommand(item) });
        }
      });
      data.status?.restartNeeded.forEach(({ app, command }) => {
        if (!apps.has(app)) cmds.push({ app, command });
        apps.add(app);
      });
    }
    return { restartNeededApps: apps, commands: cmds };
  }, [data, items]);

  const apply = async (next: DesiredState) => {
    setIsApplying(true);
    try {
      await callApmApi('PUT /internal/apm/autotrace/desired-state', {
        signal: null,
        params: { query: { target }, body: { ...next } },
      });
      await refetch();
      setSelected(null);
    } catch (error) {
      toasts.addDanger(
        i18n.translate('xpack.apm.settings.autotrace.apply.failed', {
          defaultMessage: 'Failed to apply the desired state',
        })
      );
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
      <EuiTitle size="m">
        <h2>
          {i18n.translate('xpack.apm.settings.autotrace.title', { defaultMessage: 'AutoTrace' })}
        </h2>
      </EuiTitle>
      <EuiSpacer />
      <EuiButtonGroup
        legend={i18n.translate('xpack.apm.settings.autotrace.targetLegend', {
          defaultMessage: 'Target',
        })}
        idSelected={target}
        onChange={(id) => setTarget(id as AutotraceTarget)}
        options={[
          {
            id: 'host',
            label: i18n.translate('xpack.apm.settings.autotrace.host', { defaultMessage: 'Host' }),
          },
          {
            id: 'k8s',
            label: i18n.translate('xpack.apm.settings.autotrace.k8s', {
              defaultMessage: 'Kubernetes',
            }),
          },
        ]}
        data-test-subj="apmAutotraceTarget"
      />
      <EuiSpacer />
      <InstallPanel target={target} status={data?.status ?? null} />
      <EuiSpacer />
      <RestartBanner commands={commands} />
      <ApplicationsTable
        items={items}
        restartNeededApps={restartNeededApps}
        onConfigure={setSelected}
      />
      {selected && data && (
        <ConfigFlyout
          key={selected.id}
          item={selected}
          inventory={items}
          desiredState={data.desiredState}
          status={data.status}
          isApplying={isApplying}
          onApply={apply}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
