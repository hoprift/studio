# Hoprift Studio

Studio ist eine eigenständige React- und TypeScript-App. Das Vercel-Projekt hoprift-studio liefert sie unter `https://studio.hoprift.ahsmus.com/` aus. Der Einstieg „Go to Studio“ liegt im angemeldeten Profil.

## Konzept

- **Der Token-Button** zeigt beim Überfahren den Plan und das Guthaben aus `/api/me`. Tokens entsprechen dem Feld `credits`. Usage zählt Spielstarts der aktuell gespeicherten Projekte. Der Editor verbraucht keine Tokens.
- **Create game** erstellt aus dem Prompt ein Projekt und öffnet den Chat unter `/project/<id>`. Der lokale Prototyp erkennt deutsche und englische Stichwörter für Spielmodus, Schwierigkeit und Spielwelt. Über die Sidebar lassen sich mehrere Chats pro Projekt anlegen. Alle bearbeiten dieselbe Spielkonfiguration. Bis zu drei Bilder pro Nachricht werden lokal verkleinert und als Farbreferenz für die Spielwelt verwendet. Eine explizite Textangabe hat Vorrang. Unter **Settings** lassen sich diese Werte und der Titel manuell bearbeiten.
- **History** zeigt lokal die letzten 20 Versionen pro Projekt und im Kontomodus die gespeicherten Serverversionen. Eine Wiederherstellung erzeugt eine neue Version und behält Chat und Spielstände bei. **Duplicate** startet ein separates Projekt mit derselben Konfiguration und leerem Verlauf.
- **Live preview** unterstützt Desktopbreite, Handybreite, Vollbild und Neustart. **Play** startet eine 30-Sekunden-Runde. Mit Pfeiltasten oder per Touch sammelt man Sterne oder weicht Hindernissen aus. In der Bibliothek öffnet **Edit** den Projektchat. Kopieren und Löschen stehen unter **Settings** zur Verfügung.

## Frischer Checkout

Node.js 24.2 oder neuer und npm verwenden. Alle für den Build benötigten privaten Pakete und die Testwelt sind in Studio enthalten. Die öffentlichen npm-Abhängigkeiten werden über das Lockfile installiert.

```sh
npm ci
npm run build
npm test
npm run dev
```

