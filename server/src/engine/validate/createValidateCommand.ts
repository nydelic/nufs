import type { StateDraft } from '$server/engine/types/store';
import type {
	Stores,
	StoreId,
	Meta,
	CommandData,
	CommandId
} from '@nufs/common';

/**
 * Context provided to validators when a command is validated.
 *
 * Validators receive the immer draft, queue metadata and command payload so they
 * can assert the action is valid for the current store state.
 */
interface CreateValidateCommandArgs<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> {
	stateDraft: StateDraft<TStores, TStoreId>;
	meta: Meta<TStores, TStoreId>;
	commandData: CommandData<TStores, TStoreId, TCommandId>;
}

/**
 * Sync validator function signature. Should throw `CommandValidationError` on
 * invalid conditions. Kept sync to allow fast, deterministic checks inside
 * the engine run loop.
 */
export type ValidateCommandFn<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = (args: CreateValidateCommandArgs<TStores, TStoreId, TCommandId>) => void;

/**
 * Validator runner wrapper. Binds the runtime args and returns a callable
 * that accepts a validator function.
 */
export type ValidateCommand<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = (validateFn: ValidateCommandFn<TStores, TStoreId, TCommandId>) => void;

/**
 * Error thrown by validators when a command is invalid.
 */
export class CommandValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CommandValidationError';
	}
}

export function isCommandValidationError(error: unknown): error is CommandValidationError {
	return error instanceof CommandValidationError;
}

/**
 * Create a bound validate runner for a specific execution context.
 *
 * The returned function accepts a validator and executes it with the
 * captured args. Validators should be synchronous and throw on failure.
 */
export function createValidateCommand<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	args: CreateValidateCommandArgs<TStores, TStoreId, TCommandId>
): ValidateCommand<TStores, TStoreId, TCommandId> {
	return (validateFn) => {
		validateFn(args);
	};
}
