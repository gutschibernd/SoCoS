# SoCoS — Sopharmis Controlling Software

Projektsteuerung, Kontaktverwaltung und Zeiterfassung für Sopharmis.
Drei Nutzer, interne Anwendung, keine öffentliche Registrierung.

Django 5 + DRF unter `/api/`, gebaute React-Anwendung (Vite) unter `/`.
Ein Dienst, ein Ursprung, kein CORS. PostgreSQL 16.

> Regeln und Fallen: [CLAUDE.md](CLAUDE.md) · Entscheidungen: [MEMORY.md](MEMORY.md) ·
> Maschine und Zugänge: [SERVER.md](SERVER.md)

## Lokal einrichten

Voraussetzungen: Python 3.12, Node 20+, PostgreSQL 16 (Homebrew).

```bash
# 1 · Datenbank anlegen
createuser socos --pwprompt
createdb socos --owner socos

# 2 · Python
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 3 · Umgebung
cp .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(64))"   # in .env eintragen

# 4 · Schema
python manage.py migrate

# 5 · Frontend
cd frontend && npm install && cd ..
```

## Lokal starten

Im Finder auf **`skripte/start.command`** doppelklicken. Das räumt alte Server
ab, bringt Abhängigkeiten und Schema auf Stand, startet beide Server und öffnet
den Browser. Beenden mit Strg-C oder **`skripte/stopp.command`**.
Einzelheiten: [skripte/LIESMICH.md](skripte/LIESMICH.md).

Von Hand geht es auch — zwei Terminals:

```bash
source .venv/bin/activate && python manage.py runserver 8003
```

```bash
cd frontend && npm run dev
```

Die Anwendung liegt dann auf **http://localhost:5176**. Vite reicht `/api/` an
Django auf **8003** weiter.

> **Nicht `--noreload` verwenden.** Django hält Vorlagen im Zwischenspeicher
> fest und wirft ihn nur beim Neustart weg. Nach einer Änderung an
> `vorlagen/anmelden.html` bekäme man weiter die alte Seite ausgeliefert.

> **Ports:** 8000/5173 und 8001/5174 gehören zwei anderen Projekten auf derselben
> Maschine. Ein Vite auf fremdem Port, dessen Proxy noch auf den Hauptport zeigt,
> mischt zwei Zweige in einer Ansicht — und das sieht man nicht.

## Konten anlegen

Es gibt kein Selbstregistrieren. Konten legt ein Administrator an — **ohne**
Passwort; gesetzt wird es danach in einem eigenen Schritt.

```bash
python manage.py nutzer_anlegen anna@sopharmis.com "Anna Weissenbacher" --rolle bearbeiter
python manage.py nutzer_passwort anna@sopharmis.com
```

`nutzer_passwort` fragt das Passwort interaktiv ab. **Kein Befehl nimmt ein Passwort
als Argument entgegen** — das stünde in der Shell-Historie und in der Prozessliste
des Servers.

Rollen: `admin` · `bearbeiter` · `leser` (siehe MEMORY.md).

## Tests

Doppelklick auf **`skripte/tests.command`** — das läuft pytest, vitest, die
Typprüfung und `check --deploy` hintereinander. Oder einzeln:

```bash
source .venv/bin/activate && pytest
```

```bash
cd frontend && npm test
```

Beide Läufer gehören zu jedem Commit. Ein Frontend-Testläufer, der erst später
eingeführt wird, wird nie eingeführt — und die erste Rechenfunktion im Frontend
bleibt ungeprüft.

Vor einem Deploy zusätzlich:

```bash
DJANGO_DEBUG=0 python manage.py check --deploy
```

Die Ausgabe muss leer sein und leer bleiben. Jede bewusst stillgelegte Warnung wird
im Code begründet.

## Probedaten

Zum Ausprobieren mit Inhalt — **nur lokal**, am Server verweigert der Befehl den
Dienst. Alle Namen darin sind erfunden; echte Daten kommen aus `daten/`.

