#!/usr/bin/env node
// Standbilder aus dem Film als PNG — für die Prüfung einzelner Stellen.
// Mehrere Zeiten in einem Aufruf, weil der Chrome-Start länger dauert als
// zehn Bilder: Ein Prüfer soll nicht für jedes Bild warten.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import { Seite, PROJEKT, liesOptionen, zahl, anAus, fehlerAus, filmPfad, berichteMeldungen, aufraeumen, mmss, sek } from "./chrome.mjs";

const HILFE = `Aufruf: node werkzeug/standbild.mjs --t ZEITEN [Optionen]

  --t 123.4            Filmzeit in Sekunden; mehrere mit Komma: --t 1,5,9.5
  --szene KENNUNG      --t zählt dann ab Szenenbeginn
  --ausgabe PFAD.png   Ziel (Standard ausgabe/standbild.png); bei mehreren
                       Zeiten nummeriert: standbild_01.png, standbild_02.png …
  --untertitel an|aus  Untertitel zeigen (Standard an)
  --film PFAD          anderes film.html (zum Testen)`;

const o = liesOptionen(process.argv.slice(2), ["t", "szene", "ausgabe", "untertitel", "film"], HILFE);
if (!o.t) fehlerAus(`--t fehlt.\n\n${HILFE}`);
const zeiten = o.t.split(",").map((z) => zahl(z, "t", { min: 0 }));
const ziel = o.ausgabe ? resolve(o.ausgabe) : join(PROJEKT, "ausgabe", "standbild.png");

async function main() {
  const seite = await Seite.starte({ film: filmPfad(o), untertitel: anAus(o.untertitel, "untertitel") });
  let basis = 0, laenge = seite.gesamtdauer;
  if (o.szene) {
    const s = seite.szenen.find((x) => x.kennung === o.szene);
    if (!s) fehlerAus(`Keine Szene „${o.szene}“. Vorhanden: ${seite.szenen.map((x) => x.kennung).join(", ")}`);
    basis = s.start; laenge = s.dauer;
  }
  mkdirSync(dirname(ziel), { recursive: true });
  const stellen = String(zeiten.length).length < 2 ? 2 : String(zeiten.length).length;
  for (const [k, t] of zeiten.entries()) {
    if (t > laenge) fehlerAus(`--t ${t} liegt hinter dem Ende (${sek(laenge, 2)} s).`);
    await seite.stelle(basis + t);
    const datei = zeiten.length === 1 ? ziel : ziel.replace(/(\.png)?$/i, `_${String(k + 1).padStart(stellen, "0")}.png`);
    writeFileSync(datei, await seite.foto());
    const pfad = relative(process.cwd(), datei).startsWith("..") ? datei : relative(process.cwd(), datei);
    console.log(`${pfad}  ← ${o.szene ? `${o.szene} ${sek(t, 2)} s, ` : ""}Filmzeit ${mmss(basis + t, 2)}`);
  }
  await seite.pruefeVideos(basis + Math.min(...zeiten), basis + Math.max(...zeiten) + 1e-6);
  berichteMeldungen([seite], seite.szenen);
}

main().then(() => { aufraeumen(); process.exit(0); }).catch((f) => fehlerAus(f.message || String(f)));
