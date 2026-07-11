import type { WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import { createNufsSocket, type NufsSocket, type SocketConnectionHandler } from './socket';

export interface NufsNamespace<
	TClientToServerEvents extends {},
	TServerToClientEvents extends {},
	TSocketData extends {}
> {
	sockets: Map<string, NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>>;
	rooms: Map<string, Set<string>>;
	join(socketId: string, room: string): void;
	leave(socketId: string, room: string): void;
	onconnect(
		socketConnectionHandler: (
			socket: NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>
		) => void
	): void;
	handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void>;
}

export function createNufsNamespace<
	TClientToServerEvents extends {},
	TServerToClientEvents extends {},
	TSocketData extends {}
>(
	socketOnConnect: SocketConnectionHandler<TSocketData>
): NufsNamespace<TClientToServerEvents, TServerToClientEvents, TSocketData> {
	const sockets = new Map<
		string,
		NufsSocket<TClientToServerEvents, TServerToClientEvents, TSocketData>
	>();
	const rooms = new Map<string, Set<string>>();
	const socketConnectionHandlers: Array<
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
		onconnect(socketConnectionHandler): void {
			socketConnectionHandlers.push(socketConnectionHandler);
		},
		async handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void> {
			const socket = await createNufsSocket<
				TClientToServerEvents,
				TServerToClientEvents,
				TSocketData
			>(ws, namespace, request, socketOnConnect);
			sockets.set(socket.id, socket);

			for (const socketConnectionHandler of socketConnectionHandlers) {
				socketConnectionHandler(socket);
			}
		}
	};

	return namespace;
}
