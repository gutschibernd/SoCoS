// Gemeinsamer Teil der Film-Werkzeuge: Chrome starten, DevTools-Protokoll
// sprechen, FILM-Schnittstelle aufrufen, aufräumen.
//
// Bewusst ohne npm-Pakete (kein Puppeteer): Node bringt fetch und WebSocket
// mit, und die paar Befehle des Protokolls, die wir brauchen, sind schneller
// geschrieben als eine Abhängigkeit gepflegt.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const WERKZEUG = dirname(fileURLToPath(import.meta.url));
export const PROJEKT = resolve(WERKZEUG, "..");
export const BREITE = 1920, HOEHE = 1080;
export const STELLE_ZEITLIMIT_MS = 15000;

// ---------- Aufräumen ----------
// Jeder gestartete Prozess und jedes Temp-Verzeichnis meldet sich hier an.
// Bei Fehler, Strg-C oder normalem Ende wird alles in umgekehrter Reihenfolge
// abgebaut — sonst bleiben headless Chromes unsichtbar im Hintergrund liegen.
const aufraeumer = [];
let raeumtAuf = false;
export function beimAufraeumen(fn) { aufraeumer.push(fn); return fn; }
export function aufraeumen() {
  if (raeumtAuf) return;
  raeumtAuf = true;
  while (aufraeumer.length) { try { aufraeumer.pop()(); } catch { /* weiter abbauen */ } }
}
let abgebrochen = false;
export const istAbgebrochen = () => abgebrochen;
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sig, () => {
    abgebrochen = true;
    process.stderr.write(`\n\nAbgebrochen (${sig}) — Chrome und ffmpeg werden beendet.\n`);
    aufraeumen();
    process.exit(130);
  });
}
process.on("exit", aufraeumen);

export function tempVerzeichnis(praefix) {
  const d = mkdtempSync(join(tmpdir(), praefix));
  beimAufraeumen(() => rmSync(d, { recursive: true, force: true }));
  return d;
}

// Einen Prozess samt Kindern beenden: Chrome startet Renderer- und GPU-
// Prozesse; nur den Hauptprozess zu treffen, lässt sie manchmal stehen.
export function beendeProzess(kind) {
  if (!kind || kind.exitCode !== null || kind.signalCode) return;
  try { process.kill(-kind.pid, "SIGKILL"); } catch { try { kind.kill("SIGKILL"); } catch { /* schon weg */ } }
}

// ---------- Optionen ----------
// --name wert, --name=wert. Unbekannte Optionen sind ein Fehler: ein
// vertippter Name soll nicht still den Standard nehmen.
export function liesOptionen(argv, erlaubt, hilfe, schalter = []) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--hilfe" || a === "--help") { console.log(hilfe); process.exit(0); }
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a);
    if (!m) fehlerAus(`Unerwartetes Argument „${a}“.\n\n${hilfe}`);
    const name = m[1];
    if (schalter.includes(name) && m[2] === undefined) { o[name] = true; continue; }
    if (!erlaubt.includes(name)) fehlerAus(`Unbekannte Option --${name}.\n\n${hilfe}`);
    let wert = m[2];
    if (wert === undefined) {
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--")) fehlerAus(`Option --${name} braucht einen Wert.`);
      wert = argv[++i];
    }
    o[name] = wert;
  }
  return o;
}

export function zahl(wert, name, { min = -Infinity } = {}) {
  const z = Number(String(wert).trim());
  if (!Number.isFinite(z) || z < min) fehlerAus(`--${name}: „${wert}“ ist keine gültige Zahl${min > -Infinity ? ` ≥ ${min}` : ""}.`);
  return z;
}

export function anAus(wert, name) {
  if (wert === undefined) return true;
  if (/^(an|ja|1|ein)$/i.test(wert)) return true;
  if (/^(aus|nein|0)$/i.test(wert)) return false;
  fehlerAus(`--${name} erwartet „an“ oder „aus“, nicht „${wert}“.`);
}