```bash
python manage.py probedaten --mit-probenutzern
```

```bash
python manage.py probedaten --entfernen
```

`--mit-probenutzern` legt zwei zusätzliche Konten an, damit die Teamansichten
etwas zeigen. Ihre Adressen enden auf `.invalid` (per RFC 2606 reserviert) und
sie haben kein Passwort — anmelden kann sich damit niemand.

## Die Karte von Thoughts

Die Karte unter Module · Thoughts kommt aus `daten/thoughts.json`, im Format
des Entwurfs `entwurf/module/Lagekarte.html` (Themen, Knoten, Kanten). Der
Befehl vermischt keine zwei Karten; `--ersetzen` entfernt die vorhandene zuerst
(weich).

```bash
python manage.py thoughts_einspielen
```

Am Server liegt `daten/` nicht im Abbild. Die Datei wird hineinkopiert:

```bash
scp daten/thoughts.json socos:/tmp/thoughts.json
```

```bash
ssh socos 'cd /opt/socos && docker compose -f betrieb/anwendung.yml cp /tmp/thoughts.json anwendung:/tmp/thoughts.json && docker compose -f betrieb/anwendung.yml exec anwendung python manage.py thoughts_einspielen --datei /tmp/thoughts.json && rm /tmp/thoughts.json'
```

## Symbole der Marke

Favicon, ICO und Apple-Touch-Icon liegen fertig in `statisch/` und gehören ins
Repository — ein Server soll sie nicht bauen müssen. Neu erzeugt werden sie nur,
wenn sich am Signet etwas ändert:

```bash
python manage.py symbole
```

Geändert wird dafür `socos/marke.py`. Dort steht die Geometrie **einmal**; von
dort holt sie auch der Zeitnachweis für den Kopf des PDF.

## Sicherung

```bash
python manage.py sicherung_erstellen            # eine Datei: Datenbank + Medien
python manage.py sicherung_einspielen <datei>   # spielt sie zurück
```

Dasselbe geht ohne SSH: **das Zahnrad rechts oben in der Kopfleiste** — nur für
Admins, herunterladen und wiederherstellen. Das Wiederherstellen ersetzt den
gesamten Bestand samt Konten und meldet danach ab.

Am Server läuft jeden Tag eine Sicherung, behalten werden vier Wochen
([betrieb/LIESMICH.md](betrieb/LIESMICH.md)). Alle zwei Stunden holt Bernds Laptop
eine nach Synology Drive und dünnt die älteren dort aus
([skripte/LIESMICH.md](skripte/LIESMICH.md)).

**Wer etwas Neues baut, das gespeichert wird, sorgt im selben Commit dafür, dass es
im Archiv landet.** Ein Export, der die Hälfte mitnimmt, ist schlimmer als keiner —
der Verlust fällt erst beim Wiederherstellen auf.

## Deploy

Alles unter `betrieb/`, Schritt für Schritt in
[betrieb/LIESMICH.md](betrieb/LIESMICH.md). Die Maschine selbst — Firewall, SSH,
DNS, TLS — steht in [SERVER.md](SERVER.md).

**Gebaut, aber noch nie gelaufen:** Es gibt noch keine VPS.

Zwei getrennte Compose-Stacks — die Anwendung (gunicorn + db) und ein Front-Proxy
(Caddy 2), der allein 80/443 hält. Die Anwendung veröffentlicht keinen einzigen
Port; erreichbar ist sie nur über das Docker-Netz, an dem der Proxy hängt.

```bash
cd /opt/socos && betrieb/deploy.sh
```

Das sichert zuerst den laufenden Stand, zieht dann, baut, startet und sieht nach,
ob der Dienst antwortet und `check --deploy` schweigt.

> **Eine Änderung an `deploy.sh` wirkt erst beim übernächsten Deploy.** Das Skript
> zieht sich selbst mit; deshalb steht sein ganzer Rumpf in einer Gruppe `{ … }`,
> die bash vollständig einlesen muss, bevor sie läuft.
