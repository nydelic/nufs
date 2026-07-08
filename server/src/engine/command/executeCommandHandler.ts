import type { StateEvent } from '$server/engine/types/state-event';
import { createDraft, finishDraft, enablePatches, type Patch, current, original } from 'immer';
import { createValidateCommand } from '../validate/createValidateCommand';
import type { CommandHandler } from './createCommandHandler';
import { type RunMutation, createRunMutation } from '../mutate/createRunMutation';
import type {
	Stores,
	StoreId,
	Meta,
	State,
	CommandData,
	CommandId,
	CommandResult
} from '@nufs/common';

// enable immer patches
enablePatches();

/**
 * Execute a handler for a single queued command and produce a `StateEvent` that
 * contains the `id` (command id) and the `diff` (immer patches) representing
 * the state changes produced by the handler.
 *
 * High level steps:
 * - create an immer draft of the current store state
 * - build helper objects (`state`, `validateCommand`, `mut`) and call the handler
 * - finish the draft and collect patches which become the event diff
 *
 * @template TStoreId
 * @template TCommandId
 * @param {[CommandId<TStores, TStoreId>, import('./createCommandHandler').CommandHandlerFn<TStores, TStoreId, TCommandId>]} handlerTuple - Tuple of command id and handler function.
 * @param {CommandData<TStores, TStoreId, TCommandId>} commandData - Command payload to process.
 * @param {State<TStores, TStoreId>} state - Current immutable store state to base mutations on.
 * @param {Meta<TStores, TStoreId>} meta - Store metadata for the running command.
 * @returns {Promise<StateEvent>} A promise resolving to the event containing the command id and patch diff.
 */
export async function executeCommandHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>,
	TCommandId extends CommandId<TStores, TStoreId>
>(
	[commandId, commandHandlerFn]: CommandHandler<TStores, TStoreId, TCommandId>,
	commandData: CommandData<TStores, TStoreId, TCommandId>,
	state: State<TStores, TStoreId>,
	meta: Meta<TStores, TStoreId>
): Promise<{ stateEvent: StateEvent; result: CommandResult<TStores, TStoreId, TCommandId> }> {
	const stateDraft = createDraft(state);

	const stateHelper = {
		get current() {
			return current(stateDraft);
		},
		get original() {
			const orig = original(stateDraft);
			if (orig === undefined) {
				// Docs: https://immerjs.github.io/immer/original
				throw new Error('Original state is undefined. Was this called outside of an immer draft?');
			}
			return orig;
		}
	};

	const validateCommand = createValidateCommand<TStores, TStoreId, TCommandId>({
		stateDraft,
		meta,
		commandData
	});
	const runMutation: RunMutation<TStores, TStoreId, TCommandId> = createRunMutation<
		TStores,
		TStoreId,
		TCommandId
	>({
		stateDraft,
		meta,
		commandData,
		validateCommand,
		get mut() {
			return runMutation;
		}
	});
	const result = await commandHandlerFn({
		state: stateHelper,
		meta,
		commandData,
		validateCommand,
		mut: runMutation
	});

	let patchesDiff: Patch[] | undefined;
	finishDraft(stateDraft, (patches) => {
		patchesDiff = patches;
	});

	return {
		stateEvent: {
			id: commandId,
			diff: patchesDiff ?? []
		},
		result
	};
}
