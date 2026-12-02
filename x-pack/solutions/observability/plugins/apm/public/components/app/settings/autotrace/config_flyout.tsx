/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useMemo, useState } from 'react';
import { i18n } from '@kbn/i18n';
import {
  EuiButton,
  EuiCallOut,
  EuiCodeBlock,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutFooter,
  EuiFlyoutHeader,
  EuiSpacer,
  EuiSwitch,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import {
  applyItemToggles,
  isAgentEnabled,
  isObiMonitored,
} from '../../../../../common/autotrace/apply_item_toggles';
import {
  computeWarnings,
  getAgentToggleDisabledReason,
} from '../../../../../common/autotrace/compute_warnings';
import { previewChanges } from '../../../../../common/autotrace/preview_changes';
import type {
  AutotraceStatus,
  DesiredState,
  InventoryItem,
} from '../../../../../common/autotrace/types';
import { getWarningMessage } from './warning_messages';

interface Props {
  item: InventoryItem;
  inventory: InventoryItem[];
  desiredState: DesiredState;
  status: AutotraceStatus | null;
  isApplying: boolean;
  onApply: (next: DesiredState) => void;
  onClose: () => void;
}

export function ConfigFlyout({
  item,
  inventory,
  desiredState,
  status,
  isApplying,
  onApply,
  onClose,
}: Props) {
  const [agent, setAgent] = useState(isAgentEnabled(desiredState, item));
  const [obi, setObi] = useState(isObiMonitored(desiredState, item));

  const draft = useMemo(
    () => applyItemToggles(desiredState, item, { agent, obi }),
    [desiredState, item, agent, obi]
  );
  const preview = useMemo(() => previewChanges(draft, item), [draft, item]);
  const warnings = computeWarnings(item, inventory);
  const disabledReason = getAgentToggleDisabledReason(item);

  const disabledText =
    disabledReason === 'containerised'
      ? i18n.translate('xpack.apm.settings.autotrace.flyout.containerised', {
          defaultMessage: 'Containerised: OBI only',
        })
      : disabledReason === 'language-unsupported'
        ? i18n.translate('xpack.apm.settings.autotrace.flyout.languageUnsupported', {
            defaultMessage: 'Language not supported',
          })
        : undefined;

  const previewText =
    preview.target === 'host'
      ? preview.ruleLines.join('\n')
      : JSON.stringify(
          {
            namespace: preview.namespace,
            annotations: preview.annotations,
            obiExclude: preview.obiExclude,
          },
          null,
          2
        );

  return (
    <EuiFlyout
      onClose={onClose}
      size="m"
      aria-labelledby="apmAutotraceFlyoutTitle"
      data-test-subj="apmAutotraceFlyout"
    >
      <EuiFlyoutHeader hasBorder>
        <EuiTitle size="m">
          <h2 id="apmAutotraceFlyoutTitle">{item.name}</h2>
        </EuiTitle>
      </EuiFlyoutHeader>
      <EuiFlyoutBody>
        {warnings.map((warning) => (
          <React.Fragment key={warning.code}>
            <EuiCallOut
              announceOnMount={false}
              size="s"
              color="warning"
              iconType="warning"
              title={getWarningMessage(warning)}
            />
            <EuiSpacer size="s" />
          </React.Fragment>
        ))}
        <EuiSwitch
          label={i18n.translate('xpack.apm.settings.autotrace.flyout.agentToggle', {
            defaultMessage: 'Application agent (Injector on hosts / Operator on Kubernetes)',
          })}
          checked={agent}
          disabled={disabledReason !== undefined}
          onChange={(e) => setAgent(e.target.checked)}
          data-test-subj="apmAutotraceAgentToggle"
        />
        {disabledText && (
          <EuiText size="xs" color="subdued">
            {disabledText}
          </EuiText>
        )}
        <EuiSpacer size="m" />
        <EuiSwitch
          label={i18n.translate('xpack.apm.settings.autotrace.flyout.obiToggle', {
            defaultMessage: 'OBI monitoring',
          })}
          checked={obi}
          onChange={(e) => setObi(e.target.checked)}
          data-test-subj="apmAutotraceObiToggle"
        />
        <EuiSpacer size="l" />
        <EuiTitle size="xs">
          <h3>
            {i18n.translate('xpack.apm.settings.autotrace.flyout.preview', {
              defaultMessage: 'Preview of what will be applied',
            })}
          </h3>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiCodeBlock
          language={preview.target === 'host' ? 'bash' : 'json'}
          isCopyable
          data-test-subj="apmAutotraceFlyoutPreview"
        >
          {previewText}
        </EuiCodeBlock>
        {status && (
          <>
            <EuiSpacer size="l" />
            <EuiText size="s" data-test-subj="apmAutotraceFlyoutStatus">
              {i18n.translate('xpack.apm.settings.autotrace.flyout.status', {
                defaultMessage:
                  'Desired revision: {desired}. Applied revision reported by the agent: {applied}.',
                values: { desired: desiredState.revision, applied: status.appliedRevision },
              })}
              {status.lastError && (
                <EuiText size="s" color="danger">
                  {status.lastError}
                </EuiText>
              )}
            </EuiText>
          </>
        )}
      </EuiFlyoutBody>
      <EuiFlyoutFooter>
        <EuiButton
          fill
          isLoading={isApplying}
          onClick={() => onApply(draft)}
          data-test-subj="apmAutotraceApply"
        >
          {i18n.translate('xpack.apm.settings.autotrace.flyout.apply', { defaultMessage: 'Apply' })}
        </EuiButton>
      </EuiFlyoutFooter>
    </EuiFlyout>
  );
}
