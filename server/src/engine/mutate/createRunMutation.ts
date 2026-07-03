import type { StateDraft } from '$server/engine/types/store';
import type {
	Stores,
	StoreId,
	Meta,
	CommandData,
	CommandId
} from '@nufs/common';
import type { ValidateCommand } from '../validate/createValidateCommand';
import type { MutatorFn } from './createMutator';

/**
 * Arguments passed to a mutator runner.
 *
 * @template TStores - The store map type for the store being mutated.
 * @template TStoreId - Identifier for the store type (from shared store types).
 * @template TCommandId - Specific command id type for the store type.
 * @property {StateDraft<TStores, TStoreId>} stateDraft - The immer draft of the store state to mutate.
 * @property {Meta<TStores, TStoreId>} meta - Metadata for the current command run.
 * @property {CommandData<TStores, TStoreId, TCommandId>} commandData - The command payload being processed.
 * @property {RunMutation<TStores, TStoreId, TCommandId>} mut - A helper allowing nested mutations to be registered/run.
 * @property {ValidateCommand<TStores, TStoreId, TCommandId>} validateCommand - Validator for the current command.
 */
export interface RunMutationArgs<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> {
	stateDraft: StateDraft<TStores, TStoreId>;
	meta: Meta<TStores, TStoreId>;
	commandData: CommandData<TStores, TStoreId, TCommandId>;
	mut: RunMutation<TStores, TStoreId, TCommandId>;
	validateCommand: ValidateCommand<TStores, TStoreId, TCommandId>;
}

/**
 * Convenience wrapper that runs a mutator function against the provided
 * `RunMutationArgs` context. Accepts an optional mutation payload.
 *
 * The signature mirrors `MutatorFn`, but binds the runtime args so callers
 * only provide the mutation function and its data.
 */
export type RunMutation<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = <TMutationData = void>(
	mutateFn: MutatorFn<TStores, TStoreId, TMutationData, TCommandId>,
	...mutationData: TMutationData extends void ? [] : [TMutationData]
) => void;

/**
 * Create a bound `RunMutation` for a specific command execution.
 *
 * This function returns a callable that will invoke the provided `mutateFn`
 * with the captured execution context (`RunMutationArgs`). The returned
 * function accepts an optional mutation payload depending on the mutator
 * definition.
 *
 * @template TCommandId
 * @param {RunMutationArgs<TStores, TStoreId, TCommandId>} args - Context used by mutators at runtime.
 * @returns {RunMutation<TStores, TStoreId, TCommandId>} A helper to run mutators against the captured context.
 */
export function createRunMutation<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	args: RunMutationArgs<TStores, TStoreId, TCommandId>
): RunMutation<TStores, TStoreId, TCommandId> {
	return <TMutationData = void>(
		mutateFn: MutatorFn<TStores, TStoreId, TMutationData, TCommandId>,
		...mutationData: TMutationData extends void ? [] : [TMutationData]
	) => {
		mutateFn(args, ...mutationData);
	};
}
