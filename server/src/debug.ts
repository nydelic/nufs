export {};

const isDebugEnabled: boolean = process.env.NUFS_DEBUG === 'true';

if (isDebugEnabled) {
	console.debug('NUFS_DEBUG is enabled. Debugging messages will be logged.');
}

const debug = (...args: any[]): void => {
	if (isDebugEnabled) {
		console.debug('[NUFS]', ...args);
	}
};

declare global {
	// Using 'var' is required here for global scoping in TS, do not use 'let' or 'const'
	var debug: (...args: any[]) => void;
}

global.debug = debug;
