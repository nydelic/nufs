import { assignCommandHandler } from '$server/engine/command/assignCommandHandler';
import type { StoreInstance } from '$server/engine/types/store';
import type { StoreDefinitions } from '$server/store/storeDefinitions';
import type {
	Stores,
	StoreId,
	Meta,
	State,
	Command
} from '@nufs/common';
import { getState } from '../aggregators/getState';

/**
 * Single runner command description used by tests.
 *
 * - `description` is a human friendly label printed during test runs.
 * - `meta` is arbitrary runner metadata used to build queue meta.
 * - `command` is the `Command` to execute.
 */
type RunnerCommand<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TRunnerCommandMeta
> = {
	description: string;
	meta: TRunnerCommandMeta;
	command: Command<TStores, TStoreId>;
};

/**
 * Snapshot containing both the persisted `StoreInstance` and the computed
 * `State` for easier assertions in tests.
 */
type StateSnapshot<TStores extends Stores<TStores>, TStoreId extends StoreId<TStores>> = {
	state: State<TStores, TStoreId>;
	instance: StoreInstance<TStores, TStoreId>;
};

// type guard to check if latest state is initialized
// Type guard to assert the runtime `latest`/`previous` snapshots are fully initialized
function isLatestStateInitialized<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
>(
	latest: Partial<StateSnapshot<TStores, TStoreId>>
): latest is StateSnapshot<TStores, TStoreId> {
	return !!latest.state && !!latest.instance;
}

/**
 * Test utility that runs a sequence of store commands against a mocked instance.
 *
 * Usage:
 * - provide a `storeId` and a `generateMockedInstance` which returns a
 *   starting `StoreInstance`
 * - provide `generateMeta` to create per-command queue metadata
 * - call `reset(commands)` then repeatedly `await continue()` to step through
 *   commands; `latest` and `previous` snapshots are available for assertions
 */
export function createMockRunner<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TRunnerCommandMeta
>(
	storeDefinitions: StoreDefinitions<TStores>,
	storeId: TStoreId,
	generateMockedInstance: () => {
		mockedInstance: StoreInstance<TStores, TStoreId>;
	},
	generateMeta: (runnerCommandMeta: TRunnerCommandMeta) => Meta<TStores, TStoreId>
): {
	latest: StateSnapshot<TStores, TStoreId>;
	previous: StateSnapshot<TStores, TStoreId>;
	compareSnapshots: <TReturnValue extends unknown>(
		filterMethod: (state: StateSnapshot<TStores, TStoreId>) => TReturnValue
	) => [TReturnValue, TReturnValue];
	reset: (newRunnerCommands: RunnerCommand<TStores, TStoreId, TRunnerCommandMeta>[]) => void;
	continue: () => Promise<void>;
} {
	let runnerCommands: RunnerCommand<TStores, TStoreId, TRunnerCommandMeta>[] = [];
	let runnerCommandIndex = 0;

	const latest: Partial<StateSnapshot<TStores, TStoreId>> = {};
	const previous: Partial<StateSnapshot<TStores, TStoreId>> = {};

	return {
		/**
		 * Latest snapshot after the most recent executed runner command.
		 * Throws if `reset()` hasn't been called.
		 */
		get latest(): StateSnapshot<TStores, TStoreId> {
			if (!isLatestStateInitialized(latest)) {
				throw new Error('latest state not yet initialized, call reset() first');
			}
			return latest;
		},
		/**
		 * Snapshot prior to the most recent executed runner command. Useful to
		 * compare state changes caused by a single command.
		 */
		get previous(): StateSnapshot<TStores, TStoreId> {
			if (!isLatestStateInitialized(previous)) {
				throw new Error(
					"previous state not yet initialized, at least one command must be run before it's available"
				);
			}
			return previous;
		},
		/**
		 * Compare a value derived from the `previous` and `latest` snapshots.
		 * The provided `filterMethod` extracts the piece to compare.
		 *
		 * @returns `[previousValue, latestValue]`
		 */
		compareSnapshots: <TReturnValue extends unknown>(
			filterMethod: (state: StateSnapshot<TStores, TStoreId>) => TReturnValue
		): [TReturnValue, TReturnValue] => {
			if (!isLatestStateInitialized(latest) || !isLatestStateInitialized(previous)) {
				throw new Error('latest or previous state not yet initialized, call reset() first');
			}

			const previousValue = filterMethod(previous);
			const latestValue = filterMethod(latest);

			return [previousValue, latestValue];
		},
		/**
		 * Initialize the runner with a sequence of `RunnerCommand`s and set the
		 * starting mocked store state returned by `generateMockedInstance`.
		 */
		reset: (newRunnerCommands: RunnerCommand<TStores, TStoreId, TRunnerCommandMeta>[]) => {
			runnerCommands = newRunnerCommands;
			runnerCommandIndex = 0;

			const { mockedInstance } = generateMockedInstance();

			delete previous.state;
			delete previous.instance;

			latest.state = getState(mockedInstance);
			latest.instance = mockedInstance;
		},
		/**
		 * Execute the next runner command. Advances internal snapshots and
		 * appends the produced `StateEvent` to the mocked instance's `events`.
		 */
		continue: async () => {
			if (!isLatestStateInitialized(latest))
				throw new Error('latest state not yet initialized, call reset() first');

			const runnerCommand = runnerCommands[runnerCommandIndex++];

			if (!runnerCommand) {
				throw new Error('No more commands to run');
			}

			const state = getState(latest.instance);

			const mockedMeta: Meta<TStores, TStoreId> = generateMeta(runnerCommand.meta);

			console.log('\x1b[34m%s\x1b[0m', 'Running command:', runnerCommand.description);

			const commandHandlerMap = storeDefinitions[storeId].handlers;
			const stateEvent = await assignCommandHandler(
				commandHandlerMap,
				state,
				mockedMeta,
				runnerCommand.command
			);

			const newInstance: StoreInstance<TStores, TStoreId> = {
				...latest.instance,
				events: [...latest.instance.events, stateEvent]
			};

			previous.state = latest.state;
			previous.instance = latest.instance;

			latest.instance = newInstance;
			latest.state = getState(latest.instance);
		}
	};
}
