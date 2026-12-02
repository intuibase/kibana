/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { i18n } from '@kbn/i18n';
import type { AutotraceWarning } from '../../../../../common/autotrace/types';

export const getWarningMessage = ({ code, relatedIds }: AutotraceWarning): string => {
  switch (code) {
    case 'already-instrumented':
      return i18n.translate('xpack.apm.settings.autotrace.warning.alreadyInstrumented', {
        defaultMessage: 'Already instrumented',
      });
    case 'language-unsupported':
      return i18n.translate('xpack.apm.settings.autotrace.warning.languageUnsupported', {
        defaultMessage: 'Language not supported',
      });
    case 'system-namespace':
      return i18n.translate('xpack.apm.settings.autotrace.warning.systemNamespace', {
        defaultMessage: 'System namespace',
      });
    case 'scope-broader-than-selection':
      return i18n.translate('xpack.apm.settings.autotrace.warning.scopeBroader', {
        defaultMessage:
          'Scope broader than selection: other workloads in this namespace share the container name ({workloads})',
        values: { workloads: (relatedIds ?? []).join(', ') },
      });
  }
};
