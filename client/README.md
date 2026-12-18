# @nufs/client

Framework-agnostic, strictly typed WebSocket client for the [Nufs](https://github.com/nydelic/nufs) real-time state engine.

## Installation

```bash
pnpm add @nufs/client @nufs/common
```

## Key Exports

- **Client factory**: `createNufsStoreClient`
- **Types**: `NufsStoreClient`, `BuildConnnectionQuery`
- **Logger**: `nufs` (`nufs.enableDebug()` / `nufs.disableDebug()`)

## Related Packages

- [`@nufs/common`](https://www.npmjs.com/package/@nufs/common) — Shared store schema and event types
- [`@nufs/server`](https://www.npmjs.com/package/@nufs/server) — Node.js WebSocket state engine
- [`@nufs/client-svelte`](https://www.npmjs.com/package/@nufs/client-svelte) — Svelte 5 runes client adapter

## Documentation & License

See the full documentation and quick start guide at [github.com/nydelic/nufs](https://github.com/nydelic/nufs#readme).

Released under the [MIT License](https://github.com/nydelic/nufs/blob/main/LICENSE).
