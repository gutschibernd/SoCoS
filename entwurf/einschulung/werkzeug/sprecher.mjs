#!/usr/bin/env node
// Spricht den Text jeder Szene, legt jede Zeile an ihr „ab“ und misst, ob sie
// in ihre Lücke passt. Zwei Stimmen:
//
// - macOS `say` (Standard): nur Taktprobe nach ausgabe/taktprobe/. Als
//   Filmton verworfen (Bernd, 2026-11-21: „mach eine menschliche echte
//   stimme oder gar nicht“).
// - ElevenLabs (--elevenlabs STIMMEN-ID): Hörprobe nach
//   ausgabe/hoerprobe/<stimmen-id>/; erst mit --in-den-film nach film/ton/,
//   wo der Export sie mitnimmt. Bernd hat ElevenLabs am 2026-11-28 gewählt;
//   in den Film kommt eine Stimme erst, wenn er sie gehört hat.
//
// Ohne npm-Pakete: macOS `say`, ffmpeg/ffprobe, Node ≥ 22 (eingebautes fetch).
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import vm from "node:vm";

const fuehreAus = promisify(execFile);
const PROJEKT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILM = join(PROJEKT, "film");
const PROBE = join(PROJEKT, "ausgabe", "taktprobe");
const EL_API = "https://api.elevenlabs.io";
// Was ElevenLabs schon geliefert hat, liegt hier und wird nicht noch einmal
// bezahlt: Ein zweiter Lauf nach einer verschobenen Zeit kostet sonst
// dieselben Credits ein zweites Mal. Schlüssel ist alles, was den Klang
// bestimmt (Stimme, Modell, Einstellungen, Text).
const EL_VORRAT = join(PROJEKT, "ausgabe", "elevenlabs-vorrat");

// ---------- Aussprache ----------
// Gilt nur fürs Sprechen; der Untertitel bleibt, wie er im sprechtext steht.
// Reihenfolge zählt: Längeres vor Kürzerem („CAD-Modell“ vor „CAD“).
// Grenzen mit \b, damit „AMS“ nicht in einem anderen Wort ersetzt wird.
//
// Nicht drin, weil „Anna“ es schon richtig liest (geprüft 2026-11-21: die
// Ersatzschreibung ergibt bitgleich dieselbe Aufnahme): Sopharmis, FH,
// Hardware, Med Uni, Pin eins, 81. AMS und 3D bleiben trotzdem stehen — sie
// kosten nichts und schützen, falls jemand mit --stimme eine andere nimmt.
const AUSSPRACHE = [
  [/\bSoCoS\b/g, "Sokos"],
  [/\bAMS\b/g, "A-M-S"],
  [/\b3D-Modell\b/g, "Drei-D-Modell"],
  // Ohne Ersatz liest „Anna“ CAD als ein Wort; gesagt wird es buchstabiert.
  [/\bCAD\b/g, "Zeh-Ah-De"],
  [/\bRaspberry Pi\b/g, "Räsberri Pai"],
  [/\bTo-dos\b/g, "Tudus"],
  [/\b24-Stunden-Betreuung\b/g, "Vierundzwanzig-Stunden-Betreuung"],
  [/„|“|"/g, ""],
];
// Gedankenstrich: kurze Pause. [[slnc ms]] ist ein Steuerbefehl von `say`;
// ElevenLabs würde ihn vorlesen und macht die Pause am Strich von selbst.
const NUR_SAY = [[/\s+[–—]\s+/g, " [[slnc 250]] "]];

const GRUNDTEMPO = 160;      // Wörter/min für `say -r`; „Anna“ ist ohne Angabe bei ≈ 175–180
const HOECHSTENS = 0.15;     // so viel schneller als das Grundtempo darf eine Zeile werden
const STUFE = 0.05;          // Schritt beim Beschleunigen
const LUFT = 0.15;           // s Abstand zur nächsten Zeile und zum Szenenende
const LAUTHEIT = -18;        // LUFS je Szene
const RATE = 48000;

const EL_MODELL = "eleven_multilingual_v2";

const HILFE = `Aufruf: node werkzeug/sprecher.mjs [--szene KENNUNG] [--stimme Anna] [--tempo ${GRUNDTEMPO}] [--ueberschreiben]
       node werkzeug/sprecher.mjs --elevenlabs STIMMEN-ID [--modell ${EL_MODELL}] [--szene KENNUNG] [--in-den-film]
       node werkzeug/sprecher.mjs --stimmen

  --szene KENNUNG   nur diese Szene neu erzeugen
  --stimme NAME     macOS-Stimme (say -v '?' listet sie) — nur Taktprobe
  --tempo N         Grundtempo in Wörtern/min (Standard ${GRUNDTEMPO}), nur für say
  --elevenlabs ID   ElevenLabs statt say; Schlüssel aus ELEVENLABS_API_KEY
  --modell ID       ElevenLabs-Modell (Standard ${EL_MODELL})
  --stimmen         ElevenLabs-Stimmen des Kontos auflisten
  --in-den-film     nach film/ton/ statt ausgabe/hoerprobe/ (nur mit --elevenlabs)
  --ueberschreiben  auch Tondateien ersetzen, die nicht von hier stammen
                    (echte Aufnahmen — vorher sichern)

Endet mit Fehlercode 1, wenn eine Zeile nicht in ihr Fenster passt.`;

function liesOptionen(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--hilfe" || a === "--help") { console.log(HILFE); process.exit(0); }
    if (a === "--ueberschreiben") { o.ueberschreiben = true; continue; }
    if (a === "--stimmen") { o.stimmen = true; continue; }
    if (a === "--in-den-film") { o.inDenFilm = true; continue; }
    const m = /^--(szene|stimme|tempo|elevenlabs|modell)(?:=(.*))?$/.exec(a);
    if (!m) { console.error(`Unbekannte Option ${a}\n\n${HILFE}`); process.exit(2); }
    o[m[1]] = m[2] ?? argv[++i];
    if (o[m[1]] === undefined) { console.error(`--${m[1]} braucht einen Wert`); process.exit(2); }
  }
  return o;
}

