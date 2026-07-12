import { styleText } from 'node:util';

const isDebugEnabled: boolean = process.env.NUFS_DEBUG === 'true';

const formatLog = (
	level: string,
	color: Parameters<typeof styleText>[0],
	isDbg: boolean,
	args: any[]
) => {
	const basePrefix = styleText(color, styleText('bold', `[NUFS ${level}]`));
	const prefix = isDbg
		? `${styleText('yellow', styleText('bold', '[D]'))} ${basePrefix}`
		: basePrefix;
	return [prefix, ...args];
};

const createLogger = (isDbg: boolean) => ({
	info: (...args: any[]): void => {
		if (isDbg && !isDebugEnabled) return;
		console.info(...formatLog('INFO', 'blue', isDbg, args));
	},
	warn: (...args: any[]): void => {
		if (isDbg && !isDebugEnabled) return;
		console.warn(...formatLog('WARN', 'yellow', isDbg, args));
	},
	error: (...args: any[]): void => {
		if (isDbg && !isDebugEnabled) return;
		console.error(...formatLog('ERROR', 'red', isDbg, args));
	}
});

const nufs = {
	...createLogger(false),
	dbg: createLogger(true)
};

if (isDebugEnabled) {
	nufs.dbg.info('NUFS_DEBUG is enabled. Debugging messages will be logged.');
}

type Logger = {
	info: (...args: any[]) => void;
	warn: (...args: any[]) => void;
	error: (...args: any[]) => void;
};

declare global {
	var nufs: Logger & {
		dbg: Logger;
	};
}

global.nufs = nufs;

export {};
