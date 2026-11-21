#!/usr/bin/env node
// Kontaktbogen je Szene: ein Bild alle N Sekunden in einem Raster, darunter
// Szenenzeit und Filmzeit. Das Werkzeug für die Abnahme — eine Szene auf
// einen Blick, ohne den Film abzuspielen.
//
// Das Raster ist eine kleine HTML-Seite, die derselbe Chrome fotografiert:
// ffmpeg drawtext bräuchte eine Schriftdatei und eine ffmpeg-Ausgabe mit
// freetype; die hier vorhandene hat es nicht.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, relative, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import {
  Seite, PROJEKT, liesOptionen, zahl, anAus, fehlerAus, filmPfad, tempVerzeichnis, berichteMeldungen, aufraeumen, mmss, sek,
} from "./chrome.mjs";

const HILFE = `Aufruf: node werkzeug/kontaktbogen.mjs [Optionen]

  --szene KENNUNG      nur diese Szene (sonst jede Szene ein Bogen)
  --gesamt             zusätzlich ein Bogen über den ganzen Film (00_film.png)
  --abstand N          ein Bild alle N Sekunden (Standard 3)
  --spalten N          Bilder je Zeile (Standard 4)
  --untertitel an|aus  Untertitel zeigen (Standard an)
  --ausgabe ORDNER     Ziel (Standard ausgabe/kontaktbogen)
  --film PFAD          anderes film.html (zum Testen)`;

const o = liesOptionen(process.argv.slice(2), ["szene", "abstand", "spalten", "untertitel", "ausgabe", "film"], HILFE, ["gesamt"]);
const abstand = o.abstand ? zahl(o.abstand, "abstand", { min: 0.1 }) : 3;
const spalten = o.spalten ? Math.floor(zahl(o.spalten, "spalten", { min: 1 })) : 4;
const ordner = o.ausgabe ? resolve(o.ausgabe) : join(PROJEKT, "ausgabe", "kontaktbogen");
const BREITE_KLEIN = 480, HOEHE_KLEIN = 270, LUECKE = 16, RAND = 24;

// Erstes Bild nach der Blende (0,4 s), dann alle N s, zuletzt das
// Schlussbild — dort steht, womit die nächste Szene überblendet.
function zeitenIn(dauer) {
  const t = [Math.min(0.5, dauer / 2)];
  for (let k = 1; k * abstand < dauer - 0.3; k++) t.push(k * abstand);
  t.push(Math.max(0, dauer - 1 / 30));
  return [...new Set(t.map((x) => +x.toFixed(3)))].sort((a, b) => a - b);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[z]);

