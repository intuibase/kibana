/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

export const AUTOTRACE_TARGETS = ['host', 'k8s'] as const;
export type AutotraceTarget = (typeof AUTOTRACE_TARGETS)[number];

/** Languages the demo can inject an application agent for (assumption, to be confirmed by the PoC). */
export const AGENT_SUPPORTED_LANGUAGES = ['java', 'nodejs', 'python', 'dotnet'] as const;

export interface ObiExcludeEntry {
  name: string;
  match: {
    exe_path?: string;
    k8s_namespace?: string;
    k8s_deployment_name?: string;
  };
}

export interface AgentInstrumentationEntry {
  app: string;
  /** Inventory item id; disambiguates workloads that share a name. Matched before `app` when present. */
  id?: string;
  language: string;
  enabled: boolean;
}

export interface DesiredState {
  revision: number;
  target: AutotraceTarget;
  obi: { enabled: boolean; excludes: ObiExcludeEntry[] };
  agentInstrumentation: AgentInstrumentationEntry[];
}

export interface InventoryItem {
  id: string;
  name: string;
  language: string;
  target: AutotraceTarget;
  host?: {
    name: string;
    unit?: string;
    exe?: string;
    cmdline?: string;
    containerised: boolean;
  };
  k8s?: {
    namespace: string;
    kind: string;
    workload: string;
    containers: string[];
    annotations: Record<string, string>;
  };
  instrumentation: { obi: boolean; agent: boolean };
}

export interface RestartNeededEntry {
  app: string;
  reason: string;
  command: string;
}

export interface AutotraceStatus {
  componentVersions: Record<string, string>;
  appliedRevision: number;
  lastError: string | null;
  restartNeeded: RestartNeededEntry[];
  reportedAt: string;
}

export type AutotraceWarningCode =
  | 'already-instrumented'
  | 'language-unsupported'
  | 'system-namespace'
  | 'scope-broader-than-selection';

export interface AutotraceWarning {
  code: AutotraceWarningCode;
  /** Ids of other inventory items affected (scope-broader-than-selection). */
  relatedIds?: string[];
}
