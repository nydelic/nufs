const formatLog = (level: string, color: string, args: any[]) => {
	const baseStyle = `color: ${color}; font-weight: bold`;
	return [`%c[NUFS ${level}]`, baseStyle, ...args];
};

export const nufs = {
	debugEnabled: false,
	enableDebug(): void {
		this.info('Debug logging enabled');
		this.debugEnabled = true;
	},
	disableDebug(): void {
		this.info('Debug logging disabled');
		this.debugEnabled = false;
	},
	info: (...args: any[]): void => {
		console.info(...formatLog('INFO', '#3b82f6', args));
	},
	debug(...args: any[]): void {
		if (!this.debugEnabled) return;
		console.debug(...formatLog('DEBUG', '#d946ef', args));
	},
	warn: (...args: any[]): void => {
		console.warn(...formatLog('WARN', '#eab308', args));
	},
	error: (...args: any[]): void => {
		console.error(...formatLog('ERROR', '#ef4444', args));
	}
};
