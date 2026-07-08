import { WebSocketServer } from 'ws';
import { STORE_NAMESPACE } from '@nufs/common';
import type { Stores, StoreId } from '@nufs/common';
import type { StoreMemoryCache } from './engine/queue/storeCache';
import type { CommandQueueMap } from './store/commandQueueMap';
import type { StoreDefinitions } from './store/storeDefinitions';
import { registerStoreSocketHandlers } from './namespace/handlers/registerStoreSocketHandlers';
import type { ServerHooks } from './engine/types/hooks';
import { createNufsNamespace } from './socket/namespace';
import type { NufsStoreServerNamespace } from './namespace/nufs-socket-server';

function typedObjectKeys<T extends object>(obj: T): (keyof T)[] {
	return Object.keys(obj) as (keyof T)[];
}

export type StoreConfig = {
	/** Whether to enable impersonation for this store. This does NOT have an authentication layer, for dev purposes only! */
	enableImpersonation?: boolean;
};

export type StoresConfig<TStores extends Stores<TStores>> = {
	controlMap: StoreDefinitions<TStores>;
	hooks?: ServerHooks<TStores>;
	config: {
		[PStoreId in StoreId<TStores>]: StoreConfig;
	};
};

export function createNufsWsServer<TStores extends Stores<TStores>>(
	wss: WebSocketServer,
	storesConfig: StoresConfig<TStores>
): void {
	const storeNamespaces = new Map<string, NufsStoreServerNamespace<TStores, StoreId<TStores>>>();
	const commandQueueMap: CommandQueueMap<TStores> = {};
	const storeMemoryCache: StoreMemoryCache<TStores> = {};

	// MAIN SERVER
	function createStoreNamespaces<
		TStores extends Stores<TStores>,
		TStoreId extends StoreId<TStores>
	>(
		storeDefinitions: StoreDefinitions<TStores>,
		storeMemoryCache: StoreMemoryCache<TStores>,
		commandQueueMap: CommandQueueMap<TStores>,
		storeId: TStoreId,
		storeConfig: StoreConfig,
		hooks?: ServerHooks<TStores>
	) {
		const storeIo: NufsStoreServerNamespace<TStores, TStoreId> = createNufsNamespace();
		const path = `${STORE_NAMESPACE}/${String(storeId)}`;
		storeNamespaces.set(path, storeIo);

		// TODO: auth layer
		const storeValidateToken = storeDefinitions[storeId].auth.validateToken;
		// io.use(async (socket, next) => {
		// 	try {
		// 		const token = socket.handshake.auth.token;

		// 		if (typeof token !== 'string') {
		// 			return next(new Error('Unauthorized (no token provided)'));
		// 		}

		// 		const isLoggedIn = await validateToken(token);

		// 		if (!isLoggedIn) {
		// 			return next(new Error('Unauthorized'));
		// 		}
		// 		socket.data.user = isLoggedIn;

		// 		next();
		// 	} catch (error) {
		// 		console.error('Socket authentication failed', error);
		// 		next(new Error('Authentication error'));
		// 	}
		// });

		storeIo.on('connection', (socket) => {
			registerStoreSocketHandlers(
				storeDefinitions,
				storeMemoryCache,
				commandQueueMap,
				storeId,
				storeIo,
				socket,
				storeConfig,
				hooks
			);
		});
	}

	const availableStores = typedObjectKeys(storesConfig.controlMap);
	for (const storeId of availableStores) {
		process.stdout.write(`Creating store namespaces for store: ${String(storeId)}\n`);
		createStoreNamespaces<TStores, typeof storeId>(
			storesConfig.controlMap,
			storeMemoryCache,
			commandQueueMap,
			storeId,
			storesConfig.config[storeId],
			storesConfig.hooks
		);
	}

	wss.on('connection', (ws, request) => {
		const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
		const pathname = url.pathname;

		const namespace = storeNamespaces.get(pathname);
		if (namespace) {
			namespace.handleConnection(ws, request);
		} else {
			ws.close(1008, 'Invalid namespace');
		}
	});
}
