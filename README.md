# Hoprift Studio

Studio ist eine eigenständige React- und TypeScript-App. Das Vercel-Projekt hoprift-studio liefert sie unter `https://studio.hoprift.ahsmus.com/` aus. Der Einstieg „Go to Studio“ liegt im angemeldeten Profil.

## Konzept

- **Der Token-Button** zeigt beim Überfahren den Plan und das Guthaben aus `/api/me`. Tokens entsprechen dem Feld `credits`. Usage zählt Spielstarts der aktuell gespeicherten Projekte. Der Editor verbraucht keine Tokens.
- **Create game** erstellt aus dem Prompt ein Projekt und öffnet den Chat unter `/project/<id>`. Der lokale Prototyp erkennt deutsche und englische Stichwörter für Spielmodus, Schwierigkeit und Spielwelt. Über die Sidebar lassen sich mehrere Chats pro Projekt anlegen. Alle bearbeiten dieselbe Spielkonfiguration. Bis zu drei Bilder pro Nachricht werden lokal verkleinert und als Farbreferenz für die Spielwelt verwendet. Eine explizite Textangabe hat Vorrang. Unter **Settings** lassen sich diese Werte und der Titel manuell bearbeiten.
- **History** zeigt die letzten 20 Versionen pro Projekt. Eine Wiederherstellung erzeugt eine neue Version und behält Chat und Spielstände bei. **Duplicate** startet ein separates Projekt mit derselben Konfiguration und leerem Verlauf.
- **Live preview** unterstützt Desktopbreite, Handybreite, Vollbild und Neustart. **Play** startet eine 30-Sekunden-Runde. Mit Pfeiltasten oder per Touch sammelt man Sterne oder weicht Hindernissen aus. In der Bibliothek öffnet **Edit** den Projektchat. Kopieren und Löschen stehen unter **Settings** zur Verfügung.

Projekte und Rekorde liegen im localStorage des jeweiligen Origins, getrennt nach Profilcode. Beim Löschen der Browserdaten gehen sie verloren. Es gibt noch keine Cloud-Synchronisierung, KI-Generierung, Veröffentlichung oder serverseitige Verbrauchshistorie.

## Entwicklung

Mit Node 24 `npm ci`, dann `npm run dev`. Studio läuft unter http://127.0.0.1:5194/. Für die Anmeldung die Hoprift-Plattform auf 127.0.0.1:5189 und die Dienste für Auth und API auf 5190 und 5191 starten. Für den Browsertest muss die Plattform auf Port 5189 laufen. Die API wird simuliert.

`npm run build` prüft die Typen und baut die App. `npm test` startet Vite und prüft die Abläufe mit simulierten Konten in Edge. Mit STUDIO_URL kann der Test auch gegen eine laufende Plattform ausgeführt werden.

Das Social-Media-Bild in `public/og.png` lässt sich mit `node social-card.mjs` aus dem Studio-Icon und dem Spielcover neu rendern. Das Skript verwendet Edge oder den Browser aus `BRAVE_PATH`.

## Deployment

Bei jedem Push auf `main` in `hoprift/studio` erstellt Vercel automatisch ein Produktionsdeployment für [Hoprift Studio](https://studio.hoprift.ahsmus.com/). Ein zusätzlicher Push ins Plattform-Repo ist dafür nicht nötig.

Das eigenständige Vercel-Projekt hoprift-studio baut mit `npm run build` nach `dist`.
Hoprift leitet alte /studio-Links auf die Studio-Subdomain weiter. Die eingebettete Kontoseite auf Hoprift prüft die Sitzung. Sie übergibt Profil und bisherige lokale Projekte an die Studio-Domain. Cookies und Tokens bleiben bei Hoprift. Der Import erfolgt nur, wenn der Projektbestand für dieses Konto auf der neuen Domain noch nicht angelegt wurde.
