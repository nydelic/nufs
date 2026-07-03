# Nufs Framework Development Conventions

This guide documents the established patterns, architecture, and workflows for working ON the Nufs framework monorepo.
Nufs is a generic multi-user state engine built for real-time applications. 

> **CRITICAL**: The goal of agents working in this repository is to build and maintain the **FRAMEWORK ITSELF**, not to build a specific application (store) using the framework. All code must remain strictly domain-agnostic.

## Architecture Overview

Nufs is a pnpm monorepo consisting of three tightly coupled packages:

- **`@nufs/common`** (`/common`): The core generic types and interfaces that dictate the shape of stores, commands, and wire protocol events.
- **`@nufs/server`** (`/server`): The Node.js engine implementing command queuing, state mutations (via Immer), validation, and Socket.IO broadcasting.
- **`@nufs/client-svelte`** (`/client-svelte`): The Svelte 5 client wrapper providing reactive state contexts and socket connection management.

## Terminology (Strict)

When modifying the framework, use these exact terms:
- **Store**: The generic container for a specific domain's state logic (formerly "Game").
- **Store ID**: The identifier for a type of store (formerly "Game Type").
- **Command**: A user action dispatched to the server (formerly "Task").
- **State**: The complete server-side state.
- **Obfuscated State**: The stripped-down state sent to clients, hiding sensitive/private information (formerly "Biased State").
- **Instance**: A specific running session of a store (formerly "Game Instance").

## Engine Primitives (For Context)

While you are not building an application, you must understand the primitives that consumer applications will build and provide to the Nufs engine:

1. **Generators (`generate*`)**: Create initial store states.
2. **Handlers**: Orchestrate a command by coordinating validators and mutators.
3. **Validators (`is*`)**: Synchronous checks that assert if a command is valid against the current state. They throw `CommandValidationError`.
4. **Mutators (`mut*`)**: Pure, synchronous functions that modify an Immer `StateDraft`.
5. **Aggregators (`get*`)**: Pure functions that compute derived data (e.g., stripping sensitive data to build an `ObfuscatedState`).

The framework's job is to provide the generic scaffolding (`createCommandHandler`, `createMutator`, `queueCommand`, etc.) that allows consumers to safely plug these primitives in.

## Development Workflow

### Monorepo Commands
From the root directory, you can execute commands across all packages using `pnpm -r`:
- **Build**: `pnpm -r build` (Important: `common` must be built before `server` or `client-svelte` can type-check against it).
- **Type Check**: `pnpm -r check`
- **Test**: `pnpm -r test`

### Type System constraints
Nufs heavily relies on advanced TypeScript generics to ensure type-safety from client dispatch to server mutation. Any changes to `@nufs/common` require extreme care, as they dictate the type signatures in both `server` and `client-svelte`.

---

See the package-specific `AGENTS.md` files for deeper architectural details:
- [Common Package Agents Guide](./common/AGENTS.md)
- [Server Package Agents Guide](./server/AGENTS.md)
- [Client-Svelte Package Agents Guide](./client-svelte/AGENTS.md)
