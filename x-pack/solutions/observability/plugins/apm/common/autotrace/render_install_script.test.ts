/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { renderInstallScript } from './render_install_script';

describe('renderInstallScript', () => {
  it('replaces every occurrence of each placeholder', () => {
    expect(
      renderInstallScript('a={{ENDPOINT}} b={{ API_KEY }} c={{ENDPOINT}}', {
        ENDPOINT: 'https://x',
        API_KEY: '{{API_KEY_PLACEHOLDER}}',
      })
    ).toEqual({ ok: true, script: 'a=https://x b={{API_KEY_PLACEHOLDER}} c=https://x' });
  });

  it('reports missing parameters once each', () => {
    expect(renderInstallScript('{{A}} {{B}} {{A}}', { B: '1' })).toEqual({
      ok: false,
      missing: ['A'],
    });
  });

  it('works without placeholders', () => {
    expect(renderInstallScript('echo hi', {})).toEqual({ ok: true, script: 'echo hi' });
  });
});
