/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { previewChanges } from './preview_changes';
import type { DesiredState, InventoryItem } from './types';

const desired = (overrides: Partial<DesiredState> = {}): DesiredState => ({
  revision: 1,
  target: 'host',
  obi: { enabled: true, excludes: [] },
  agentInstrumentation: [],
  ...overrides,
});

const hostItem: InventoryItem = {
  id: 'h/orders',
  name: 'orders',
  language: 'java',
  target: 'host',
  host: {
    name: 'vm',
    exe: '/usr/bin/java',
    cmdline: 'java -jar /opt/orders/orders.jar',
    containerised: false,
  },
  instrumentation: { obi: true, agent: false },
};

const k8sItem: InventoryItem = {
  id: 'shop/orders',
  name: 'orders',
  language: 'java',
  target: 'k8s',
  k8s: {
    namespace: 'shop',
    kind: 'Deployment',
    workload: 'orders',
    containers: ['orders', 'side'],
    annotations: {},
  },
  instrumentation: { obi: true, agent: false },
};

describe('previewChanges', () => {
  it('host: agent on, OBI kept', () => {
    const result = previewChanges(
      desired({ agentInstrumentation: [{ app: 'orders', language: 'java', enabled: true }] }),
      hostItem
    );
    expect(result).toEqual({
      target: 'host',
      ruleLines: [
        'include_paths=/usr/bin/java',
        'include_with_arguments=*orders.jar',
        '# Injector rules are global: paths AND arguments, merged across all enabled apps (can over-match)',
        '# obi: orders is monitored',
      ],
    });
  });

  it('host: agent off, OBI excluded', () => {
    const result = previewChanges(
      desired({
        obi: {
          enabled: true,
          excludes: [{ name: 'h/orders', match: { exe_path: '/usr/bin/java' } }],
        },
      }),
      hostItem
    );
    expect(result).toEqual({
      target: 'host',
      ruleLines: [
        '# injector: no rule for orders',
        '# OBI Config v2 rule (TODO(demo): confirm on a real OBI binary)',
        '- action: exclude',
        '  name: orders',
        '  match:',
        '    process:',
        '      exe_path_glob: ["/usr/bin/java"]',
      ],
    });
  });

  it('k8s: annotations and OBI exclude', () => {
    const result = previewChanges(
      desired({
        target: 'k8s',
        obi: {
          enabled: true,
          excludes: [{ name: 'shop/orders', match: { k8s_namespace: 'shop' } }],
        },
        agentInstrumentation: [{ app: 'orders', language: 'java', enabled: true }],
      }),
      k8sItem
    );
    expect(result).toEqual({
      target: 'k8s',
      namespace: 'shop',
      annotations: {
        'instrumentation.opentelemetry.io/inject-java': 'true',
        'instrumentation.opentelemetry.io/container-names': 'orders,side',
      },
      obiExclude: {
        name: 'shop/orders',
        match: { k8s_namespace: 'shop', k8s_deployment_name: 'orders' },
      },
    });
  });

  it('k8s: nothing to apply when agent is off and OBI is on', () => {
    expect(previewChanges(desired({ target: 'k8s' }), k8sItem)).toEqual({
      target: 'k8s',
      namespace: 'shop',
      annotations: {},
      obiExclude: null,
    });
  });
});
