/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useMemo, useState } from 'react';
import { i18n } from '@kbn/i18n';
import {
  EuiCodeBlock,
  EuiFieldPassword,
  EuiFieldText,
  EuiFormRow,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
  EuiHealth,
} from '@elastic/eui';
import moment from 'moment';
import type { AutotraceStatus, AutotraceTarget } from '../../../../../common/autotrace/types';
import { useFetcher } from '../../../../hooks/use_fetcher';

interface Props {
  target: AutotraceTarget;
  status: AutotraceStatus | null;
}

export function InstallPanel({ target, status }: Props) {
  const [endpoint, setEndpoint] = useState('');
  // The API key lives only in this component's state and is substituted client-side.
  const [apiKey, setApiKey] = useState('');

  const { data } = useFetcher(
    (callApmApi) =>
      callApmApi('GET /internal/apm/autotrace/install-script', {
        params: { query: { target, endpoint: endpoint || undefined } },
      }),
    [target, endpoint],
    { useLegacyCallApmApi: true }
  );

  const script = useMemo(() => {
    if (!data) return '';
    return apiKey ? data.script.split(data.apiKeyPlaceholder).join(apiKey) : data.script;
  }, [data, apiKey]);

  return (
    <EuiPanel hasBorder data-test-subj="apmAutotraceInstallPanel">
      <EuiTitle size="s">
        <h3>
          {i18n.translate('xpack.apm.settings.autotrace.install.title', {
            defaultMessage: 'Install',
          })}
        </h3>
      </EuiTitle>
      <EuiSpacer size="s" />
      <EuiFormRow
        fullWidth
        label={i18n.translate('xpack.apm.settings.autotrace.install.endpoint', {
          defaultMessage: 'APM / OTLP ingest endpoint',
        })}
      >
        <EuiFieldText
          fullWidth
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          data-test-subj="apmAutotraceEndpoint"
        />
      </EuiFormRow>
      <EuiFormRow
        fullWidth
        label={i18n.translate('xpack.apm.settings.autotrace.install.apiKey', {
          defaultMessage: 'Ingest API key',
        })}
        helpText={i18n.translate('xpack.apm.settings.autotrace.install.apiKeyHelp', {
          defaultMessage:
            'Never sent to Kibana. It is only inserted into the script in your browser.',
        })}
      >
        <EuiFieldPassword
          fullWidth
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          autoComplete="off"
          data-test-subj="apmAutotraceApiKey"
        />
      </EuiFormRow>
      <EuiSpacer size="m" />
      <EuiCodeBlock
        language="bash"
        isCopyable
        overflowHeight={150}
        data-test-subj="apmAutotraceScript"
      >
        {script}
      </EuiCodeBlock>
      <EuiSpacer size="m" />
      <EuiText size="s" data-test-subj="apmAutotraceConnection">
        {status ? (
          <EuiHealth color="success">
            {i18n.translate('xpack.apm.settings.autotrace.install.connected', {
              defaultMessage: 'Connected, last seen {lastSeen}',
              values: { lastSeen: moment(status.reportedAt).fromNow() },
            })}
          </EuiHealth>
        ) : (
          <EuiHealth color="subdued">
            {i18n.translate('xpack.apm.settings.autotrace.install.waiting', {
              defaultMessage: 'Waiting for agent…',
            })}
          </EuiHealth>
        )}
      </EuiText>
    </EuiPanel>
  );
}