function seitenHtml(titel, unterzeile, bilder, schriften) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
@font-face{font-family:"Plex";src:url("${schriften}/ibm-plex-sans-latin-400-normal.woff2")}
@font-face{font-family:"Plex";src:url("${schriften}/ibm-plex-sans-latin-600-normal.woff2");font-weight:600}
@font-face{font-family:"PlexMono";src:url("${schriften}/ibm-plex-mono-latin-400-normal.woff2")}
*{box-sizing:border-box;margin:0}
body{background:#fff;color:#1d2b2b;font:15px "Plex",sans-serif;padding:${RAND}px;width:${spalten * BREITE_KLEIN + (spalten - 1) * LUECKE + 2 * RAND}px}
h1{font-size:22px;font-weight:600;margin-bottom:4px}
p.unter{color:#5b6b6b;margin-bottom:${RAND}px}
.raster{display:grid;grid-template-columns:repeat(${spalten},${BREITE_KLEIN}px);gap:${LUECKE}px}
figure img{display:block;width:${BREITE_KLEIN}px;height:${HOEHE_KLEIN}px;outline:1px solid #d0d6d6}
figcaption{display:flex;justify-content:space-between;font:13px "PlexMono",monospace;padding-top:6px;color:#33413f}
figcaption .film{color:#5b6b6b}
</style></head><body><h1>${esc(titel)}</h1><p class="unter">${esc(unterzeile)}</p><div class="raster">
${bilder.map((b) => `<figure><img src="${pathToFileURL(b.datei).href}"><figcaption><span>${esc(b.kennung)} · ${sek(b.t, b.ende ? 2 : 1)} s${b.ende ? " · Ende" : ""}</span><span class="film">Film ${mmss(b.T, 1)}</span></figcaption></figure>`).join("\n")}
</div></body></html>`;
}

async function main() {
  const seite = await Seite.starte({ film: filmPfad(o), untertitel: anAus(o.untertitel, "untertitel") });
  const { szenen } = seite;
  let auswahl = szenen.map((s, i) => ({ ...s, nr: i + 1 }));
  if (o.szene) {
    auswahl = auswahl.filter((s) => s.kennung === o.szene);
    if (!auswahl.length) fehlerAus(`Keine Szene „${o.szene}“. Vorhanden: ${szenen.map((x) => x.kennung).join(", ")}`);
  }
  const platzhalter = new Set(seite.platzhalter.map((p) => p.kennung));
  const tmp = tempVerzeichnis("film-kontakt-");
  mkdirSync(ordner, { recursive: true });

  // Erst alle Bilder aufnehmen, dann die Bögen bauen: Der Bogen wird in
  // derselben Seite geladen und ersetzt dabei den Film.
  const jeSzene = [];
  let gesamtBilder = 0;
  for (const s of auswahl) {
    const bilder = [];
    const zeiten = zeitenIn(s.dauer);
    for (const [k, t] of zeiten.entries()) {
      await seite.stelle(s.start + t);
      const datei = join(tmp, `${String(s.nr).padStart(2, "0")}_${k}.jpg`);
      writeFileSync(datei, await seite.foto({ format: "jpeg", qualitaet: 90, scale: 0.5 }));
      bilder.push({ datei, kennung: s.kennung, t, T: s.start + t, ende: k === zeiten.length - 1 });
      process.stderr.write(`\r  ${s.kennung}: Bild ${k + 1} von ${zeiten.length}   `);
    }
    gesamtBilder += bilder.length;
    jeSzene.push({ s, bilder });
  }
  process.stderr.write("\n");
  await seite.pruefeVideos(auswahl[0].start, auswahl[auswahl.length - 1].start + auswahl[auswahl.length - 1].dauer);

  const schriften = pathToFileURL(join(dirname(seite.filmPfad), "film", "schriften")).href;
  const boegen = jeSzene.map(({ s, bilder }) => ({
    datei: join(ordner, `${String(s.nr).padStart(2, "0")}_${s.kennung}.png`),
    titel: `${String(s.nr).padStart(2, "0")} · ${s.kennung}${s.titel && !platzhalter.has(s.kennung) ? ` — ${s.titel}` : ""}${platzhalter.has(s.kennung) ? " — PLATZHALTER, Szene fehlt" : ""}`,
    unter: `${s.kapitel || "ohne Kapitel"} · ${sek(s.dauer)} s · Film ${mmss(s.start, 1)} bis ${mmss(s.start + s.dauer, 1)} · ein Bild alle ${sek(abstand)} s`,
    bilder,
  }));
  if (o.gesamt) boegen.unshift({
    datei: join(ordner, "00_film.png"),
    titel: `Ganzer Film — ${auswahl.length} Szene(n)`,
    unter: `${mmss(seite.gesamtdauer, 1)} · Stand ${seite.stand || "?"} · ein Bild alle ${sek(abstand)} s je Szene`,
    bilder: jeSzene.flatMap((x) => x.bilder),
  });

  for (const b of boegen) {
    const html = join(tmp, "bogen.html");
    writeFileSync(html, seitenHtml(b.titel, b.unter, b.bilder, schriften));
    writeFileSync(b.datei, await seite.fotografiereSeite(html, spalten * BREITE_KLEIN + (spalten - 1) * LUECKE + 2 * RAND));
    const pfad = relative(process.cwd(), b.datei);
    console.log(`${pfad.startsWith("..") ? b.datei : pfad}  (${b.bilder.length} Bilder)`);
  }
  process.stderr.write(`${gesamtBilder} Bilder aufgenommen.\n`);
  berichteMeldungen([seite], szenen);
}

main().then(() => { aufraeumen(); process.exit(0); }).catch((f) => fehlerAus(f.message || String(f)));
