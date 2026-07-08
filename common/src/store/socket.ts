import type {
	Stores,
	StoreId,
	ObfuscatedState,
	CreateStatePayload,
	CreateStateResult,
	Command,
	CommandId,
	CommandResult,
	ValidatedUser
} from './stores';

/**
 * Shared Socket.IO event contracts used by both server and client.
 *
 * This file defines two namespaces: `STORE_NAMESPACE` and `STORE_ROOM_NAMESPACE`.
 * Each exposes the client->server and server->client event signatures so the
 * frontend and backend can agree on message shapes with compile-time safety.
 */

// BASE SERVER TYPES
/**
 * Base event interfaces provided for optional extension. The engine uses
 * specific namespaced event shapes defined below; these base interfaces are
 * left empty but documented so tooling and other namespaces can extend them.
 */
/** Events emitted from server to client (base placeholder). */
export interface ServerToClientEvents {}
/** Events emitted from client to server (base placeholder). */
export interface ClientToServerEvents {}
/** Events used between server nodes for simple health checks. */
export interface InterServerEvents {
	/** Heartbeat/ping used by inter-server messaging. */
	ping: () => void;
}
/** Generic socket data bag (base placeholder). */
export interface SocketData {}

// STORE NAMESPACE
/** Socket namespace for live store events. */
export const STORE_NAMESPACE = '/store';

/**
 * Server -> Client events for the `STORE_NAMESPACE`.
 *
 * @template TStoreId - Store type id used to resolve the obfuscated state shape.
 */
export type ServerToClientStoreEvents<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	/**
	 * The main live update stream. Emits an obfuscated state tailored to the
	 * receiving player.
	 *
	 * @param obfuscatedState - Per-player view of the state
	 */
	stateUpdate(obfuscatedState: ObfuscatedState<TStores, TStoreId>): void;
};

/**
 * Client -> Server events for the `STORE_NAMESPACE`.
 *
 * @template TStoreId - Store type id.
 */
export type ClientToServerStoreEvents<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	/**
	 * Request to subscribe to a store instance. The `ack` receives `false` on failure, otherwise
	 * the current obfuscated state for the subscribing player.
	 *
	 * @param instanceId - The store instance identifier to subscribe to
	 * @param ack - Acknowledgement callback receiving `false | ObfuscatedState`
	 */
	subscribe(
		instanceId: string,
		ack: (currentState: false | ObfuscatedState<TStores, TStoreId>) => void
	): void;

	/**
	 * Submit a command. The server will validate and enqueue the
	 * command. The `ack` returns either success or failure with a message.
	 *
	 * @param command - The command to execute
	 * @param ack - Acknowledgement callback with result
	 */
	command<TCommandId extends CommandId<TStores, TStoreId>>(
		command: Command<TStores, TStoreId, TCommandId>,
		ack: (
			ackResult:
				| { success: true; result: CommandResult<TStores, TStoreId, TCommandId> }
				| { success: false; message: string }
		) => void
	): void;

	/**
	 * Create a new instance.
	 */
	create(
		payload: CreateStatePayload<TStores, TStoreId>,
		ack: (
			result:
				| { success: true; result: CreateStateResult<TStores, TStoreId> }
				| { success: false; message: string }
		) => void
	): void;

	/**
	 * Development-only helper to impersonate another user in the current
	 * socket session.
	 */
	impersonateUser(
		user: ValidatedUser<TStores, TStoreId>,
		ack: (
			result:
				| {
						success: true;
						impersonatedObfuscatedState: ObfuscatedState<TStores, TStoreId>;
				  }
				| { success: false; message: string }
		) => void
	): void;
};

/** Inter-server events for the store namespace. */
export interface StoreInterServerEvents {
	ping: () => void;
}
