import { createNufsClient, type NufsClient } from '$client/client';
import {
	type ServerToClientStoreEvents,
	type ClientToServerStoreEvents,
	type StoreId,
	type Stores
} from '@nufs/common';

export type NufsStoreClient<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = NufsClient<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>
>;

export function createNufsStoreClient<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(url: string, storeId: TStoreId): NufsStoreClient<TStores, TStoreId> {
	console.debug(`Creating NufsStoreClient for store ${String(storeId)} at ${url}`);

	const client = createNufsClient<
		ClientToServerStoreEvents<TStores, TStoreId>,
		ServerToClientStoreEvents<TStores, TStoreId>
	>(new WebSocket(`${url}/${String(storeId)}`));

	client.onConnect(() => {
		console.log('Connected to store namespace');
	});

	client.onDisconnect((code, reason) => {
		console.log(`Disconnected from store namespace. Code: ${code}, Reason: ${reason}`);
	});

	client.onError((error) => {
		console.error('Error in store namespace connection:', error);
	});

	return client;
}
