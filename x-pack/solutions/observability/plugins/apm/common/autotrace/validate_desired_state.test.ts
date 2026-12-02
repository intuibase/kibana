/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { validateDesiredState } from './validate_desired_state';

const valid = {
  revision: 7,
  target: 'host',
  obi: { enabled: true, excludes: [{ name: 'foo', match: { exe_path: '/usr/bin/foo' } }] },
  agentInstrumentation: [{ app: 'orders', language: 'java', enabled: true }],
};

describe('validateDesiredState', () => {
  it('accepts a valid state', () => {
    expect(validateDesiredState(valid)).toEqual({ valid: true, value: valid });
  });

  it('rejects non-objects', () => {
    expect(validateDesiredState(null)).toEqual({
      valid: false,
      errors: ['body must be an object'],
    });
  });

  it('reports every problem', () => {
    const result = validateDesiredState({
      revision: -1,
      target: 'vm',
      obi: { enabled: 'yes' },
      agentInstrumentation: 'nope',
    });
    expect(result.valid).toBe(false);
    expect(result.valid === false && result.errors).toHaveLength(4);
  });

  it('rejects duplicate apps', () => {
    const result = validateDesiredState({
      ...valid,
      agentInstrumentation: [
        { app: 'orders', language: 'java', enabled: true },
        { app: 'orders', language: 'java', enabled: false },
      ],
    });
    expect(result).toEqual({
      valid: false,
      errors: ['agentInstrumentation[1].app "orders" is duplicated'],
    });
  });

  it('accepts an optional id and dedupes by it', () => {
    const entries = [
      { app: 'orders', id: 'shop/orders', language: 'java', enabled: true },
      { app: 'orders', id: 'warehouse/orders', language: 'java', enabled: true },
    ];
    expect(validateDesiredState({ ...valid, agentInstrumentation: entries })).toEqual({
      valid: true,
      value: { ...valid, agentInstrumentation: entries },
    });
    expect(
      validateDesiredState({ ...valid, agentInstrumentation: [entries[0], entries[0]] }).valid
    ).toBe(false);
  });

  it('rejects an exclude without a match key', () => {
    const result = validateDesiredState({
      ...valid,
      obi: { enabled: true, excludes: [{ name: 'foo', match: {} }] },
    });
    expect(result.valid).toBe(false);
  });
});
