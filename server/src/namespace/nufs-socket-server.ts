import type { Stores, StoreId, Meta, ValidatedUser } from '@nufs/common';
import type { ClientToServerStoreEvents, ServerToClientStoreEvents } from '@nufs/common';
import type { NufsNamespace } from '../socket/namespace';
import type { NufsSocket } from '../socket/socket';

/** The store ws server handles creating, searching, subscribing to stores, ... before they start */
export type NufsStoreServerNamespace<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = NufsNamespace<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>,
	{
		meta: Meta<TStores, TStoreId>;
		user: ValidatedUser<TStores, TStoreId>;
	}
>;

/** The store ws server's server-side socket interface */
export type NufsStoreServerSocket<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = NufsSocket<
	ClientToServerStoreEvents<TStores, TStoreId>,
	ServerToClientStoreEvents<TStores, TStoreId>,
	{
		meta: Meta<TStores, TStoreId>;
		user: ValidatedUser<TStores, TStoreId>;
	}
> & {
	data: {
		user?: ValidatedUser<TStores, TStoreId>;
		meta?: Meta<TStores, TStoreId>;
	};
};
