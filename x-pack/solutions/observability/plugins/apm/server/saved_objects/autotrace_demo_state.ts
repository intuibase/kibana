/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { SavedObjectsType } from '@kbn/core/server';
import { schema } from '@kbn/config-schema';
import { AUTOTRACE_STATE_SAVED_OBJECT_TYPE } from '../../common/autotrace/constants';

/** Hidden demo storage: one document per target (id = target). */
export const autotraceDemoState: SavedObjectsType = {
  name: AUTOTRACE_STATE_SAVED_OBJECT_TYPE,
  hidden: true,
  namespaceType: 'agnostic',
  mappings: {
    dynamic: false,
    properties: {
      stateJson: { type: 'text', index: false },
    },
  },
  modelVersions: {
    '1': {
      changes: [],
      schemas: {
        create: schema.object({ stateJson: schema.string() }),
      },
    },
  },
};
