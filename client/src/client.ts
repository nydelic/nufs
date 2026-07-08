export interface NufsEventsMap {
	[event: string]: (...args: any[]) => void;
}

interface NufsPayload {
	event: string;
	args: any[];
}

export type NufsClient<C2SEvents extends NufsEventsMap, S2CEvents extends NufsEventsMap> = {
	// Native lifecycle binders
	onConnect: (listener: () => void) => void;
	offConnect: (listener: () => void) => void;
	onDisconnect: (listener: (code: number, reason: string) => void) => void;
	offDisconnect: (listener: (code: number, reason: string) => void) => void;
	onError: (listener: (error: Event) => void) => void;
	offError: (listener: (error: Event) => void) => void;

	// Custom event binders
	addEventListener: <Ev extends keyof S2CEvents>(event: Ev, listener: S2CEvents[Ev]) => void;
	removeEventListener: <Ev extends keyof S2CEvents>(event: Ev, listener: S2CEvents[Ev]) => void;

	// Custom event emitter
	send: <Ev extends keyof C2SEvents>(event: Ev, ...args: Parameters<C2SEvents[Ev]>) => void;

	// Full teardown
	destroy: () => void;
};

export function createNufsClient<C2SEvents extends NufsEventsMap, S2CEvents extends NufsEventsMap>(
	ws: WebSocket
): NufsClient<C2SEvents, S2CEvents> {
	// Custom domain events
	const customListeners = new Map<keyof S2CEvents, Set<Function>>();

	// Native lifecycle events (Now supporting multiple listeners)
	const connectListeners = new Set<() => void>();
	const disconnectListeners = new Set<(code: number, reason: string) => void>();
	const errorListeners = new Set<(error: Event) => void>();

	// ==========================================
	// INTERNAL HANDLERS (Stable References)
	// ==========================================
	// We need stable function references so we can pass them to
	// ws.removeEventListener later if we want to destroy the client entirely.

	const handleOpen = () => {
		connectListeners.forEach((fn) => fn());
	};

	const handleClose = (e: CloseEvent) => {
		disconnectListeners.forEach((fn) => fn(e.code, e.reason));
	};

	const handleError = (e: Event) => {
		errorListeners.forEach((fn) => fn(e));
	};

	const handleMessage = (messageEvent: MessageEvent) => {
		try {
			const payload = JSON.parse(messageEvent.data) as NufsPayload;
			const eventName = payload.event as keyof S2CEvents;

			const listeners = customListeners.get(eventName);
			if (listeners) {
				// Execute all subscribed listeners for this event
				listeners.forEach((fn) => fn(...payload.args));
			}
		} catch (err) {
			console.error('Nufs failed to parse incoming message', err);
		}
	};

	// ==========================================
	// NATIVE WEBSOCKET WIRE-UP (Event Listeners)
	// ==========================================
	ws.addEventListener('open', handleOpen);
	ws.addEventListener('close', handleClose);
	ws.addEventListener('error', handleError);
	ws.addEventListener('message', handleMessage);

	// ==========================================
	// PUBLIC API
	// ==========================================
	return {
		// Native lifecycle binders
		onConnect: (listener: () => void): void => {
			connectListeners.add(listener);
		},
		offConnect: (listener: () => void): void => {
			connectListeners.delete(listener);
		},

		onDisconnect: (listener: (code: number, reason: string) => void): void => {
			disconnectListeners.add(listener);
		},
		offDisconnect: (listener: (code: number, reason: string) => void): void => {
			disconnectListeners.delete(listener);
		},

		onError: (listener: (error: Event) => void): void => {
			errorListeners.add(listener);
		},
		offError: (listener: (error: Event) => void): void => {
			errorListeners.delete(listener);
		},

		// Custom event binders
		addEventListener: <Ev extends keyof S2CEvents>(event: Ev, listener: S2CEvents[Ev]): void => {
			if (!customListeners.has(event)) {
				customListeners.set(event, new Set());
			}
			customListeners.get(event)!.add(listener);
		},

		// Custom event unbinders
		removeEventListener: <Ev extends keyof S2CEvents>(event: Ev, listener: S2CEvents[Ev]): void => {
			const listeners = customListeners.get(event);
			if (listeners) {
				listeners.delete(listener);
				if (listeners.size === 0) {
					customListeners.delete(event);
				}
			}
		},

		// Custom event emitter
		send: <Ev extends keyof C2SEvents>(event: Ev, ...args: Parameters<C2SEvents[Ev]>): void => {
			if (ws.readyState === WebSocket.OPEN) {
				const payload: NufsPayload = { event: event as string, args };
				ws.send(JSON.stringify(payload));
			} else {
				console.warn(`Nufs: Cannot send event '${event as string}'. WebSocket is not open.`);
			}
		},

		// Full teardown: cleans up raw WebSocket listeners to prevent memory leaks
		destroy: (): void => {
			ws.removeEventListener('open', handleOpen);
			ws.removeEventListener('close', handleClose);
			ws.removeEventListener('error', handleError);
			ws.removeEventListener('message', handleMessage);
			ws.close();

			customListeners.clear();
			connectListeners.clear();
			disconnectListeners.clear();
			errorListeners.clear();
		}
	};
}
