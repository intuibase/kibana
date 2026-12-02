/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

const basename = (value: string): string => value.slice(value.lastIndexOf('/') + 1);

/**
 * Glob matching the application's own argument, so apps sharing one runtime executable
 * (for example /usr/bin/java) can be told apart by the Injector's `include_with_arguments`.
 * Java: the argument after `-jar`. Others: the first argument not starting with `-`.
 * Returns undefined when the command line has no such argument.
 */
export const deriveArgumentGlob = (cmdline: string | undefined): string | undefined => {
  const args = (cmdline ?? '').split(/\s+/).filter(Boolean).slice(1);
  const jarIndex = args.indexOf('-jar');
  const target = jarIndex >= 0 ? args[jarIndex + 1] : args.find((arg) => !arg.startsWith('-'));
  return target ? `*${basename(target)}` : undefined;
};
