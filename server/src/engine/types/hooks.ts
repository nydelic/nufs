import type { Stores, StoreId, Meta, State, Command, CommandId, CommandResult, CommandData } from '@nufs/common';

/**
 * A hook handler is a function that can be registered to run before or after a command is executed.
 * It can be used to modify the state, meta, or command, or to perform side effects.
 *
 * The `blocking` property indicates whether the hook should block the execution of the command until it completes.
 * If `blocking` is true, the command will wait for the hook to finish before proceeding.
 * If `blocking` is false or undefined, the command will proceed immediately after the hook is called.
 */
export type BeforeHookArgs<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	meta: Meta<TStores, TStoreId>;
	state: State<TStores, TStoreId>;
	command: Command<TStores, TStoreId>;
};

export type AfterHookArgs<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores>
> = {
	[TCommandId in CommandId<TStores, TStoreId>]: {
		meta: Meta<TStores, TStoreId>;
		state: State<TStores, TStoreId>;
		command: {
			id: TCommandId;
			data: CommandData<TStores, TStoreId, TCommandId>;
			result: CommandResult<TStores, TStoreId, TCommandId>;
		};
	};
}[CommandId<TStores, TStoreId>];

export type BeforeHookHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores> = StoreId<TStores>
> = {
	blocking?: boolean;
	handler: (args: BeforeHookArgs<TStores, TStoreId>) => void | Promise<void>;
};

export type AfterHookHandler<
	TStores extends Stores<TStores>,
	TStoreId extends StoreId<TStores> = StoreId<TStores>
> = {
	blocking?: boolean;
	handler: (args: AfterHookArgs<TStores, TStoreId>) => void | Promise<void>;
};

/**
 * ServerHooks is a type that defines the structure of hooks that can be registered on the server.
 * It contains two optional arrays of HookHandler functions: `before` and `after`.
 * The `before` array contains hooks that will be executed before a command is processed.
 * The `after` array contains hooks that will be executed after a command has been processed.
 */
export type ServerHooks<TStores extends Stores<TStores>> = {
	[TStoreId in StoreId<TStores>]?: {
		before?: BeforeHookHandler<TStores, TStoreId>[];
		after?: AfterHookHandler<TStores, TStoreId>[];
	};
};
