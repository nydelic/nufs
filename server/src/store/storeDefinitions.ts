import type { CommandHandlerMap } from '$server/engine/command/assignCommandHandler';
import type {
	Stores,
	StoreId,
	ObfuscatedState,
	CreateStatePayload,
	CreateStateResult,
	Meta,
	State,
	ValidatedUser
} from '@nufs/common';
import type { StoreInstance } from '$server/engine/types/store';
import type { UrlWithParsedQuery } from 'url';

/**
 * Persist the store instance update into db.
 */
export type PersistStoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = (
	instanceId: string,
	instance: StoreInstance<TStores, TStoreId>,
	latestState: State<TStores, TStoreId>
) => Promise<void>;

/**
 * Load a `StoreInstance` from db by id. Throws if the store instance does not exist.
 *
 * @param id - Store instance id/key to load from db
 * @param storeId - Type of the store to load
 */
export type RetrieveStoreInstanceById<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = (id: string, storeId: TStoreId) => Promise<StoreInstance<TStores, TStoreId>>;

/**
 * CreateHandler is a function type that handles the creation of a new store instance.
 *
 * @template TStores - The generic type parameter that represents the shape of the stores.
 * @template TStoreId - The specific store identifier within the stores.
 */
export type CreateNewStoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = (
	user: ValidatedUser<TStores, TStoreId>,
	payload: CreateStatePayload<TStores, TStoreId>
) => Promise<
	| { success: true; result: CreateStateResult<TStores, TStoreId> }
	| { success: false; message: string }
>;

/**
 * Function that maps a full `State` to an obfuscated view for a
 * specific player. Used to avoid leaking hidden information to opponents.
 */
export type ObfuscatedStateMapper<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = (args: {
	targetUser: ValidatedUser<TStores, TStoreId>;
	state: State<TStores, TStoreId>;
	meta: Meta<TStores, TStoreId>;
}) => ObfuscatedState<TStores, TStoreId>;

/**
 * MetaBuilder is a function type that builds the metadata for a specific store instance.
 *
 * @template TStores - The generic type parameter that represents the shape of the stores.
 * @template TStoreId - The specific store identifier within the stores.
 */
export type MetaBuilder<TStores extends Stores<TStores>, TStoreId extends StoreId<TStores>> = (
	instanceId: string,
	user: ValidatedUser<TStores, TStoreId>,
	instance: StoreInstance<TStores, TStoreId>
) => Promise<Meta<TStores, TStoreId>>;

/**
 * ValidateConnection is a function type that validates a socket connection and returns the corresponding validated user.
 *
 * @template TStores - The generic type parameter that represents the shape of the stores.
 * @template TStoreId - The specific store identifier within the stores.
 */
export type ValidateConnection<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = (
	socketId: string,
	parsedUrl: UrlWithParsedQuery
) => Promise<ValidatedUser<TStores, TStoreId> | false>;

export type StoreDefinitions<TStores extends Stores<TStores>> = {
	[PStoreId in StoreId<TStores>]: {
		/**
		 * Registry of handler maps for each supported store.
		 *
		 * The engine looks up `handlers[storeId]` to obtain the
		 * `CommandHandlerMap` for the active store. Each handler map provides
		 * command -> handler tuples used to process queued commands.
		 */
		handlers: CommandHandlerMap<TStores, PStoreId>;
		/**
		 * Registry for storage related functionality for each supported store.
		 */
		storage: {
			createNewInstance: CreateNewStoreInstance<TStores, PStoreId>;
			persistStoreInstance: PersistStoreInstance<TStores, PStoreId>;
			retrieveInstanceById: RetrieveStoreInstanceById<TStores, PStoreId>;
		};
		/**
		 * Registry for aggregators related functionality for each supported store.
		 */
		aggregators: {
			buildObfuscatedState: ObfuscatedStateMapper<TStores, PStoreId>;
			buildMeta: MetaBuilder<TStores, PStoreId>;
		};

		/**
		 * Registry for auth related functionality for each supported store.
		 */
		auth: {
			validateConnection: ValidateConnection<TStores, PStoreId>;
		};
	};
};
