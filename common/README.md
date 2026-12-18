# @nufs/common

Pure TypeScript store schema contracts and WebSocket event types for the [Nufs](https://github.com/nydelic/nufs) real-time multi-user state engine. Contains zero runtime code.

## Installation

```bash
pnpm add @nufs/common
```

## Key Exports

- **Store schema & helpers**: `Stores`, `ValidateStores`, `StoreId`, `State`, `ObfuscatedState`, `Meta`, `ValidatedUser`, `InitialStoreInstance`, `CreateStatePayload`, `CreateStateResult`
- **Command types**: `Command`, `CommandId`, `CommandData`, `CommandResult`
- **Wire protocol events**: `ClientToServerStoreEvents`, `ServerToClientStoreEvents`

## Related Packages

- [`@nufs/server`](https://www.npmjs.com/package/@nufs/server) — Node.js WebSocket state engine
- [`@nufs/client`](https://www.npmjs.com/package/@nufs/client) — Framework-agnostic WebSocket client
- [`@nufs/client-svelte`](https://www.npmjs.com/package/@nufs/client-svelte) — Svelte 5 runes client adapter

## Documentation & License

See the full documentation and quick start guide at [github.com/nydelic/nufs](https://github.com/nydelic/nufs#readme).

Released under the [MIT License](https://github.com/nydelic/nufs/blob/main/LICENSE).
