import {
	STORE_NAMESPACE,
	type Stores,
	type StoreId,
	type ClientToServerStoreEvents,
	type ServerToClientStoreEvents
} from '@nufs/common';
import { type Socket, io } from 'socket.io-client';

/** The store io server's client-side socket interface */
export type StoreClientSocket<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = Socket<
	ServerToClientStoreEvents<TStores, TStoreId>,
	ClientToServerStoreEvents<TStores, TStoreId>
>;

export function createStoreSocket<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	socketUrl: string,
	storeId: TStoreId,
	authToken: string | (() => string),
	onError: (err: Error) => void,
	onDisconnect: (reason: string) => void
): StoreClientSocket<TStores, TStoreId> {
	const storeSocket: StoreClientSocket<TStores, TStoreId> = io(
		`${socketUrl}${STORE_NAMESPACE}/${String(storeId)}`,
		{
			reconnection: true,
			reconnectionAttempts: 5,
			auth:
				typeof authToken === 'string'
					? { token: authToken }
					: (cb) => {
							const token = authToken();
							cb({ token });
						}
		}
	);
	storeSocket.on('connect_error', (err) => {
		console.error('Store socket connection error:', err.message);
		onError(err);
	});
	storeSocket.on('disconnect', (reason) => {
		console.warn('Store socket disconnected:', reason);
		onDisconnect(reason);
	});
	return storeSocket;
}
