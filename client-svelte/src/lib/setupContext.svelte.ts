import type { Stores, StoreId, ObfuscatedState } from '@nufs/common';
import {
	createNufsStoreClient,
	type BuildConnnectionQuery,
	type NufsStoreClient,
	nufs
} from '@nufs/client';

if (import.meta.env.DEV) {
	nufs.enableDebug();
}

export class StoreContextContainer<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TMeta
> {
	public storeId: TStoreId;
	private metaState = $state<TMeta | null>(null);
	private socketState = $state<NufsStoreClient<TStores, TStoreId> | null>(null);
	private obfuscatedStateState = $state<ObfuscatedState<TStores, TStoreId> | null>(null);

	private isConnectedState = $state<boolean>(false);

	constructor(storeId: TStoreId) {
		this.storeId = storeId;
	}

	public setStoreMeta(storeMeta: TMeta) {
		if (this.metaState) {
			nufs.debug(`Overwriting store meta for store ${String(this.storeId)}`);
		}
		this.metaState = storeMeta;
	}

	public impersonateUser(newMeta: TMeta) {
		if (!this.metaState) {
			throw new Error('Store meta not initialized');
		}
		this.metaState = newMeta;
	}

	public meta() {
		if (!this.metaState) {
			throw new Error('Store meta not initialized');
		}
		return this.metaState;
	}

	public setSocket(socket: NufsStoreClient<TStores, TStoreId>) {
		if (this.socketState) {
			console.warn(
				`New socket received for store ${String(this.storeId)}. Overwriting existing socket.`
			);
		}
		this.isConnectedState = false;
		this.socketState = socket;
		socket.onOpen(() => {
			nufs.debug(`Socket (re)connected for store ${String(this.storeId)}`);
			this.isConnectedState = true;
		});
	}

	public isConnected(): boolean {
		return this.isConnectedState;
	}

	public socket(): NufsStoreClient<TStores, TStoreId> {
		if (!this.socketState) {
			throw new Error('Store socket not initialized');
		}
		return this.socketState;
	}

	public socketInitialized(): boolean {
		return this.socketState !== null;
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

export function setupContext<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TMeta
>({
	storeCtx,
	storeId,
	initialMeta,
	serverOrigin,
	buildConnectionQuery,
	retryCount = 5,
	onClientReady,
	onReject,
	onSubscribed
}: {
	storeId: TStoreId;
	initialMeta: TMeta;
	storeCtx: StoreContextContainer<TStores, TStoreId, TMeta>;
	serverOrigin: string;
	buildConnectionQuery: BuildConnnectionQuery;
	onClientReady: (
		client: NufsStoreClient<TStores, TStoreId>,
		subscribeHandler: (instanceId: string) => void
	) => void;
	retryCount?: number;
	onReject: () => void;
	onSubscribed: () => void;
}) {
	const subscribeHandler = (instanceId: string) => {
		nufs.debug(`Subscribing to store ${String(storeId)} with instanceId ${instanceId}`);
		if (!storeCtx.isConnected()) {
			throw new Error(
				'Store socket not initialized. Call subscribe after the socket is connected.'
			);
		}
		const storeSocket = storeCtx.socket();
		storeSocket.send('subscribe', instanceId, (receivedState) => {
			if (!receivedState) {
				onReject();
			} else {
				nufs.info('Subscribed to store', instanceId);

				storeCtx.setStoreMeta(initialMeta);
				storeCtx.updateObfuscatedState(receivedState);

				onSubscribed();

				storeSocket.addEventListener('stateUpdate', (newObfuscatedState) => {
					storeCtx.updateObfuscatedState(newObfuscatedState);
				});
			}
		});
	};

	createNufsStoreClient<TStores, TStoreId>(
		serverOrigin,
		storeId,
		retryCount,
		buildConnectionQuery,
		(connectedSocket) => {
			storeCtx.setSocket(connectedSocket);
			onClientReady(connectedSocket, subscribeHandler);
		},
		(err) => {
			nufs.error('Error creating NufsStoreClient:', err);
		}
	);
}
