/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { applyItemToggles, isAgentEnabled, isObiMonitored } from './apply_item_toggles';
import type { DesiredState, InventoryItem } from './types';

const desired: DesiredState = {
  revision: 3,
  target: 'k8s',
  obi: { enabled: true, excludes: [] },
  agentInstrumentation: [{ app: 'other', language: 'python', enabled: true }],
};

const item: InventoryItem = {
  id: 'shop/orders',
  name: 'orders',
  language: 'java',
  target: 'k8s',
  k8s: {
    namespace: 'shop',
    kind: 'Deployment',
    workload: 'orders',
    containers: ['app'],
    annotations: {},
  },
  instrumentation: { obi: true, agent: false },
};

describe('applyItemToggles', () => {
  it('enables the agent and excludes OBI, keeping other entries', () => {
    const next = applyItemToggles(desired, item, { agent: true, obi: false });
    expect(isAgentEnabled(next, item)).toBe(true);
    expect(isObiMonitored(next, item)).toBe(false);
    expect(next.agentInstrumentation).toHaveLength(2);
    expect(next.obi.excludes).toEqual([
      { name: 'shop/orders', match: { k8s_namespace: 'shop', k8s_deployment_name: 'orders' } },
    ]);
    expect(next.revision).toBe(3);
  });

  it('keeps same-named workloads in other namespaces apart', () => {
    const other: InventoryItem = {
      ...item,
      id: 'warehouse/orders',
      k8s: { ...item.k8s!, namespace: 'warehouse' },
    };
    const next = applyItemToggles(desired, item, { agent: true, obi: true });
    expect(isAgentEnabled(next, item)).toBe(true);
    expect(isAgentEnabled(next, other)).toBe(false);
  });

  it('is idempotent and removes the exclude when OBI is turned back on', () => {
    const off = applyItemToggles(desired, item, { agent: false, obi: false });
    const on = applyItemToggles(off, item, { agent: false, obi: true });
    expect(on.obi.excludes).toEqual([]);
    expect(applyItemToggles(on, item, { agent: false, obi: true })).toEqual(on);
  });
});
