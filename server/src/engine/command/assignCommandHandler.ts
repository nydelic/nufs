import { executeCommandHandler } from './executeCommandHandler';

import type {
	Stores,
	StoreId,
	Meta,
	State,
	Command,
	CommandId,
	CommandResult
} from '@nufs/common';
import type { CommandHandler } from './createCommandHandler';
import type { StateEvent } from '../types/state-event';

/**
 * Map of command ids to handler tuples for a specific store.
 */
export type CommandHandlerMap<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	[PCommandId in CommandId<TStores, TStoreId>]: CommandHandler<
		TStores,
		TStoreId,
		PCommandId
	>;
};

/**
 * Assign a command to its handler and execute it.
 *
 * This function looks up the handler from `commandHandlerMap` using the command
 * definition's id and delegates execution to `executeCommandHandler`, returning the
 * resulting `StateEvent` promise.
 *
 * @param commandHandlerMap - Map of handlers for the store
 * @param state - Current store state (immutable snapshot used for drafting)
 * @param meta - Metadata for the running command
 * @param commandDefinition - Command to execute
 * @returns A promise resolving to the generated `StateEvent` from the handler and its result
 */
export function assignCommandHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	commandHandlerMap: CommandHandlerMap<TStores, TStoreId>,
	state: State<TStores, TStoreId>,
	meta: Meta<TStores, TStoreId>,
	commandDefinition: Command<TStores, TStoreId, TCommandId> & { id: TCommandId } // weird complex type needed here with the &, didn't fully understand why
): Promise<{ stateEvent: StateEvent; result: CommandResult<TStores, TStoreId, TCommandId> }> {
	return executeCommandHandler(commandHandlerMap[commandDefinition.id], commandDefinition.data, state, meta);
}
