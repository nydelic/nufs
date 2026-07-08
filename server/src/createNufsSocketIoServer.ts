import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

import { initializeSocketNamespace } from './namespace/initializeSocketNamespace';
import type { StoreServer } from './namespace/types/store';
import {
	STORE_NAMESPACE,
	type ClientToServerEvents,
	type InterServerEvents,
	type ServerToClientEvents,
	type SocketData
} from '@nufs/common';
import type { Stores, StoreId } from '@nufs/common';
import type { StoreMemoryCache } from './engine/queue/storeCache';
import type { CommandQueueMap } from './store/commandQueueMap';
import type { StoreDefinitions } from './store/storeDefinitions';
import { store } from './namespace/handlers/store';
import type { ServerHooks } from './engine/types/hooks';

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

export function createNufsSocketIoServer<TStores extends Stores<TStores>>(
	port: number,
	host: string,
	corsOrigins: string[],
	storesConfig: StoresConfig<TStores>
): {
	start: () => void;
	io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
	server: ReturnType<typeof createServer>;
} {
	const app = express();
	const server = createServer(app);

	const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(
		server,
		{
			cors: { origin: corsOrigins }
		}
	);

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
		// STORE NAMESPACE
		const storeIo: StoreServer<TStores, TStoreId> = io.of(`${STORE_NAMESPACE}/${String(storeId)}`);
		const storeValidateToken = storeDefinitions[storeId].auth.validateToken;
		initializeSocketNamespace(
			storeIo,
			(socket) => {
				store(
					storeDefinitions,
					storeMemoryCache,
					commandQueueMap,
					storeId,
					storeIo,
					socket,
					storeConfig,
					hooks
				);
			},
			storeValidateToken
		);
	}

	const commandQueueMap: CommandQueueMap<TStores> = {};
	const storeMemoryCache: StoreMemoryCache<TStores> = {};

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

	return {
		start: () => {
			// start server
			server.listen(port, host, () => {
				process.stdout.write(`NUFS server running on ${host}:${port}\n`);
			});
		},
		io,
		server
	};
}
