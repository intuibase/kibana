/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { DesiredState, InventoryItem, ObiExcludeEntry } from './types';

export const buildObiExclude = (item: InventoryItem): ObiExcludeEntry => ({
  // The inventory id is unique; the app name is not (same workload name in several namespaces).
  name: item.id,
  match:
    item.target === 'k8s' && item.k8s
      ? { k8s_namespace: item.k8s.namespace, k8s_deployment_name: item.k8s.workload }
      : { exe_path: item.host?.exe ?? item.name },
});

/** An entry applies to an item by `id` when it carries one, otherwise by app name. */
export const entryMatchesItem = (
  entry: { app: string; id?: string },
  item: InventoryItem
): boolean => (entry.id !== undefined ? entry.id === item.id : entry.app === item.name);

export const isAgentEnabled = (desiredState: DesiredState, item: InventoryItem): boolean =>
  desiredState.agentInstrumentation.some((entry) => entryMatchesItem(entry, item) && entry.enabled);

export const isObiMonitored = (desiredState: DesiredState, item: InventoryItem): boolean =>
  desiredState.obi.enabled && !desiredState.obi.excludes.some(({ name }) => name === item.id);

/** Returns a copy of the desired state with the two per-application toggles applied. */
export const applyItemToggles = (
  desiredState: DesiredState,
  item: InventoryItem,
  toggles: { agent: boolean; obi: boolean }
): DesiredState => ({
  ...desiredState,
  obi: {
    ...desiredState.obi,
    excludes: [
      ...desiredState.obi.excludes.filter(({ name }) => name !== item.id),
      ...(toggles.obi ? [] : [buildObiExclude(item)]),
    ],
  },
  agentInstrumentation: [
    ...desiredState.agentInstrumentation.filter((entry) => !entryMatchesItem(entry, item)),
    { app: item.name, id: item.id, language: item.language, enabled: toggles.agent },
  ],
});
