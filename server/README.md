# @nufs/server

Node.js real-time multi-user state engine for [Nufs](https://github.com/nydelic/nufs), built on `ws`, Immer patches, and `fastq`.

## Installation

```bash
pnpm add @nufs/server @nufs/common ws
```

## Key Exports

- **Server setup**: `createNufsWsServer`
- **Command primitives**: `createCommandHandler`, `createCommandValidator`, `createMutator`
- **Errors**: `CommandError`, `CommandValidationError`
- **Testing**: `createMockRunner`
- **Types**: `StoreDefinitions`, `CommandHandlerMap`, `StoreInstance`, `ServerHooks`

## Debugging

Set `NUFS_DEBUG=true` to enable verbose server debug logs (`nufs.dbg.*`).

## Related Packages

- [`@nufs/common`](https://www.npmjs.com/package/@nufs/common) — Shared store schema and event types
- [`@nufs/client`](https://www.npmjs.com/package/@nufs/client) — Framework-agnostic WebSocket client
- [`@nufs/client-svelte`](https://www.npmjs.com/package/@nufs/client-svelte) — Svelte 5 runes client adapter

## Documentation & License

See the full documentation and quick start guide at [github.com/nydelic/nufs](https://github.com/nydelic/nufs#readme).

Released under the [MIT License](https://github.com/nydelic/nufs/blob/main/LICENSE).
