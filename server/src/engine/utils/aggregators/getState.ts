import type { StoreInstance } from '$server/engine/types/store';
import type { Stores, StoreId, State } from '@nufs/common';
import { applyPatches } from 'immer';

/**
 * Compute the current `State` by applying the sequence of
 * `StateEvent` patches to the store's `initial` state. This is a pure
 * calculation using immer's `applyPatches` and does not mutate the input.
 *
 * @param instance - The persisted `StoreInstance` containing `initial` and `events`.
 * @returns The latest `State` after applying all event diffs.
 */
export function getState<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(instance: StoreInstance<TStores, TStoreId>): State<TStores, TStoreId> {
	// no need to create clone copy, immer ensures no mutation to the original object
	let stateSnapshot = instance.initial;

	// apply all store events to state
	for (let index = 0; index < instance.events.length; index++) {
		stateSnapshot = applyPatches(stateSnapshot, instance.events[index].diff);
	}

	return stateSnapshot;
}
