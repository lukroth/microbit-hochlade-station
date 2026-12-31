# Stand und offene Schritte

Der Prototyp ist fertig gebaut, aber noch nie ausgeliefert: Es fehlt ein
Cloudflare-Konto. Erledigtes hier abhaken.

## 1. Cloudflare-Konto einrichten (von Hand)

Der Gratisplan genügt, eine Domain braucht es nicht.

- [ ] Konto auf <https://dash.cloudflare.com/sign-up> anlegen und die E-Mail-Adresse bestätigen.
- [ ] *Workers & Pages* öffnen und die `workers.dev`-Subdomain wählen. Ohne sie
      scheitert das erste Ausliefern. Ihr Name steht später in der Adresse:
      `microbit-station.<Subdomain>.workers.dev`.
- [ ] *Manage Account → Account API Tokens*: ein Token mit der einen Berechtigung
      *Workers Scripts: Edit* erstellen. Reicht sie nicht, die Vorlage «Edit
      Cloudflare Workers» nehmen. Das Token wird nur einmal angezeigt.
- [ ] Die Account ID kopieren (*Workers & Pages*, rechte Spalte).
- [ ] Auf GitHub unter *Settings → Secrets and variables → Actions* zwei
      *Repository secrets* anlegen: `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID`.

Das Token gehört nur dorthin: nie in den Chat, in eine Datei oder in einen Commit.

## 2. Ausliefern (kann Claude)

- [ ] *Actions → Prüfen und ausliefern → Run workflow* auf `main`, oder:
      `gh api -X POST repos/{owner}/{repo}/actions/workflows/ausliefern.yml/dispatches -f ref=main`.
      Beide Jobs müssen grün sein.
- [ ] Die Adresse in Cloudflare unter *Workers & Pages → microbit-station*
      nachsehen. Im Protokoll auf GitHub ist sie absichtlich verdeckt, weil es öffentlich ist.

Bis die Secrets da sind, ist der Job `ausliefern` bei jedem Push rot. Das ist
erwartet, solange `pruefen` grün ist.

## 3. Mit echten Geräten testen (von Hand)

Automatisch geprüft ist alles nur mit einem simulierten micro:bit, in Chromium unter Linux.

- [ ] Windows-PC: `<Adresse>/station` in Chrome öffnen, unten *PC einrichten oder
      aufräumen*, Freigabe per Datei oder per Befehl setzen, Browser neu starten.
      Unter `chrome://policy` muss `WebUsbAllowDevicesForUrls` stehen.
- [ ] micro:bit einstecken: Chrome fragt nicht nach, die Station zeigt «Bereit».
- [ ] Vom Tablet und vom Telefon laden (iOS mit Safari und Android), auch
      nacheinander auf verschiedene micro:bits. Das Programm läuft, der Name erscheint gross.
- [ ] Ein Programm mit Roboter (`mbrobot`) auf dem echten Roboter ausprobieren.
- [ ] Dasselbe ohne Admin-Rechte: Knopf *Eingesteckten micro:bit freigeben*, danach
      aus- und wieder einstecken. Chrome soll nicht nochmals fragen.
- [ ] Die Freigabe wieder entfernen und unter `chrome://policy` kontrollieren.

## Kleinigkeiten

- [ ] `actions/checkout` und `actions/setup-node` in `.github/workflows/` von v4
      auf die neueste Version heben (GitHub warnt wegen Node.js 20).
