# micro:bit-Station (Prototyp)

Programme vom Tablet oder Telefon über einen Windows-PC auf einen micro:bit
laden: am PC einstecken, auf dem eigenen Gerät «Laden» drücken, fertig. Das
Gerät braucht nur einen Browser, egal ob iOS oder Android.

```
Gerät /          WebTigerPython der ETH im Iframe, Name, Knopf «Laden»
  │ WebSocket
Worker  /ws      ein Durable Object pro Station, reicht nur durch
  │ WebSocket
PC    /station   baut die Hex-Datei und lädt sie über WebUSB
```

- **Wem gehört der micro:bit?** Wer als Erstes lädt, bis er ausgesteckt wird
  (`src/station/machine.ts`). Davor ist er für alle frei: Steckt Mia ein und
  drückt Noah zuerst, landet Noahs Programm darauf. Der PC zeigt den Namen gross.
- **Gespeichert** wird auf dem Server nichts. Programm und Name liegen im
  Browser des Geräts.
- **Der Code der Station** ist aus einem Schlüssel abgeleitet, den nur der PC
  kennt. Wer den Code hat, kann senden, sich aber nicht als Station ausgeben.

## Einrichten

Schritt für Schritt, mit dem aktuellen Stand: [`OFFEN.md`](OFFEN.md). Es braucht
ein beliebiges Cloudflare-Konto und zwei Secrets im Repo, `CLOUDFLARE_API_TOKEN`
und `CLOUDFLARE_ACCOUNT_ID`. Danach liefert jeder Push auf `main` aus.

Der Gratisplan genügt: 100'000 Aufrufe pro Tag für das ganze Konto, die Seiten
selbst zählen nicht.

## Abbauen

1. An jedem eingerichteten PC die Freigabe entfernen: auf der Station unter *PC
   einrichten oder aufräumen*. Ist die Station schon weg, in der
   Eingabeaufforderung als Administrator:

   ```bat
   reg delete "HKLM\SOFTWARE\Policies\Google\Chrome" /v WebUsbAllowDevicesForUrls /f
   reg delete "HKLM\SOFTWARE\Policies\Microsoft\Edge" /v WebUsbAllowDevicesForUrls /f
   ```
2. Actions → *Abbauen* → *Run workflow*: löscht den Worker samt Adresse.
3. Das API-Token bei Cloudflare löschen, dann die zwei Secrets oder das ganze Repo.

## Lokal

```bash
npm ci
npm test
npm run test:e2e
npm run dev   # http://localhost:8787/station, mit Attrappe statt micro:bit
```

In der Attrappe steckt man in der Browserkonsole ein: `fake.plug('a')`,
`fake.unplug('a')`.

## Herkunft

`vendor/webtigerpython/` ist unverändert aus WebTigerPython 1.9.2 der ETH
([webtp-core](https://gitlab.inf.ethz.ch/public-dkomm/webtp/webtp-core), Commit
`6d383036c461cb85c609e772a38251870f644eae`): `TigerPythonUtils.ts` und
`robotContext.py` unter MPL 2.0, MicroPython für den micro:bit unter MIT
(`LICENSE-micropython`). Was auf den micro:bit kommt, setzt
`src/station/program.ts` gleich zusammen wie dort.
