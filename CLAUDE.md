# CLAUDE.md — Regeln und Fallen für die Arbeit an SoCoS

## Wo was steht

| Frage | Dokument |
|---|---|
| Wie starte ich das lokal, wie deploye ich? | [README.md](README.md) |
| Wie läuft das am Server — Abbild, Stacks, Deploy? | [betrieb/LIESMICH.md](betrieb/LIESMICH.md) |
| Welche Maschine, welches Netz, welche Zugänge? | [SERVER.md](SERVER.md) |
| Warum ist etwas so entschieden? Was ist offen? | [MEMORY.md](MEMORY.md) |
| Was hat sich für die Nutzer zuletzt geändert? | [socos/aenderungen.py](socos/aenderungen.py) |
| Wie arbeite ich hier — Regeln, Fallen, Ports | dieses Dokument |

## Sprache

**Alles auf Deutsch**: Code, Bezeichner, Feldnamen, Kommentare, Commit-Messages,
Oberfläche, Doku. Englisch nur dort, wo Django es vorgibt (`clean`, `save`, `Meta`,
`objects`).

**Kommentare erklären das Warum, nicht das Was.** Ein Kommentar, der festhält, warum
ein naheliegender Weg *nicht* gegangen wurde, ist das Wertvollste in der Datei.

## Grundhaltung

**Nicht künstlich verkomplizieren.** Drei Nutzer, ein internes Werkzeug. Im Zweifel
die kleinere Variante bauen und das sagen, statt die größere vorzuschlagen. Ein
Mechanismus statt zwei. Keine Konfigurierbarkeit ohne einen zweiten konkreten Fall.

Ausgenommen sind die Punkte, die unten mit Begründung stehen — Änderungsprotokoll,
Sicherung, axes-Konfiguration. Die sind klein, aber nicht nachrüstbar.

## Starten und stoppen

`skripte/start.command` und `skripte/stopp.command` (Doppelklick im Finder),
`skripte/tests.command` für alle vier Läufe. Sie fassen ausschließlich 8003 und
5176 an und beenden PostgreSQL nie. Siehe [skripte/LIESMICH.md](skripte/LIESMICH.md).

## Ports — die wichtigste lokale Falle

**Django 8003, Vite 5176.** 8000/5173 und 8001/5174 gehören zwei anderen Projekten
auf derselben Maschine.

`vite.config.ts` liest `PORT` und `DJANGO_PORT` aus der Umgebung, damit ein Worktree
eigene Ports nehmen kann. **Ein Vite auf fremdem Port, dessen Proxy noch auf den
Hauptport zeigt, mischt zwei Zweige in einer Ansicht — und das sieht man nicht.**

## `runserver --noreload` hält Vorlagen fest

Django legt Vorlagen in einen Zwischenspeicher und wirft ihn nur beim Neustart
weg. Der Autoreloader tut das bei jeder Dateiänderung — `--noreload` nicht.
Wer damit startet und dann `vorlagen/anmelden.html` ändert, bekommt weiter die
alte Seite ausgeliefert und sucht den Fehler in der Datei, die längst richtig
ist. **Nach einer Vorlagenänderung neu starten, oder ohne `--noreload` arbeiten.**

## Datenbank

Schemaänderungen **nur über Migrationen**, nie per SQL. Gelaufene Migrationen werden
nie bearbeitet; Korrekturen sind neue Migrationen.

## Geld und Zeit sind `Decimal`

In der API sind sie **Zeichenketten** (eigener Renderer). JSON kennt nur Gleitkomma,
und dort ist 0.1 + 0.2 nicht 0.3. Bei Stunden, die über ein Jahr summiert werden,
sind das Differenzen, die niemand mehr zuordnen kann. Gilt ab der ersten Zeile.

## Abgeleitete Werte werden gerechnet, nicht gespeichert

Summen, Auslastung, Runway, Fortschritt: Funktionen in `socos/services/`, keine
Felder.

**Die Ausnahme wäre, was ein Beleg ist** — ein Wert, der eingefroren gehört, weil
eine spätere Änderung sonst rückwirkend ein Dokument verändert. **In SoCoS gibt es
derzeit keinen solchen Beleg**, weil es keine Abrechnung gibt (siehe MEMORY.md).
Alles wird gerechnet. Kommt je ein Beleg dazu, wird diese Grenze hier und in
MEMORY.md neu gezogen.

