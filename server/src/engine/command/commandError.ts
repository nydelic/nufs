/**
 * Generic error thrown when a command fails during execution.
 */
export class CommandError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CommandError';
	}
}

/**
 * Type guard for `CommandError`.
 */
export function isCommandError(error: unknown): error is CommandError {
	return error instanceof CommandError;
}
