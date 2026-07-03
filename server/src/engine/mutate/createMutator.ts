import type { Stores, StoreId, CommandId } from '@nufs/common';
import type { RunMutationArgs } from './createRunMutation';

/**
 * A mutator function performs synchronous changes to the provided
 * `stateDraft` using the runtime context (`RunMutationArgs`).
 *
 * Mutators are simple functions that receive the execution context and
 * optional mutation payload. They should not perform async work — they are
 * expected to synchronously modify the immer draft passed in
 * `RunMutationArgs.stateDraft`.
 */
export type MutatorFn<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TMutationData = void,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<
		TStores,
		TStoreId
	>
> = (
	args: RunMutationArgs<TStores, TStoreId, TCommandId>,
	...mutationData: TMutationData extends void ? [] : [TMutationData]
) => void;

/**
 * Identity helper for creating a mutator. Kept for symmetry with other
 * factory helpers and to provide a clear export for mutator functions.
 *
 * @returns The same `mutatorFn` passed in.
 */
export function createMutator<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TMutationData = void,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<
		TStores,
		TStoreId
	>
>(
	mutatorFn: MutatorFn<TStores, TStoreId, TMutationData, TCommandId>
): MutatorFn<TStores, TStoreId, TMutationData, TCommandId> {
	return mutatorFn;
}
