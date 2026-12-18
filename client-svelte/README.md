# @nufs/client-svelte

Svelte 5 (`$state` runes) reactive client adapter for the [Nufs](https://github.com/nydelic/nufs) real-time state engine.

## Installation

```bash
pnpm add @nufs/client-svelte @nufs/client @nufs/common
```

## Key Exports

- `StoreContextContainer` — Reactive `$state`-backed container for connection status, metadata, socket client, and obfuscated state
- `setupContext` — Connects to the Nufs WebSocket server, manages subscriptions, and updates reactive state on `stateUpdate`

## Related Packages

- [`@nufs/common`](https://www.npmjs.com/package/@nufs/common) — Shared store schema and event types
- [`@nufs/server`](https://www.npmjs.com/package/@nufs/server) — Node.js WebSocket state engine
- [`@nufs/client`](https://www.npmjs.com/package/@nufs/client) — Framework-agnostic WebSocket client

## Documentation & License

See the full documentation and quick start guide at [github.com/nydelic/nufs](https://github.com/nydelic/nufs#readme).

Released under the [MIT License](https://github.com/nydelic/nufs/blob/main/LICENSE).
