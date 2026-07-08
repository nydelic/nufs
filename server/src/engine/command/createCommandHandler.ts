import type {
	Stores,
	StoreId,
	Meta,
	State,
	CommandData,
	CommandId,
	CommandResult
} from '@nufs/common';
import type { RunMutation } from '../mutate/createRunMutation';
import type { ValidateCommand } from '../validate/createValidateCommand';

/**
 * Arguments passed to a handler when executing a command.
 *
 * - `state` exposes both the current immer draft view (`current`) and the
 *   original base state (`original`).
 * - `meta` carries store-level metadata for the execution.
 * - `commandData` is the payload for the command being processed.
 * - `validateCommand` and `mut` are helpers to validate and apply mutations.
 */
export type CommandHandlerArgs<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = {
	state: {
		original: State<TStores, TStoreId>;
		current: State<TStores, TStoreId>;
	};
	meta: Meta<TStores, TStoreId>;
	commandData: CommandData<TStores, TStoreId, TCommandId>;
	validateCommand: ValidateCommand<TStores, TStoreId, TCommandId>;
	mut: RunMutation<TStores, TStoreId, TCommandId>;
};

/**
 * A handler function processes a single command. It receives `CommandHandlerArgs` and
 * performs synchronous mutations via `mut` or throws to indicate failure.
 * Handlers are `async` to allow possible I/O in preparation steps, but
 * mutations should remain synchronous and operate through the provided
 * mutator helpers.
 */
export type CommandHandlerFn<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = (args: CommandHandlerArgs<TStores, TStoreId, TCommandId>) => Promise<CommandResult<TStores, TStoreId, TCommandId>>;

/**
 * Handler tuple exported by modules: `[commandId, commandHandlerFn]`.
 */
export type CommandHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = [TCommandId, CommandHandlerFn<TStores, TStoreId, TCommandId>];

/**
 * Create a handler tuple for a store command. This helper ensures the returned
 * structure matches the `CommandHandler` tuple shape and provides a single place to
 * add doc comments for the pattern.
 *
 * @param commandId - a human readable job id
 * @param commandHandlerFn - the handler function
 * @returns a store-specific handler tuple
 */
export function createCommandHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	commandId: TCommandId,
	commandHandlerFn: CommandHandlerFn<TStores, TStoreId, TCommandId>
): [TCommandId, CommandHandlerFn<TStores, TStoreId, TCommandId>] {
	return [commandId, commandHandlerFn] satisfies CommandHandler<TStores, TStoreId, TCommandId>;
}
