/**
 * WebSocket, der sich selbst wieder verbindet. Mit wachsenden Pausen, damit
 * vergessene Fenster den Server nicht unnötig beschäftigen.
 */
const PING_MS = 45_000;
const PONG_TIMEOUT_MS = 10_000;
const RETRY_MAX_MS = 60_000;

export interface SocketOptions {
  station: string;
  protocols: [role: 'client' | 'station', value: string];
  onOpen?: () => void;
  onMessage: (data: unknown) => void;
  onDown: () => void;
  /** Schliesscode, nach dem nicht neu verbunden wird. */
  finalCode?: number;
  onFinal?: () => void;
}

export function connect(options: SocketOptions) {
  let ws: WebSocket | null = null;
  let attempts = 0;
  let retry: number | undefined;
  let ping: number | undefined;
  let pong: number | undefined;
  let ended = false;

  function open(): void {
    window.clearTimeout(retry);
    const url = new URL('/ws', location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('station', options.station);
    const socket = new WebSocket(url, options.protocols);
    ws = socket;
    socket.onopen = () => {
      ping = window.setInterval(check, PING_MS);
      options.onOpen?.();
    };
    socket.onmessage = event => {
      attempts = 0;
      if (event.data === 'pong') window.clearTimeout(pong);
      else options.onMessage(JSON.parse(event.data as string));
    };
    socket.onclose = event => down(socket, event.code);
  }

  function down(socket: WebSocket, code: number): void {
    if (ws !== socket) return;
    ws = null;
    window.clearInterval(ping);
    window.clearTimeout(pong);
    options.onDown();
    if (ended) return;
    if (code === options.finalCode) {
      ended = true;
      options.onFinal?.();
      return;
    }
    const wait = Math.min(RETRY_MAX_MS, 1000 * 2 ** attempts++) * (0.75 + Math.random() / 2);
    retry = window.setTimeout(open, wait);
  }

  /** Lebt die Verbindung noch? Ein schlafendes Gerät merkt es sonst nicht. */
  function check(): void {
    const socket = ws;
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send('ping');
    window.clearTimeout(pong);
    pong = window.setTimeout(() => {
      socket.close();
      down(socket, 0);
    }, PONG_TIMEOUT_MS);
  }

  function wake(): void {
    if (ended || document.visibilityState !== 'visible') return;
    if (ws === null) open();
    else check();
  }

  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  open();

  return {
    send(message: object): boolean {
      if (ws?.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify(message));
      return true;
    },
    close(): void {
      ended = true;
      window.clearTimeout(retry);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      ws?.close();
    },
  };
}
