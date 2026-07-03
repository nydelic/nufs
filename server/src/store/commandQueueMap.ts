import type { Stores, StoreId } from '@nufs/common';
import type fastq from 'fastq';
import type { QueueWorkerTask } from '$server/engine/queue/queueAsyncWorker';
import type { StoreInstance } from '$server/engine/types/store';

/**
 * For each store we maintain a map of per-instance queues. Each instance id gets
 * a `fastq` promise queue to ensure commands for the same instance are processed
 * sequentially.
 */
export type CommandQueueMap<TStores extends Stores<TStores>> = {
	[PStoreId in StoreId<TStores>]?: Map<
		string,
		fastq.queueAsPromised<QueueWorkerTask<TStores, PStoreId>, StoreInstance<TStores, PStoreId>>
	>;
};

export function getCommandQueueForStore<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	commandQueueMap: CommandQueueMap<TStores>,
	storeId: TStoreId
): Map<
	string,
	fastq.queueAsPromised<QueueWorkerTask<TStores, TStoreId>, StoreInstance<TStores, TStoreId>>
> {
	if (!commandQueueMap[storeId]) {
		commandQueueMap[storeId] = new Map();
	}
	return commandQueueMap[storeId]!;
}
