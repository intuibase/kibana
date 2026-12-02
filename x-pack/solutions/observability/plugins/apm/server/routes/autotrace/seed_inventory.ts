/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type {
  AutotraceStatus,
  AutotraceTarget,
  InventoryItem,
} from '../../../common/autotrace/types';

const hostItem = (
  name: string,
  language: string,
  exe: string,
  cmdline: string,
  containerised = false
): InventoryItem => ({
  id: `demo-vm/${name}`,
  name,
  language,
  target: 'host',
  host: {
    name: 'demo-vm',
    unit: `${name}.service`,
    exe,
    cmdline,
    containerised,
  },
  instrumentation: { obi: true, agent: false },
});

const k8sItem = (
  name: string,
  language: string,
  namespace: string,
  containers: string[]
): InventoryItem => ({
  id: `${namespace}/${name}`,
  name,
  language,
  target: 'k8s',
  k8s: { namespace, kind: 'Deployment', workload: name, containers, annotations: {} },
  instrumentation: { obi: true, agent: false },
});

export const getSeedInventory = (target: AutotraceTarget): InventoryItem[] =>
  target === 'host'
    ? [
        hostItem(
          'orders',
          'java',
          '/usr/lib/jvm/java-17-openjdk-amd64/bin/java',
          'java -jar /opt/orders/orders.jar'
        ),
        hostItem('inventory', 'nodejs', '/usr/bin/node', 'node /opt/inventory/server.js'),
        hostItem('notifier', 'python', '/usr/bin/python3.12', 'python3 /opt/notifier/app.py'),
        hostItem('legacy-go', 'go', '/opt/legacy/legacy-go', '/opt/legacy/legacy-go'),
        hostItem(
          'payments',
          'java',
          '/usr/lib/jvm/java-17-openjdk-amd64/bin/java',
          'java -jar /opt/payments/payments.jar',
          true
        ),
      ]
    : [
        k8sItem('orders', 'java', 'shop', ['app']),
        k8sItem('notifier', 'python', 'shop', ['app']),
        k8sItem('inventory', 'nodejs', 'warehouse', ['inventory']),
        k8sItem('coredns', 'go', 'kube-system', ['coredns']),
      ];

export const getSeedStatus = (appliedRevision: number): AutotraceStatus => ({
  componentVersions: { demoAgent: '0.0.0-seed' },
  appliedRevision,
  lastError: null,
  restartNeeded: [],
  reportedAt: new Date().toISOString(),
});
