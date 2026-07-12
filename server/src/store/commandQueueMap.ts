import type { Stores, StoreId, CommandId, CommandResult } from '@nufs/common';
import type fastq from 'fastq';
import type { QueueWorkerTask } from '$server/engine/queue/queueAsyncWorker';
import type { StoreInstance } from '$server/engine/types/store';

/**
 * For each store we maintain a map of per-instance queues. Each instance id gets
 * a `fastq` promise queue to ensure commands for the same instance are processed
 * sequentially.
 */
export type CommandQueueMap<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores> = StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId> = CommandId<TStores, TStoreId>
> = {
	[PStoreId in StoreId<TStores>]?: Map<
		string,
		fastq.queueAsPromised<
			QueueWorkerTask<TStores, PStoreId, TCommandId>,
			{
				instance: StoreInstance<TStores, PStoreId>;
				result: CommandResult<TStores, PStoreId, TCommandId>;
			}
		>
	>;
};

export function getCommandQueueForStore<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	commandQueueMap: CommandQueueMap<TStores, TStoreId, TCommandId>,
	storeId: TStoreId
): Map<
	string,
	fastq.queueAsPromised<
		QueueWorkerTask<TStores, TStoreId, TCommandId>,
		{
			instance: StoreInstance<TStores, TStoreId>;
			result: CommandResult<TStores, TStoreId, TCommandId>;
		}
	>
> {
	if (!commandQueueMap[storeId]) {
		commandQueueMap[storeId] = new Map();
	}
	return commandQueueMap[storeId]!;
}
