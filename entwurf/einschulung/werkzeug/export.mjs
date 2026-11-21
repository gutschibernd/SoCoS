#!/usr/bin/env node
// Rendert den Einschulungsfilm Bild für Bild in ein MP4.
//
// Warum nicht einfach den Bildschirm aufnehmen: Eine Aufnahme hängt an der
// Rechenlast — ein ruckelndes Bild steht dann für immer im Film. Hier wird
// jede Stelle mit FILM.stelle(t) exakt gezeichnet und einzeln fotografiert;
// wie lange das dauert, ist dem Ergebnis egal.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import {
  Seite, PROJEKT, liesOptionen, zahl, anAus, fehlerAus, filmPfad, tempVerzeichnis, beimAufraeumen,
  beendeProzess, istAbgebrochen, berichteMeldungen, mmss, sek, aufraeumen, ZeitlimitFehler,
} from "./chrome.mjs";

const HILFE = `Aufruf: node werkzeug/export.mjs [Optionen]

  --fps N              Bilder je Sekunde (Standard 30)
  --von S, --bis S     Ausschnitt in Sekunden (mit --szene: Szenenzeit)
  --szene KENNUNG      nur diese Szene
  --untertitel an|aus  Untertitel einbrennen (Standard an)
  --ausgabe PFAD       Ziel (Standard ausgabe/Sopharmis_Einschulung_<Stand>.mp4)
  --arbeiter N         parallele Chrome-Instanzen (Standard 4)
  --film PFAD          anderes film.html (zum Testen)`;

const o = liesOptionen(process.argv.slice(2), ["fps", "von", "bis", "szene", "untertitel", "ausgabe", "arbeiter", "film"], HILFE);
const fps = o.fps ? zahl(o.fps, "fps", { min: 1 }) : 30;
const arbeiterWunsch = o.arbeiter ? Math.floor(zahl(o.arbeiter, "arbeiter", { min: 1 })) : 4;
const untertitel = anAus(o.untertitel, "untertitel");

// Encoder-Einstellungen für jeden Teil gleich — nur dann lässt ffmpeg concat
// die Teile ohne Neukodierung aneinanderhängen. Farbmatrix BT.709 ausdrücklich:
// ohne Angabe rechnet swscale mit BT.601, und das Petrol kippt sichtbar ins Grüne.
const encoderArgs = (fps, ziel) => [
  "-hide_banner", "-loglevel", "error", "-y",
  "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-",
  "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
  "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-profile:v", "high", "-pix_fmt", "yuv420p",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
  "-r", String(fps), "-an", "-movflags", "+faststart", ziel,
];

function starteEncoder(ziel) {
  const ff = spawn("ffmpeg", encoderArgs(fps, ziel), { detached: true, stdio: ["pipe", "ignore", "pipe"] });
  beimAufraeumen(() => beendeProzess(ff));
  let stderr = "", fehler = null;
  ff.stderr.on("data", (d) => { stderr = (stderr + d).slice(-3000); });
  ff.stdin.on("error", (f) => { fehler = f; });
  const ende = new Promise((fertig) => ff.on("exit", (code) => fertig(code)));
  return {
    async schreibe(bild) {
      if (fehler || ff.exitCode !== null) throw new Error(`ffmpeg ist abgebrochen:\n${stderr.trim()}`);
      if (!ff.stdin.write(bild)) await new Promise((f) => ff.stdin.once("drain", f));
    },
    async schliesse() {
      ff.stdin.end();
      const code = await ende;
      if (code !== 0) throw new Error(`ffmpeg (Teil ${ziel}) endete mit Code ${code}:\n${stderr.trim()}`);
    },
  };
}

function ffmpeg(args, was) {
  try { execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] }); }
  catch (f) { throw new Error(`${was} fehlgeschlagen:\n${String(f.stderr || f.message).trim()}`); }
}

