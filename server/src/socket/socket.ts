import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type { IncomingMessage } from 'http';
import { parse } from 'url';
import type { NufsNamespace } from './namespace';
import { stdout } from 'process';

type BaseEventMap = {
	[key: string]: (...args: any[]) => void;
};

type ClientToServerEventId<T extends BaseEventMap> = T extends {
	[K in infer U]: (...args: any[]) => void;
}
	? U
	: never;

type ClientToServerEventArgs<
	T extends BaseEventMap,
	K extends ClientToServerEventId<T>
> = T[K] extends (...args: infer A) => void ? A : never;

type BaseSocketClientToServerEvents = {
	disconnect: () => void;
};

export interface NufsSocket<
	TClientToServerEvents extends BaseEventMap,
	TServerToClientEvents extends BaseEventMap,
	TSocketData extends {}
> {
	id: string;
	data: Partial<TSocketData>;
	rooms: Set<string>;
	handshake: { auth: { token?: string } };
	join(room: string): void;
	leave(room: string): void;
	on<K extends ClientToServerEventId<TClientToServerEvents & BaseSocketClientToServerEvents>>(
		event: K,
		handler: (
			...args: ClientToServerEventArgs<TClientToServerEvents & BaseSocketClientToServerEvents, K>
		) => void
	): void;
	emit<K extends keyof TServerToClientEvents>(
		event: K,
		...args: Parameters<TServerToClientEvents[K]>
	): void;
}

type AckPayloadArgC2S = {
	__ackId: string;
};
function isAckPayloadArgC2S(payload: any): payload is AckPayloadArgC2S {
	return payload && typeof payload.__ackId === 'string';
}

export function createNufsSocket<
	TClientToServerEvents extends BaseEventMap,
	TServerToClientEvents extends BaseEventMap,
	TSocketData extends {}
>(
	ws: WebSocket,
	namespace: NufsNamespace<TClientToServerEvents, TServerToClientEvents, TSocketData>,
	request: IncomingMessage
): NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData> {
	const id = randomUUID();
	const data: Partial<TSocketData> = {};
	const rooms = new Set<string>();
	const listeners = new Map<string | symbol | number, Function[]>();

	const parsedUrl = parse(request.url || '', true);
	const handshake = {
		auth: {
			token: typeof parsedUrl.query.token === 'string' ? parsedUrl.query.token : undefined
		}
	};

	const socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData> = {
		id,
		data,
		rooms,
		handshake,
		join(room: string): void {
			rooms.add(room);
			namespace.join(id, room);
		},
		leave(room: string): void {
			rooms.delete(room);
			namespace.leave(id, room);
		},
		on<K extends ClientToServerEventId<TClientToServerEvents & BaseSocketClientToServerEvents>>(
			event: K,
			handler: (
				...args: ClientToServerEventArgs<TClientToServerEvents & BaseSocketClientToServerEvents, K>
			) => void
		): void {
			if (!listeners.has(event)) {
				listeners.set(event, []);
			}
			listeners.get(event)!.push(handler);
		},
		emit<K extends keyof TServerToClientEvents>(
			event: K,
			...args: Parameters<TServerToClientEvents[K]>
		): void {
			const message = {
				type: 'event',
				event,
				args
			};
			ws.send(JSON.stringify(message));
		}
	};

	// Client joins its own ID room by default
	socket.join(id);

	// Handle incoming messages from the client
	ws.on('message', (dataMsg, isBinary) => {
		if (isBinary) {
			debug('Binary messages are not supported');
			return;
		}
		try {
			const message = JSON.parse(dataMsg.toString());
			debug(`Received message from socket ${id}:`, message);
			if (message.event) {
				const event = message.event;
				const args = message.args || [];

				const argsWithAck = args.map((arg: any) => {
					if (isAckPayloadArgC2S(arg)) {
						return (...ackArgs: any[]) => {
							const ackMessage = {
								__ackId: arg.__ackId,
								args: ackArgs
							};
							ws.send(JSON.stringify(ackMessage));
						};
					}
					return arg;
				});

				const handlers = listeners.get(event);
				if (handlers) {
					for (const handler of handlers) {
						handler(...argsWithAck);
					}
				}
			}
		} catch (e) {
			console.error('Failed to parse incoming message', e);
		}
	});

	ws.on('close', () => {
		for (const room of [...rooms]) {
			socket.leave(room);
		}
		namespace.sockets.delete(id);
		const disconnectHandlers = listeners.get('disconnect');
		if (disconnectHandlers) {
			for (const handler of disconnectHandlers) {
				handler();
			}
		}
	});

	return socket;
}