export function fehlerAus(text) {
  process.stderr.write(`\nFehler: ${text}\n`);
  aufraeumen();
  process.exit(1);
}

// ---------- Zeit und Szenen ----------
export const sek = (s, stellen = 1) => s.toFixed(stellen).replace(".", ",");
export function mmss(s, stellen = 0) {
  const m = Math.floor(s / 60), r = s - m * 60;
  const rest = stellen ? r.toFixed(stellen).padStart(3 + stellen, "0") : String(Math.floor(r)).padStart(2, "0");
  return `${m}:${rest.replace(".", ",")}`;
}
// Gleiche Regel wie szeneBei() in kern.js: die letzte Szene, die schon begonnen hat.
export function szeneBei(szenen, T) {
  for (let i = szenen.length - 1; i >= 0; i--) if (T >= szenen[i].start - 1e-9) return i;
  return 0;
}

// ---------- Chrome finden und starten ----------
function findeChrome() {
  const kandidaten = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  const pw = join(homedir(), "Library/Caches/ms-playwright");
  if (existsSync(pw)) {
    for (const d of readdirSync(pw).filter((n) => n.startsWith("chromium-")).sort().reverse()) {
      for (const arch of ["chrome-mac-arm64", "chrome-mac"]) {
        kandidaten.push(join(pw, d, arch, "Chromium.app/Contents/MacOS/Chromium"),
          join(pw, d, arch, "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"));
      }
    }
  }
  const pfad = kandidaten.find((k) => k && existsSync(k));
  if (!pfad) fehlerAus("Kein Chrome gefunden. Google Chrome installieren oder den Pfad in der Umgebungsvariable CHROME angeben.");
  return pfad;
}

const warte = (ms) => new Promise((f) => setTimeout(f, ms));

export class ZeitlimitFehler extends Error {}

// Eine Chrome-Instanz mit einer Seite. Mehrere Arbeiter = mehrere Instanzen:
// Tabs in einer Instanz würden sich Renderer und Drosselung teilen.
export class Seite {
  static async starte({ film, untertitel = true, name = "Chrome" }) {
    const s = new Seite(name);
    await s.#starte(film, untertitel);
    return s;
  }

  constructor(name) {
    this.name = name;
    this.meldungen = [];        // {zeit: Filmzeit oder null (beim Laden), typ, text}
    this.aktuelleZeit = null;
    this.#naechsteId = 1;
    this.#offen = new Map();
  }
  #naechsteId; #offen; #ws; #chrome; #profil; #lauscher = new Map(); #beendet = false; #stderr = "";

  async #starte(film, untertitel) {
    const filmPfad = resolve(film);
    if (!existsSync(filmPfad)) fehlerAus(`Abspieler nicht gefunden: ${filmPfad}`);
    this.filmPfad = filmPfad;
    this.#profil = tempVerzeichnis("film-chrome-");
    // Port 0: Chrome nimmt selbst einen freien Port und schreibt ihn nach
    // DevToolsActivePort. Kein Wettlauf zwischen „Port suchen“ und „belegen“.
    const args = [
      "--headless", "--remote-debugging-port=0", `--user-data-dir=${this.#profil}`,
      "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync",
      "--disable-background-networking", "--disable-component-update", "--disable-default-apps",
      // Sonst drosselt Chrome Zeitgeber und rAF, sobald es sich unsichtbar glaubt.
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      // sRGB fest: sonst färbt das Profil des Bildschirms die Markenfarben um.
      "--force-color-profile=srgb", "--force-device-scale-factor=1",
      `--window-size=${BREITE},${HOEHE}`, "--hide-scrollbars", "--mute-audio",
      // file:// darf file:// laden (Schriften, Videos neben film.html).
      "--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required",
      "about:blank",
    ];
    this.#chrome = spawn(findeChrome(), args, { detached: true, stdio: ["ignore", "ignore", "pipe"] });
    this.#chrome.stderr.on("data", (d) => { this.#stderr = (this.#stderr + d).slice(-4000); });
    this.#chrome.on("exit", () => { if (!this.#beendet) this.#absturz(new Error(`${this.name} ist unerwartet beendet worden.\n${this.#stderr.trim().split("\n").slice(-5).join("\n")}`)); });
    beimAufraeumen(() => this.beenden());

