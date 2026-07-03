import type { Stores, StoreId, CommandId } from '@nufs/common';
import type { ValidateCommandFn } from './createValidateCommand';

/**
 * Identity helper for validators. Exported for API symmetry and to provide a
 * clear place to attach validator-specific docs in the future.
 */
export function createCommandValidator<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<
		TStores,
		TStoreId
	>
>(
	validator: ValidateCommandFn<TStores, TStoreId, TCommandId>
): ValidateCommandFn<TStores, TStoreId, TCommandId> {
	return validator;
}