async function main() {
  const beginn = Date.now();
  const film = filmPfad(o);
  const filmOrdner = dirname(film);

  // Erst eine Instanz: sie liefert Szenen und Dauer, nach denen sich richtet,
  // wie viele Arbeiter überhaupt sinnvoll sind.
  process.stderr.write("Starte Chrome und lade den Film …\n");
  const erste = await Seite.starte({ film, untertitel, name: "Arbeiter 1" });
  const { szenen, gesamtdauer } = erste;
  if (!szenen.length) fehlerAus("Der Film hat keine Szenen (ablauf.js leer?).");

  let basis = 0, laenge = gesamtdauer, etikett = "";
  if (o.szene) {
    const s = szenen.find((x) => x.kennung === o.szene);
    if (!s) fehlerAus(`Keine Szene „${o.szene}“. Vorhanden: ${szenen.map((x) => x.kennung).join(", ")}`);
    basis = s.start; laenge = s.dauer; etikett = `_${s.kennung}`;
  }
  const von = o.von !== undefined ? zahl(o.von, "von", { min: 0 }) : 0;
  const bis = o.bis !== undefined ? zahl(o.bis, "bis", { min: 0 }) : laenge;
  if (o.von !== undefined || o.bis !== undefined) etikett += `_${von}-${bis}s`;
  if (bis > laenge + 1e-9) fehlerAus(`--bis ${bis} liegt hinter dem Ende (${sek(laenge, 2)} s).`);
  const bilder = Math.round((bis - von) * fps);
  if (bilder < 1) fehlerAus(`Ausschnitt ${von}–${bis} s ergibt kein einziges Bild.`);
  const startT = basis + von;

  const ziel = o.ausgabe ? resolve(o.ausgabe) : join(PROJEKT, "ausgabe", `Sopharmis_Einschulung_${erste.stand || "ohne-stand"}${etikett}.mp4`);
  mkdirSync(dirname(ziel), { recursive: true });

  // Abschnitte auf ganze Bilder: Bild i steht immer bei startT + i/fps, egal
  // welcher Arbeiter es rendert. So gibt es an den Nähten weder ein doppeltes
  // noch ein fehlendes Bild.
  const n = Math.min(arbeiterWunsch, bilder);
  const abschnitte = Array.from({ length: n }, (_, k) => [Math.round((k * bilder) / n), Math.round(((k + 1) * bilder) / n)]);
  const seiten = [erste];
  if (n > 1) {
    process.stderr.write(`Starte ${n - 1} weitere Chrome-Instanz(en) …\n`);
    seiten.push(...await Promise.all(abschnitte.slice(1).map((_, k) => Seite.starte({ film, untertitel, name: `Arbeiter ${k + 2}` }))));
  }

  const tmp = tempVerzeichnis("film-export-");
  const teile = abschnitte.map((_, k) => join(tmp, `teil_${String(k + 1).padStart(2, "0")}.mp4`));
  const fertigJe = new Array(n).fill(0);
  process.stderr.write(`Rendere ${bilder} Bilder (${sek(bilder / fps, 2)} s ab ${mmss(startT, 2)}, ${fps} fps) mit ${n} Arbeiter(n) …\n`);

  const renderBeginn = Date.now();
  const anzeige = () => {
    const fertig = fertigJe.reduce((a, b) => a + b, 0);
    const s = (Date.now() - renderBeginn) / 1000;
    const rate = s > 0 ? fertig / s : 0;
    const rest = rate > 0 ? mmss((bilder - fertig) / rate) : "…";
    const zeile = `Bild ${fertig} von ${bilder} · ${rate.toFixed(1).replace(".", ",")} Bilder/s · noch ${rest}`;
    if (process.stderr.isTTY) process.stderr.write(`\r  ${zeile}   `); else process.stderr.write(`  ${zeile}\n`);
  };
  const uhr = setInterval(anzeige, process.stderr.isTTY ? 500 : 10000);
  beimAufraeumen(() => clearInterval(uhr));

  await Promise.all(abschnitte.map(async ([a, b], k) => {
    const enc = starteEncoder(teile[k]);
    for (let i = a; i < b; i++) {
      if (istAbgebrochen()) return;
      await seiten[k].stelle(startT + i / fps);
      await enc.schreibe(await seiten[k].foto());
      fertigJe[k]++;
    }
    await enc.schliesse();
  }));
  clearInterval(uhr);
  anzeige();
  const renderSek = (Date.now() - renderBeginn) / 1000;
  process.stderr.write("\n");
  await erste.pruefeVideos(startT, startT + bilder / fps);
  for (const s of seiten) s.beenden();

  // ---------- Ton ----------
  // kern.js spielt den Ton einer Szene nur, solange sie läuft; danach hält er
  // an. Darum wird jede Spur auf ihre Szene beschnitten, nicht nur versetzt.
  const dauer = bilder / fps;
  const endeT = startT + dauer;
  const platzhalter = new Set(erste.platzhalter.map((p) => p.kennung));
  const spuren = [], fehlendeTone = [];
  for (const s of szenen) {
    if (platzhalter.has(s.kennung)) continue;
    if (s.start + s.dauer <= startT || s.start >= endeT) continue;
    // Dieselbe Regel wie in kern.js: ohne Feld „ton“ gilt ton/<kennung>.m4a.
    // Fehlt diese Datei, ist das kein Fehler — gewarnt wird nur, wenn eine
    // Szene ausdrücklich eine Datei nennt, die es nicht gibt.
    const eigen = erste.ton[s.kennung];
    const ton = eigen || `ton/${s.kennung}.m4a`;
    const datei = resolve(filmOrdner, "film", ton);
    if (!existsSync(datei)) { if (eigen) fehlendeTone.push(`${s.kennung}: film/${ton}`); continue; }
    spuren.push({
      datei, kennung: s.kennung,
      ab: Math.max(0, startT - s.start), bis: Math.min(s.dauer, endeT - s.start),
      verzoegerung: Math.max(0, s.start - startT),
    });
  }

  const liste = join(tmp, "teile.txt");
  writeFileSync(liste, teile.map((t) => `file '${t.replace(/'/g, "'\\''")}'\n`).join(""));
  const args = ["-f", "concat", "-safe", "0", "-i", liste];
  for (const s of spuren) args.push("-i", s.datei);
  if (spuren.length) {
    const ketten = spuren.map((s, k) => `[${k + 1}:a]atrim=start=${s.ab.toFixed(4)}:end=${s.bis.toFixed(4)},asetpts=PTS-STARTPTS,` +
      `aresample=48000,aformat=channel_layouts=stereo,adelay=delays=${Math.round(s.verzoegerung * 1000)}:all=1[t${k}]`);
    // normalize=0: amix teilt sonst jede Spur durch die Zahl der Eingänge,
    // und eine Stimme wird leiser, nur weil eine zweite Szene Ton hat.
    const mix = `${spuren.map((_, k) => `[t${k}]`).join("")}amix=inputs=${spuren.length}:normalize=0:dropout_transition=0,` +
      `apad=whole_dur=${dauer.toFixed(4)},atrim=end=${dauer.toFixed(4)}[ton]`;
    args.push("-filter_complex", [...ketten, mix].join(";"), "-map", "0:v", "-map", "[ton]", "-c:a", "aac", "-b:a", "192k");
  } else args.push("-map", "0:v", "-an");
  // Erst unter Zwischennamen schreiben: ein abgebrochener Lauf soll keine
  // halbe Datei unter dem richtigen Namen hinterlassen.
  const zwischen = ziel.replace(/(\.mp4)?$/i, ".entsteht.mp4");
  beimAufraeumen(() => rmSync(zwischen, { force: true }));
  args.push("-c:v", "copy", "-movflags", "+faststart", zwischen);
  ffmpeg(args, "Zusammenfügen");
  renameSync(zwischen, ziel);

  // ---------- Bericht ----------
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_packets", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,r_frame_rate,pix_fmt,nb_read_packets:format=duration", "-of", "json", ziel], { encoding: "utf8" }));
  const st = probe.streams[0];
  const anzeigePfad = relative(process.cwd(), ziel).startsWith("..") ? ziel : relative(process.cwd(), ziel);
  process.stderr.write(`\nFertig: ${anzeigePfad}\n`);
  process.stderr.write(`  ${st.width}×${st.height}, ${st.r_frame_rate} fps, ${st.pix_fmt}, ${st.nb_read_packets} Bilder, ${sek(Number(probe.format.duration), 3)} s` +
    `${spuren.length ? `, Ton aus ${spuren.length} Szene(n)` : ", stumm"}\n`);
  if (Number(st.nb_read_packets) !== bilder) process.stderr.write(`  WARNUNG: erwartet ${bilder} Bilder, im MP4 stehen ${st.nb_read_packets}.\n`);
  process.stderr.write(`  Rendern ${mmss(renderSek)} min (${sek(bilder / renderSek)} Bilder/s gesamt, ${sek(bilder / renderSek / n)} je Arbeiter), ` +
    `insgesamt ${mmss((Date.now() - beginn) / 1000)} min\n`);
  if (fehlendeTone.length) process.stderr.write(`\nWarnung: Tondatei fehlt, Szene bleibt stumm:\n${fehlendeTone.map((t) => `  ${t}\n`).join("")}`);
  berichteMeldungen(seiten, szenen);
}

main().then(() => { aufraeumen(); process.exit(0); }).catch((f) => {
  if (istAbgebrochen()) return;
  // Stapelverfolgung nur auf Wunsch: Wer den Film rendert, braucht den Satz,
  // nicht die Zeilennummern dieses Skripts.
  fehlerAus(process.env.FILM_DEBUG && !(f instanceof ZeitlimitFehler) ? f.stack : (f && f.message) || String(f));
});
