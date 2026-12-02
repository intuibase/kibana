/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React from 'react';
import { i18n } from '@kbn/i18n';
import { EuiBadge, EuiBasicTable, EuiToolTip, type EuiBasicTableColumn } from '@elastic/eui';
import { computeWarnings } from '../../../../../common/autotrace/compute_warnings';
import type { InventoryItem } from '../../../../../common/autotrace/types';
import { getWarningMessage } from './warning_messages';

interface Props {
  items: InventoryItem[];
  restartNeededApps: ReadonlySet<string>;
  onConfigure: (item: InventoryItem) => void;
}

const getInstrumentationLabel = ({ obi, agent }: InventoryItem['instrumentation']) => {
  if (obi && agent) {
    return i18n.translate('xpack.apm.settings.autotrace.table.both', {
      defaultMessage: 'OBI + agent',
    });
  }
  if (agent) {
    return i18n.translate('xpack.apm.settings.autotrace.table.agent', { defaultMessage: 'Agent' });
  }
  if (obi) {
    return i18n.translate('xpack.apm.settings.autotrace.table.obi', { defaultMessage: 'OBI' });
  }
  return i18n.translate('xpack.apm.settings.autotrace.table.none', { defaultMessage: 'None' });
};

export function ApplicationsTable({ items, restartNeededApps, onConfigure }: Props) {
  const columns: Array<EuiBasicTableColumn<InventoryItem>> = [
    {
      field: 'name',
      name: i18n.translate('xpack.apm.settings.autotrace.table.name', { defaultMessage: 'Name' }),
    },
    {
      field: 'language',
      name: i18n.translate('xpack.apm.settings.autotrace.table.language', {
        defaultMessage: 'Language',
      }),
    },
    {
      name: i18n.translate('xpack.apm.settings.autotrace.table.location', {
        defaultMessage: 'Location',
      }),
      render: ({ host, k8s }: InventoryItem) =>
        k8s ? `${k8s.namespace}/${k8s.workload}` : (host?.name ?? ''),
    },
    {
      name: i18n.translate('xpack.apm.settings.autotrace.table.instrumentation', {
        defaultMessage: 'Instrumentation',
      }),
      render: ({ instrumentation }: InventoryItem) => getInstrumentationLabel(instrumentation),
    },
    {
      name: i18n.translate('xpack.apm.settings.autotrace.table.restart', {
        defaultMessage: 'Restart needed',
      }),
      render: ({ name }: InventoryItem) =>
        restartNeededApps.has(name) ? (
          <EuiBadge color="warning">
            {i18n.translate('xpack.apm.settings.autotrace.table.restartBadge', {
              defaultMessage: 'Restart needed',
            })}
          </EuiBadge>
        ) : null,
    },
    {
      name: i18n.translate('xpack.apm.settings.autotrace.table.warnings', {
        defaultMessage: 'Warnings',
      }),
      render: (item: InventoryItem) => {
        const warnings = computeWarnings(item, items);
        if (warnings.length === 0) return null;
        return (
          <EuiToolTip content={warnings.map((w) => getWarningMessage(w)).join('\n')}>
            <EuiBadge color="hollow" iconType="warning" tabIndex={0}>
              {warnings.length}
            </EuiBadge>
          </EuiToolTip>
        );
      },
    },
    {
      name: i18n.translate('xpack.apm.settings.autotrace.table.actions', {
        defaultMessage: 'Actions',
      }),
      actions: [
        {
          name: i18n.translate('xpack.apm.settings.autotrace.table.configure', {
            defaultMessage: 'Configure',
          }),
          description: i18n.translate('xpack.apm.settings.autotrace.table.configureDescription', {
            defaultMessage: 'Configure instrumentation for this application',
          }),
          icon: 'pencil',
          type: 'icon',
          onClick: onConfigure,
          'data-test-subj': 'apmAutotraceConfigure',
        },
      ],
    },
  ];

  return (
    <EuiBasicTable<InventoryItem>
      items={items}
      itemId="id"
      columns={columns}
      tableCaption={i18n.translate('xpack.apm.settings.autotrace.table.caption', {
        defaultMessage: 'Discovered applications',
      })}
      noItemsMessage={i18n.translate('xpack.apm.settings.autotrace.table.empty', {
        defaultMessage: 'No applications reported yet',
      })}
      data-test-subj="apmAutotraceTable"
    />
  );
}