## Es gibt keine stille Zeitscheibe

Kein Manager-Filter auf „aktuelle Periode", keine Middleware, die einen Monat setzt,
keine `contextvars` dafür. Zeiträume sind ausdrückliche Parameter (`?von=&bis=`);
ohne Angabe kommt alles.

**Warum:** Ein stiller Filter ist die Art Fehler, bei der Zahlen plausibel aussehen
und falsch sind.

## Fehler werden an einer Stelle übersetzt

In `socos/fehler.py`, nicht je ViewSet. Zwei Fälle sind von Anfang an drin, weil sie
sonst jede neue Ressource neu erwischen:

- **`ProtectedError` → 409.** Die Anfrage war in Ordnung, der Datenzustand steht ihr
  entgegen. Keine 400.
- **DRF-403 bekommt ein `code`-Feld**, das `not_authenticated` von `permission_denied`
  unterscheidet. Ohne das schickt das Frontend jemanden, dem bloß eine Seite verwehrt
  ist, zurück zur Anmeldung, obwohl seine Sitzung steht.

## Berechtigung

Serverseitig, immer. Schwellen stehen an **genau einer Stelle**: `socos/berechtigung.py`.
Kein zweiter Ort mit einer Zahl oder Rolle, schon gar nicht im Frontend. Eine im
Frontend versteckte Seite ist nur eine ungenannte URL.

## Löschen

**Es gibt kein hartes Löschen.** Alles wird weich gelöscht. Ein Mechanismus, kein
zweiter Weg daneben.

## Änderungsprotokoll

Ab dem ersten Modell, nicht nachgerüstet: wer, wann, was, **alt → neu je Feld**.
In einem MedTech-Umfeld ist „wer hat diese Zeit nachträglich geändert" keine
Neugier.

## Sicherung: alles Neue muss mitwandern

**Wer etwas Neues baut, das gespeichert wird, sorgt im selben Commit dafür, dass es
im Archiv landet.** Konkret: neue Modelle in die Löschreihenfolge des Einspielens
eintragen; Modelle außerhalb der eigenen App ausdrücklich aufnehmen; ein neuer
Ablageort für Dateien neben `MEDIA_ROOT` wandert **nicht** von selbst mit (im
Zweifel unter `MEDIA_ROOT` legen); ein Test schickt den neuen Bestandteil durch
Ausfuhr und Einfuhr und sieht nach, dass er danach noch da ist.

**Warum so streng:** Ein Export, der die Hälfte mitnimmt, ist schlimmer als keiner.
Er sieht vollständig aus, und der Verlust fällt erst beim Wiederherstellen auf —
im Ernstfall, unter Zeitdruck, wenn das Original schon weg ist.

## Oberfläche

- **Farben stehen an einer Stelle** als Werte unter `:root`, hell und dunkel. Kein
  Farbwert in einer Komponente, kein `style={{ color: … }}`. Die Anmeldeseiten laufen
  ohne das React-Bundle und brauchen dieselbe Palette ein zweites Mal in der
  Django-Vorlage — mit denselben Namen, damit man die zweite findet.
- **Kein CSS-Rahmenwerk, keine Icon-Bibliothek.** Zeichen werden selbst gezeichnet:
  ein Raster, eine Strichstärke, Farbe von `currentColor`. Sie stehen alle in
  `frontend/src/bausteine/Zeichen.tsx`, ihre Regeln in `bausteine.css` — nicht je
  Zeichen. Ein neues Zeichen kommt dort dazu, sonst nirgends.
- **Die Schriften liegen lokal** (`statisch/schriften.css`, `statisch/schriften/`).
  Kein Verweis auf `fonts.googleapis.com`: Der meldet bei jedem Seitenaufruf die
  IP des Nutzers an einen Dritten, und in einem MedTech-Umfeld ist das kein
  theoretisches Argument. Ein neuer Schnitt kommt als woff2 dazu, nicht als Link.
