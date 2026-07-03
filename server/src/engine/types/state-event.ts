import type { Patch } from 'immer';

export interface StateEvent {
	/** Human readable id/slug for the event. This is only for hoomans, the system never makes use of this ID */
	id: string;
	/** The immer patches diff of the state that should be applied to the store (https://immerjs.github.io/immer/patches) */
	diff: Patch[];
}
