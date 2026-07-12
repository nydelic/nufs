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
			throw new Error('Store socket already initialized');
		}
		this.socketState = socket;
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

export async function setupContext<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TMeta
>({
	storeCtx,
	storeId,
	initialMeta,
	serverOrigin,
	buildConnectionQuery,
	onReject,
	onSubscribed
}: {
	storeId: TStoreId;
	initialMeta: TMeta;
	storeCtx: StoreContextContainer<TStores, TStoreId, TMeta>;
	serverOrigin: string;
	buildConnectionQuery: BuildConnnectionQuery;
	onReject: () => void;
	onSubscribed: () => void;
}): Promise<{
	subscribe: (instanceId: string) => void;
}> {
	const connectedSocket = await createNufsStoreClient<TStores, TStoreId>(
		serverOrigin,
		storeId,
		buildConnectionQuery,
		onReject
	);
	storeCtx.setSocket(connectedSocket);

	const storeSocket = storeCtx.socket();

	const subscribeHandler = (instanceId: string) => {
		nufs.debug(`Subscribing to store ${String(storeId)} with instanceId ${instanceId}`);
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
	return {
		subscribe: subscribeHandler
	};
}