const o = liesOptionen(process.argv.slice(2));
const stimme = o.stimme || "Anna";
const grundtempo = o.tempo ? Number(o.tempo) : GRUNDTEMPO;
if (!(grundtempo > 50 && grundtempo < 400)) { console.error("--tempo: Zahl zwischen 50 und 400"); process.exit(2); }
const el = o.elevenlabs || null;
const modell = o.modell || EL_MODELL;
if (o.inDenFilm && !el) { console.error("--in-den-film nur mit --elevenlabs: Die Computerstimme kommt nicht in den Film."); process.exit(2); }
const ZIEL = o.inDenFilm ? join(FILM, "ton") : el ? join(PROJEKT, "ausgabe", "hoerprobe", el) : PROBE;
const zielText = ZIEL.slice(PROJEKT.length + 1);

// ---------- Szenen laden ----------
// Quelle ist, was auch der Abspieler lädt: die Szenendateien. Sie werden in
// einer leeren Umgebung ausgeführt, in der FILM.szene nur mitschreibt. Das
// ist robuster, als das JavaScript mit regulären Ausdrücken zu lesen, und
// sieht genau die Zeiten, die der Untertitel zeigt.
function ladeSzenen() {
  const umgebung = {};
  umgebung.window = umgebung;
  const defs = new Map();
  umgebung.FILM = { szene(def) { if (def && def.kennung) defs.set(def.kennung, def); } };
  vm.createContext(umgebung);
  vm.runInContext(readFileSync(join(FILM, "ablauf.js"), "utf8"), umgebung, { filename: "ablauf.js" });
  const ablauf = umgebung.FILM_ABLAUF;
  const liste = [];
  for (const kennung of ablauf.szenen) {
    const datei = join(FILM, "szenen", `${kennung}.js`);
    if (!existsSync(datei)) { console.error(`Szene ${kennung}: Datei fehlt, übersprungen.`); continue; }
    try { vm.runInContext(readFileSync(datei, "utf8"), umgebung, { filename: `${kennung}.js` }); }
    catch (f) { console.error(`Szene ${kennung}: Datei wirft „${f.message}“, übersprungen.`); continue; }
    const def = defs.get(kennung);
    if (!def) { console.error(`Szene ${kennung}: meldet sich nicht an, übersprungen.`); continue; }
    liste.push({ kennung, dauer: def.dauer, zeilen: (def.sprechtext || []).map((z) => ({ ab: z.ab, bis: z.bis, text: z.text })) });
  }
  return liste;
}

