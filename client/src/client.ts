import { nufs } from './log';
import { createNufsSocketClient, type NufsEventsMap, type NufsSocketClient } from './socket-client';

export type BuildConnnectionQuery = () => Record<string, string> | Promise<Record<string, string>>;

export function createNufsClient<C2SEvents extends NufsEventsMap, S2CEvents extends NufsEventsMap>(
	/** The origin of the server to connect to. Example: "http://localhost:3000" */
	serverOrigin: string,
	/** The path on the server to connect to. Example: "/ws" */
	serverPath: string,
	/** The number of times to retry the connection. */
	retryCount: number,
	/**
	 * Function to build the query parameters for the connection URL. Can be synchronous or asynchronous.
	 * Gets called every time a new connection is made
	 */
	buildConnectionQuery: BuildConnnectionQuery,
	/**
	 * Callback function that gets called when the socket is created.
	 * Gets called every time a new connection is made
	 */
	onClientCreated: (client: NufsSocketClient<C2SEvents, S2CEvents>) => void,
	/**
	 * Callback function that gets called when an error occurs.
	 */
	onError?: (err?: Error) => void
): void {
	async function connect(retriesLeft: number): Promise<void> {
		const wsUrl = new URL(serverPath, serverOrigin);
		nufs.info(`Creating NufsClient to connect to ${wsUrl.toString()}`);

		try {
			const connectionQuery = await buildConnectionQuery();
			const queryParams = new URLSearchParams(connectionQuery);
			wsUrl.search = queryParams.toString();
		} catch (error) {
			nufs.error('Error building connection query:', error);
			onError?.(
				error instanceof Error ? error : new Error('unknown error building connection query')
			);
		}

		const client = createNufsSocketClient<C2SEvents, S2CEvents>(new WebSocket(wsUrl.toString()));

		client.onClose((code, reason) => {
			nufs.debug(`Disconnected from websocket. Code: ${code}, Reason: ${reason}`);
			if (retriesLeft > 0) {
				nufs.info(`Retrying connection... (${retriesLeft} retries left)`);
				connect(retriesLeft - 1);
			} else {
				nufs.error('No more retries left. Connection failed.');
				onError?.(new Error('No more retries left. Connection failed.'));
			}
		});

		client.onError((error) => {
			nufs.error('Error in websocket connection:', error);
			onError?.(
				error instanceof Error ? error : new Error('unknown error in websocket connection')
			);
		});

		client.onOpen(() => {
			nufs.info(`Connection opened to websocket at ${wsUrl.toString()}`);
		});

		onClientCreated(client);
	}

	connect(retryCount);
}
