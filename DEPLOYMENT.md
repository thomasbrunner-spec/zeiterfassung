# Zeiterfassung – Deployment auf Coolify (Hostinger VPS)

## Übersicht

- **Stack**: Node.js 20 + Express + SQLite + React (Vite)
- **Auth**: JWT-basiert, Single-User
- **Domain**: zeiterfassung.stratpool.pro
- **Deployment**: Docker via Coolify

---

## Schritt 1: DNS einrichten (Hostinger)

1. Gehe zu **Hostinger** → **DNS Zone** für `stratpool.pro`
2. Erstelle einen neuen **A-Record**:
   - **Name**: `zeiterfassung`
   - **Typ**: A
   - **Wert**: Die IP-Adresse deines VPS (z.B. `123.45.67.89`)
   - **TTL**: 3600 (oder Auto)
3. Warte 5–15 Minuten auf DNS-Propagierung
4. Teste mit: `ping zeiterfassung.stratpool.pro`

## Schritt 2: Code auf den Server bringen

### Option A: Git-Repository (empfohlen)

1. Erstelle ein **privates** Git-Repository (GitHub, GitLab, etc.)
2. Pushe den gesamten `zeiterfassung/`-Ordner dorthin:

```bash
cd zeiterfassung
git init
git add .
git commit -m "Initial commit"
git remote add origin git@github.com:DEIN-USER/zeiterfassung.git
git push -u origin main
```

### Option B: Direkt auf den Server kopieren

```bash
scp -r zeiterfassung/ root@DEINE-VPS-IP:/opt/zeiterfassung
```

## Schritt 3: In Coolify deployen

### 3a) Neues Projekt anlegen

1. Öffne Coolify: `https://coolify.stratpool.pro` (oder deine Coolify-URL)
2. Klicke **+ New Resource** → **Application**
3. Wähle deinen Server aus

### 3b) Source konfigurieren

**Bei Git-Repository:**
- Wähle **GitHub/GitLab** als Source
- Verbinde dein Repo
- Branch: `main`

**Bei lokalem Upload:**
- Wähle **Docker Compose** als Build Pack
- Lade den Code hoch oder verwende den Pfad `/opt/zeiterfassung`

### 3c) Build-Einstellungen

- **Build Pack**: `Dockerfile` auswählen
- **Dockerfile Location**: `./Dockerfile`
- **Port**: `3000`

### 3d) Umgebungsvariablen setzen

Gehe zu **Environment Variables** und füge hinzu:

| Variable     | Wert                                    |
|-------------|-----------------------------------------|
| `JWT_SECRET` | Ein zufälliger String (mind. 32 Zeichen) |
| `PORT`       | `3000`                                  |
| `DATA_DIR`   | `/app/data`                             |

**JWT_SECRET generieren** (im Terminal):
```bash
openssl rand -hex 32
```

### 3e) Domain zuweisen

1. Gehe zu **Settings** → **Domains**
2. Trage ein: `zeiterfassung.stratpool.pro`
3. Aktiviere **SSL/HTTPS** (Let's Encrypt – automatisch über Coolify)

### 3f) Persistent Storage

1. Gehe zu **Storages** oder **Volumes**
2. Stelle sicher, dass ein Volume für `/app/data` konfiguriert ist
3. Das ist wichtig – hier liegt die SQLite-Datenbank!

In Coolify unter **Persistent Storage** hinzufügen:
- **Source Path**: `zeiterfassung-data` (oder ein gewünschter Pfad wie `/data/zeiterfassung`)
- **Destination Path**: `/app/data`

### 3g) Deploy starten

Klicke **Deploy** – Coolify baut das Docker-Image und startet den Container.

## Schritt 4: Ersten Benutzer anlegen

1. Öffne `https://zeiterfassung.stratpool.pro`
2. Beim ersten Aufruf erscheint ein **Setup-Formular**
3. Lege deinen Benutzernamen und Passwort fest
4. Fertig – du bist eingeloggt!

---

## Wartung & Tipps

### Backup der Datenbank

Die SQLite-Datei liegt im Volume unter `/app/data/zeiterfassung.db`.

**Manuelles Backup:**
```bash
# Auf dem VPS
docker cp zeiterfassung:/app/data/zeiterfassung.db ./backup_$(date +%Y%m%d).db
```

Alternativ nutze die **JSON-Backup-Funktion** in der App (Speicher-Icon oben rechts).

### Update deployen

Bei Git-Repo: Einfach pushen – Coolify kann Auto-Deploy bei neuen Commits.

Bei manuellem Upload: Code ersetzen und in Coolify **Redeploy** klicken.

### Logs anschauen

In Coolify unter **Logs** des Containers, oder:
```bash
docker logs zeiterfassung
```

---

## Fehlerbehebung

| Problem                         | Lösung                                                          |
|---------------------------------|-----------------------------------------------------------------|
| Seite nicht erreichbar          | DNS prüfen, Container-Status in Coolify prüfen                  |
| "502 Bad Gateway"               | Container startet noch oder Port-Mapping prüfen (3000)           |
| Login funktioniert nicht        | JWT_SECRET prüfen, Cookie-Settings (HTTPS nötig für Produktion) |
| Daten weg nach Redeploy         | Volume `/app/data` muss persistent konfiguriert sein             |
| SSL-Zertifikat fehlt            | In Coolify SSL/Let's Encrypt aktivieren                          |
