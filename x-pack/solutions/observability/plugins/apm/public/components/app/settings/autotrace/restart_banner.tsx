/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React from 'react';
import { i18n } from '@kbn/i18n';
import { EuiCallOut, EuiCodeBlock, EuiSpacer } from '@elastic/eui';
import type { InventoryItem } from '../../../../../common/autotrace/types';

export interface RestartCommand {
  app: string;
  command: string;
}

export const getRestartCommand = (item: InventoryItem): string =>
  item.target === 'k8s' && item.k8s
    ? `kubectl rollout restart deployment/${item.k8s.workload} -n ${item.k8s.namespace}`
    : `systemctl restart ${item.host?.unit ?? `<unit-of-${item.name}>`}`;

export function RestartBanner({ commands }: { commands: RestartCommand[] }) {
  if (commands.length === 0) return null;
  return (
    <>
      <EuiCallOut
        announceOnMount
        color="warning"
        iconType="warning"
        title={i18n.translate('xpack.apm.settings.autotrace.restart.title', {
          defaultMessage: 'Affects only newly started processes/pods. Restart required.',
        })}
        data-test-subj="apmAutotraceRestartBanner"
      >
        <EuiCodeBlock language="bash" isCopyable paddingSize="s">
          {commands.map(({ app, command }) => `# ${app}\n${command}`).join('\n')}
        </EuiCodeBlock>
      </EuiCallOut>
      <EuiSpacer />
    </>
  );
}
