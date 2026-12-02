/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { AutotraceTarget, DesiredState, ObiExcludeEntry } from './types';
import { AUTOTRACE_TARGETS } from './types';

export type ValidateDesiredStateResult =
  | { valid: true; value: DesiredState }
  | { valid: false; errors: string[] };

const MAX_ENTRIES = 500;
const MAX_STRING = 1024;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isBoundedString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_STRING;

const isOptionalBoundedString = (value: unknown): boolean =>
  value === undefined || isBoundedString(value);

const validateExclude = (
  entry: unknown,
  path: string,
  errors: string[]
): ObiExcludeEntry | null => {
  if (!isRecord(entry) || !isBoundedString(entry.name) || !isRecord(entry.match)) {
    errors.push(`${path} must be an object with a non-empty "name" and a "match" object`);
    return null;
  }
  const { exe_path: exePath, k8s_namespace: ns, k8s_deployment_name: deployment } = entry.match;
  if (![exePath, ns, deployment].every(isOptionalBoundedString)) {
    errors.push(`${path}.match values must be non-empty strings`);
    return null;
  }
  if (exePath === undefined && ns === undefined && deployment === undefined) {
    errors.push(
      `${path}.match must contain at least one of exe_path, k8s_namespace, k8s_deployment_name`
    );
    return null;
  }
  return {
    name: entry.name,
    match: {
      ...(exePath !== undefined && { exe_path: exePath as string }),
      ...(ns !== undefined && { k8s_namespace: ns as string }),
      ...(deployment !== undefined && { k8s_deployment_name: deployment as string }),
    },
  };
};

/** Validates an untrusted desired-state payload and returns clear, human-readable errors. */
export const validateDesiredState = (input: unknown): ValidateDesiredStateResult => {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { valid: false, errors: ['body must be an object'] };
  }

  const { revision, target, obi, agentInstrumentation } = input;

  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
    errors.push('revision must be a non-negative integer');
  }
  if (!AUTOTRACE_TARGETS.includes(target as AutotraceTarget)) {
    errors.push(`target must be one of: ${AUTOTRACE_TARGETS.join(', ')}`);
  }

  const excludes: ObiExcludeEntry[] = [];
  let obiEnabled = false;
  if (!isRecord(obi) || typeof obi.enabled !== 'boolean') {
    errors.push('obi must be an object with a boolean "enabled"');
  } else {
    obiEnabled = obi.enabled;
    if (!Array.isArray(obi.excludes) || obi.excludes.length > MAX_ENTRIES) {
      errors.push(`obi.excludes must be an array with at most ${MAX_ENTRIES} entries`);
    } else {
      obi.excludes.forEach((entry, index) => {
        const parsed = validateExclude(entry, `obi.excludes[${index}]`, errors);
        if (parsed) excludes.push(parsed);
      });
    }
  }

  const agents: DesiredState['agentInstrumentation'] = [];
  if (!Array.isArray(agentInstrumentation) || agentInstrumentation.length > MAX_ENTRIES) {
    errors.push(`agentInstrumentation must be an array with at most ${MAX_ENTRIES} entries`);
  } else {
    const seen = new Set<string>();
    agentInstrumentation.forEach((entry, index) => {
      const path = `agentInstrumentation[${index}]`;
      if (
        !isRecord(entry) ||
        !isBoundedString(entry.app) ||
        !isBoundedString(entry.language) ||
        !isOptionalBoundedString(entry.id) ||
        typeof entry.enabled !== 'boolean'
      ) {
        errors.push(
          `${path} must have non-empty "app" and "language" strings, an optional "id" string and a boolean "enabled"`
        );
        return;
      }
      const key = (entry.id as string | undefined) ?? entry.app;
      if (seen.has(key)) {
        errors.push(`${path}.app "${key}" is duplicated`);
        return;
      }
      seen.add(key);
      agents.push({
        app: entry.app,
        ...(entry.id !== undefined && { id: entry.id as string }),
        language: entry.language,
        enabled: entry.enabled,
      });
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      revision: revision as number,
      target: target as AutotraceTarget,
      obi: { enabled: obiEnabled, excludes },
      agentInstrumentation: agents,
    },
  };
};
