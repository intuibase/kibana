/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { AutotraceWarning, InventoryItem } from './types';
import { AGENT_SUPPORTED_LANGUAGES } from './types';

const SYSTEM_NAMESPACES = [
  'kube-system',
  'kube-public',
  'kube-node-lease',
  'opentelemetry-operator-system',
  'elastic-system',
];

export type AgentToggleDisabledReason = 'language-unsupported' | 'containerised' | undefined;

/** Why the application-agent toggle is unavailable for an item, if it is. */
export const getAgentToggleDisabledReason = (item: InventoryItem): AgentToggleDisabledReason => {
  if (item.target === 'host' && item.host?.containerised) {
    return 'containerised';
  }
  if (!(AGENT_SUPPORTED_LANGUAGES as readonly string[]).includes(item.language)) {
    return 'language-unsupported';
  }
  return undefined;
};

/** Warnings for one item; `allInventory` is used for the "scope broader than selection" case. */
export const computeWarnings = (
  item: InventoryItem,
  allInventory: InventoryItem[]
): AutotraceWarning[] => {
  const warnings: AutotraceWarning[] = [];

  if (item.instrumentation.agent) {
    warnings.push({ code: 'already-instrumented' });
  }
  if (!(AGENT_SUPPORTED_LANGUAGES as readonly string[]).includes(item.language)) {
    warnings.push({ code: 'language-unsupported' });
  }

  if (item.target === 'k8s' && item.k8s) {
    const { namespace, containers } = item.k8s;
    if (SYSTEM_NAMESPACES.includes(namespace)) {
      warnings.push({ code: 'system-namespace' });
    }
    const relatedIds = allInventory
      .filter(
        (other) =>
          other.id !== item.id &&
          other.k8s?.namespace === namespace &&
          other.k8s.containers.some((container) => containers.includes(container))
      )
      .map(({ id }) => id);
    if (relatedIds.length > 0) {
      warnings.push({ code: 'scope-broader-than-selection', relatedIds });
    }
  }

  return warnings;
};
