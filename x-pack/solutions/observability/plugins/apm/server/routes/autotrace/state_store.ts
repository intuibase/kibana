/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */
import type { ISavedObjectsRepository } from '@kbn/core/server';
import { SavedObjectsErrorHelpers } from '@kbn/core/server';
import { AUTOTRACE_STATE_SAVED_OBJECT_TYPE } from '../../../common/autotrace/constants';
import type {
  AutotraceStatus,
  AutotraceTarget,
  DesiredState,
  InventoryItem,
} from '../../../common/autotrace/types';

export interface TargetState {
  desiredState: DesiredState;
  status: AutotraceStatus | null;
  inventory: InventoryItem[];
  inventoryUpdatedAt: string | null;
}

const initialState = (target: AutotraceTarget): TargetState => ({
  desiredState: {
    revision: 0,
    target,
    obi: { enabled: true, excludes: [] },
    agentInstrumentation: [],
  },
  status: null,
  inventory: [],
  inventoryUpdatedAt: null,
});

/** Demo storage: one hidden saved object per target (id = target) holding the JSON state. */
export const getTargetState = async (
  repository: ISavedObjectsRepository,
  target: AutotraceTarget
): Promise<TargetState> => {
  try {
    const { attributes } = await repository.get<{ stateJson: string }>(
      AUTOTRACE_STATE_SAVED_OBJECT_TYPE,
      target
    );
    return JSON.parse(attributes.stateJson) as TargetState;
  } catch (error) {
    if (SavedObjectsErrorHelpers.isNotFoundError(error)) return initialState(target);
    throw error;
  }
};

const saveTargetState = async (
  repository: ISavedObjectsRepository,
  target: AutotraceTarget,
  state: TargetState
): Promise<void> => {
  await repository.create(
    AUTOTRACE_STATE_SAVED_OBJECT_TYPE,
    { stateJson: JSON.stringify(state) },
    { id: target, overwrite: true }
  );
};

/** Replaces the desired state and bumps the revision; the client-sent revision is ignored. */
export const putDesiredState = async (
  repository: ISavedObjectsRepository,
  target: AutotraceTarget,
  next: DesiredState
): Promise<DesiredState> => {
  const current = await getTargetState(repository, target);
  const desiredState: DesiredState = {
    ...next,
    target,
    revision: current.desiredState.revision + 1,
  };
  await saveTargetState(repository, target, { ...current, desiredState });
  return desiredState;
};

export const putStatus = async (
  repository: ISavedObjectsRepository,
  target: AutotraceTarget,
  status: AutotraceStatus
): Promise<void> => {
  const current = await getTargetState(repository, target);
  await saveTargetState(repository, target, { ...current, status });
};

export const putInventory = async (
  repository: ISavedObjectsRepository,
  target: AutotraceTarget,
  inventory: InventoryItem[]
): Promise<void> => {
  const current = await getTargetState(repository, target);
  await saveTargetState(repository, target, {
    ...current,
    inventory,
    inventoryUpdatedAt: new Date().toISOString(),
  });
};
