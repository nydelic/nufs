<div align="center">
  <p align="center">
    <a href="https://nydelic.github.io/nufs/">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/logo-dark.svg" />
        <source media="(prefers-color-scheme: light)" srcset="./docs/assets/logo-light.svg" />
        <img src="./docs/assets/logo-light.svg" alt="nufs" width="216" />
      </picture>
    </a>
  </p>
  <p><strong>End-to-end type-safe, event-sourced real-time state for multi-user TypeScript apps.</strong></p>
  <p>Neat User Flow State (NUFS) is a domain-agnostic WebSocket state engine with Immer patch event sourcing, sequential per-instance command queues, per-user state obfuscation, and a Svelte 5 runes adapter.</p>

  <p>
    <a href="https://github.com/nydelic/nufs/releases/latest">
      <img src="https://img.shields.io/github/v/release/nydelic/nufs?style=flat-square&color=d9381e" alt="Latest Release" />
    </a>
    <a href="https://www.npmjs.com/package/@nufs/server">
      <img src="https://img.shields.io/npm/v/@nufs/server?style=flat-square&color=141413&label=npm" alt="npm version" />
    </a>
    <a href="https://github.com/nydelic/nufs/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/nydelic/nufs/ci.yml?branch=main&style=flat-square&label=CI" alt="CI" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/github/license/nydelic/nufs?style=flat-square" alt="MIT License" />
    </a>
  </p>

  <p>
    <a href="https://nydelic.github.io/nufs/">Homepage</a>
    ·
    <a href="#features">Features</a>
    ·
    <a href="#packages">Packages</a>
    ·
    <a href="#quick-start">Quick Start</a>
    ·
    <a href="#architecture">Architecture</a>
    ·
    <a href="#testing">Testing</a>
    ·
    <a href="#local-development">Development</a>
  </p>
</div>

---

## Features

- **End-to-End TypeScript Safety** — Define your store schema once with `@nufs/common` (`ValidateStores`) and get strict compile-time inference across server handlers, mutators, hooks, WebSocket events, and client dispatches.
- **Event Sourcing with Immer Patches** — Command handlers mutate an Immer draft via composable synchronous validators and mutators. Each completed command appends a `StateEvent` (`Patch[]`) to the store instance; current state is derived purely by replaying patches over the initial snapshot.
- **Sequential Per-Instance Command Queues** — Incoming commands for each store instance execute strictly one at a time via `fastq` (concurrency `1`), eliminating race conditions without external locks.
- **Per-User State Obfuscation** — Raw server `State` is never transmitted over the wire. Every `subscribe` response and `stateUpdate` broadcast computes a tailored `ObfuscatedState` view per connected user.
- **Native WebSockets & Typed Acknowledgements** — Built directly on `ws` (server) and standard browser `WebSocket` (client) with a lightweight JSON event + callback acknowledgement protocol, async connection query builders, and automatic reconnection retries.
- **Storage-Agnostic by Design** — Bring PostgreSQL, SQLite, Redis, or an in-memory map via `StoreDefinitions.storage`; Nufs handles queuing, event generation, and broadcasting without coupling to your database.
- **Svelte 5 Runes Ready** — `@nufs/client-svelte` exposes `$state`-backed reactive connection status and obfuscated state out of the box.
- **Deterministic Offline Testing** — Step through multi-command flows and diff snapshots with `createMockRunner` — no WebSocket server or database required.

