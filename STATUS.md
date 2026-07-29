# Projektstatus – Zeiterfassung

> Wiedereinstiegspunkt für die nächste Session. Stand: **2026-07-29** · HEAD `5be564d`

## Was die App ist

Selbst-gehostete **Zeiterfassung mit Abrechnung** für Beraterprojekte, Single-User.
Live unter **https://zeiterfassung.stratpool.pro** (Coolify auf Hostinger-VPS, Docker).

## Tech-Stack (bewusst abweichend vom StratPool-Standardstack)

| Schicht | Technologie |
|---|---|
| Backend | Node.js + Express, JWT-Auth (httpOnly-Cookie, 7 Tage) + bcrypt |
| DB | **SQLite** (better-sqlite3, WAL-Modus), Datei im Volume `/app/data` |
| Frontend | React 18 + Vite, **Tailwind per CDN** mit inline StratPool-Token-Config in `index.html` |
| UI-Code | Alles in **einer** Datei `src/App.jsx`, Inline-SVG-Icons |
| Deploy | Docker (`Dockerfile`) via Coolify, Domain + Let's-Encrypt-SSL |

**Struktur:** `server/index.js` (Express-Routes), `server/db.js` (Schema + prepared statements),
`src/App.jsx` (gesamte UI), `src/api.js` (fetch-Wrapper).

**Datenmodell:** `users`, `projects`, `activities` (FK→projects cascade, mit Tagessatz),
`entries` (mit `billed`/`billed_at`; abgerechnete Einträge sind gesperrt).

**Features (fertig):** Auth mit First-Run-Setup · Dashboard · Zeiterfassung (Start/Ende→Dauer) ·
Projektverwaltung mit mehreren Tätigkeiten/Tagessätzen · Abrechnung (Zeitraum, als abgerechnet
markieren, CSV-Export, PDF-Druck) · Backup Export/Import (JSON).

## Aktueller CI-Stand ✅

Die App läuft seit **2026-07-28** vollständig im **StratPool Dark-Mode-CI** (ADR-001) — deployed und live:
- Flächen `bg-ink` (#0B1020) / `bg-surface` (#14182A), ein blauer Akzent `signal` (#3B82F6)
- Text `text` / `text-dim` / `text-muted`, Borders `slate`
- Fonts **Plus Jakarta Sans** (UI) + **Geist Mono** (Zahlen/Labels, `tabular-nums`)
- Semantische Statusfarben erhalten: `success` (abgerechnet), `warning` (offen), `danger`
- Klassennamen spiegeln das `@stratpool/design-system` tailwind.preset
  (Quelle: `~/Desktop/Claude-Code/stratpool-design-system`)

## Wichtige Gotchas ⚠️

1. **`JWT_SECRET` ist Pflicht.** Der Server bricht ohne die Env-Var mit Exit-Code 1 ab
   (kein Zufalls-Fallback mehr). In **Coolify gesetzt** ✓. Lokal in gitignored `.env`.
2. **`.env` wird via `--env-file-if-exists` geladen** (dev/start-Skripte). In Produktion
   ohne `.env`-Datei übersprungen; Docker-`CMD` nutzt direkt die Coolify-Env-Vars.
3. **Lokaler Dev-Port-Konflikt:** `vite.config.js` proxied fest auf `localhost:3000`,
   dort läuft aber ein **Docker-Container** auf Thomas' Rechner → `npm run dev` kollidiert.
   Für CI-Vorschau: eigenständigen Server auf freiem Port bauen+starten
   (`npm run build`, dann `PORT=3100 DATA_DIR=./scratch-... node server/index.js`).

## Deployment

- Repo: `github.com/thomasbrunner-spec/zeiterfassung`, Branch `main`
- **Ablauf:** `git push origin main` → Coolify (Auto-Deploy bei aktivem Webhook, sonst „Redeploy")
- Env-Vars in Coolify: `JWT_SECRET`, `PORT=3000`, `DATA_DIR=/app/data`
- **Daten** liegen im persistenten Volume `/app/data/zeiterfassung.db` — bei Redeploy erhalten
- Details siehe `DEPLOYMENT.md`

## Offene Punkte / Ideen fürs Weitermachen

- [ ] **Dev-Ports konfigurierbar machen** (z.B. `API_PORT`-Env für Server + Vite-Proxy),
      damit `npm run dev` parallel zum lokalen Docker-Container läuft (von Thomas vertagt)
- [ ] **Tailwind CDN → echter Build+Preset** (`@stratpool/design-system` als Dependency,
      PostCSS-Build) — entfernt die CDN-Runtime-Warnung, produktionssauberer
- [ ] Optional: StratPool-Logo im Header
- [ ] Kein `CHANGELOG.md` / Release-Please eingerichtet (App weicht bewusst vom Template ab)

## Letzte Commits

```
5be564d fix(dev): load .env via --env-file-if-exists in dev/start scripts
da8227d feat(ui): migrate app to StratPool dark-mode CI
70e8a04 chore: add package-lock.json for reproducible installs
c3e6522 fix(server): import crypto explicitly and require JWT_SECRET
08a35f6 Zeiterfassung App - Initial commit
```
