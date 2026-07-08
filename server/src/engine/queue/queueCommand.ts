import fastq from 'fastq';
import { type QueueWorkerTask, queueAsyncWorker } from './queueAsyncWorker';
import type { Stores, StoreId, Command, CommandId, CommandResult } from '@nufs/common';
import type { StoreInstance } from '../types/store';
import type { StoreMemoryCache } from './storeCache';
import type { StoreDefinitions } from '$server/store/storeDefinitions';
import type { ServerHooks } from '$server/engine/types/hooks';
import type {
	NufsStoreServerNamespace,
	NufsStoreServerSocket
} from '$server/namespace/nufs-socket-server';

/**
 * Enqueue a `Command` for a specific store instance. Internally this
 * creates or reuses a per-store fastq queue and pushes a worker command which
 * executes the command and returns the updated store state.
 *
 * @param instanceId - The unique store instance id
 * @param storeId - Store type identifier
 * @param commandQueues - Map holding per-store fastq queues
 * @param command - The command to enqueue
 * @param storeIo - Socket.IO namespace/server instance for broadcasting
 * @param socket - The originating socket that submitted the command
 * @returns Promise resolving to the new `StoreInstance` state and command result once the command completes
 */
export async function queueCommand<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	storeDefinitions: StoreDefinitions<TStores>,
	storeMemoryCache: StoreMemoryCache<TStores>,
	instanceId: string,
	storeId: TStoreId,
	commandQueues: Map<
		string,
		fastq.queueAsPromised<
			QueueWorkerTask<TStores, TStoreId, TCommandId>,
			{
				instance: StoreInstance<TStores, TStoreId>;
				result: CommandResult<TStores, TStoreId, TCommandId>;
			}
		>
	>,
	command: Command<TStores, TStoreId, TCommandId>,
	storeIo: NufsStoreServerNamespace<TStores, TStoreId>,
	socket: NufsStoreServerSocket<TStores, TStoreId>,
	hooks?: ServerHooks<TStores>
): Promise<{
	instance: StoreInstance<TStores, TStoreId>;
	result: CommandResult<TStores, TStoreId, TCommandId>;
}> {
	const prefixedInstanceId = `store/${instanceId}`;
	let commandQueue = commandQueues.get(prefixedInstanceId);
	if (!commandQueue) {
		commandQueue = fastq.promise(queueAsyncWorker, 1);
		commandQueues.set(prefixedInstanceId, commandQueue);
	}

	const res = await commandQueue.push({
		storeDefinitions,
		storeMemoryCache,
		instanceId,
		storeId,
		command,
		storeIo,
		socket,
		hooks
	}); // await so try-catch applies

	return res;
}
