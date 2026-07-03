import type { Stores, StoreId } from '@nufs/common';
import type { StoreInstance } from '../types/store';
import type { StoreDefinitions } from '$server/store/storeDefinitions';

/**
 * In-memory per-store cache used to avoid repeated DB reads while processing
 * commands. Disabled in `development` to simplify iterative local work.
 */
export type StoreMemoryCache<TStores extends Stores<TStores>> = {
	[PStoreId in StoreId<TStores>]?: {
		storeMemoryCache: Map<string, StoreInstance<TStores, PStoreId>>;
	};
};

export function cacheStoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	storeMemoryCache: StoreMemoryCache<TStores>,
	storeId: TStoreId,
	instanceId: string,
	instance: StoreInstance<TStores, TStoreId>
): void {
	// for local development we disable the cache
	if (process.env.NODE_ENV !== 'development') {
		if (!storeMemoryCache[storeId]) {
			storeMemoryCache[storeId] = { storeMemoryCache: new Map() };
		}
		storeMemoryCache[storeId].storeMemoryCache.set(instanceId, structuredClone(instance));
	}
}

// TODO: consider exposing a `destroyStoreInstance` to clear cache and queues.
/**
 * Internal helper to fetch a store instance either from in-memory cache or from DB.
 * If not present in cache the instance is loaded and cached for subsequent
 * operations.
 */
export async function getActiveStoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	storeDefinitions: StoreDefinitions<TStores>,
	storeMemoryCache: StoreMemoryCache<TStores>,
	storeId: TStoreId,
	instanceId: string
): Promise<StoreInstance<TStores, TStoreId>> {
	let instance = storeMemoryCache[storeId]?.storeMemoryCache.get(instanceId);
	if (!instance) {
		instance = await storeDefinitions[storeId].storage.retrieveInstanceById(instanceId, storeId);
		cacheStoreInstance<TStores, TStoreId>(storeMemoryCache, storeId, instanceId, instance);
	}

	return instance;
}
