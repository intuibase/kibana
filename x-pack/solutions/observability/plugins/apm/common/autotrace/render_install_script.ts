/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

export type RenderInstallScriptResult =
  | { ok: true; script: string }
  | { ok: false; missing: string[] };

const PLACEHOLDER = /\{\{\s*([A-Z0-9_]+)\s*\}\}/g;

/** Replaces `{{NAME}}` placeholders; reports every placeholder that has no value. */
export const renderInstallScript = (
  template: string,
  params: Record<string, string | undefined>
): RenderInstallScriptResult => {
  const missing = new Set<string>();
  const script = template.replace(PLACEHOLDER, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      missing.add(name);
      return '';
    }
    return value;
  });
  return missing.size > 0 ? { ok: false, missing: [...missing] } : { ok: true, script };
};
