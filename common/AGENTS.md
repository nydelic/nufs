# Nufs Common Package Conventions

This document outlines the architecture, constraints, and development conventions for `@nufs/common`.

## Architecture Overview

`@nufs/common` serves as the absolute source of truth for the type system bridging the `client-svelte` and `server` packages. 

**Critical Rule:** This package does **not** contain runtime logic. It exists solely to provide TypeScript definitions, shared constants, and the strictly-typed wire-protocol event signatures.

By enforcing the types here, we guarantee that the client can only emit commands the server understands, and the server can only broadcast state shapes the client expects.

---

## The `Stores` Generic Engine Mapping

The entire Nufs framework revolves around a master mapping type: `Stores<T>`. 
Consumer applications will create an interface that extends `Stores`, and pass it through all the generic functions in the framework.

### Core Types You Must Know

When working on the framework, you will constantly see these generics flowing through the system:

- **`TStores`**: The consumer's master map of all their domains (e.g. `Chess`, `Poker`, `ChatRoom`).
- **`TStoreId`**: A union of the keys in `TStores` (e.g. `'chess' | 'poker' | 'chat-room'`).

### Structural Schema of a Store

The engine expects every Store defined in `TStores` to conform to a specific structural layout. If you are adding new features to the engine (like a new metadata field), you must update this layout:

- `state`: The complete, raw server-side state.
- `obfuscated-state`: The state after it has been stripped of sensitive information (e.g., hiding other players' cards). This is what gets sent to clients.
- `command-map`: A map of string IDs to their expected payload (`CommandData`).
- `meta`: Internal metadata required for the engine (like timestamps, executing user).
- `validated-user`: The shape of an authenticated user.
- `create`: The shape of payloads required to initialize a new instance.

---

## Wire Protocol (`socket.ts`)

The framework relies on Socket.IO for real-time synchronization. The types for the wire protocol are defined here to ensure end-to-end type safety.

- **Namespace**: `STORE_NAMESPACE` (value: `'/store'`).

### Client to Server Events (`ClientToServerStoreEvents`)
These are the strictly typed actions a client is allowed to send.
- **`subscribe`**: A client requests to join a specific `instanceId`. The server responds with an ACK containing the initial `ObfuscatedState`.
- **`command`**: A client dispatches a domain action. The payload must exactly match the `CommandData` expected for that specific action.
- **`impersonateUser`**: A debug utility for developers to swap contexts.

### Server to Client Events (`ServerToClientStoreEvents`)
These are the strictly typed events a client listens for.
- **`stateUpdate`**: The server pushes a new `ObfuscatedState` to the client. This happens automatically after a command is successfully processed, mutated, and recorded as a `StateEvent`.

---

## Development Workflow for `common`

1. **No Runtime Logic**: Do not add functional implementation here. It is strictly for type contracts and constants.
2. **Build Before Check**: Because this is a monorepo, if you modify `common/src/*`, you **MUST** run `pnpm build` in the `common` package before the `server` or `client-svelte` packages will recognize your changes.
3. **Generic Constraints**: Always ensure that new types use the `TStores extends Stores<TStores>, TStoreId extends StoreId<TStores>` constraints. This pattern is what allows the Nufs engine to remain domain-agnostic while providing perfect type inference to the consumer.
