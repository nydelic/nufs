import type { WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import { createNufsSocket, type NufsSocket } from './socket';

export interface NufsNamespace<
	TClientToServerEvents extends {},
	TServerToClientEvents extends {},
	TSocketData extends {}
> {
	sockets: Map<string, NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>>;
	rooms: Map<string, Set<string>>;
	join(socketId: string, room: string): void;
	leave(socketId: string, room: string): void;
	on(
		event: 'connection',
		handler: (socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>) => void
	): void;
	handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void>;
}

export function createNufsNamespace<
	TClientToServerEvents extends {},
	TServerToClientEvents extends {},
	TSocketData extends {}
>(): NufsNamespace<TClientToServerEvents, TServerToClientEvents, TSocketData> {
	const sockets = new Map<
		string,
		NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>
	>();
	const rooms = new Map<string, Set<string>>();
	const socketHandlers: Array<
		(socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>) => void
	> = [];

	const namespace: NufsNamespace<TClientToServerEvents, TServerToClientEvents, TSocketData> = {
		sockets,
		rooms,
		join(socketId: string, room: string): void {
			if (!rooms.has(room)) {
				rooms.set(room, new Set());
			}
			rooms.get(room)!.add(socketId);
		},
		leave(socketId: string, room: string): void {
			const roomSet = rooms.get(room);
			if (roomSet) {
				roomSet.delete(socketId);
				if (roomSet.size === 0) {
					rooms.delete(room);
				}
			}
		},
		on(event, handler): void {
			if (event === 'connection') {
				socketHandlers.push(handler);
			}
		},
		async handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void> {
			const socket = createNufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>(
				ws,
				namespace,
				request
			);
			sockets.set(socket.id, socket);

			for (const handler of socketHandlers) {
				handler(socket);
			}
		}
	};

	return namespace;
}
