import { queueCommand } from '$server/engine/queue/queueCommand';
import { isCommandValidationError } from '$server/engine/validate/createValidateCommand';
import { isCommandError } from '$server/engine/command/commandError';
import type { Stores, StoreId, CommandId } from '@nufs/common';
import { getState } from '$server/engine/utils/aggregators/getState';
import type { StoreMemoryCache } from '$server/engine/queue/storeCache';
import { getCommandQueueForStore, type CommandQueueMap } from '$server/store/commandQueueMap';
import type { StoreDefinitions } from '$server/store/storeDefinitions';
import type { ServerHooks } from '$server/engine/types/hooks';
import type { StoreConfig } from '$server/createNufsWsServer';
import type { NufsStoreServerNamespace, NufsStoreServerSocket } from '../nufs-socket-server';

/**
 * Socket handlers for store-specific client events.
 *
 * Registers listeners on the socket for:
 * - `command`: enqueues a command and acknowledges success/failure
 * - `subscribe`: verifies the user is a participant, joins the room and
 *   returns an obfuscated view of the current state
 */
export function registerStoreSocketHandlers<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	storeDefinitions: StoreDefinitions<TStores>,
	storeMemoryCache: StoreMemoryCache<TStores>,
	commandQueueMap: CommandQueueMap<TStores, TStoreId, TCommandId>,
	storeId: TStoreId,
	storeIo: NufsStoreServerNamespace<TStores, TStoreId>,
	socket: NufsStoreServerSocket<TStores, TStoreId>,
	config: StoreConfig,
	hooks?: ServerHooks<TStores>
): void {
	socket.on('command', async (command, ack) => {
		try {
			const prefixedInstanceId = [...socket.rooms].find((room) => room.startsWith('store/'));
			if (!prefixedInstanceId) {
				throw new Error('Socket is not in an active store');
			}

			const instanceId = prefixedInstanceId.replace(/^store\//, '');
			const commandQueues = getCommandQueueForStore<TStores, TStoreId, TCommandId>(
				commandQueueMap,
				storeId
			);
			const { instance: updatedInstance, result } = await queueCommand(
				storeDefinitions,
				storeMemoryCache,
				instanceId,
				storeId,
				commandQueues,
				command,
				storeIo,
				socket,
				hooks
			);

			if (!updatedInstance) {
				throw new Error('Command did not complete successfully');
			}

			ack({ success: true, result });
		} catch (error) {
			if (isCommandValidationError(error)) {
				ack({ success: false, message: `CommandValidationError: ${error.message}` });
			} else if (isCommandError(error)) {
				ack({ success: false, message: `CommandError: ${error.message}` });
			} else {
				nufs.dbg.error(error);
				ack({ success: false, message: 'unknown error' });
			}
		}
	});
	socket.on('create', async (payload, ack) => {
		try {
			if (!socket.data.user) {
				throw new Error('Need to be logged in to create a store instance');
			}
			const user = socket.data.user;
			const result = await storeDefinitions[storeId].storage.createNewInstance(user, payload);
			ack(result);
		} catch (error) {
			nufs.dbg.error(error);
			return ack({ success: false, message: 'Creation failed (unknown error)' });
		}
	});
	if (config.enableImpersonation) {
		socket.on('impersonateUser', async (targetUser, ack) => {
			try {
				const prefixedInstanceId = [...socket.rooms].find((room) => room.startsWith('store/'));
				if (!prefixedInstanceId) {
					throw new Error('Socket is not in an active store');
				}

				const instanceId = prefixedInstanceId.replace(/^store\//, '');
				const instance = await storeDefinitions[storeId].storage.retrieveInstanceById(
					instanceId,
					storeId
				);

				const meta = await storeDefinitions[storeId].aggregators.buildMeta(
					instanceId,
					targetUser,
					instance
				);
				socket.data.meta = meta;

				const impersonatedObfuscatedState = storeDefinitions[
					storeId
				].aggregators.buildObfuscatedState({
					targetUser: targetUser,
					state: getState<TStores, TStoreId>(instance),
					meta: meta
				});

				socket.data.user = targetUser;

				ack({
					success: true,
					impersonatedObfuscatedState
				});
			} catch (error) {
				nufs.dbg.error(error);
				ack({
					success: false,
					message: 'Impersonation failed.'
				});
			}
		});
	}
	socket.on('subscribe', async (instanceId, ack) => {
		nufs.dbg.info(`Socket subscribing to store (${String(storeId)}): store/${instanceId}`);
		try {
			if (!socket.data.user) {
				throw new Error('Need to be logged in to view a store');
			}
			const user = socket.data.user;

			const instance = await storeDefinitions[storeId].storage.retrieveInstanceById(
				instanceId,
				storeId
			);

			const meta = await storeDefinitions[storeId].aggregators.buildMeta(
				instanceId,
				user,
				instance
			);
			socket.data.meta = meta;

			// Leave any existing store rooms to maintain a 1:1 socket-to-instance relationship
			const existingRoom = [...socket.rooms].find((r) => r.startsWith('store/'));
			if (existingRoom) {
				socket.leave(existingRoom);
			}

			const room = `store/${instanceId}`;
			socket.join(room);

			const obfuscatedState = storeDefinitions[storeId].aggregators.buildObfuscatedState({
				targetUser: user,
				state: getState<TStores, TStoreId>(instance),
				meta: meta
			});

			ack(obfuscatedState);
		} catch (error) {
			nufs.dbg.error(error);
			ack(false);
		}
	});

	socket.on('disconnect', () => {
		nufs.dbg.info(`Socket disconnected from store (${String(storeId)}): ${socket.id}`);
	});
}
