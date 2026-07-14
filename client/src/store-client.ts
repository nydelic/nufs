import { createNufsClient } from './client';
import {
	type ServerToClientStoreEvents,
	type ClientToServerStoreEvents,
	type StoreId,
	type Stores
} from '@nufs/common';
import type { NufsSocketClient } from './socket-client';

export type NufsStoreClient<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = NufsSocketClient<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>
>;

export type BuildConnnectionQuery = () => Record<string, string> | Promise<Record<string, string>>;

export async function createNufsStoreClient<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	/** The origin of the server to connect to. Example: "http://localhost:3000" */
	serverOrigin: string,
	storeId: TStoreId,
	/** The number of times to retry the connection. */
	retryCount: number,
	/**
	 * Function to build the query parameters for the connection URL. Can be synchronous or asynchronous.
	 * Gets called every time a new connection is made
	 */
	buildConnectionQuery: BuildConnnectionQuery,
	/**
	 * Callback function that gets called when the socket is ready (open). Can be synchronous or asynchronous.
	 * Gets called every time a new connection is made
	 */
	onSocketReady: (client: NufsStoreClient<TStores, TStoreId>) => Promise<void> | void,
	/**
	 * Callback function that gets called when an error occurs.
	 */
	onError?: (err?: Error) => void
): Promise<void> {
	const serverPath = `/${String(storeId)}`;

	await createNufsClient<
		ClientToServerStoreEvents<TStores, TStoreId>,
		ServerToClientStoreEvents<TStores, TStoreId>
	>(serverOrigin, serverPath, retryCount, buildConnectionQuery, onSocketReady, onError);
}
