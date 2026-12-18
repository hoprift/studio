# Hoprift Studio

Studio ist eine eigenständige React- und TypeScript-App. Hoprift bindet sie als eigene Seite unter `/studio/` ein. Der Einstieg „Go to Studio“ liegt im angemeldeten Profil.

## Konzept

- **My games** zeigt den Plan und das Guthaben aus `/api/me`. Tokens entsprechen dem Feld `credits`. Usage zählt Spielstarts der aktuell gespeicherten Projekte. Der Editor verbraucht keine Tokens.
- **New game** öffnet den Editor. Man wählt Spielmodus, Schwierigkeit und Spielwelt. Die Vorschau zeigt Motiv und Regeln. Wer noch keine Projekte hat, kann auch eine der drei Vorlagen direkt kopieren.
- **Play** startet eine 30-Sekunden-Runde. Mit Pfeiltasten oder per Touch sammelt man Sterne oder weicht Hindernissen aus. In der Bibliothek kann man Projekte suchen, ändern, kopieren und löschen.

Projekte und Rekorde liegen im localStorage des jeweiligen Origins, getrennt nach Profilcode. Beim Löschen der Browserdaten gehen sie verloren. Es gibt noch keine Cloud-Synchronisierung, KI-Generierung, Veröffentlichung oder serverseitige Verbrauchshistorie.

## Entwicklung

Mit Node 24 `npm ci`, dann `npm run dev`. Studio läuft unter http://127.0.0.1:5194/studio/. Für die Anmeldung die Hoprift-Plattform auf 127.0.0.1:5189 und die Dienste für Auth und API auf 5190 und 5191 starten. Die Plattform und das separate Studio teilen lokal die Sitzung, verwenden wegen der unterschiedlichen Ports aber getrennte Projektspeicher.

`npm run build` prüft die Typen und baut die App. `npm test` startet Vite und prüft die Abläufe mit simulierten Konten in Edge. Mit STUDIO_URL kann der Test auch gegen eine laufende Plattform ausgeführt werden.

## Integration

`npm run export -- ../hoprift` kopiert die App-Quellen in das Plattform-Repo. Dort `npm run build` ausführen und die aktualisierten Dateien unter `studio/` zusammen committen. Die Plattform baut die Seite mit ihren eigenen React- und Font-Abhängigkeiten. Authentifizierung und API bleiben auf demselben Origin.
