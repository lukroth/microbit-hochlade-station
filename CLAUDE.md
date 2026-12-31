# micro:bit-Station

Was das ist und wie es gebaut ist: [`README.md`](README.md). **Zu Beginn jeder
Sitzung [`OFFEN.md`](OFFEN.md) lesen**, sagen, wo es steht und was als Nächstes
kommt, und Erledigtes dort abhaken.

- Dieses Repo ist **öffentlich**. Keine Secrets, Konto- oder Personendaten,
  Schulnamen und nicht die Adresse der ausgelieferten Station: nicht in Dateien,
  Commits oder Protokollen.
- Texte auf Deutsch in Schweizer Schreibung («ss»), geschlechtsneutral und ohne
  technische Einzelheiten. «Gerät» oder «Tablet oder Telefon», nicht eine Marke.
- `npm ci`, dann vor jedem Push `npm run build`, `npm test` und `npm run test:e2e`.
  Port 8787 muss dafür frei sein; ein alter `wrangler dev` dort verfälscht den Lauf.
  Die E2E-Tests laden das echte WebTigerPython von `webtigerpython.ethz.ch`.
- Gearbeitet wird direkt auf `main`. Jeder Push dort liefert aus, wenn die Tests grün sind.
- `vendor/` bleibt unverändert, ein Fork von WebTigerPython ist nicht nötig.
- Der Server speichert und protokolliert nichts.
