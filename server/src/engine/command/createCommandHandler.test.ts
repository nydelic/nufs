import { describe, it, expectTypeOf } from 'vitest';
import type { Stores, StoreId, CommandResult, CommandId } from '@nufs/common';
import type { CommandHandlerFn } from './createCommandHandler';

type TestState = { foo: string };
type TestObfuscatedState = { foo: string };
type TestMeta = { userId: string };
type TestCommandMap = {
	'cmd-void': { data: { x: number } };
	'cmd-string': { data: { y: string }; result: string };
	'cmd-boolean': { data: { z: boolean }; result: boolean };
};
type TestCreate = { payload: {}; result: {} };

interface TestStores {
	testStore: {
		state: TestState;
		'obfuscated-state': TestObfuscatedState;
		meta: TestMeta;
		'command-map': TestCommandMap;
		'validated-user': { id: string };
		create: TestCreate;
	};
}

describe('CommandHandlerFn Type Safety', () => {
	it('should enforce void return type if not specified', () => {
		type ExpectedFn = CommandHandlerFn<TestStores, 'testStore', 'cmd-void'>;

		// Correct usage: resolving to Promise<void>
		expectTypeOf<ReturnType<ExpectedFn>>().toEqualTypeOf<Promise<void>>();
	});

	it('should enforce specific string return type if specified', () => {
		type ExpectedFn = CommandHandlerFn<TestStores, 'testStore', 'cmd-string'>;

		// Correct usage: resolving to Promise<string>
		expectTypeOf<ReturnType<ExpectedFn>>().toEqualTypeOf<Promise<string>>();
	});

	it('should enforce specific boolean return type if specified', () => {
		type ExpectedFn = CommandHandlerFn<TestStores, 'testStore', 'cmd-boolean'>;

		// Correct usage: resolving to Promise<boolean>
		expectTypeOf<ReturnType<ExpectedFn>>().toEqualTypeOf<Promise<boolean>>();
	});
});
