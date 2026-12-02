/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { entryMatchesItem } from './apply_item_toggles';
import { deriveArgumentGlob } from './injector_rule';
import type { DesiredState, InventoryItem, ObiExcludeEntry } from './types';

export type PreviewResult =
  | {
      target: 'host';
      /** Injector lines use the real injector.conf syntax; OBI lines are placeholders (TODO(demo)). */
      ruleLines: string[];
    }
  | {
      target: 'k8s';
      namespace: string;
      annotations: Record<string, string>;
      obiExclude: ObiExcludeEntry | null;
    };

const ANNOTATION_PREFIX = 'instrumentation.opentelemetry.io';

/** Computes exactly what applying the desired state would change for one inventory item. */
export const previewChanges = (desiredState: DesiredState, item: InventoryItem): PreviewResult => {
  const agentEnabled = desiredState.agentInstrumentation.some(
    (entry) => entryMatchesItem(entry, item) && entry.enabled
  );
  const obiExcluded =
    !desiredState.obi.enabled || desiredState.obi.excludes.some(({ name }) => name === item.id);

  if (item.target === 'k8s' && item.k8s) {
    const { namespace, workload, containers } = item.k8s;
    return {
      target: 'k8s',
      namespace,
      annotations: agentEnabled
        ? {
            [`${ANNOTATION_PREFIX}/inject-${item.language}`]: 'true',
            [`${ANNOTATION_PREFIX}/container-names`]: containers.join(','),
          }
        : {},
      obiExclude: obiExcluded
        ? {
            name: item.id,
            match: { k8s_namespace: namespace, k8s_deployment_name: workload },
          }
        : null,
    };
  }

  const exe = item.host?.exe ?? item.name;
  const argumentGlob = deriveArgumentGlob(item.host?.cmdline);
  const ruleLines = [
    ...(agentEnabled
      ? [
          `include_paths=${exe}`,
          ...(argumentGlob ? [`include_with_arguments=${argumentGlob}`] : []),
          '# Injector rules are global: paths AND arguments, merged across all enabled apps (can over-match)',
        ]
      : [`# injector: no rule for ${item.name}`]),
    ...(obiExcluded
      ? [
          '# OBI Config v2 rule (TODO(demo): confirm on a real OBI binary)',
          '- action: exclude',
          `  name: ${item.name}`,
          '  match:',
          '    process:',
          `      exe_path_glob: ["${exe}"]`,
        ]
      : [`# obi: ${item.name} is monitored`]),
  ];
  return { target: 'host', ruleLines };
};
