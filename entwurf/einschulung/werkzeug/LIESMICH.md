# Werkzeuge zum Film — Export, Standbild, Kontaktbogen, Sprecher

Ohne npm-Pakete: Node ≥ 22, ffmpeg/ffprobe, Google Chrome (oder `CHROME=/pfad/zu/chrome`). Alles startet ein unsichtbares Chrome, lädt `film.html?export=1` und zeichnet jede Stelle mit `FILM.stelle(t)`.

```sh
cd /Users/bernd/Documents/GitHub/SoCoS/entwurf/einschulung
node werkzeug/export.mjs                                # ganzer Film → ausgabe/Sopharmis_Einschulung_<Stand>.mp4
node werkzeug/standbild.mjs --t 1,5,9.5 --ausgabe ausgabe/pruef.png    # → pruef_01.png …
node werkzeug/kontaktbogen.mjs                          # je Szene → ausgabe/kontaktbogen/<nn>_<kennung>.png
node werkzeug/sprecher.mjs                              # Taktprobe mit Computerstimme → ausgabe/taktprobe/ (nie in den Film)
node werkzeug/sprecher.mjs --stimmen                   # ElevenLabs-Stimmen des Kontos
node werkzeug/sprecher.mjs --elevenlabs ID --szene willkommen   # Hörprobe → ausgabe/hoerprobe/ID/
```

**export.mjs** — `--fps 30` · `--von S --bis S` · `--szene KENNUNG` (von/bis zählen dann ab Szenenbeginn) · `--untertitel an|aus` (Standard an: eingebrannt, solange es keine Sprecherstimme gibt) · `--ausgabe PFAD` · `--arbeiter 4` (parallele Chromes; Abschnitte auf ganze Bilder, Teile werden ohne Neukodierung zusammengefügt). H.264, yuv420p, BT.709, CRF 18, +faststart. Ton: `ton:` der Szene, ohne Angabe `ton/<kennung>.m4a`; liegt die Datei unter `film/`, kommt sie als AAC an ihren Szenenbeginn (auf die Szenenlänge beschnitten); sonst stumm (gewarnt wird nur bei ausdrücklich genannter, fehlender Datei).

**standbild.mjs** — `--t` Filmzeit in s, mehrere mit Komma (Dezimalpunkt!) · `--szene KENNUNG` (dann Szenenzeit) · `--ausgabe PFAD.png` · `--untertitel an|aus`.

**kontaktbogen.mjs** — ein Bild alle `--abstand 3` s (erstes nach der Blende bei 0,5 s, letztes = Schlussbild), 480×270, `--spalten 4` · `--szene KENNUNG` · `--gesamt` (zusätzlich `00_film.png`) · `--ausgabe ORDNER`.

**sprecher.mjs** — Taktprobe mit macOS `say` (braucht keinen Chrome); als Filmton ist die Computerstimme verworfen (Bernd, 2026-11-21), in `film/ton/` liegt nur eine echte Aufnahme. Liest den `sprechtext` aus den Szenendateien, gleicht ihn mit `Drehbuch.md` ab, legt jede Zeile an ihr „ab“, gleicht die Lautheit an (−18 LUFS) und schreibt je Szene `ausgabe/taktprobe/<kennung>.m4a` (AAC, 48 kHz, Länge = Szenendauer). Passt eine Zeile nicht vor die nächste (0,15 s Luft), wird sie bis 15 % schneller gesprochen; reicht das nicht, steht sie am Ende unter „Passt nicht“ — abgeschnitten wird nichts. `--szene KENNUNG` · `--stimme Anna` · `--tempo 160` (Wörter/min). Aussprache-Ersatz (gilt nur fürs Sprechen) oben im Skript. Ganzer Film ≈ 1 min. Endet mit Fehlercode, wenn „Passt nicht“ nicht leer ist.

**ElevenLabs** (`--elevenlabs STIMMEN-ID`, Bernd, 2026-11-28): dieselbe Zeitlogik, aber die Stimme kommt von ElevenLabs (Modell `--modell`, Standard `eleven_multilingual_v2`, MP3 128 kbit/s, geht auch im Gratis-Tarif). Ohne `--in-den-film` landet sie in `ausgabe/hoerprobe/<id>/`, mit nach `film/ton/`, wo der Export sie mitnimmt. Zu lange Zeilen werden nur per atempo gestrafft (bis 15 %), nicht neu angefragt — jeder Anlauf kostet Credits. Was einmal geliefert wurde, liegt in `ausgabe/elevenlabs-vorrat/` und wird nicht noch einmal bezahlt. Vor dem ersten Satz prüft das Skript, ob das Kontingent reicht, und bricht sonst ab; am Ende steht, wie viele Zeichen bezahlt wurden. Ganzer Film ≈ 7.300 Zeichen.

Schlüssel: `ELEVENLABS_API_KEY`. Einmal eintragen, verdeckt, ohne dass er im Verlauf landet:

```sh
read -s "k?ElevenLabs-Schlüssel: " && echo "export ELEVENLABS_API_KEY=\"$k\"" >> ~/.zshenv && unset k
```

Export, Standbild, Kontaktbogen: `--film PFAD` nimmt ein anderes `film.html` (z. B. eine Testkopie).

## Laufzeit (gemessen 2026-11-21, 12 Kerne, Testszenen)

- Ein Arbeiter rendert 12–14 Bilder/s; 4 Arbeiter ≈ 48, 6 ≈ 71 Bilder/s. Szenen mit Video langsamer (`hardware`: 6 Arbeiter ≈ 48 Bilder/s).
- Ganzer Film 555 s × 30 fps = 16 650 Bilder: mit 4 Arbeitern ≈ 6–8 min, mit `--arbeiter 6` ≈ 4–6 min, mit 1 ≈ 21 min.
- Standbild: unter 1 s für drei Bilder. Kontaktbogen: ganzer Film (200 Bilder) ≈ 20 s.

## Wenn etwas schiefgeht

- **„FILM.stelle(…) hat zweimal 15 s nicht geantwortet — Szene X …“**: Die Zeile nennt die Stelle und einen Link `film.html?export=1&szene=X&t=…`; dort im Browser mit offener Konsole `await FILM.stelle(t)` aufrufen. Der „Befund“ sagt, was hängt (Bildschleife, Schriften, Bilder, Videos). Ein einzelner Hänger wird einmal wiederholt und nur als Warnung gemeldet.
- **Konsolenmeldungen am Ende** (Szene + Text) brechen nichts ab, gehören aber vor der Abgabe weg — `LIESMICH_Szenen.md` verlangt eine leere Konsole.
- **„Szene … fehlen, Platzhalter“**: `szenen/<kennung>.js` fehlt oder wirft einen Fehler; der Film zeigt dort 3 s Platzhalter und ist entsprechend kürzer.
- **Strg-C** beendet Chrome und ffmpeg und löscht Teildateien; die Zieldatei entsteht erst ganz am Ende (`*.entsteht.mp4` → Zielname).
- Hängengebliebene Chromes (nur nach `kill -9`): `pkill -f film-chrome-`.
- Video-Bilder stimmen auf ±1 Bild; genau auf einer Bildgrenze des Videos (z. B. 25-fps-Video bei 1,2 s) zeigt Chrome das vorige Bild.
- Stapelverfolgung bei unerwarteten Fehlern: `FILM_DEBUG=1 node werkzeug/export.mjs …`.
