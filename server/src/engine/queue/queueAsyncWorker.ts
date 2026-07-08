import { cacheStoreInstance, getActiveStoreInstance, type StoreMemoryCache } from './storeCache';
import type { StoreServer, StoreServerSocket } from '$server/namespace/types/store';
import { assignCommandHandler } from '../command/assignCommandHandler';
import type { Stores, StoreId, Command, CommandId, CommandResult, CommandData } from '@nufs/common';
import type { StoreInstance } from '../types/store';
import { getState } from '../utils/aggregators/getState';
import type { StoreDefinitions } from '$server/store/storeDefinitions';
import type { ServerHooks, AfterHookArgs } from '$server/engine/types/hooks';

// TODO: while not being suepr expensive, check out fastq if there are better ways to attach data to command which is the same for all commands
// TODO: because all the map obejcts will not change during any command and are memory references
export type QueueWorkerTask<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<TStores, TStoreId>
> = {
	storeDefinitions: StoreDefinitions<TStores>;
	storeMemoryCache: StoreMemoryCache<TStores>;
	instanceId: string;
	storeId: TStoreId;
	command: Command<TStores, TStoreId, TCommandId>;
	storeIo: StoreServer<TStores, TStoreId>;
	socket: StoreServerSocket<TStores, TStoreId>;
	hooks?: ServerHooks<TStores>;
};
/**
 * Worker command payload used by the per-store queue.
 */

/**
 * Worker function that executes a `Command` for a store instance.
 *
 * Responsibilities:
 * - load the active store instance and its state
 * - prepare queue metadata
 * - dispatch the command to the appropriate handler
 * - broadcast obfuscated state updates to connected clients
 * - persist and cache the resulting store instance
 *
 * NOTE: Some optimizations are left as TODOs (e.g. caching repeated
 * getState calculations) — see inline TODO comments.
 */
export async function queueAsyncWorker<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<TStores, TStoreId>
>({
	storeDefinitions,
	storeMemoryCache,
	storeId,
	instanceId,
	socket,
	storeIo,
	command,
	hooks
}: QueueWorkerTask<TStores, TStoreId, TCommandId>): Promise<{
	instance: StoreInstance<TStores, TStoreId>;
	result: CommandResult<TStores, TStoreId, TCommandId>;
}> {
	const instance = await getActiveStoreInstance<TStores, TStoreId>(
		storeDefinitions,
		storeMemoryCache,
		storeId,
		instanceId
	);
	const state = getState(instance);

	const user = socket.data.user;
	const meta = socket.data.meta;
	if (!user) {
		throw new Error('Socket does not have a validated user');
	}
	if (!meta) {
		throw new Error('Socket does not have store metadata');
	}
	const commandHandlerMap = storeDefinitions[storeId].handlers;
	const storeHooks = hooks?.[storeId];

	if (storeHooks?.before) {
		for (const hook of storeHooks.before) {
			if (hook.blocking) {
				await hook.handler({ meta, state, command });
			} else {
				const result = hook.handler({ meta, state, command });
				if (result instanceof Promise) {
					result.catch((err) => console.error('Non-blocking BEFORE hook failed:', err));
				}
			}
		}
	}

	// run command
	const { stateEvent, result } = await assignCommandHandler(
		commandHandlerMap,
		state,
		meta,
		command
	);

	const newInstance: StoreInstance<TStores, TStoreId> = {
		...instance,
		events: [...instance.events, stateEvent]
	};

	const latestState = getState(newInstance);

	if (storeHooks?.after) {
		for (const hook of storeHooks.after) {
			const hookArgs: AfterHookArgs<TStores, TStoreId> = {
				meta,
				state: latestState,
				command: {
					id: command.id as TCommandId,
					data: command.data as CommandData<TStores, TStoreId, TCommandId>,
					result
				}
			};
			if (hook.blocking) {
				await hook.handler(hookArgs);
			} else {
				const hookResult = hook.handler(hookArgs);
				if (hookResult instanceof Promise) {
					hookResult.catch((err) => console.error('Non-blocking AFTER hook failed:', err));
				}
			}
		}
	}

	// get connected players in the room -> undefined is possible,
	// because maybe the clients all disconnected due to bad internet -> this will be handeled somewhere else
	const clients = storeIo.adapter.rooms.get(`store/${instanceId}`);

	if (clients) {
		clients.forEach((clientId) => {
			const clientSocket = storeIo.sockets.get(clientId);
			const clientUser = clientSocket?.data.user;
			if (clientSocket && clientUser) {
				// TODO: getState could probably be cached earlier, we probably calculacted it at least once until now
				const obfuscatedState = storeDefinitions[storeId].aggregators.buildObfuscatedState({
					targetUser: clientUser,
					state: latestState,
					meta: meta
				});
				clientSocket.emit('stateUpdate', obfuscatedState);
			} else {
				// weird if we end up here, but maybe during connection state? let's not throw
			}
		});
	}

	// update store in DB
	await storeDefinitions[storeId].storage.persistStoreInstance(
		instanceId,
		newInstance,
		latestState
	);
	// update store in cache
	cacheStoreInstance(storeMemoryCache, storeId, instanceId, newInstance);

	return { instance: newInstance, result };
}