> **Used in production:** [Wealldo](https://github.com/nydelic/wealldo) — an open-source, self-hostable household organization app — runs its real-time SvelteKit + Node WebSocket sync on Nufs.

---

## Packages

| Package | Version | Path | Description |
| --- | --- | --- | --- |
| [`@nufs/common`](https://www.npmjs.com/package/@nufs/common) | [![npm](https://img.shields.io/npm/v/@nufs/common?style=flat-square)](https://www.npmjs.com/package/@nufs/common) | [`common/`](./common) | Pure TypeScript store schema types (`Stores`, `ValidateStores`, `Command`, etc.) and wire-protocol event contracts. Zero runtime overhead. |
| [`@nufs/server`](https://www.npmjs.com/package/@nufs/server) | [![npm](https://img.shields.io/npm/v/@nufs/server?style=flat-square)](https://www.npmjs.com/package/@nufs/server) | [`server/`](./server) | Node.js WebSocket state engine (`ws`, `immer`, `fastq`) with handler/validator/mutator factories, lifecycle hooks, and `createMockRunner`. |
| [`@nufs/client`](https://www.npmjs.com/package/@nufs/client) | [![npm](https://img.shields.io/npm/v/@nufs/client?style=flat-square)](https://www.npmjs.com/package/@nufs/client) | [`client/`](./client) | Framework-agnostic typed WebSocket client (`createNufsStoreClient`) with acknowledgement callbacks, query auth hooks, and reconnection retries. |
| [`@nufs/client-svelte`](https://www.npmjs.com/package/@nufs/client-svelte) | [![npm](https://img.shields.io/npm/v/@nufs/client-svelte?style=flat-square)](https://www.npmjs.com/package/@nufs/client-svelte) | [`client-svelte/`](./client-svelte) | Svelte 5 (`$state` runes) reactive wrapper (`StoreContextContainer`, `setupContext`) built on `@nufs/client`. |

### Installation

```bash
# Shared types (in your shared workspace or both client & server)
pnpm add @nufs/common

# Server
pnpm add @nufs/server @nufs/common ws

# Framework-agnostic client
pnpm add @nufs/client @nufs/common

# Svelte 5 client
pnpm add @nufs/client-svelte @nufs/client @nufs/common
```

---

## Quick Start

### 1. Define your store schema (`@nufs/common`)

Declare every store's server `state`, per-user `obfuscated-state`, runtime `meta`, `validated-user`, `create` contract, and `command-map` in a shared package:

```ts
import type { ValidateStores } from '@nufs/common';

export type AppStores = ValidateStores<{
	counter: {
		state: { count: number; secretSeed: string };
		'obfuscated-state': { count: number };
		meta: { userId: string };
		'validated-user': { id: string };
		create: {
			payload: { initialCount: number };
			result: { instanceId: string };
		};
		'command-map': {
			increment: {
				data: { amount: number };
				result: number;
			};
		};
	};
}>;
```

### 2. Write validators, mutators, and handlers (`@nufs/server`)

Validators and mutators stay pure and synchronous; handlers are `async` orchestrators that validate preconditions, mutate the Immer draft, and optionally return a typed command result:

```ts
import {
	CommandValidationError,
	createCommandHandler,
	createCommandValidator,
	createMutator
} from '@nufs/server';
import type { AppStores } from './schema';

const isPositiveAmount = createCommandValidator<AppStores, 'counter', 'increment'>(
	({ commandData }) => {
		if (commandData.amount <= 0) {
			throw new CommandValidationError('Amount must be greater than 0');
		}
	}
);

const addAmount = createMutator<AppStores, 'counter', number, 'increment'>(
	({ stateDraft }, amount) => {
		stateDraft.count += amount;
	}
);

export const incrementHandler = createCommandHandler<AppStores, 'counter', 'increment'>(
	'increment',
	async ({ state, commandData, validateCommand, mut }) => {
		validateCommand(isPositiveAmount);
		mut(addAmount, commandData.amount);
		return state.current.count;
	}
);
```

### 3. Attach Nufs to a WebSocket server (`@nufs/server`)

Wire up your handlers, auth check, storage callbacks, and obfuscation aggregator via `StoreDefinitions`, then attach to any `ws` `WebSocketServer`:

```ts
import { WebSocketServer } from 'ws';
import { createNufsWsServer, type StoreDefinitions, type StoreInstance } from '@nufs/server';
import type { AppStores } from './schema';
import { incrementHandler } from './handlers';

const instances = new Map<string, StoreInstance<AppStores, 'counter'>>();

const storeDefinitions: StoreDefinitions<AppStores> = {
	counter: {
		handlers: {
			increment: incrementHandler
		},
		auth: {
			validateConnection: async (_socketId, parsedUrl) => {
				const token = parsedUrl.query.token;
				return typeof token === 'string' ? { id: token } : false;
			}
		},
		storage: {
			createNewInstance: async (_user, payload) => {
				const instanceId = crypto.randomUUID();
				instances.set(instanceId, {
					type: 'counter',
					initial: { count: payload.initialCount, secretSeed: 'hidden' },
					events: []
				});
				return { success: true, result: { instanceId } };
			},
			retrieveInstanceById: async (id) => {
				const instance = instances.get(id);
				if (!instance) throw new Error('Instance not found');
				return instance;
			},
			persistStoreInstance: async (instanceId, instance) => {
				instances.set(instanceId, instance);
			}
		},
		aggregators: {
			buildMeta: async (_instanceId, user) => ({ userId: user.id }),
			buildObfuscatedState: ({ state }) => ({ count: state.count })
		}
	}
};

const wss = new WebSocketServer({ port: 3000 });

createNufsWsServer<AppStores>(wss, {
	controlMap: storeDefinitions,
	config: {
		counter: { enableImpersonation: false }
	},
	hooks: {
		counter: {
			after: [
				{
					blocking: false,
					handler: ({ command, state }) => {
						console.log(`Processed ${command.id}; count is now ${state.count}`);
					}
				}
			]
		}
	}
});
```

### 4. Connect from a client

#### Framework-agnostic (`@nufs/client`)

```ts
import { createNufsStoreClient } from '@nufs/client';
import type { AppStores } from './schema';

await createNufsStoreClient<AppStores, 'counter'>(
	'ws://localhost:3000',
	'counter',
	5,
	() => ({ token: 'user-1' }),
	(client) => {
		client.addEventListener('stateUpdate', (nextState) => {
			console.log('State updated:', nextState);
		});

		client.onOpen(() => {
			client.send('subscribe', 'instance-1', (initialState) => {
				if (!initialState) return;
				console.log('Subscribed:', initialState);

				client.send('command', { id: 'increment', data: { amount: 2 } }, (ack) => {
					console.log('Command ack:', ack);
				});
			});
		});
	}
);
```

#### Svelte 5 (`@nufs/client-svelte`)

```ts
import { StoreContextContainer, setupContext } from '@nufs/client-svelte';
import type { AppStores } from './schema';

export const counterCtx = new StoreContextContainer<AppStores, 'counter', { userId: string }>(
	'counter'
);

setupContext({
	storeId: 'counter',
	storeCtx: counterCtx,
	initialMeta: { userId: 'user-1' },
	serverOrigin: 'ws://localhost:3000',
	buildConnectionQuery: () => ({ token: 'user-1' }),
	onClientReady: (client, subscribe) => {
		client.onOpen(() => subscribe('instance-1'));
	},
	onSubscribed: () => console.log('Subscribed'),
	onReject: () => console.error('Subscription rejected')
});
```

Inside Svelte 5 components, `counterCtx.obfuscatedState()` and `counterCtx.isConnected()` are backed by `$state` runes and update reactively on every incoming `stateUpdate`.

---

## Architecture

### Core Concepts

- **Store & Store ID** — A domain's state contract declared as a key in your master `Stores` map. Each store is served on its own WebSocket path (`/<storeId>`).
- **Instance (`StoreInstance`)** — A running session represented as `{ type, initial, events }`, where `events` is an append-only list of `StateEvent` records (`{ id, diff }`).
- **State vs. Obfuscated State** — `State` is the full authoritative server state; `ObfuscatedState` is the stripped per-user view computed by `aggregators.buildObfuscatedState`.
- **Command** — A typed `{ id, data }` payload dispatched by a client, optionally returning a typed `result` in its acknowledgement.
- **Error Handling** — Throw `CommandValidationError` from validators for invalid preconditions or `CommandError` from handlers for expected domain failures; both return structured `{ success: false, message }` acknowledgements without crashing the queue.
- **Server Hooks (`ServerHooks`)** — Register per-store `before` and `after` command hooks, configured as either `blocking: true` (awaited inline) or non-blocking fire-and-forget.

### Command Lifecycle

```text
Client sends 'command'
  ↓
Per-instance fastq queue (concurrency: 1)
  ↓
Retrieve StoreInstance & compute State via Immer patches
  ↓
Run 'before' hooks (if configured)
  ↓
Execute handler (validateCommand → mut on Immer draft)
  ↓
Finish draft → append StateEvent (Immer Patch[])
  ↓
Run 'after' hooks (if configured)
  ↓
Compute per-user ObfuscatedState & push 'stateUpdate' to room subscribers
  ↓
Persist updated StoreInstance
  ↓
Acknowledge caller with { success: true, result } or { success: false, message }
```

### Wire Protocol

Each store listens at `ws://<host>/<storeId>`. Subscribing joins a single room (`store/<instanceId>`), maintaining a 1:1 socket-to-instance relationship.

| Direction | Event | Description |
| --- | --- | --- |
| Client → Server | `create` | Create a new store instance via `storage.createNewInstance`. |
| Client → Server | `subscribe` | Join `store/<instanceId>` and receive the initial `ObfuscatedState` (or `false` on failure). |
| Client → Server | `command` | Enqueue a typed command for the subscribed instance and ack with `{ success, result \| message }`. |
| Client → Server | `impersonateUser` | Development-only helper to switch the active socket user (requires `enableImpersonation: true`). |
| Server → Client | `stateUpdate` | Pushes a fresh per-user `ObfuscatedState` after every completed command. |

---

## Testing

Use `createMockRunner` from `@nufs/server` to exercise your validators, mutators, and handlers end-to-end without a WebSocket server or database:

```ts
import { createMockRunner } from '@nufs/server';

const runner = createMockRunner(
	storeDefinitions,
	'counter',
	() => ({
		mockedInstance: {
			type: 'counter',
			initial: { count: 0, secretSeed: 'test' },
			events: []
		}
	}),
	(userId: string) => ({ userId })
);

runner.reset([
	{
		description: 'Increment by 3',
		meta: 'user-1',
		command: { id: 'increment', data: { amount: 3 } }
	}
]);

await runner.continue();

const [before, after] = runner.compareSnapshots(({ state }) => state.count);
// before === 0, after === 3
```

---

## Debugging & Configuration

| Scope | Option | Description |
| --- | --- | --- |
| Server | `NUFS_DEBUG=true` | Environment variable enabling verbose server debug logs (`nufs.dbg.*`). |
| Client | `nufs.enableDebug()` / `nufs.disableDebug()` | Runtime logger toggle exported by `@nufs/client` (auto-enabled in dev by `@nufs/client-svelte` via `import.meta.env.DEV`). |
| Store config | `enableImpersonation: boolean` | Enables the `impersonateUser` WebSocket event for a store. **Development only — keep `false` in production.** |

---

## Local Development

### Prerequisites

- **Node.js** `>= 24.0.0` (see [`.tool-versions`](./.tool-versions))
- **pnpm** `>= 11.9.0`

### Common Commands

```bash
pnpm install                              # Install workspace dependencies
pnpm -r build                             # Build all packages (@nufs/common builds first)
pnpm -r check                             # Typecheck all packages
pnpm -r test                              # Run unit tests across all packages
pnpm --filter @nufs/client-svelte lint    # Prettier + ESLint checks for @nufs/client-svelte
```

---

## Support

If Nufs helps power your real-time TypeScript apps, consider supporting development:

<a href="https://buymeacoffee.com/josias_r" target="_blank">
  <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black" alt="Buy Me a Coffee" />
</a>

## License

Released under the [MIT License](LICENSE). Made with ❤️ in Switzerland.
