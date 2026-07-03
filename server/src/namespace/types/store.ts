import type { Stores, StoreId, Meta, ValidatedUser } from '@nufs/common';
import type {
	ClientToServerStoreEvents,
	StoreInterServerEvents,
	ServerToClientStoreEvents
} from '@nufs/common';
import type { Namespace, Socket } from 'socket.io';

/** The store io server handles creating, searching, subscribing to stores, ... before they start */
export type StoreServer<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = Namespace<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>,
	StoreInterServerEvents,
	{
		user?: ValidatedUser<TStores, TStoreId>;
	}
>;
/** The store io server's server-side socket interface */
export type StoreServerSocket<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = Socket<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>,
	StoreInterServerEvents,
	{
		user?: ValidatedUser<TStores, TStoreId>;
		meta?: Meta<TStores, TStoreId>;
	}
>;
