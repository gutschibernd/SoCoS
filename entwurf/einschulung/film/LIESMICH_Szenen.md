# Szenen schreiben — der Vertrag

Muster zum Abschreiben: `szenen/demo.js` und `szenen/demo.css`. Bühne fest **1920 × 1080 px**.

## Dateien

- `szenen/<kennung>.js` (Pflicht), `szenen/<kennung>.css` (wahlweise). Kennung: `a–z`, `0–9`, `-`. Reihenfolge und Stand stehen **nur** in `ablauf.js` — dort die Kennung eintragen.
- Bilder/Videos nach `bilder/`, Ton nach `ton/`; Pfade im Markup relativ zu `film.html` (`film/bilder/x.png`).
- Kein `fetch`, kein Netz, keine Bibliothek, keine fremde Schrift: Der Film läuft per Doppelklick über `file://`.
- Wirft die Datei einen Fehler oder fehlt sie, setzt der Abspieler 3 s „Szene <kennung> fehlt“ ein und schreibt in die Konsole.

## Anmelden

```js
FILM.szene({
  kennung: "begruessung",            // = Dateiname
  kapitel: "Willkommen",             // oben links neben dem Logo, Kapitelmarke in der Zeitleiste
  titel: "Wer wir sind",             // Eintrag in der Kapitel-Liste
  dauer: 14,                         // Sekunden
  stand: "2026-11-21",               // wahlweise; sonst FILM_ABLAUF.stand
  dunkel: false,                     // wahlweise: Grund Tinte, Kopf in Weiß
  ton: "ton/begruessung.mp3",        // wahlweise, relativ zu film/; Fehlen bricht nichts
  html: `<div class="inhalt">…</div>`,
  sprechtext: [{ ab: 0.5, bis: 4, text: "Erste Zeile." }],   // Szenenzeit in s
  zeit(t, wurzel) { /* wahlweise, siehe unten */ },
});
```

## Zeitmodell — das Wichtigste

Jede Bewegung ist eine **CSS-Animation**. Der Abspieler hält alle an und setzt in jedem Bild `currentTime` = Szenenzeit — so ist jede Stelle exakt anspringbar und exportierbar. Zeiten (`--ab`) zählen in Sekunden **ab Szenenbeginn**.

**Verboten:** `setTimeout`, `setInterval`, `requestAnimationFrame`-Schleifen, CSS-`transition`, SMIL (`<animate>`),
Zufall, Uhrzeit (`Date`, `performance.now`). Kein Zustand, der sich zwischen zwei Bildern merkt.

**`zeit(t, wurzel)`** für das, was CSS nicht kann (Zähler, Schreibmaschine): in jedem Bild gerufen mit Szenenzeit `t` (s) und Szenen-Element. Reine Funktion von `t` — nichts hochzählen, nichts merken.

**Video:** `<video src="film/bilder/x.webm" data-ab="2" data-von="0">` — läuft ab Szenenzeit 2 s, beginnend bei 0 s im Video; stumm, ohne `autoplay`, der Abspieler steuert es.

Am Szenenbeginn blendet der Abspieler 0,4 s weich über das Schlussbild der vorigen Szene. Die Szene selbst (`.szene-<kennung>`) nicht animieren, nur ihre Kinder.

## Ton

- Ohne Feld `ton` gilt `ton/<kennung>.m4a`; fehlt die Datei, läuft die Szene stumm (Konsole: nur Information). Der Abspieler spielt sie synchron zur Szenenzeit; Taste **T** oder Knopf schaltet stumm, `?ton=0` startet stumm.
- Derzeit liegt dort eine **Platzhalter-Stimme (Computer)**, neu erzeugt mit `node werkzeug/sprecher.mjs [--szene <kennung>]` (aus dem Ordner `einschulung`) — ersetzt nur Dateien, die es selbst erzeugt hat (Merkdatei `<kennung>.computer`); eine echte Aufnahme bleibt liegen, außer mit `--ueberschreiben`.
- **Echte Aufnahme einsetzen:** `film/ton/<kennung>.m4a` ersetzen (AAC, 48 kHz). Länge = Szenendauer, jede Zeile beginnt bei ihrem „ab“ — sonst laufen Wort und Bild auseinander. Export nimmt sie ohne weiteres Zutun mit.

