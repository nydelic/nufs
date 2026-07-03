# Nufs Server Package Conventions

This document outlines the architecture, data flows, and development conventions for `@nufs/server`.

## Architecture Overview (Game-Agnostic Engine Pattern)

The `@nufs/server` package is the core generic engine that consumer applications use to process multi-user state. It separates generic state processing from consumer-specific domain logic.

```
server/src/engine/          # Domain-agnostic engine
├── queue/                  # Command queue, async workers, cache
├── command/                # Handler factory, execution orchestration
├── validate/               # Generic validation pipelines
├── mutate/                 # State mutations (Immer drafts)
└── utils/                  # Aggregators, helpers (e.g. getState)
```

**Core Principle**: The engine is hydrated with consumer-specific handlers, validators, and mutators at runtime via `StoreDefinitions`. The framework provides the generic plumbing; it never knows the specifics of what a `Store` actually does.

---

## The Command Lifecycle

Every user action (Command) follows a strict, sequential path to guarantee consistent state. This is the most critical flow to understand when working on the framework:

```
User Action (UI)
    ↓
Client emits 'command' event (Socket.IO)
    ↓
Socket namespace receives command data
    ↓
Command added to Store Queue (fastq in-memory)
    ↓
Validator runs (must pass or command is rejected with CommandValidationError)
    ↓
Handler runs (executes business logic)
    ↓
Mutators run (synchronously modifies Immer StateDraft)
    ↓
State Event created (diff between old/new state via just-diff)
    ↓
Event persisted to database / storage
    ↓
Obfuscated state computed (stripping sensitive data)
    ↓
Obfuscated state sent back to subscribed clients via Socket.IO
```

**Key concept**: Commands are queued and processed strictly sequentially per store instance. This prevents race conditions. The resulting `StateEvent`s are the immutable record of what happened.

---

## State Events & Event Sourcing

A `StateEvent` (formerly Game Event) is the immutable record of a completed command. It contains:

- **Diff object**: The exact JSON patches (created by Immer/just-diff) representing changes to the state.
- **Metadata**: Timestamp, executing user, and command identifiers.

**Why diffs?**
Events form an append-only log of history. This enables:
- **Replay functionality**: Reconstruct state at any point in time (`getState` aggregator).
- **Audit trail**: See exactly what happened and who did it.
- **Persistence**: Survive server restarts by simply replaying events from the database.

When working on the engine, **never mutate a StateEvent**. They are strictly append-only.

---

## Queue Memory & Caching

The queueing system (`queueAsyncWorker.ts`, `storeCache.ts`) relies on `fastq` to handle concurrency.
- Active stores are cached in memory for fast command processing.
- This avoids querying the database to rebuild state for every single command.
- The queue is in-memory. If the server restarts, the queue is lost, but because completed events are persisted, the state is always safe.

---

## Socket.IO Communication Patterns

The server uses Socket.IO namespaces to isolate communication for stores.

### The Store Namespace (`/store`)

Each active instance lives in a Socket.IO room named `store/<instanceId>`.

#### Client-to-Server Events (Listening)
- **`subscribe`**: A user joins the store instance. The server responds with the current `ObfuscatedState`.
- **`command`**: A user dispatches an action. The server pushes this to the `fastq` queue.

#### Server-to-Client Events (Emitting)
After processing a task in the queue worker:
```typescript
io.to(roomId).emit('stateUpdate', newObfuscatedState);
```

**Best practices for framework agents**:
- The engine must **always** send `ObfuscatedState` (never raw `State`) to clients.
- Ensure events are emitted to specific rooms (`io.to(roomId)`), never globally.
- Maintain strict typing using the definitions from `@nufs/common`.

---

## Error Handling

The framework enforces typed error checks. If you are modifying the execution flow, you must catch and route errors correctly:

```typescript
import { isCommandError, isCommandValidationError } from '$server/engine/command/commandError'

try {
  await executeCommandHandler(...)
} catch (error) {
  if (isCommandError(error)) {
    // Expected logic error
  } else if (isCommandValidationError(error)) {
    // Precondition failed (e.g. user doesn't have permission)
  } else {
    // Unhandled exception
  }
}
```

---

## Writing Tests for the Engine

When modifying engine mechanics, use the provided mocking utilities:
- Use `createMockRunner` in `utils/test/` to simulate the command queue and handler execution without needing a real Socket.IO server or database.
- Keep tests isolated. Vitest is configured for the workspace. Run `pnpm --filter @nufs/server test`.
