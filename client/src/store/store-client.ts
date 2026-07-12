import { nufs } from '../log';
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

export type BuildConnnectionQuery = () => Record<string, string> | Promise<Record<string, string>>;

export async function createNufsStoreClient<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	serverOrigin: string,
	storeId: TStoreId,
	buildConnectionQuery: BuildConnnectionQuery,
	onError?: (err?: Error) => void
): Promise<NufsStoreClient<TStores, TStoreId>> {
	const wsUrl = new URL(`/${String(storeId)}`, serverOrigin);
	nufs.info(`Creating NufsStoreClient to connect to ${wsUrl.toString()}`);

	try {
		const queryParams = new URLSearchParams(await buildConnectionQuery());
		wsUrl.search = queryParams.toString();
	} catch (error) {
		nufs.error('Error building connection query:', error);
		onError?.(
			error instanceof Error ? error : new Error('unknown error building connection query')
		);
	}

	const client = createNufsClient<
		ClientToServerStoreEvents<TStores, TStoreId>,
		ServerToClientStoreEvents<TStores, TStoreId>
	>(new WebSocket(wsUrl.toString()));

	client.onClose((code, reason) => {
		nufs.debug(`Disconnected from store namespace. Code: ${code}, Reason: ${reason}`);
	});

	client.onError((error) => {
		nufs.error('Error in store namespace connection:', error);
		onError?.(error instanceof Error ? error : new Error('unknown error in store namespace'));
	});

	await new Promise<void>((resolve) => {
		client.onOpen(() => {
			nufs.info(`Connection opened to store namespace ${String(storeId)} at ${wsUrl.toString()}`);
			resolve();
		});
	});
	return client;
}