## Sicherheitszonen

Oben **110 px** (Logo, Kapitel, Stand), unten **150 px** (Untertitel), links/rechts **112 px** Rand. `.inhalt` liegt schon innerhalb (mit 40 px Luft). Taste **R** zeigt das Raster.

## Hilfsklassen aus `kern.css`

| Klasse | Wirkung |
|---|---|
| `.inhalt` | Fläche innerhalb der Zonen, Spalte mit 40 px Abstand |
| `.titel` (`.titel.gross`) | Sansation Bold 64 (96) px |
| `.untertitel` | IBM Plex Sans 32 px, gedämpft |
| `.fliesstext` | IBM Plex Sans 28 px |
| `.etikett` | IBM Plex Mono 24 px, Versalien, Petrol |
| `.karte` (`.karte.mint`) | Kachel, Fläche neutral (Mint), Ecke 20 px |
| `.zahl` (`.akzent`, `.problem`) | Sansation Bold 72 px; Petrol höchstens eine je Gruppe; Koralle nur für Probleme |
| `.ein` | einblenden |
| `.von-unten`, `.von-links` | hereinschieben und einblenden (mit oder ohne `.ein`) |
| `.wachsen` (`.wachsen.senkrecht`) | Balken wächst von links (von unten) |
| `.linie` | zeichnet SVG-Strich; Element braucht `pathLength="1"` |
| `.pulsieren` | pulsiert endlos; füllt rückwärts → in eine Gruppe mit `.ein` stecken |
| `.aus` | blendet ab `--aus-ab` aus; mit allen obigen kombinierbar |

Variablen je Element (vererben sich **nicht** an Kinder): `--ab` (Start, Std. 0s), `--dauer` (Std. 0.6s,
`.linie` 1.2s, `.pulsieren` 1.6s je Takt), `--kurve` (Std. weich auslaufend; z. B. `linear`),
`--aus-ab` (Std. nie), `--aus-dauer` (Std. 0.4s).

```html
<h1 class="titel ein von-unten" style="--ab:1.2s">Aussage als Titel</h1>
<p class="etikett ein aus" style="--ab:3s;--aus-ab:6s">nur von 3 bis 6 s</p>
<path class="linie" pathLength="1" style="--ab:2s;--dauer:2.5s" d="…"/>
```

**Farben** (nur als Variable, nie als Wert): `--tinte` `--gedaempft` `--petrol` `--petrol-text` `--petrol-hell`
`--mint` `--mint-linie` `--koralle` `--koralle-flaeche` `--linie` `--linie-zart` `--flaeche` `--bildgrund` `--weiss`.
Petrol ist die einzige Markenfarbe; Koralle heißt immer Problem/Risiko. Keine Schatten, keine Verläufe.
**Schriften/Maße:** `--schrift-kopf` `--schrift-text` `--schrift-mono`, `--g-display` 96 · `--g-titel` 64 ·
`--g-zahl` 72 · `--g-untertitel` 32 · `--g-text` 28 · `--g-klein` 26 · `--g-mikro` 24 (kleinste Schrift),
`--seitenrand` `--abstand` `--zone-oben` `--zone-unten` `--kante`.

## Eigenes CSS

- **Jede Regel beginnt mit `.szene-<kennung>`** — sonst trifft sie andere Szenen.
- **Eigene `@keyframes` heißen `<kennung>-…`** (z. B. `demo-welle`); `film-…` gehört `kern.css`.
- Eigene Animationen mit `animation-fill-mode: both`, damit Rückwärtsspringen den Anfangszustand zeigt.

## Ansehen und prüfen

- `film.html?szene=<kennung>` pausiert am Szenenbeginn, `&t=3.5` 3,5 s in die Szene. Tasten: Leertaste, ←/→ 5 s, ↑/↓ Szene vor/zurück, U, F, R.
- `film.html?export=1`: Bühne unskaliert oben links; `await FILM.stelle(7.3)` zeichnet genau diese Stelle. Vor und zurück springen — dieselbe Stelle muss dasselbe Bild ergeben. Die Konsole bleibt leer.
