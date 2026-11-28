# Einschulung — Film und Checkliste

**Stand: 2026-11-21 · Entwurf 1.** Für die Kachel „Einschulung" unter
Praktikanten. Noch nicht in SoCoS eingebaut.

| Was | Wo |
|---|---|
| Film als Datei (9:23 min, ohne Ton, Untertitel eingebrannt) | `ausgabe/Sopharmis_Einschulung_2026-11-21.mp4` |
| Film zum Durchklicken (Kapitel anspringen, Untertitel schalten) | `film.html` — Doppelklick, in Chrome |
| Text und Bildfolge aller 12 Szenen | `Drehbuch.md` |
| Checkliste „Unterschriften und Nachweise" für die Geschäftsführung | `checkliste/Unterschriften_Checkliste.pdf` (Quelle `.md`, Druckfassung `.html`) |
| Woher die Aussagen stammen | `material/01_firma_produkt.md`, `material/02_elektronik_kabelbaum.md` |
| Was die Abnahme gefunden hat | `pruefung/Befunde_A.md`, `Befunde_B.md` |

## Wenn sich der Stand ändert

Jede Szene trägt ihr eigenes Datum — das Datum der Quelle, nicht das Baudatum.

1. Szene ändern: `film/szenen/<kennung>.js` (Text im Feld `sprechtext`, Bild im
   Feld `html`) und dort `stand: "JJJJ-MM-TT"` nachziehen.
2. Denselben Satz in `Drehbuch.md` ändern — die Taktprobe meldet, wenn beide
   auseinanderlaufen.
3. Takt prüfen (passt jeder Satz in seine Lücke?) und Film neu erzeugen:

```sh
cd ~/Documents/GitHub/SoCoS/entwurf/einschulung
node werkzeug/sprecher.mjs --szene <kennung>
node werkzeug/export.mjs --arbeiter 6
```

Der Stand des ganzen Films und die Reihenfolge der Szenen stehen in
`film/ablauf.js`. Wie eine Szene gebaut ist: `film/LIESMICH_Szenen.md`.
Die Werkzeuge: `werkzeug/LIESMICH.md`.

## Nach dem Auschecken fehlen zwei Dinge

Der Export und die zwei eingebetteten Videos liegen nicht im Repository
(`.gitignore`): zusammen rund 160 MB, beide neu erzeugbar.

```sh
cd ~/Documents/GitHub/SoCoS/entwurf/einschulung
zsh film/bilder/hardware_schnitt.sh
cd ~/Documents/GitHub/SoCoS/entwurf/einschulung/film/quellen/funktion3d
node render.mjs film ../../bilder/funktion3d.mp4
node render.mjs anker ../../szenen/funktion3d.js
cd ~/Documents/GitHub/SoCoS/entwurf/einschulung
node werkzeug/export.mjs --arbeiter 6
```

`hardware_schnitt.sh` braucht das Quellvideo auf der Synology-Ablage
(`50_Marketing_Sales/04_Media/10-Video-Material/Sopharmis_Fusion_Funktionsablauf.mp4`).
Ohne die beiden Videos bleiben die Szenen „Blick ins Innere" und
„Hardwareaufbau" leer, der Rest läuft.

## Ton: stumm, bis eine Stimme abgenommen ist

**Keine macOS-Computerstimme im Film** (Bernd, 2026-11-21: echte Stimme oder
gar keine). Bis eine Stimme abgenommen ist, läuft der Text als Untertitel.

**Weg 1 — KI-Stimme von ElevenLabs** (Bernd, 2026-11-28 gewählt): erst eine
Hörprobe, dann der ganze Film. Schlüssel einrichten: `werkzeug/LIESMICH.md`.

```sh
cd ~/Documents/GitHub/SoCoS/entwurf/einschulung
node werkzeug/sprecher.mjs --stimmen
node werkzeug/sprecher.mjs --elevenlabs <stimmen-id> --szene willkommen
node werkzeug/sprecher.mjs --elevenlabs <stimmen-id> --in-den-film
node werkzeug/export.mjs --arbeiter 6
```

**Weg 2 — ein Mensch spricht ein:** je Szene eine Aufnahme als
`film/ton/<kennung>.m4a` ablegen (so lang wie die Szene, jede Zeile beginnt
bei ihrem „ab" aus dem Drehbuch), neu exportieren, mit committen.

Was in `film/ton/` liegt, nimmt der Export ohne weiteres Zutun mit.

## Was vor der Weitergabe noch jemand ansehen muss

- **Bewegungsablauf** in „Blick ins Innere" und „Hardwareaufbau": beides sind
  vereinfachte Darstellungen aus dem CAD, keine Messaufnahmen. Die 3D-Animation
  zeigt einen älteren Stand mit 20 Fächern (heute 18), die Klappe am Puffer ist
  ergänzt.
- **Das Zielbild** des Geräts ist retuschiert: Der englische Bildschirmtext ist
  durch „Bereit" ersetzt.
- **„kodierte, verriegelnde Stecker"** im Kabelbaum-Text stammt aus dem
  Fahrplan; ob das für alle Steckerfamilien stimmt, ist nicht geprüft.
- **Checkliste:** keine Rechtsberatung. Die offenen Fragen stehen auf ihrer
  ersten Seite; einige Punkte sind dort als „ungeprüft" markiert.
