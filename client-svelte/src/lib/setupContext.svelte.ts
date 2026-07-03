import type { StoreClientSocket } from '$lib/client';
import { createStoreSocket } from '$lib/client';
import type { Stores, StoreId, ObfuscatedState } from '@nufs/common';

export type StoreMeta = {
	userId: string;
	instanceId: string;
};

export class StoreContextContainer<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> {
	public storeId: TStoreId;
	private metaState = $state<StoreMeta | null>(null);
	private socketState = $state<StoreClientSocket<TStores, TStoreId> | null>(null);
	private obfuscatedStateState = $state<ObfuscatedState<TStores, TStoreId> | null>(null);

	constructor(storeId: TStoreId) {
		this.storeId = storeId;
	}

	public setStoreMeta(storeMeta: StoreMeta) {
		if (this.metaState) {
			throw new Error('Store meta already initialized');
		}
		this.metaState = storeMeta;
	}

	public impersonateUser(newUserId: string) {
		if (!this.metaState) {
			throw new Error('Store meta not initialized');
		}
		this.metaState.userId = newUserId;
	}

	public meta() {
		if (!this.metaState) {
			throw new Error('Store meta not initialized');
		}
		return this.metaState;
	}

	public setSocket(socket: StoreClientSocket<TStores, TStoreId>) {
		if (this.socketState) {
			throw new Error('Store socket already initialized');
		}
		this.socketState = socket;
	}
	public socket(): StoreClientSocket<TStores, TStoreId> {
		if (!this.socketState) {
			throw new Error('Store socket not initialized');
		}
		return this.socketState;
	}

	public updateObfuscatedState(obfuscatedState: ObfuscatedState<TStores, TStoreId>) {
		this.obfuscatedStateState = obfuscatedState;
	}
	public obfuscatedState(): ObfuscatedState<TStores, TStoreId> {
		if (!this.obfuscatedStateState) {
			throw new Error('Obfuscated state not initialized');
		}
		return this.obfuscatedStateState;
	}
}

export function setupSocket<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	socketUrl: string,
	storeId: TStoreId,
	authToken: string,
	storeCtx: StoreContextContainer<TStores, TStoreId>
) {
	console.debug(`Setting up store socket for store type ${String(storeId)}`);
	const storeSocket = createStoreSocket<TStores, TStoreId>(socketUrl, storeId, authToken);
	storeCtx.setSocket(storeSocket);
}

export function setupStore<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	storeId: TStoreId,
	userId: string,
	instanceId: string,
	storeCtx: StoreContextContainer<TStores, TStoreId>,
	onConnect: () => void
) {
	if (!storeCtx.socket()) {
		throw new Error('Store socket not initialized');
	}
	console.debug(
		`Setting up store socket for instance ${instanceId} (${String(storeId)}) and user ${userId}`
	);

	const storeSocket = storeCtx.socket();

	storeSocket.on('connect', () => {
		console.debug('(Re)Connected to store server');
	});

	const subscribe = () => {
		console.debug('Subscribing to store...');
		storeSocket.timeout(5000).emit('subscribe', instanceId, (err, receivedState) => {
			if (err) {
				console.error({ err });
				alert('Could not subscribe to store');
				return;
			}
			if (!receivedState) {
				alert('Could not subscribe to store (unknown error)');
			} else {
				console.info('Subscribed to store', instanceId);

				storeCtx.setStoreMeta({ userId, instanceId });
				storeCtx.updateObfuscatedState(receivedState);

				onConnect();

				storeSocket.on('stateUpdate', (newObfuscatedState) => {
					storeCtx.updateObfuscatedState(newObfuscatedState);
				});
			}
		});
	};
	// Logic: If already connected, subscribe. Otherwise, wait for 'connect' event.
	if (storeSocket.connected) {
		subscribe();
	} else {
		console.debug('Waiting for store socket to connect...');
		storeSocket.once('connect', subscribe);
	}

	storeSocket.on('connect_error', (err) => {
		console.error({ err });
		alert('Could not connect to store');
	});
}
