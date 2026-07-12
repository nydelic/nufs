import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type { IncomingMessage } from 'http';
import { parse, type UrlWithParsedQuery } from 'url';
import type { NufsNamespace } from './namespace';

type BaseEventMap = {
	[key: string]: (...args: any[]) => void;
};

type EventId<T extends BaseEventMap> = T extends {
	[K in infer U]: (...args: any[]) => void;
}
	? U
	: never;

type EventArgs<T extends BaseEventMap, K extends EventId<T>> = T[K] extends (
	...args: infer A
) => void
	? A
	: never;

type BaseSocketClientToServerEvents = {
	disconnect: () => void;
};

export interface NufsSocket<
	TClientToServerEvents extends BaseEventMap,
	TServerToClientEvents extends BaseEventMap,
	TSocketData extends {}
> {
	id: string;
	data: TSocketData;
	rooms: Set<string>;
	join(room: string): void;
	leave(room: string): void;
	on<K extends EventId<TClientToServerEvents & BaseSocketClientToServerEvents>>(
		event: K,
		handler: (...args: EventArgs<TClientToServerEvents & BaseSocketClientToServerEvents, K>) => void
	): void;
	send<K extends EventId<TServerToClientEvents>>(
		event: K,
		...args: EventArgs<TServerToClientEvents, K>
	): void;
}

type AckPayloadArgC2S = {
	__ackId: string;
};
function isAckPayloadArgC2S(payload: any): payload is AckPayloadArgC2S {
	return payload && typeof payload.__ackId === 'string';
}

export type SocketConnectionHandler<TSocketData extends {}> = (
	socketId: string,
	parsedUrl: UrlWithParsedQuery
) => TSocketData | Promise<TSocketData>;

export async function createNufsSocket<
	TClientToServerEvents extends BaseEventMap,
	TServerToClientEvents extends BaseEventMap,
	TSocketData extends {}
>(
	ws: WebSocket,
	namespace: NufsNamespace<TClientToServerEvents, TServerToClientEvents, TSocketData>,
	request: IncomingMessage,
	onconnect: SocketConnectionHandler<TSocketData>
): Promise<{
	socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>;
	handleMessage: (dataMsg: WebSocket.RawData, isBinary: boolean) => void;
}> {
	const socketId = randomUUID();
	const listeners = new Map<string | symbol | number, Function[]>();
	const parsedUrl = parse(request.url || '', true);

	const data: TSocketData = await onconnect(socketId, parsedUrl);

	const rooms = new Set<string>();

	const socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData> = {
		id: socketId,
		data,
		rooms,
		join(room: string): void {
			rooms.add(room);
			namespace.join(socketId, room);
		},
		leave(room: string): void {
			rooms.delete(room);
			namespace.leave(socketId, room);
		},
		on<K extends EventId<TClientToServerEvents & BaseSocketClientToServerEvents>>(
			event: K,
			handler: (
				...args: EventArgs<TClientToServerEvents & BaseSocketClientToServerEvents, K>
			) => void
		): void {
			if (!listeners.has(event)) {
				listeners.set(event, []);
			}
			listeners.get(event)!.push(handler);
		},
		send<K extends EventId<TServerToClientEvents>>(
			event: K,
			...args: EventArgs<TServerToClientEvents, K>
		): void {
			const message = {
				type: 'event',
				event,
				args
			};
			ws.send(JSON.stringify(message));
		}
	};

	function handleMessage(dataMsg: WebSocket.RawData, isBinary: boolean) {
		if (isBinary) {
			debug('Binary messages are not supported');
			return;
		}
		try {
			const message = JSON.parse(dataMsg.toString());
			debug(`Received message from socket ${socketId}:`, message);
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
							debug(`Sending acknowledgment for event '${event}' with ${ackArgs.length} args`);
							ws.send(JSON.stringify(ackMessage));
						};
					}
					return arg;
				});

				const eventHandlers = listeners.get(event);
				debug(`Handling event '${event}' with args:`, argsWithAck);
				if (eventHandlers) {
					debug(`Invoking ${eventHandlers.length} handlers for event '${event}'`);
					for (const eventHandler of eventHandlers) {
						eventHandler(...argsWithAck);
					}
				} else {
					console.error(`No handlers registered for event '${event}'`);
				}
			}
		} catch (e) {
			console.error('Failed to parse incoming message', e);
		}
	}

	ws.on('close', () => {
		for (const room of [...rooms]) {
			socket.leave(room);
		}
		namespace.sockets.delete(socketId);
		const disconnectHandlers = listeners.get('disconnect');
		if (disconnectHandlers) {
			for (const handler of disconnectHandlers) {
				handler();
			}
		}
	});

	return { socket, handleMessage };
}
