import { describe, it, expectTypeOf } from 'vitest';
import type {
	StoreId,
	State,
	ObfuscatedState,
	Meta,
	Command,
	CommandData,
	CommandId,
	ValidatedUser,
	CreateStatePayload,
	CreateStateResult,
	CommandResult
} from './stores';

type XYZState = {
	foo: string;
	bar: number;
};
type XYZObfuscatedState = {
	baz: boolean;
};
interface XYZMeta {
	createdAt: Date;
	userId: string;
}
interface XYZCommandMap {
	'do-something': {
		data: { someData: string };
		result: boolean;
	};
	'do-something-else': {
		data: { otherData: number };
	};
	'do-something-quick': {
		data: { otherData: number };
	};
}
interface XYZCreate {
	payload: {
		foo: string;
	};
	result: {
		bar: number;
	};
}

type ABCState = {
	qux: string;
};

type ABCObfuscatedState = {
	quux: number;
};
interface ABCMeta {
	createdAt: Date;
	playerId: string;
}
interface ABCCommandMap {
	'perform-action': {
		data: { actionId: string };
	};
	'perform-another-action': {
		data: { anotherActionId: number };
	};
	'perform-quick-action': {
		data: { anotherActionId: number };
	};
}
interface ABCCreate {
	payload: {
		bar: string;
	};
	result: {
		baz: number;
	};
}

interface ExampleStores {
	'game-xyz': {
		state: XYZState;
		'obfuscated-state': XYZObfuscatedState;
		meta: XYZMeta;
		'command-map': XYZCommandMap;
		'validated-user': {
			id: string;
		};
		create: XYZCreate;
	};
	'game-abc': {
		state: ABCState;
		'obfuscated-state': ABCObfuscatedState;
		meta: ABCMeta;
		'command-map': ABCCommandMap;
		'validated-user': {
			id: symbol;
		};
		create: ABCCreate;
	};
}

describe('Store Types', () => {
	it('should correctly resolve StoreId', () => {
		expectTypeOf<'game-xyz' | 'game-abc'>().toEqualTypeOf<StoreId<ExampleStores>>();
	});

	it('should correctly resolve State', () => {
		expectTypeOf<State<ExampleStores, 'game-xyz'>>().toEqualTypeOf<XYZState>();
	});

	it('should correctly resolve ObfuscatedState', () => {
		expectTypeOf<
			ObfuscatedState<ExampleStores, 'game-abc'>
		>().toEqualTypeOf<ABCObfuscatedState>();
	});

	it('should correctly resolve Meta', () => {
		expectTypeOf<Meta<ExampleStores, 'game-abc'>>().toEqualTypeOf<ABCMeta>();
	});

	it('should correctly resolve CommandId', () => {
		type Expected = keyof XYZCommandMap;
		expectTypeOf<CommandId<ExampleStores, 'game-xyz'>>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve Command for a specific command', () => {
		type Expected = {
			id: 'do-something';
			data: { someData: string };
		};
		expectTypeOf<
			Command<ExampleStores, 'game-xyz', 'do-something'>
		>().toEqualTypeOf<Expected>();
	});

	it('should distribute Command as union over all command IDs', () => {
		type Commands = Command<ExampleStores, 'game-xyz'>;
		type DoSomethingCommand = Extract<Commands, { id: 'do-something' }>;

		type Expected = {
			id: 'do-something';
			data: {
				someData: string;
			};
		};
		expectTypeOf<DoSomethingCommand>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve CommandData', () => {
		type Expected = {
			someData: string;
		};
		expectTypeOf<
			CommandData<ExampleStores, 'game-xyz', 'do-something'>
		>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve CommandResult', () => {
		expectTypeOf<
			CommandResult<ExampleStores, 'game-xyz', 'do-something'>
		>().toEqualTypeOf<boolean>();
		
		expectTypeOf<
			CommandResult<ExampleStores, 'game-xyz', 'do-something-else'>
		>().toEqualTypeOf<void>(); // Defaults to void if missing
	});

	it('should distribute Command over all command IDs', () => {
		type Commands = Command<ExampleStores, 'game-xyz'>;
		type DoSomethingCommand = Extract<Commands, { id: 'do-something' }>;

		type Expected = {
			id: 'do-something';
			data: {
				someData: string;
			};
		};
		expectTypeOf<DoSomethingCommand>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve ValidatedUser for a specific store type', () => {
		type Expected = {
			id: symbol;
		};
		expectTypeOf<ValidatedUser<ExampleStores, 'game-abc'>>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve CreateStatePayload for a specific store type', () => {
		type Expected = {
			bar: string;
		};
		expectTypeOf<CreateStatePayload<ExampleStores, 'game-abc'>>().toEqualTypeOf<Expected>();
	});

	it('should correctly resolve CreateStateResult for a specific store type', () => {
		type Expected = {
			baz: number;
		};
		expectTypeOf<CreateStateResult<ExampleStores, 'game-abc'>>().toEqualTypeOf<Expected>();
	});
});
