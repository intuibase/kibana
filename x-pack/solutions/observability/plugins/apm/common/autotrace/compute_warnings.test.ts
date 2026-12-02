/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { computeWarnings, getAgentToggleDisabledReason } from './compute_warnings';
import type { InventoryItem } from './types';

const k8s = (
  id: string,
  namespace: string,
  containers: string[],
  language = 'java'
): InventoryItem => ({
  id,
  name: id,
  language,
  target: 'k8s',
  k8s: { namespace, kind: 'Deployment', workload: id, containers, annotations: {} },
  instrumentation: { obi: true, agent: false },
});

describe('computeWarnings', () => {
  it('returns nothing for a clean item', () => {
    const item = k8s('a', 'shop', ['a']);
    expect(computeWarnings(item, [item])).toEqual([]);
  });

  it('flags scope broader than selection for workloads sharing a container name', () => {
    const a = k8s('a', 'shop', ['app']);
    const b = k8s('b', 'shop', ['app']);
    const c = k8s('c', 'shop', ['other']);
    const d = k8s('d', 'other-ns', ['app']);
    expect(computeWarnings(a, [a, b, c, d])).toEqual([
      { code: 'scope-broader-than-selection', relatedIds: ['b'] },
    ]);
  });

  it('flags system namespaces, unsupported languages and already instrumented items', () => {
    const item = {
      ...k8s('a', 'kube-system', ['a'], 'go'),
      instrumentation: { obi: true, agent: true },
    };
    expect(computeWarnings(item, [item]).map(({ code }) => code)).toEqual([
      'already-instrumented',
      'language-unsupported',
      'system-namespace',
    ]);
  });
});

describe('getAgentToggleDisabledReason', () => {
  it('disables for containerised host apps and unsupported languages', () => {
    const host: InventoryItem = {
      id: 'h/x',
      name: 'x',
      language: 'java',
      target: 'host',
      host: { name: 'vm', containerised: true },
      instrumentation: { obi: true, agent: false },
    };
    expect(getAgentToggleDisabledReason(host)).toBe('containerised');
    expect(
      getAgentToggleDisabledReason({
        ...host,
        language: 'go',
        host: { name: 'vm', containerised: false },
      })
    ).toBe('language-unsupported');
    expect(
      getAgentToggleDisabledReason({ ...host, host: { name: 'vm', containerised: false } })
    ).toBeUndefined();
  });
});