- **Kein eingebettetes `<script>`**, auch nicht in einer Django-Vorlage. Die
  Content-Security-Policy (`socos/sicherheitskoepfe.py`) lässt nur Skripte vom
  eigenen Ursprung zu; ein eingebettetes läuft einfach nicht, und die Seite
  steht still, ohne dass ein Test es merkt. Skripte kommen als Datei nach
  `statisch/`.
- **Die Marke hat eine Geometrie, und die steht in `socos/marke.py`.** Favicon,
  ICO, Apple-Touch-Icon und der PDF-Kopf kommen von dort; Kopfleiste und
  Anmeldeseite binden `statisch/favicon.svg` als Bild ein. Wer das Zeichen
  nachzeichnet, hat es beim ersten Nachbessern an vier Stellen verschieden.
- **Aus einer Tabelle wird am Handy eine Karte — aus demselben Markup**, über ein
  Datenattribut je Zelle. Keine zweite Ansicht: die zweite wird beim nächsten neuen
  Feld vergessen.
- **Was der Finger trifft, ist mindestens 44 px hoch**, Eingabefelder 16 px (darunter
  zoomt iOS beim Hineintippen), Ränder achten auf `env(safe-area-*)`.
- **Keine erklärenden Absätze in der Seite.** „Wie arbeite ich damit" steht unter
  **Software · Doku** (`ansichten/Doku.tsx`) — wer die Frage stellt, bevor er auf der
  Seite steht, findet die Antwort dort nicht, und wer sie zweimal gelesen hat,
  überfährt sie nie wieder. **„Was heißt dieses Feld, diese Zahl"** steht hinter
  einem ⓘ daneben (`bausteine/Hinweis.tsx`: Überfahren oder Antippen) — seit
  2026-10-19 zuerst in der Runway-Planung (Bernd: „da ist einfach zu viel Text").
  Ein ⓘ trägt einen bis drei Sätze, keine Anleitung.
- **Vor jedem Löschen eine Nachfrage, die den Namen nennt und den milderen Weg
  vorschlägt** (beenden, stilllegen, als abgeschlossen führen). Kein `window.confirm`.
- **Eine leere Liste ist kein Fehler**, sondern eine Leerstelle mit einem Satz dazu,
  was fehlt und was der nächste Griff wäre.
- **Ein einziger Helfer entscheidet, was statt der Seite dasteht**, solange die Daten
  fehlen. Gerufen wird er **hinter der Prüfung auf die Daten selbst** (`if (!x.data)`),
  nicht hinter `isLoading` oder `isError`.

  **Die Falle dahinter:** React Query hält einen zweiten Versuch an, solange das
  Fenster verdeckt ist (`focusManager.isFocused()`) — am Handy also jedesmal, wenn
  jemand kurz die App wechselt. Der Zustand ist dann `pending`/`paused`, `error`
  bleibt `null`. Eine Seite, die das als „wird geladen …" zeichnet, lädt nie fertig.

**Jede Änderung an der Oberfläche wird an beiden Größen geprüft, bevor sie committet
wird — 1280×800 und 375×812, hell und dunkel.**

### Visuelle Sprache: die Grundoptik als Grundlage, nicht als Käfig

Die Grundoptik (seit 2026-10-19, aus „Werkbank" vom 2026-09-12 hervorgegangen):
**weiche, straffe Ecken** — Flächen 8 px, Bedienelemente 6 px, Kleines 4 px
(`--kante-karte`, `--kante`, `--kante-klein`), Personenkürzel rund · Seitengrund
`#FAFAF7`, Fläche `#FFFFFF`, Kante `#D2CCBC` · Akzent `#A2552C` (Kupfer — **das
ist die Handlung**), Marke `#0D4E52` (Verweise und „läuft") · **helle Leiste**
auf dem Ton der leisen Fläche, sie folgt dem Thema · **Figtree** für alles, auch
für Zahlen — dort mit Tabellenziffern (`.zahl`, `--schrift-zahl`); Monospace nur
für Code und Schlüssel (`--schrift-mono`) · Grundgröße 15 px · Trennung durch
1-px-Kanten, keine Schatten an ruhenden Flächen · Abstände in Vierern.

Bernd, 2026-10-19: „die farben passen aber typografie und diese eckige stört
mich richtig". Die Farben sind geblieben, Schrift, Ecken und Leiste nicht.

Die Entwürfe liegen in `entwurf/redesign/`, Layout und Beschriftungen als
Ausgangspunkt in `entwurf/Sopharmis Internal v6 leer.dc.html`.

**Bringt eine Abweichung von dieser Optik einen Vorteil für die Bedienung,
wird sie gemacht** (Bernd, 2026-10-15: „Werkbank" hat einzelne Seiten
künstlich schlechter bedienbar gemacht). Vorteil heißt konkret: weniger Klicks,
an Ort und Stelle bearbeiten statt in einem Fenster, übersichtlicher, schneller
zu erfassen, besser am Handy. Nicht vorher fragen, ob man darf — **im Bericht
sagen, welcher Vorteil es ist**, und in einem Satz am CSS-Abschnitt festhalten,
warum die Stelle anders aussieht. Eine Abweichung nur aus Geschmack ist kein
Vorteil.

**Wer abweicht, nimmt die zweite Optik, die es schon gibt — keine dritte:**
runde Ecken, leise Schatten, Pillen, Tafeln unter `.pl` (bzw. `.rw`), Farben
`--rw-*`. So sehen heute die Runway-Planung und die Designentscheidungen aus
(Bernd, 2026-10-14/-15) — nicht auf die Grundoptik zurückbauen. Die
Projektplanung trug sie auch, bis sie am 2026-10-19 in die Projektseite zog;
dort trägt sie auf Bernds Wunsch die Grundoptik (`.projektphase .pl` zeigt
die `--rw-*`-Namen auf die Grundtöne). Eine dritte Palette liefe auseinander, und ihre Kontraste müsste
jemand neu rechnen.

**Was bei jeder Optik gilt, auch abweichend:** Farben nur in `farben.css`,
hell und dunkel; Kontraste gerechnet (siehe unten); was der Finger trifft
44 px, Eingabefelder 16 px; kein CSS-Rahmenwerk, keine Icon-Bibliothek,
Schriften lokal; beide Größen, beide Themen prüfen.

**Jeder Textton wird gegen jeden Untergrund gerechnet, auf dem er steht** — nicht
nur gegen Weiß. Genau daran ist die Palette schon zweimal gescheitert: ein Ton,
der auf Weiß 4,66:1 hält, fällt auf dem Seitengrund auf 4,46. Und ein Ton, der
als Punkt genügt, kann als Text auf seiner eigenen hellen Fläche bei 2,86:1
liegen. Die Zahlen stehen als Kommentar in `farben.css`.

**Ein Ton, der auf der Leiste steht, heißt `--kopf-*`.** Die Leiste hat einen
eigenen Grund, und ihre Töne sind gegen ihn und gegen den markierten Eintrag
(`--kopf-aktiv`) gerechnet — ein Ton aus dem Inhalt ist es nicht. Auf dem
kupfernen Knopf steht `--kopf-auf-kante`, nicht `--auf-marke`.

## Größere Änderungen werden angekündigt — in `socos/aenderungen.py`

**Nur größere Änderungen bekommen einen Eintrag** — und damit das Fenster nach der
Anmeldung. Größer heißt: ein neues Modul oder eine neue Seite, ein Arbeitsablauf,
der anders geht als gewohnt, etwas, das wegfällt oder an einen anderen Ort zieht.
Dann im selben Commit.

**Kleinigkeiten bekommen keinen**: ein umbenannter Knopf, ein Feld, das dazukommt,
eine andere Sortierung, Feinschliff an der Optik. Ein Fenster, das nach jeder
Anmeldung wegen solcher Dinge aufgeht, wird nach dem dritten Mal ungelesen
weggeklickt — und dann auch das, bei dem es darauf ankam.

**Im Zweifel keiner.** Wer unsicher ist, fragt nach.

Ein Eintrag ist **kein Commit-Text**. Er sagt einem Nutzer, was er jetzt anders machen
kann — nicht, welche Datei angefasst wurde:

```python
{
    "version": "2026-09-14",          # das Datum, JJJJ-MM-TT
    "titel": "Kurz, worum es ging",
    "punkte": [
        {"titel": "Eine Sache", "text": "Zwei Sätze, was sich ändert.", "wo": "zeit"},
    ],
},
```

- **Die Version ist das Datum.** Sie sortiert sich damit selbst und beantwortet
  nebenbei „seit wann"; ein hochgezählter Zähler täte das nicht.
- **Zwei Änderungen an einem Tag bekommen einen Eintrag mit zwei Punkten**, keine
  zweite Version. Die Liste steht **neueste zuerst**.
- `wo` ist der Weg, den der Knopf „Ansehen" öffnet (`"doku/aenderungen"`, `"zeit"`, …)
  — freiwillig.
- **Eine Seite je Punkt**: Das Fenster nach der Anmeldung blättert sie einzeln durch.
  Drei Absätze hintereinander liest niemand zu Ende.

Aus dieser einen Liste leben beide Seiten — das Fenster, das jeder **einmal** nach
der Anmeldung sieht (`Nutzer.neuigkeiten_bis` merkt sich, bis wohin), und die Rubrik
„Änderungen" in der Doku. Eine zweite Liste daneben liefe auseinander, und auffallen
würde es nicht: Gelesen wird immer nur die, die gerade aufgeht.

Was jemandem an der Software auffällt, steht **nicht** hier, sondern unter
**Software · Wünsche & Fehler** in der Anwendung. Wird so ein Eintrag erledigt, trägt
der Admin dort die Version ein, die auch in `aenderungen.py` steht — das ist die
Klammer zwischen „gemeldet" und „drin".

## Tests

pytest **und** vitest, ab dem ersten Commit. Getestet wird alles, was rechnet oder
prüft — Rundung, Summen, Prognose, Berechtigung — nicht Django selbst. Was nur in
Produktion gilt (Security-Header, axes-Konfiguration), wird einzeln geprüft.

## Git

- Nach jeder abgeschlossenen Einheit committen. **Immer explizit stagen**
  (`git add <pfad>`), nie `git add .` — sonst landet irgendwann `daten/` oder eine
  `.env` im Repository.
- Kein push, kein Deploy, kein Serverzugriff ohne ausdrückliche Aufforderung.
- **Nichts, was fremde Änderungen im Arbeitsverzeichnis vernichtet**: kein
  `git stash`, kein `git checkout -- <datei>`, kein `git reset --hard`, kein
  `git clean`. Eigene Fehler mit `git revert` oder einem neuen Commit korrigieren.
- **MEMORY.md wird im selben Commit gepflegt**, sobald eine Änderung ein Schema, eine
  Architekturentscheidung oder einen fachlichen Sonderfall betrifft.

## Einträge in der laufenden Anwendung

Bei Aufträgen wie „lege ein Meeting an", „trag den Kontakt ein" o. ä. ist die
**Live-Seite https://socos.test.sopharmis.com** gemeint, nicht die lokale
Datenbank. **Zuerst nachfragen, dass der Nutzer sich dort anmeldet**, bevor
irgendetwas eingetragen wird — **in Chrome** (Claude in Chrome), **selbst**. Die
Sitzung bleibt danach bestehen, und Claude arbeitet über die Oberfläche weiter.

**Immer Chrome, nicht das Browserfenster der Desktop-App** (Bernd,
2026-11-30).

**Warum der Nutzer das Passwort selbst eintippt:** Claude gibt keine echten
Passwörter in ein Anmeldeformular ein, auch dann nicht, wenn sie im Chat
stehen. Ein Passwort im Chat liegt außerdem im Verlauf. Kein Umweg über
`ssh socos` und die Django-Shell, außer der Nutzer fordert ihn ausdrücklich an
(siehe Git: kein Serverzugriff ohne Aufforderung).

## Daten

**Kunden- und Personendaten kommen aus `daten/`** (in `.gitignore`), nie aus einer
Fixture, einer Migration oder einem Befehlsargument.

**Eine Ausnahme, bewusst:** Die Versandadresse im Firmendaten-Fenster
(`bausteine/Firmendaten.tsx`) steht im Code. Bernd, 2026-11-16: Eine Ablage
mit Migration, Sicherung und Protokoll für eine einzige Anschrift kostet mehr,
als sie schützt. Keine zweite Ausnahme ohne neue Entscheidung.

**Kein Testkonto, dessen Passwort im Repository steht.** Wird eines gebraucht, wird
es lokal von Hand angelegt.
