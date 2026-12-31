import { STATION_ID, STATION_KEY, stationIdFor } from '../shared/stationId.ts';
import { StationRoom } from './room.ts';

export { StationRoom };

export interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace<StationRoom>;
}

const refuse = (status: number, text: string) => new Response(text, { status });

/** Nur `/ws` kommt hier an; alles andere sind Dateien. */
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/ws') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return refuse(426, 'WebSocket erwartet');
    if (request.headers.get('Origin') !== url.origin) return refuse(403, 'Fremde Herkunft');

    const station = url.searchParams.get('station') ?? '';
    if (!STATION_ID.test(station)) return refuse(400, 'Unbekannte Station');

    // Der Schlüssel kommt als Subprotokoll statt in der Adresse, damit er in
    // keinem Protokoll landet.
    const protocols = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map(p => p.trim());
    if (protocols[0] === 'station') {
      const key = protocols[1] ?? '';
      if (!STATION_KEY.test(key) || (await stationIdFor(key)) !== station) return refuse(403, 'Falscher Schlüssel');
    } else if (protocols[0] !== 'client' || !/^[\w-]{8,64}$/.test(protocols[1] ?? '')) {
      return refuse(400, 'Unbekannte Rolle');
    }
    return env.ROOMS.get(env.ROOMS.idFromName(station)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