    const portDatei = join(this.#profil, "DevToolsActivePort");
    const bis = Date.now() + 30000;
    while (!existsSync(portDatei)) {
      if (Date.now() > bis) throw new Error(`${this.name} startet nicht (kein DevToolsActivePort nach 30 s).\n${this.#stderr.slice(-800)}`);
      if (this.#chrome.exitCode !== null) throw new Error(`${this.name} ist beim Start beendet worden.\n${this.#stderr.slice(-800)}`);
      await warte(50);
    }
    let port;
    while (!(port = parseInt(readFileSync(portDatei, "utf8").split("\n")[0], 10))) await warte(20);
    const ziele = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const ziel = ziele.find((z) => z.type === "page");
    if (!ziel) throw new Error(`${this.name}: keine Seite gefunden.`);
    await this.#verbinde(ziel.webSocketDebuggerUrl);

    await Promise.all([this.sende("Page.enable"), this.sende("Runtime.enable"), this.sende("Log.enable")]);
    await this.sende("Emulation.setDeviceMetricsOverride", { width: BREITE, height: HOEHE, deviceScaleFactor: 1, mobile: false });
    // Die FILM-Schnittstelle nennt Kennung, Beginn und Dauer, aber nicht den
    // Ton. Statt kern.js zu ändern, hören wir mit, was die Szenen beim
    // Anmelden mitgeben: FILM.szene wird durchgereicht, „ton“ gemerkt.
    await this.sende("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
      const ton = {}; let film;
      Object.defineProperty(window, "__exportTon", { value: ton });
      Object.defineProperty(window, "FILM", { configurable: true, get() { return film; }, set(v) {
        if (v && typeof v.szene === "function") {
          const anmelden = v.szene;
          v.szene = (def) => { if (def && typeof def.kennung === "string" && def.ton) ton[def.kennung] = String(def.ton); return anmelden(def); };
        }
        film = v;
      } });
    })();` });

    this.#auf("Runtime.consoleAPICalled", (p) => {
      if (!["error", "warning", "assert"].includes(p.type)) return;
      const text = p.args.map((a) => a.value !== undefined ? String(a.value) : a.description || a.type).join(" ");
      this.#merke(p.type === "warning" ? "Warnung" : "Fehler", text);
    });
    this.#auf("Runtime.exceptionThrown", (p) => {
      const d = p.exceptionDetails;
      this.#merke("Fehler", (d.exception && d.exception.description) || d.text);
    });
    this.#auf("Log.entryAdded", ({ entry: e }) => {
      if (!["error", "warning"].includes(e.level)) return;
      // Eine Szene ohne eigene .css ist erlaubt (kern.js meldet das nur als Info).
      if (e.source === "network" && /\/film\/szenen\/[^/]+\.css$/.test(e.url || "")) return;
      this.#merke(e.level === "warning" ? "Warnung" : "Fehler", e.url ? `${e.text} (${decodeURI(e.url).replace(/^.*\/film\//, "film/")})` : e.text);
    });

    const url = pathToFileURL(filmPfad);
    url.search = `?export=1${untertitel ? "" : "&untertitel=0"}`;
    const geladen = this.#einmal("Page.loadEventFired");
    await this.sende("Page.navigate", { url: url.href });
    await geladen;
    const info = await this.werte(`(async () => {
      if (!window.FILM || !FILM.bereit) throw new Error("window.FILM fehlt — ist das film.html mit kern.js?");
      await FILM.bereit;
      return {
        gesamtdauer: FILM.gesamtdauer, szenen: FILM.szenen,
        stand: (window.FILM_ABLAUF && FILM_ABLAUF.stand) || "",
        ton: window.__exportTon,
        platzhalter: [...document.querySelectorAll("section.szene-platzhalter")].map((e) => ({
          kennung: e.dataset.kennung, grund: (e.querySelector(".untertitel") || {}).textContent || "" })),
      };
    })()`, 60000, "FILM.bereit");
    Object.assign(this, info);
  }

  #merke(typ, text) { this.meldungen.push({ zeit: this.aktuelleZeit, typ, text: String(text).trim() }); }

  #verbinde(adresse) {
    return new Promise((fertig, fehler) => {
      const ws = new WebSocket(adresse);
      this.#ws = ws;
      ws.onopen = () => fertig();
      ws.onerror = () => fehler(new Error(`${this.name}: DevTools-Verbindung fehlgeschlagen.`));
      ws.onclose = () => { if (!this.#beendet) this.#absturz(new Error(`${this.name}: DevTools-Verbindung abgerissen.`)); };
      ws.onmessage = (e) => {
        const n = JSON.parse(e.data);
        if (n.id !== undefined) {
          const w = this.#offen.get(n.id);
          if (!w) return;
          this.#offen.delete(n.id);
          if (n.error) w.fehler(new Error(`${w.methode}: ${n.error.message}`)); else w.fertig(n.result);
        } else for (const fn of this.#lauscher.get(n.method) || []) fn(n.params);
      };
    });
  }

  #absturz(f) {
    this.absturz = f;
    for (const w of this.#offen.values()) w.fehler(f);
    this.#offen.clear();
  }

  #auf(methode, fn) {
    if (!this.#lauscher.has(methode)) this.#lauscher.set(methode, []);
    this.#lauscher.get(methode).push(fn);
  }
  #einmal(methode) {
    return new Promise((fertig) => {
      const fn = (p) => { const l = this.#lauscher.get(methode); l.splice(l.indexOf(fn), 1); fertig(p); };
      this.#auf(methode, fn);
    });
  }

  sende(methode, params = {}) {
    if (this.absturz) return Promise.reject(this.absturz);
    const id = this.#naechsteId++;
    return new Promise((fertig, fehler) => {
      this.#offen.set(id, { fertig, fehler, methode });
      this.#ws.send(JSON.stringify({ id, method: methode, params }));
    });
  }

  // Ausdruck in der Seite auswerten, auf ein Promise warten, Wert zurückgeben.
  async werte(ausdruck, zeitlimitMs = STELLE_ZEITLIMIT_MS, was = ausdruck) {
    let uhr;
    const limit = new Promise((_, fehler) => { uhr = setTimeout(() => fehler(new ZeitlimitFehler(`${was} hat nach ${zeitlimitMs / 1000} s nicht geantwortet`)), zeitlimitMs); });
    try {
      const r = await Promise.race([this.sende("Runtime.evaluate", { expression: ausdruck, awaitPromise: true, returnByValue: true }), limit]);
      if (r.exceptionDetails) throw new Error(`${was}: ${(r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text}`);
      return r.result.value;
    } finally { clearTimeout(uhr); }
  }

  // Filmzeit T vollständig zeichnen. Der Zeitlimit-Fehler nennt Stelle und
  // Szene, damit man weiß, wo man im Abspieler nachsehen muss.
  //
  // Ein zweiter Versuch, bevor abgebrochen wird: Im Test blieb FILM.stelle
  // zweimal in rund 15 000 Bildern hängen, ohne dass die Stelle etwas
  // Besonderes hatte — bei einem Film mit 16 000 Bildern hieße das, fast jeder
  // Lauf bricht ab. Der Hänger wird als Warnung gemeldet, nicht verschwiegen.
  async stelle(T) {
    this.aktuelleZeit = T;
    const s = this.szenen[szeneBei(this.szenen, T)] || { kennung: "?", start: 0 };
    const wo = `Szene „${s.kennung}“ bei Szenenzeit ${sek(T - s.start, 2)} s (Filmzeit ${mmss(T, 2)})`;
    let befund = "";
    for (let versuch = 1; versuch <= 2; versuch++) {
      try {
        await this.werte(`FILM.stelle(${T}).then(() => true)`, STELLE_ZEITLIMIT_MS, `FILM.stelle(${T})`);
        if (versuch > 1) this.#merke("Warnung", `FILM.stelle hing ${STELLE_ZEITLIMIT_MS / 1000} s, zweiter Versuch gelang (${befund})`);
        return;
      } catch (f) {
        if (!(f instanceof ZeitlimitFehler)) throw f;
        befund = await this.#befund();
        // Ein Bildschirmfoto zwingt Chrome, ein Bild zu erzeugen — falls die
        // Bildschleife eingeschlafen ist, weckt es sie.
        await this.foto().catch(() => {});
      }
    }
    throw new ZeitlimitFehler(`FILM.stelle(${T.toFixed(3)}) hat zweimal ${STELLE_ZEITLIMIT_MS / 1000} s nicht geantwortet — ${wo}. ` +
      `Im Abspieler prüfen: film.html?export=1&szene=${s.kennung}&t=${(T - s.start).toFixed(2)}\n  Befund: ${befund}`);
  }

  // Ein Video, das Chrome nicht abspielen kann (fehlt, halb geschrieben,
  // falscher Codec), überspringt kern.js still — im Film bleibt die Fläche
  // leer, und niemand merkt es vor der Abnahme. Darum am Ende nachsehen.
  async pruefeVideos(von = 0, bis = Infinity) {
    const liste = await this.werte(`[...document.querySelectorAll("#szenen section")].flatMap((e) =>
      [...e.querySelectorAll("video")].map((v) => ({ kennung: e.dataset.kennung, src: v.getAttribute("src"),
        fehler: v.error ? (v.error.message || "MediaError " + v.error.code) : (v.networkState === 3 ? "keine Quelle" : "") })))`, 5000, "Videoprüfung");
    for (const v of liste) {
      const s = this.szenen.find((x) => x.kennung === v.kennung);
      if (!v.fehler || !s || s.start + s.dauer <= von || s.start >= bis) continue;
      this.meldungen.push({ zeit: s.start, typ: "Fehler", text: `Video ${v.src} lässt sich nicht abspielen (${v.fehler}) — die Fläche bleibt leer` });
    }
  }

  // Was steht, wenn FILM.stelle hängt: Bildschleife, Schriften, Bilder, Videos.
  // Jede Probe mit eigenem kurzen Limit, damit der Befund selbst nicht hängt.
  async #befund() {
    try {
      return await this.werte(`(async () => {
        const binnen = (p, ms) => Promise.race([p.then(() => "ok", () => "Fehler"), new Promise((f) => setTimeout(() => f("hängt"), ms))]);
        const sichtbar = [...document.querySelectorAll("#szenen section")].filter((e) => e.style.visibility === "visible");
        const b = {
          sichtbarkeit: document.visibilityState,
          bildschleife: await binnen(new Promise((f) => requestAnimationFrame(f)), 2000),
          schriften: await binnen(document.fonts.ready, 1000),
          kopfbilder: await binnen(Promise.all([...document.querySelectorAll("#kopf img")].map((i) => i.decode())), 2000),
          szenenbilder: await binnen(Promise.all(sichtbar.flatMap((e) => [...e.querySelectorAll("img")]).map((i) => i.decode())), 2000),
          videos: sichtbar.flatMap((e) => [...e.querySelectorAll("video")]).map((v) => \`\${v.getAttribute("src")}: bereit \${v.readyState}, springt \${v.seeking}, bei \${v.currentTime.toFixed(3)} s\${v.error ? ", Fehler" : ""}\`),
        };
        return Object.entries(b).map(([k, w]) => \`\${k} \${Array.isArray(w) ? "[" + w.join("; ") + "]" : w}\`).join(", ");
      })()`, 10000, "Befund");
    } catch { return "Seite antwortet nicht mehr"; }
  }

  // Bild der Bühne. Format png für den Film (verlustfrei bis zum Encoder),
  // jpeg mit scale für Vorschaubilder.
  async foto({ format = "png", scale = 1, qualitaet } = {}) {
    const r = await this.sende("Page.captureScreenshot", {
      format, ...(qualitaet ? { quality: qualitaet } : {}),
      clip: { x: 0, y: 0, width: BREITE, height: HOEHE, scale },
      captureBeyondViewport: false, fromSurface: true, optimizeForSpeed: true,
    });
    return Buffer.from(r.data, "base64");
  }

  // Beliebige Seite laden und in voller Höhe fotografieren (Kontaktbogen).
  async fotografiereSeite(datei, breite) {
    await this.sende("Emulation.setDeviceMetricsOverride", { width: breite, height: 600, deviceScaleFactor: 1, mobile: false });
    const geladen = this.#einmal("Page.loadEventFired");
    await this.sende("Page.navigate", { url: pathToFileURL(datei).href });
    await geladen;
    const hoehe = await this.werte(`document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
      .then(() => Math.ceil(document.body.getBoundingClientRect().bottom))`, 30000, "Kontaktbogen laden");
    await this.sende("Emulation.setDeviceMetricsOverride", { width: breite, height: hoehe, deviceScaleFactor: 1, mobile: false });
    const r = await this.sende("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: breite, height: hoehe, scale: 1 }, captureBeyondViewport: true });
    return Buffer.from(r.data, "base64");
  }

  beenden() {
    if (this.#beendet) return;
    this.#beendet = true;
    try { this.#ws && this.#ws.close(); } catch { /* egal */ }
    beendeProzess(this.#chrome);
  }
}

// Meldungen aller Arbeiter zusammenfassen: gleiche Szene + gleicher Text
// einmal, mit Anzahl und erster Stelle.
export function meldungsListe(seiten, szenen) {
  const sammel = new Map();
  for (const s of seiten) for (const m of s.meldungen) {
    const szene = m.zeit === null ? "(Laden)" : (szenen[szeneBei(szenen, m.zeit)] || {}).kennung || "?";
    const schluessel = `${m.typ}|${szene}|${m.text}`;
    const e = sammel.get(schluessel);
    if (e) { e.anzahl++; if (m.zeit !== null && (e.zeit === null || m.zeit < e.zeit)) e.zeit = m.zeit; }
    else sammel.set(schluessel, { ...m, szene, anzahl: 1 });
  }
  return [...sammel.values()];
}

export function berichteMeldungen(seiten, szenen) {
  const ph = seiten[0] ? seiten[0].platzhalter : [];
  // Was zu einer fehlenden Szene gehört, steht unten in der Platzhalter-Warnung;
  // dieselbe Sache dreimal zu melden, verdeckt die Meldungen, die neu sind.
  const zuPlatzhalter = (t) => ph.some((p) => t.includes(`szenen/${p.kennung}.js`) || t.includes(`Szene „${p.kennung}“`));
  const liste = meldungsListe(seiten, szenen).filter((m) => !(m.szene === "(Laden)" && zuPlatzhalter(m.text)));
  if (liste.length) {
    process.stderr.write(`\nKonsolenmeldungen der Seite (${liste.length}):\n`);
    for (const m of liste) {
      const wo = m.zeit === null ? "" : ` bei ${mmss(m.zeit, 2)}`;
      process.stderr.write(`  ${m.typ.padEnd(7)} ${m.szene}${wo}${m.anzahl > 1 ? ` (${m.anzahl}×)` : ""}: ${m.text.split("\n")[0]}\n`);
    }
  }
  if (ph.length) {
    process.stderr.write(`\nWarnung: ${ph.length} Szene(n) fehlen, der Film zeigt dort 3 s Platzhalter:\n`);
    for (const p of ph) process.stderr.write(`  ${p.kennung}: ${p.grund}\n`);
  }
  return liste;
}

// Gemeinsame Optionen --film und --untertitel.
export function filmPfad(o) { return o.film ? resolve(o.film) : join(PROJEKT, "film.html"); }
