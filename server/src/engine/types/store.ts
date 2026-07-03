import type { Draft } from 'immer';
import type { Stores, StoreId, State } from '@nufs/common';
import type { StateEvent } from './state-event';

/**
 * The immer Draft type for a generic store state. Used by mutators and
 * validators which operate on drafts.
 */
export type StateDraft<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = Draft<State<TStores, TStoreId>>;

/**
 * Minimal persisted store shape used inside the engine.
 *
 * - `initial` is the base state from which `events` have been applied.
 * - `events` are the sequence of `StateEvent` patches produced by handlers.
 */
export type StoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	type: TStoreId;
	initial: State<TStores, TStoreId>;
	events: StateEvent[];
};
