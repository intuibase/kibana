/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { deriveArgumentGlob } from './injector_rule';

describe('deriveArgumentGlob', () => {
  it('uses the argument after -jar for java', () => {
    expect(deriveArgumentGlob('java -Xmx1g -jar /opt/orders/orders.jar --port=8080')).toBe(
      '*orders.jar'
    );
  });

  it('uses the first non-flag argument for other runtimes', () => {
    expect(deriveArgumentGlob('/usr/bin/node --max-old-space-size=512 /app/server.js')).toBe(
      '*server.js'
    );
    expect(deriveArgumentGlob('python3 -u worker.py')).toBe('*worker.py');
  });

  it('returns undefined without a usable argument', () => {
    expect(deriveArgumentGlob('java -Xmx1g')).toBeUndefined();
    expect(deriveArgumentGlob('')).toBeUndefined();
    expect(deriveArgumentGlob(undefined)).toBeUndefined();
  });
});