// Drehbuch.md nur zum Abgleich: Weichen beide voneinander ab, ist eines von
// beiden veraltet — das soll auffallen, bevor jemand danach einspricht.
function ladeDrehbuch() {
  const datei = join(PROJEKT, "Drehbuch.md");
  if (!existsSync(datei)) return null;
  const szenen = new Map();
  let aktuell = null;
  for (const zeile of readFileSync(datei, "utf8").split("\n")) {
    const kopf = /^###\s+\d+\s*·\s*`([a-z0-9-]+)`\s*—\s*([\d.,]+)\s*s/.exec(zeile);
    if (kopf) { aktuell = { dauer: Number(kopf[2].replace(",", ".")), zeilen: [] }; szenen.set(kopf[1], aktuell); continue; }
    if (/^##\s/.test(zeile)) { aktuell = null; continue; }
    const z = /^\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*(.*?)\s*\|\s*$/.exec(zeile);
    if (aktuell && z) aktuell.zeilen.push({ ab: Number(z[1]), bis: Number(z[2]), text: z[3] });
  }
  return szenen;
}

function vergleiche(szenen, drehbuch) {
  const abweichungen = [];
  if (!drehbuch) return ["Drehbuch.md fehlt — kein Abgleich."];
  for (const s of szenen) {
    const d = drehbuch.get(s.kennung);
    if (!d) { abweichungen.push(`${s.kennung}: nicht im Drehbuch`); continue; }
    if (d.dauer !== s.dauer) abweichungen.push(`${s.kennung}: Dauer Szene ${s.dauer} s, Drehbuch ${d.dauer} s`);
    const n = Math.max(d.zeilen.length, s.zeilen.length);
    for (let i = 0; i < n; i++) {
      const a = s.zeilen[i], b = d.zeilen[i];
      if (!a || !b) { abweichungen.push(`${s.kennung} Zeile ${i + 1}: nur in ${a ? "der Szene" : "Drehbuch.md"}`); continue; }
      if (a.ab !== b.ab || a.bis !== b.bis) abweichungen.push(`${s.kennung} Zeile ${i + 1}: Zeit Szene ${a.ab}–${a.bis}, Drehbuch ${b.ab}–${b.bis}`);
      // Anführungszeichen setzen die beiden Quellen verschieden („“ gegen "").
      const gleich = (t) => t.replace(/[„“"”]/g, '"').replace(/\s+/g, " ").trim();
      if (gleich(a.text) !== gleich(b.text)) abweichungen.push(`${s.kennung} Zeile ${i + 1}: Text weicht ab\n      Szene:    ${a.text}\n      Drehbuch: ${b.text}`);
    }
  }
  return abweichungen;
}

// ---------- Schutz echter Aufnahmen ----------
// Neben jede erzeugte Tondatei kommt <ziel>/<kennung>.computer mit der
// Prüfsumme der Datei. Überschrieben wird nur, was diese Merkdatei trägt und
// noch genau so aussieht. Die Prüfsumme statt einer leeren Merkdatei: Wer eine
// echte Aufnahme an die Stelle legt, denkt kaum daran, die Merkdatei zu
// löschen — und dann ginge die Aufnahme beim nächsten Lauf verloren.
const tonDatei = (kennung) => join(ZIEL, `${kennung}.m4a`);
const merkDatei = (kennung) => join(ZIEL, `${kennung}.computer`);
const pruefsumme = (datei) => createHash("sha256").update(readFileSync(datei)).digest("hex");

function vonHierErzeugt(kennung) {
  const ton = tonDatei(kennung), merk = merkDatei(kennung);
  if (!existsSync(ton)) return true;            // nichts da, das verloren gehen könnte
  if (!existsSync(merk)) return false;
  return readFileSync(merk, "utf8").split("\n")[0].trim() === pruefsumme(ton);
}

function merke(kennung) {
  writeFileSync(merkDatei(kennung), `${pruefsumme(tonDatei(kennung))}\n` +
    (el ? `ElevenLabs, Stimme ${el}, Modell ${modell}, erzeugt von werkzeug/sprecher.mjs.\n`
        : `Taktprobe, erzeugt von werkzeug/sprecher.mjs — kein Filmton.\n`));
}

// ---------- Ton ----------
async function ffmpeg(args) {
  try { return await fuehreAus("ffmpeg", ["-hide_banner", "-nostats", "-y", ...args], { maxBuffer: 1 << 24 }); }
  catch (f) { throw new Error(`ffmpeg fehlgeschlagen:\n${String(f.stderr || f.message).trim().split("\n").slice(-8).join("\n")}`); }
}

async function laenge(datei) {
  const { stdout } = await fuehreAus("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", datei]);
  return Number(stdout.trim());
}

const fuerSprache = (text) => [...AUSSPRACHE, ...(el ? [] : NUR_SAY)]
  .reduce((t, [muster, ersatz]) => t.replace(muster, ersatz), text).replace(/\s+/g, " ").trim();

// ---------- ElevenLabs ----------
let schluessel = null;
let geladen = 0;                 // Zeichen, die dieser Lauf wirklich bezahlt hat

async function elAnfrage(pfad, optionen = {}) {
  // 429 heißt: zu viele gleichzeitige Anfragen für den Tarif — warten und
  // noch einmal, statt den Lauf mittendrin abzubrechen.
  for (let versuch = 1; ; versuch++) {
    const antwort = await fetch(`${EL_API}${pfad}`, { ...optionen, headers: { "xi-api-key": schluessel, ...(optionen.headers || {}) } });
    if (antwort.ok) return antwort;
    const text = (await antwort.text()).slice(0, 400);
    if (antwort.status === 429 && versuch < 6) { await new Promise((w) => setTimeout(w, 2000 * versuch)); continue; }
    if (antwort.status === 401) throw new Error(`ElevenLabs lehnt den Schlüssel ab (401). ELEVENLABS_API_KEY prüfen.\n${text}`);
    throw new Error(`ElevenLabs ${antwort.status} bei ${pfad}:\n${text}`);
  }
}

const elKoerper = (text) => ({
  text, model_id: modell,
  // Fester seed: Derselbe Satz klingt beim nächsten Lauf gleich, und der
  // Vorrat bleibt gültig.
  seed: 1,
  voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: 1 },
});
const elVorratDatei = (text) => join(EL_VORRAT,
  `${createHash("sha256").update(JSON.stringify({ stimme: el, ...elKoerper(text) })).digest("hex").slice(0, 20)}.mp3`);

async function elSprich(text, roh) {
  const vorrat = elVorratDatei(text);
  if (!existsSync(vorrat)) {
    const antwort = await elAnfrage(`/v1/text-to-speech/${encodeURIComponent(el)}?output_format=mp3_44100_128`, {
      method: "POST", headers: { "content-type": "application/json", accept: "audio/mpeg" }, body: JSON.stringify(elKoerper(text)),
    });
    mkdirSync(EL_VORRAT, { recursive: true });
    writeFileSync(`${vorrat}.teil`, Buffer.from(await antwort.arrayBuffer()));
    renameSync(`${vorrat}.teil`, vorrat);
    geladen += text.length;
  }
  await ffmpeg(["-i", vorrat, "-c:a", "pcm_s16le", roh]);
}

async function elKontingent() {
  const k = await (await elAnfrage("/v1/user/subscription")).json();
  return { tarif: k.tier, verbraucht: k.character_count, grenze: k.character_limit };
}

async function listeStimmen() {
  const zeilen = [];
  let seite = "";
  do {
    const antwort = await (await elAnfrage(`/v2/voices?page_size=100${seite ? `&next_page_token=${encodeURIComponent(seite)}` : ""}`)).json();
    for (const v of antwort.voices || []) {
      const de = (v.verified_languages || []).some((l) => l.language === "de");
      const l = v.labels || {};
      zeilen.push(`${de ? "de" : "  "}  ${v.voice_id}  ${v.name.padEnd(28)} ${[v.category, l.gender, l.age, l.accent, l.use_case || l.descriptive].filter(Boolean).join(" · ")}`);
    }
    seite = antwort.has_more ? antwort.next_page_token : "";
  } while (seite);
  console.log(`„de“ = Deutsch von ElevenLabs geprüft. Alle mehrsprachigen Stimmen sprechen auch ohne das Deutsch.\n`);
  console.log(zeilen.sort().reverse().join("\n") || "Keine Stimmen im Konto.");
}

// Eine Zeile sprechen; Stille vorn und hinten weg, damit „ab“ den ersten
// hörbaren Laut meint und die gemessene Dauer die gesprochene ist.
async function sprich(text, tempo, ziel, tmp) {
  const roh = el ? `${ziel}.roh.wav` : `${ziel}.aiff`;
  if (el) await elSprich(text, roh);
  else await fuehreAus("say", ["-v", stimme, "-r", String(Math.round(tempo)), "-o", roh, text]);
  const schnitt = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02," +
    "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse";
  await ffmpeg(["-i", roh, "-af", `${schnitt},aresample=${RATE}`, "-ac", "1", "-c:a", "pcm_s16le", ziel]);
  rmSync(roh, { force: true });
  return laenge(ziel);
}

async function baueSzene(s, tmp, bericht, passtNicht) {
  const teile = [];
  for (let i = 0; i < s.zeilen.length; i++) {
    const z = s.zeilen[i];
    const naechste = s.zeilen[i + 1];
    const grenze = Math.min(naechste ? naechste.ab - LUFT : Infinity, s.dauer - LUFT);
    const platz = grenze - z.ab;
    const text = fuerSprache(z.text);
    const datei = join(tmp, `${s.kennung}_${String(i + 1).padStart(2, "0")}.wav`);
    // Erst im Grundtempo; passt es nicht, in 5-%-Schritten schneller, bis 15 %.
    // ElevenLabs nicht: Jeder neue Anlauf kostet Credits — dort streckt
    // gleich atempo (unten), was bei höchstens 15 % nicht zu hören ist.
    let tempo = grundtempo, dauer = await sprich(text, tempo, datei, tmp);
    const basis = dauer;
    while (!el && dauer > platz && tempo < grundtempo * (1 + HOECHSTENS) - 1e-9) {
      tempo = Math.min(grundtempo * (1 + HOECHSTENS), tempo + grundtempo * STUFE);
      dauer = await sprich(text, tempo, datei, tmp);
    }
    // „Anna“ kennt nur grobe Tempostufen (gemessen: 120–150, 155–180, 185,
    // 190–195 …): Aus 160 wird mit +15 % gerade einmal 3,5 % kürzer. Den Rest
    // bis zusammen 15 % holt atempo nach — es streckt ohne Tonhöhenänderung.
    let gestreckt = false;
    if (dauer > platz) {
      // 20 ms unter dem Fenster zielen: atempo trifft die Länge nur auf wenige ms.
      const soll = Math.max(platz - 0.02, basis / (1 + HOECHSTENS));
      if (dauer / soll > 1.002) {
        const roh = `${datei}.roh.wav`;
        renameSync(datei, roh);
        await ffmpeg(["-i", roh, "-af", `atempo=${(dauer / soll).toFixed(4)}`, "-c:a", "pcm_s16le", datei]);
        rmSync(roh, { force: true });
        dauer = await laenge(datei);
        gestreckt = true;
      }
    }
    const faktor = basis / dauer;
    const passt = dauer <= platz + 0.005;
    if (!passt) passtNicht.push({ szene: s.kennung, nr: i + 1, text: z.text, ab: z.ab, grenze, dauer });
    bericht.push({ szene: s.kennung, nr: i + 1, ab: z.ab, bis: z.bis, grenze, dauer, tempo: Math.round(tempo), faktor, gestreckt, passt });
    teile.push({ datei, ab: z.ab, dauer });
  }

  // Zusammensetzen: jede Zeile mit kurzer Ein- und Ausblende gegen Knackser
  // an ihr „ab“ legen, auf Szenenlänge auffüllen und beschneiden.
  const misch = join(tmp, `${s.kennung}_misch.wav`);
  if (teile.length) {
    const ketten = teile.map((t, k) => `[${k}:a]afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, t.dauer - 0.04).toFixed(3)}:d=0.04,` +
      `adelay=delays=${Math.round(t.ab * 1000)}:all=1[z${k}]`);
    const mix = `${teile.map((_, k) => `[z${k}]`).join("")}amix=inputs=${teile.length}:normalize=0:dropout_transition=0,` +
      `apad=whole_dur=${s.dauer},atrim=end=${s.dauer}[a]`;
    await ffmpeg([...teile.flatMap((t) => ["-i", t.datei]), "-filter_complex", [...ketten, mix].join(";"), "-map", "[a]", "-c:a", "pcm_s16le", misch]);
  } else {
    await ffmpeg(["-f", "lavfi", "-i", `anullsrc=r=${RATE}:cl=mono`, "-t", String(s.dauer), "-c:a", "pcm_s16le", misch]);
  }

  // Lautheit in zwei Durchgängen: Ein einzelner loudnorm-Durchgang regelt
  // dynamisch nach und hebt in den Pausen das Rauschen an. Mit den Messwerten
  // aus dem ersten Durchgang wird linear verstärkt — die Stimme klingt wie
  // aufgenommen, nur lauter oder leiser.
  const ziel = tonDatei(s.kennung);
  const zwischen = join(tmp, `${s.kennung}.m4a`);
  const norm = `loudnorm=I=${LAUTHEIT}:TP=-1.5:LRA=11`;
  let filter = `${norm}`;
  if (teile.length) {
    const { stderr } = await ffmpeg(["-i", misch, "-af", `${norm}:print_format=json`, "-f", "null", "-"]);
    const m = JSON.parse(stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1));
    filter = `${norm}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  } else filter = "anull";
  // loudnorm rechnet intern mit 192 kHz; danach zurück auf 48 kHz und noch
  // einmal genau auf die Szenendauer, damit die Datei so lang ist wie die Szene.
  await ffmpeg(["-i", misch, "-af", `${filter},aresample=${RATE},apad=whole_dur=${s.dauer},atrim=end=${s.dauer}`,
    "-ar", String(RATE), "-ac", "1", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", zwischen]);
  mkdirSync(dirname(ziel), { recursive: true });
  renameSync(zwischen, ziel);
  merke(s.kennung);
  return laenge(ziel);
}

// ---------- Ablauf ----------
const z2 = (x) => x.toFixed(2).replace(".", ",");

async function main() {
  if (el || o.stimmen) {
    schluessel = process.env.ELEVENLABS_API_KEY;
    if (!schluessel) { console.error("ELEVENLABS_API_KEY ist nicht gesetzt. Siehe werkzeug/LIESMICH.md, Abschnitt ElevenLabs."); process.exit(2); }
    if (o.stimmen) { await listeStimmen(); return; }
  } else {
    const { stdout: stimmen } = await fuehreAus("say", ["-v", "?"]);
    if (!stimmen.split("\n").some((z) => z.startsWith(`${stimme} `) || z.startsWith(`${stimme}  `)))
      { console.error(`Stimme „${stimme}“ gibt es nicht. Deutsche Stimmen: say -v '?' | grep de_`); process.exit(2); }
  }

  let szenen = ladeSzenen();
  const abweichungen = vergleiche(szenen, ladeDrehbuch());
  if (o.szene) {
    szenen = szenen.filter((s) => s.kennung === o.szene);
    if (!szenen.length) { console.error(`Keine Szene „${o.szene}“.`); process.exit(2); }
  }
  const uebersprungen = o.ueberschreiben ? [] : szenen.filter((s) => !vonHierErzeugt(s.kennung)).map((s) => s.kennung);
  szenen = szenen.filter((s) => !uebersprungen.includes(s.kennung));
  for (const k of uebersprungen)
    console.error(`  ${k}: echte Aufnahme vorhanden — übersprungen (${zielText}/${k}.m4a stammt nicht von hier; --ueberschreiben ersetzt sie)`);

  // Vor dem ersten bezahlten Satz: Reicht das Kontingent? Gezählt wird nur,
  // was nicht schon im Vorrat liegt.
  let kontingent = null;
  if (el) {
    const neu = szenen.flatMap((s) => s.zeilen.map((z) => fuerSprache(z.text))).filter((t) => !existsSync(elVorratDatei(t)));
    const zeichen = neu.reduce((n, t) => n + t.length, 0);
    kontingent = await elKontingent();
    const frei = kontingent.grenze - kontingent.verbraucht;
    console.error(`ElevenLabs (${kontingent.tarif}): ${neu.length} neue Zeilen, ${zeichen} Zeichen; frei ${frei} von ${kontingent.grenze}.`);
    if (zeichen > frei) { console.error("Reicht nicht — abgebrochen, bevor etwas bezahlt wurde."); process.exit(2); }
  }

  const tmp = mkdtempSync(join(tmpdir(), "film-sprecher-"));
  const bericht = [], passtNicht = [], laengen = [];
  try {
    // Szenen parallel, Zeilen einer Szene nacheinander: `say` ist schnell,
    // ffmpeg je Szene dauert ein paar Sekunden. ElevenLabs erlaubt in den
    // kleinen Tarifen nur wenige Anfragen zugleich — dort zwei.
    const offen = [...szenen];
    await Promise.all(Array.from({ length: el ? 2 : 4 }, async () => {
      while (offen.length) {
        const s = offen.shift();
        const eigene = [];
        const ist = await baueSzene(s, tmp, eigene, passtNicht);
        bericht.push(...eigene);
        laengen.push({ kennung: s.kennung, soll: s.dauer, ist });
        process.stderr.write(`  ${s.kennung}: ${s.zeilen.length} Zeilen, ${z2(ist)} s\n`);
      }
    }));
  } finally { rmSync(tmp, { recursive: true, force: true }); }

  const reihe = new Map(szenen.map((s, i) => [s.kennung, i]));
  bericht.sort((a, b) => reihe.get(a.szene) - reihe.get(b.szene) || a.nr - b.nr);
  passtNicht.sort((a, b) => reihe.get(a.szene) - reihe.get(b.szene) || a.nr - b.nr);

  console.log(el ? `\nElevenLabs, Stimme ${el}, Modell ${modell}, Luft ${z2(LUFT)} s → ${zielText}/\n`
               : `\nStimme ${stimme}, Grundtempo ${grundtempo} Wörter/min, Luft ${z2(LUFT)} s\n`);
  console.log("Szene          Nr  Fenster (ab–Grenze)  Dauer   Platz   Tempo        Hinweis");
  for (const b of bericht) {
    const hinweis = [!b.passt ? "PASST NICHT" : "", b.passt && b.ab + b.dauer > b.bis ? `über „bis“ ${z2(b.bis)}` : ""].filter(Boolean).join(", ");
    // „+n %“ ist die gemessene Verkürzung gegen das Grundtempo, nicht die Zahl für -r.
    const tempo = b.faktor > 1.004 ? `${b.tempo}${b.gestreckt ? "+at" : ""} (+${Math.round((b.faktor - 1) * 100)} %)` : `${b.tempo}`;
    console.log(`${b.szene.padEnd(14)} ${String(b.nr).padStart(2)}  ${z2(b.ab).padStart(6)}–${z2(b.grenze).padEnd(6)}       ${z2(b.dauer).padStart(5)}   ${z2(b.grenze - b.ab).padStart(5)}   ${tempo.padEnd(12)} ${hinweis}`);
  }

  console.log("\nLänge der Tondateien:");
  for (const l of laengen.sort((a, b) => reihe.get(a.kennung) - reihe.get(b.kennung)))
    console.log(`  ${zielText}/${l.kennung}.m4a  ${z2(l.ist)} s${Math.abs(l.ist - l.soll) > 0.05 ? `  ≠ Szenendauer ${l.soll} s` : ""}`);

  console.log(`\nPasst nicht: ${passtNicht.length ? "" : "keine"}`);
  for (const p of passtNicht)
    console.log(`  ${p.szene} Zeile ${p.nr} · Fenster ${z2(p.ab)}–${z2(p.grenze)} s (${z2(p.grenze - p.ab)} s) · gesprochen ${z2(p.dauer)} s\n    ${p.text}`);

  if (uebersprungen.length) console.log(`\nEchte Aufnahme vorhanden, übersprungen: ${uebersprungen.join(", ")}`);
  if (el) console.log(`\nElevenLabs: ${geladen} Zeichen bezahlt (Rest aus dem Vorrat), vorher ${kontingent.verbraucht} von ${kontingent.grenze} verbraucht.`);

  console.log(`\nAbgleich Szenendateien ↔ Drehbuch.md: ${abweichungen.length ? "" : "stimmen überein"}`);
  for (const a of abweichungen) console.log(`  ${a}`);

  // Fehlercode, damit ein Aufruf aus einem Skript nicht still weiterläuft,
  // wenn eine Zeile in ihr Fenster gequetscht oder darüber hinaus gesprochen wird.
  if (passtNicht.length) process.exitCode = 1;
}

main().catch((f) => { console.error(f.message || f); process.exit(1); });
