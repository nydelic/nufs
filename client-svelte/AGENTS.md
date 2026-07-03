# Nufs Client-Svelte Package Conventions

This document outlines the architecture and conventions for `@nufs/client-svelte`.

## Architecture Overview

This package provides a Svelte 5 (`$state`) reactive wrapper around the `socket.io-client`. It allows consumers to effortlessly connect their frontend applications to a Nufs backend. The client automatically maintains a real-time reactive binding to the server's `ObfuscatedState`.

### Core Components

- **`StoreContextContainer`** (`setupContext.svelte.ts`): The heart of the client wrapper. A reactive class that holds:
  - `metaState`: The `userId` and `instanceId` identifying the current session.
  - `socketState`: The typed Socket.IO client instance.
  - `obfuscatedStateState`: The reactive data payload pushed from the server.
- **`setupStore`**: The initialization function. It joins the socket namespace, subscribes to the specific instance room, handles reconnection logic, and attaches listeners for `stateUpdate` events.
- **`createStoreSocket`** (`client.ts`): Instantiates the raw `socket.io-client` against the `STORE_NAMESPACE`, configuring automatic reconnections and auth tokens.

---

## Data Flow: Client to Server

When a user interacts with the UI (e.g., clicks a button):
1. The UI component calls a function that accesses the `StoreContextContainer`.
2. It retrieves the socket via `ctx.socket()`.
3. It emits a `command` event to the server, passing the command data.
4. (The server processes the command, queues it, and mutates state).
5. The server emits a `stateUpdate` event back to the client.
6. The socket listener inside `setupStore` receives the `stateUpdate` and calls `ctx.updateObfuscatedState(newState)`.
7. Because `obfuscatedStateState` uses Svelte 5's `$state` rune, the UI automatically triggers a re-render.

---

## Svelte 5 Runes

We strictly use Svelte 5's `$state` rune for reactive properties inside `StoreContextContainer`. 
**Do NOT use legacy Svelte 4 stores** (`writable`, `readable`, `derived`) when making modifications to this package.

```typescript
// ✅ CORRECT (Svelte 5)
private obfuscatedStateState = $state<ObfuscatedState<TStores, TStoreId> | null>(null);

// ❌ INCORRECT (Svelte 4)
private obfuscatedState = writable<ObfuscatedState<TStores, TStoreId> | null>(null);
```

---

## Rules for Agents Modifying `client-svelte`

1. **Strict Type Safety**: The socket client (`StoreClientSocket`) is heavily typed using generics (`TStores`, `TStoreId`) against the events defined in `@nufs/common`. Never bypass these generic constraints with `any` or `@ts-ignore`.
2. **Reactivity guarantees**: Ensure that any new data pushed from the server is properly assigned to the internal `$state` variables so that consumer UI components update reliably.
3. **No Domain Logic**: Like the server, this client is strictly generic. It should never contain logic specific to a certain type of application (e.g., no "player", "card", or "chat" references).