Der lokale Einstieg [Studio ohne Anmeldung](http://127.0.0.1:5194/?local) ist nur im Entwicklungsmodus verfügbar. Er speichert in einem eigenen Browserprofil unter `hoprift.studio.v1.offline`. Die normale [Studio-Startseite](http://127.0.0.1:5194/) verlässt diesen Modus. Für Konten zusätzlich Landing auf 127.0.0.1:5189 und die Dienste für Auth und API auf 5190 und 5191 starten.

### Switchback spielen

**Try Switchback** erstellt ein gespeichertes Projekt. Mit **Play** starten, mit ↑ beschleunigen, mit ↓ rückwärts fahren und mit ← und → lenken. Auf Touchscreens die eingeblendeten Pfeile halten. Alle drei Tore in Reihenfolge durchfahren. **Restart preview** öffnet eine frische Runde. Unter **Settings** 90 Sekunden wählen, speichern und unter **History** den 60-Sekunden-Stand wiederherstellen. Im Chat funktionieren auch „90 seconds“ und „60 seconds“.

- `player/definition.ts` legt Schema 1, Spieltyp, Kern-Version, Forma-Pin, Spawn, Tore und erlaubte Dauer fest. Das reproduzierbare Forma-Paket Switchback hat Revision 0 und keine externen Bibliotheks-Assets. Kern prüft Manifest und Paketdateien. Die 2D-Draufsicht zeichnet die geprüften Boxen und Tormarker aus dem Forma-Profil. Der Spielzustand stammt aus `kern.open` mit `markerRound` bei 60 Hz. Die lokale Vorschau nutzt den flüchtigen SDK-Speicher.
- Für den Build liegen `vendor/kern-runtime-0.21.0.tgz` aus racing und der offizielle Game-Export von Hoprift SDK 1.2.0 bei. Zur Aktualisierung des SDK im SDK-Checkout `node export.mjs ../Studio game` aufrufen. Das optionale `node --import ../agent-threejs-os/node_modules/tsx/dist/loader.mjs course.mjs` erzeugt die Welt mit dem installierten Forma-Nachbarprojekt neu. Geänderte Pins müssen in Studio und der Projekt-API gemeinsam freigegeben werden. Git darf die Paketbytes nicht durch Zeilenumbruchkonvertierung verändern.

### Speicherung und Konten

Ohne `studioApi:1` in der Profilnachricht bleibt Studio lokal. Mit dieser Fähigkeit nutzt `store.ts` über die Landing-Brücke `hoprift.studio.request` und `hoprift.studio.response` für die REST-Ressource `/api/studio/projects`. Schreibzugriffe tragen eine UUID und bei bestehenden Projekten die erwartete Serverversion. Nach einem Konflikt neu laden. Ein Fehler schaltet nicht automatisch auf lokale Schreibzugriffe um.

**Import local games** kopiert die aktuellen lokalen Projektstände des angemeldeten Kontos einschließlich Chats und Rekorden. Die lokale Historie bleibt im Browser. Der Server beginnt mit Version 1. Gleiche IDs werden übersprungen und eine pro Konto und Projekt gespeicherte Anforderungs-ID schützt vor Wiederholung. Ein Kontowechsel trennt laufende Anfragen und entfernt die bisherige Vorschau.

### Tests

`npm test` startet die Vite-Server auf 5194 und 5195 und verwendet Edge oder den Chromium-Pfad in `BRAVE_PATH`. Der Standardlauf simuliert die Kontobrücke und den Projektspeicher. Er prüft beide Spielarten, die echte Kern-Simulation, Import, Restore, Versionskonflikte, getrennte Browserprofile und Kontowechsel. In PowerShell prüft `$env:TEST_BUILD='1'` vor `npm test` die zuvor gebauten Dateien in einem Offline-Browserkontext. Die Produktionsadressen werden lokal abgefangen.

Für den zusätzlichen Windows-Integrationstest in einer neuen PowerShell `$env:STUDIO_INTEGRATION='1'` setzen und `npm test` starten. Dazu müssen `../hoprift` mit der Kontobrücke, die gebaute Debug-API unter `../gameengine/platform/api/target/debug` und `pg` sowie Embedded PostgreSQL in `../gameengine/platform/node_modules` vorhanden sein. Alternativ kann `PG_BIN` auf das PostgreSQL-bin-Verzeichnis zeigen. Der Test verwendet eine temporäre Datenbank mit zwei Testkonten und eigenen Testanmeldungen. Er startet keine externen Dienste.

Das Social-Media-Bild in `public/og.png` lässt sich mit `node social-card.mjs` aus dem Studio-Icon und dem Spielcover neu rendern. Das Skript verwendet Edge oder den Browser aus `BRAVE_PATH`.

## Deployment

Bei jedem Push auf `main` in `hoprift/studio` erstellt Vercel automatisch ein Produktionsdeployment für [Hoprift Studio](https://studio.hoprift.ahsmus.com/). Ein zusätzlicher Push ins Plattform-Repo ist dafür nicht nötig.

Der bestehende Studio-Build liefert `dist` unter `https://studio.hoprift.ahsmus.com` aus. Das zweite Build-Ergebnis `dist-player` benötigt eine eigene statische Origin unter `https://preview.hoprift.ahsmus.com`. Diese Adresse ist in `Player.tsx` festgelegt. Die lokale Origin ist `http://localhost:5195`. Der Pfad im selben Studio-Deployment ist kein Ersatz für die getrennte Origin.

Für das separate Hosting die CSP und Referrer-Header aus `dist-player/vercel.json` anwenden, WASM als `application/wasm` ausliefern und keine Kontocookies für die Player-Domain setzen. Die Vorschau erhält ausschließlich Projekt-ID und geprüfte Definition. Beide Seiten prüfen Origin und Fenster. Die Kontobrücke bleibt in Studio. Bei fehlender Player-Origin erscheint eine Fehlermeldung.
