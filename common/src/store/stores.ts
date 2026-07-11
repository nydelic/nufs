type Objectish = AnyObject | AnyArray | AnyMap | AnySet;
type AnyObject = {
	[key: string]: any;
};
type AnyArray = Array<any>;
type AnySet = Set<any>;
type AnyMap = Map<any, any>;

/**
 * Stores is a generic type that validates the shape to be a map of store types.
 * Each store type is represented by a key in the map, and the value is an object that contains:
 * - `state`: The concrete state shape.
 * - `obfuscated-state`: The concrete obfuscated state shape (per-player view).
 * - `command-map`: A map of command ids to their corresponding data shapes.
 * - `meta`: Runtime metadata.
 * - `validated-user`: Per-socket validated user data shape.
 * - `create`: Create payload and result shapes.
 *
 * @template TStoreMap - The generic type parameter that represents the shape of the stores.
 */
export type Stores<TStoreMap extends Record<string, any>> = {
	[KStoreMap in keyof TStoreMap]: {
		state: Objectish;
		'obfuscated-state': Objectish;
		meta: Objectish;
		'validated-user': {
			id: string | number | symbol;
		};
		create: {
			payload: Objectish;
			result: Objectish;
		};
		'command-map': KStoreMap extends keyof TStoreMap
			? 'command-map' extends keyof TStoreMap[KStoreMap]
				? {
						[SubK in keyof TStoreMap[KStoreMap]['command-map']]: {
							data: unknown;
							result?: unknown;
						};
					}
				: Record<string, { data: unknown; result?: unknown }>
			: unknown;
	};
};

/**
 * Represents the initial state of a store instance, including its type and initial state.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type InitialStoreInstance<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	type: TStoreId;
	initial: State<TStores, TStoreId>;
	events: [];
};

/**
 * The create payload type for a given store type.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type CreateStatePayload<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['create']['payload'];

/**
 * The create result type for a given store type.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type CreateStateResult<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['create']['result'];

/**
 * ValidateStores is a utility type that ensures the provided type extends Stores.
 * It is used to validate that the shape of the stores conforms to the expected structure.
 *
 * @template T - The generic type parameter that represents the shape of the stores.
 */
export type ValidateStores<T extends Stores<T>> = T;

/**
 * The concrete store type identifier union.
 *
 * Use this as the primary generic parameter when referring to store-specific
 * shapes via the helper types below.
 *
 * @template TStores - The stores map type.
 */
export type StoreId<TStores extends Stores<TStores>> = keyof TStores;

// STORE TYPE PROPERTIES
/**
 * Get the concrete `state` type for the provided `TStoreId`.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id to resolve the state for.
 */
export type State<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['state'];

/**
 * Get the concrete `obfuscated-state` type for the provided `TStoreId`.
 * The obfuscated state is a per-player view that may hide private information.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type ObfuscatedState<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['obfuscated-state'];

/**
 * Get the concrete `meta` type for the provided `TStoreId`.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type Meta<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['meta'];

/**
 * Internal type that resolves the `command-map` for a given store type.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
type CommandMap<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['command-map'];

/**
 * Get the `validated-user` shape associated with the store type. `validated-user` contains
 * per-socket data that is stored on the server for each connected user.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type ValidatedUser<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = TStores[TStoreId]['validated-user'];

// STORE TYPE PROPERTIES END

// COMMAND TYPES
/**
 * Utility: ensure the resolved key is a `string` literal (or `never`).
 * Left intentionally tiny — used to constrain command id unions to string.
 */
type ExtendsOrNever<T, E> = T extends E ? T : never;

/**
 * The string union of command ids available for the given store type.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 */
export type CommandId<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = ExtendsOrNever<keyof CommandMap<TStores, TStoreId>, string>;

/**
 * Concrete command payload used by clients to request server-side work.
 *
 * - `id` is the command identifier for the store type
 * - `data` is the command-specific payload shape declared in the store's command map
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 * @template TCommandId - The command id.
 */
export type Command<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends keyof CommandMap<TStores, TStoreId> = CommandId<TStores, TStoreId>
> = TCommandId extends any
	? {
			id: TCommandId;
			data: CommandMap<TStores, TStoreId>[TCommandId] extends {
				data: infer TData;
			}
				? TData
				: never;
		}
	: never;

/**
 * Resolve a command's `data` shape for the given store and command id.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 * @template TCommandId - The command id.
 */
export type CommandData<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = CommandMap<TStores, TStoreId>[TCommandId] extends { data: infer TData } ? TData : never;

/**
 * Resolve a command's `result` shape for the given store and command id.
 *
 * @template TStores - The stores map type.
 * @template TStoreId - The store type id.
 * @template TCommandId - The command id.
 */
export type CommandResult<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
> = CommandMap<TStores, TStoreId>[TCommandId] extends { result: infer TResult } ? TResult : void;

// COMMAND TYPES END

// // ALL COMMAND TYPES
// export type AnyCommandMap<TStores extends Stores<TStores>> = TStores[keyof TStores]['command-map'];
// export type AnyCommand<TStores extends Stores<TStores>> = {
//  [PStoreId in StoreId<TStores>]: {
//      [PCommandId in CommandId<TStores, PStoreId>]: Command<TStores, PStoreId, PCommandId>;
//  }[CommandId<TStores, PStoreId>];
// }[StoreId<TStores>];
// export type AnyCommandId<TStores extends Stores<TStores>> = {
//  [PStoreId in StoreId<TStores>]: CommandId<TStores, PStoreId>;
// }[StoreId<TStores>];
// export type AnyCommandData<TStores extends Stores<TStores>> = {
//  [PStoreId in StoreId<TStores>]: {
//      [PCommandId in CommandId<TStores, PStoreId>]: CommandData<TStores, PStoreId, PCommandId>;
//  }[CommandId<TStores, PStoreId>];
// }[StoreId<TStores>];
