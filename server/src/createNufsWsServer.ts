import { WebSocketServer, WebSocket } from 'ws';
import type { Stores, StoreId } from '@nufs/common';
import type { StoreMemoryCache } from './engine/queue/storeCache';
import type { CommandQueueMap } from './store/commandQueueMap';
import type { StoreDefinitions } from './store/storeDefinitions';
import { registerStoreSocketHandlers } from './namespace/handlers/registerStoreSocketHandlers';
import type { ServerHooks } from './engine/types/hooks';
import { createNufsNamespace, type NufsWsMessageControl } from './socket/namespace';
import type { NufsStoreServerNamespace, NufsStoreSocketData } from './namespace/nufs-socket-server';
import type { SocketConnectionHandler } from './socket/socket';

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

type StoreNamespaceRecords<TStores extends Stores<TStores>> = {
	[KStoreId in StoreId<TStores>]?: NufsStoreServerNamespace<TStores, KStoreId>;
};
function createStoreNamespaces<TStores extends Stores<TStores>, TStoreId extends StoreId<TStores>>(
	storeNamespaces: StoreNamespaceRecords<TStores>,
	storeDefinitions: StoreDefinitions<TStores>,
	storeMemoryCache: StoreMemoryCache<TStores>,
	commandQueueMap: CommandQueueMap<TStores>,
	storeId: TStoreId,
	storeConfig: StoreConfig,
	hooks?: ServerHooks<TStores>
) {
	const onSocketConnect: SocketConnectionHandler<NufsStoreSocketData<TStores, TStoreId>> = async (
		socketId,
		parsedUrl
	) => {
		const validatedUser = await storeDefinitions[storeId].auth.validateConnection(
			socketId,
			parsedUrl
		);
		if (!validatedUser) {
			throw new Error('Unauthorized');
		}
		return { user: validatedUser };
	};
	const storeIo: NufsStoreServerNamespace<TStores, TStoreId> = createNufsNamespace(onSocketConnect);

	storeNamespaces[storeId] = storeIo;

	storeIo.onconnect(async (socket) => {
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

export function createNufsWsServer<TStores extends Stores<TStores>>(
	wss: WebSocketServer,
	storesConfig: StoresConfig<TStores>
): void {
	const storeNamespaces: StoreNamespaceRecords<TStores> = {};
	const commandQueueMap: CommandQueueMap<TStores> = {};
	const storeMemoryCache: StoreMemoryCache<TStores> = {};

	const availableStores = typedObjectKeys(storesConfig.controlMap);
	for (const storeId of availableStores) {
		nufs.info(`Creating store namespaces for store: ${String(storeId)}`);
		createStoreNamespaces(
			storeNamespaces,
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
		// remove first character - a slash
		const pathname = url.pathname.substring(1);
		nufs.dbg.info(`Incoming connection to store namespace: ${pathname}`);

		const namespace = storeNamespaces[pathname as StoreId<TStores>];
		if (namespace) {
			let nsReadyToProcessMessages:
				| false
				| ((message: WebSocket.RawData, isBinary: boolean) => void) = false;
			let bufferedMessages: Array<{ message: WebSocket.RawData; isBinary: boolean }> = [];
			const messageControl: NufsWsMessageControl = {
				ws: ws,
				startProcessingMessages: (
					handleWSMessage: (message: WebSocket.RawData, isBinary: boolean) => void
				) => {
					nufs.dbg.info(
						`Starting to process ${bufferedMessages.length} buffered messages for namespace ${pathname}`
					);
					for (const { message, isBinary } of bufferedMessages) {
						handleWSMessage(message, isBinary);
					}
					nsReadyToProcessMessages = handleWSMessage;
					bufferedMessages = [];
				}
			};
			// ws on 'message' should be called this early NOT asynchronously
			function handleMessages(message: WebSocket.RawData, isBinary: boolean) {
				if (!nsReadyToProcessMessages) {
					nufs.dbg.info(`Buffering message for namespace ${pathname}`);
					bufferedMessages.push({ message, isBinary });
				} else {
					nsReadyToProcessMessages(message, isBinary);
				}
			}
			ws.on('message', handleMessages);
			namespace
				.handleConnection(messageControl, request)
				.then()
				.catch((err) => {
					nufs.dbg.error(`Error setting up connection for namespace ${pathname}:`, err);
					ws.close(1011, 'Internal server error');
				});
		} else {
			ws.close(1008, 'Invalid namespace');
		}
	});

	wss.on('listening', () => {
		const addressInfo = wss.address();

		let wsUrl = '';
		if (addressInfo === null) {
			nufs.error('WebSocket server address is null inside listening event');
			return;
		}

		if (typeof addressInfo === 'string') {
			// Listening on a Unix domain socket / named pipe
			wsUrl = `ws+unix://${addressInfo}`;
		}

		if (typeof addressInfo === 'object' && addressInfo !== null) {
			// Listening on a standard TCP/IP port
			let host = addressInfo.address;

			// Format IPv6 addresses properly for URLs
			if (addressInfo.family === 'IPv6') {
				host = `[${host}]`;
			}

			wsUrl = `ws://${host}:${addressInfo.port}`;
		}

		nufs.info(`🚀 WebSocket server is up and running at ${wsUrl}`);
	});
}
