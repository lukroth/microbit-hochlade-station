import { DurableObject } from 'cloudflare:workers';
import {
  CLOSE_REPLACED,
  MAX_MESSAGE_BYTES,
  parseJob,
  type JobForStation,
  type Result,
  type ResultFromStation,
  type StatusForClient,
  type StatusFromStation,
} from '../shared/protocol.ts';
import type { Env } from './index.ts';

const MAX_CLIENTS = 80;
const MIN_JOB_INTERVAL_MS = 1000;

type Attachment = { role: 'client'; client: string; lastJob: number } | { role: 'station'; status: StatusFromStation | null };

const attachment = (ws: WebSocket) => ws.deserializeAttachment() as Attachment;
const send = (ws: WebSocket, message: object) => {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // Schon geschlossen: Wer weg ist, bekommt nichts mehr.
  }
};

/**
 * Ein Raum pro Station: reicht Aufträge der Geräte an den PC weiter und dessen
 * Zustand zurück. Gespeichert wird nichts. Dank Hibernation kostet eine offene,
 * aber stille Verbindung keine Laufzeit.
 */
export class StationRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(request: Request): Promise<Response> {
    const [role, value] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map(p => p.trim());
    const { 0: client, 1: server } = new WebSocketPair();

    if (role === 'station') {
      for (const old of this.ctx.getWebSockets('station')) old.close(CLOSE_REPLACED, 'ersetzt');
      this.ctx.acceptWebSocket(server, ['station']);
      server.serializeAttachment({ role: 'station', status: null } satisfies Attachment);
    } else {
      if (this.ctx.getWebSockets('client').length >= MAX_CLIENTS) return new Response('Zu viele Geräte', { status: 503 });
      this.ctx.acceptWebSocket(server, ['client', `c:${value}`]);
      server.serializeAttachment({ role: 'client', client: value!, lastJob: 0 } satisfies Attachment);
      send(server, this.statusFor(value!));
    }
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': role! } });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE_BYTES) return ws.close(1009, 'zu gross');
    let data: unknown;
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }
    const from = attachment(ws);
    if (from.role === 'station') this.fromStation(ws, data as StatusFromStation | ResultFromStation);
    else this.fromClient(ws, from, data);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    if (attachment(ws).role === 'station') this.broadcast(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private fromStation(ws: WebSocket, data: StatusFromStation | ResultFromStation): void {
    // Eine ersetzte Station hat nichts mehr zu melden.
    if (this.station() !== ws) return;
    if (data.t === 'status') {
      ws.serializeAttachment({ role: 'station', status: data } satisfies Attachment);
      this.broadcast();
    } else if (data.t === 'result') {
      const { client, ...result } = data;
      for (const target of this.ctx.getWebSockets(`c:${client}`)) send(target, result);
    }
  }

  private fromClient(ws: WebSocket, from: Extract<Attachment, { role: 'client' }>, data: unknown): void {
    const job = parseJob(data);
    const fail = (id: string, reason: Result['reason']) => send(ws, { t: 'result', job: id, ok: false, reason } satisfies Result);
    if (job === null) {
      const id = (data as { job?: unknown } | null)?.job;
      return fail(typeof id === 'string' ? id.slice(0, 64) : '', 'ungueltig');
    }
    const now = Date.now();
    if (now - from.lastJob < MIN_JOB_INTERVAL_MS) return fail(job.job, 'beschaeftigt');
    ws.serializeAttachment({ ...from, lastJob: now } satisfies Attachment);
    const station = this.station();
    if (station === undefined) return fail(job.job, 'offline');
    send(station, { ...job, client: from.client } satisfies JobForStation);
  }

  /** Die gültige Station: bei einem Wechsel des Fensters die offene, neueste. */
  private station(except?: WebSocket): WebSocket | undefined {
    return this.ctx.getWebSockets('station').find(ws => ws !== except && ws.readyState === WebSocket.OPEN);
  }

  private statusFor(client: string, except?: WebSocket): StatusForClient {
    const station = this.station(except);
    const at = station && attachment(station);
    const status = at?.role === 'station' ? at.status : null;
    if (status === null || status === undefined) return { t: 'status', state: 'offline', name: '', mine: false };
    return { t: 'status', state: status.state, name: status.name, mine: status.owner === client };
  }

  private broadcast(except?: WebSocket): void {
    for (const ws of this.ctx.getWebSockets('client')) {
      const at = attachment(ws);
      if (at.role === 'client') send(ws, this.statusFor(at.client, except));
    }
  }
}
