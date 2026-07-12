const formatLog = (level: string, color: string, args: any[]) => {
	const baseStyle = `color: ${color}; font-weight: bold`;
	return [`%c[NUFS ${level}]`, baseStyle, ...args];
};

export const nufs = {
	info: (...args: any[]): void => {
		console.info(...formatLog('INFO', '#3b82f6', args));
	},
	debug: (...args: any[]): void => {
		console.debug(...formatLog('DEBUG', '#d946ef', args));
	},
	warn: (...args: any[]): void => {
		console.warn(...formatLog('WARN', '#eab308', args));
	},
	error: (...args: any[]): void => {
		console.error(...formatLog('ERROR', '#ef4444', args));
	}
};
