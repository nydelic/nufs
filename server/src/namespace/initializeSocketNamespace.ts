import type { Namespace, Socket } from 'socket.io';

/**
 * Initialize a Socket.IO `Namespace` with a small authentication step.
 *
 * The function wires a `connection` listener that attempts to validate a
 * token from `socket.handshake.auth.token` and stores the resulting
 * `ValidatedUser` (or `undefined`) on `socket.data.user` before delegating
 * to the provided `handler` which should register application-specific
 * event listeners.
 */
export function initializeSocketNamespace<
	TClientToServerEvents extends {},
	TServerToClientEvents extends {},
	TInterServerEvents extends {},
	TValidatedUser extends {
		id: string | number | symbol;
	},
	TSocketData extends { user?: TValidatedUser }
>(
	io: Namespace<TClientToServerEvents, TServerToClientEvents, TInterServerEvents, TSocketData>,
	handler: (
		socket: Socket<TClientToServerEvents, TServerToClientEvents, TInterServerEvents, TSocketData>
	) => void,
	validateToken: (token: string) => Promise<TValidatedUser | false>
): void {
	io.use(async (socket, next) => {
		try {
			const token = socket.handshake.auth.token;

			if (typeof token !== 'string') {
				return next(new Error('Unauthorized (no token provided)'));
			}

			const isLoggedIn = await validateToken(token);

			if (!isLoggedIn) {
				return next(new Error('Unauthorized'));
			}
			socket.data.user = isLoggedIn;

			next();
		} catch (error) {
			console.error('Socket authentication failed', error);
			next(new Error('Authentication error'));
		}
	});
	io.on('connection', (socket) => {
		// IMPORTANT: call this synchronously to ensure all listeners are registered immediately, do not convert to async
		handler(socket);
	});
}
