import type { Stores, StoreId, Meta, State, Command } from '@nufs/common';

/**
 * A hook handler is a function that can be registered to run before or after a command is executed.
 * It can be used to modify the state, meta, or command, or to perform side effects.
 *
 * The `blocking` property indicates whether the hook should block the execution of the command until it completes.
 * If `blocking` is true, the command will wait for the hook to finish before proceeding.
 * If `blocking` is false or undefined, the command will proceed immediately after the hook is called.
 */
export type HookHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores> = StoreId<TStores>
> = {
	blocking?: boolean;
	handler: (args: {
		meta: Meta<TStores, TStoreId>;
		state: State<TStores, TStoreId>;
		command: Command<TStores, TStoreId>;
	}) => void | Promise<void>;
};

/**
 * ServerHooks is a type that defines the structure of hooks that can be registered on the server.
 * It contains two optional arrays of HookHandler functions: `before` and `after`.
 * The `before` array contains hooks that will be executed before a command is processed.
 * The `after` array contains hooks that will be executed after a command has been processed.
 */
export type ServerHooks<TStores extends Stores<TStores>> = {
	[TStoreId in StoreId<TStores>]?: {
		before?: HookHandler<TStores, TStoreId>[];
		after?: HookHandler<TStores, TStoreId>[];
	};
};
