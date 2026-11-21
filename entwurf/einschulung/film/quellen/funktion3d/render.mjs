// Rendert die 3D-Animation der Szene funktion3d Bild für Bild in Headless-Chrome
// (über das DevTools-Protokoll) und schreibt Einzelbilder oder das fertige MP4.
// Abgeleitet aus capture_frames.py des Pitchdecks, aber in Node ohne Zusatzpakete:
// Node bringt WebSocket mit, so muss im Repository nichts installiert werden.
//
//   node render.mjs bilder <ordner> <t1> <t2> …    Standbilder bei Szenenzeit t (s)
//   node render.mjs film <ziel.mp4> [fps]          ganzes Video, Std. 30 fps
//   node render.mjs folge <ordner> [fps]           alle Bilder als PNG (b0000.png …)
//   node render.mjs anker <szene.js>               Bildschirmlage der Bauteile je 0,1 s in die Szene
//
// Jedes Bild ist renderAt(t) — eine reine Funktion der Zeit. Darum ergibt
// dieselbe Stelle immer dasselbe Bild, egal in welcher Reihenfolge gerendert wird.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const hier = dirname(fileURLToPath(import.meta.url));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FFMPEG = "/opt/homebrew/bin/ffmpeg";
const PORT = 9347;
const [modus, ziel, ...rest] = process.argv.slice(2);
const profil = join(process.env.TMPDIR || tmpdir(), "funktion3d-chrome-profil");

const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`,
  "--window-size=1920,1080", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
  // WebGL ohne Grafikkarte: SwiftShader rechnet auf der CPU, dafür überall gleich.
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files",
  // Ein Headless-Tab gilt als „im Hintergrund“: ohne diese Schalter hält
  // Chrome nach einigen Hundert Bildern die Bildwiederholung an, und der Lauf steht.
  "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "about:blank",
], { stdio: "ignore" });

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, nr = 0;
const offen = new Map();

async function verbinde() {
  for (let i = 0; i < 100; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const seite = tabs.find((t) => t.type === "page");
      if (seite) {
        ws = new WebSocket(seite.webSocketDebuggerUrl);
        await new Promise((ok, f) => { ws.onopen = ok; ws.onerror = f; });
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.id && offen.has(m.id)) { const [ok, f] = offen.get(m.id); offen.delete(m.id); m.error ? f(new Error(JSON.stringify(m.error))) : ok(m.result || {}); }
        };
        return;
      }
    } catch { /* Chrome startet noch */ }
    await warte(200);
  }
  throw new Error("Chrome antwortet nicht");
}
// Jede Anfrage mit Frist: Ein hängender Lauf soll abbrechen und es sagen,
// statt still zu warten.
const cmd = (method, params = {}) => new Promise((ok, f) => {
  const id = ++nr;
  const uhr = setTimeout(() => { offen.delete(id); f(new Error(`${method}: keine Antwort binnen 60 s`)); }, 60000);
  offen.set(id, [(r) => { clearTimeout(uhr); ok(r); }, (e) => { clearTimeout(uhr); f(e); }]);
  ws.send(JSON.stringify({ id, method, params }));
});
async function js(ausdruck) {
  const r = await cmd("Runtime.evaluate", { expression: ausdruck, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function bildBei(t, fest) {
  // Kein Warten auf requestAnimationFrame: captureScreenshot erzwingt selbst
  // ein frisches Bild, und rAF bleibt in Headless-Chrome gelegentlich ganz aus.
  await js(`ANIM.renderAt(${t}${fest ? "," + JSON.stringify(fest) : ""}),1`);
  const r = await cmd("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1920, height: 1080, scale: 1 } });
  return Buffer.from(r.data, "base64");
}

try {
  await verbinde();
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: pathToFileURL(join(hier, "render.html")).href });
  for (let i = 0; i < 150; i++) { await warte(200); try { if (await js("!!window.ANIM_BEREIT")) break; } catch { /* lädt */ } }
  if (!(await js("!!window.ANIM_BEREIT"))) throw new Error("Animation nicht geladen: " + (await js("String(window.FEHLER||'')")));
  const dauer = await js("ANIM.DURATION");
  console.log("Dauer", dauer, "s");

  if (modus === "bilder") {
    mkdirSync(ziel, { recursive: true });
    // „12.5“ oder zum Ausprobieren einer Kamera „12.5@az,el,r,x,y,z“
    for (const angabe of rest) {
      const [t, k] = angabe.split("@");
      const fest = k && Object.fromEntries(k.split(",").map((v, i) => [["az", "el", "r", "x", "y", "z"][i], parseFloat(v)]));
      writeFileSync(join(ziel, `f_${String(t).replace(".", "_")}${k ? "_k" + rest.indexOf(angabe) : ""}.png`), await bildBei(parseFloat(t), fest));
      console.log("Bild", t);
    }
  } else if (modus === "film") {
    const fps = parseFloat(rest[0] || "30");
    const n = Math.round(dauer * fps);
    mkdirSync(dirname(resolve(ziel)), { recursive: true });
    // -g 5: höchstens fünf Bilder bis zum nächsten Schlüsselbild, damit der
    // Abspieler beim Springen bildgenau landet. Kein Ton, yuv420p für jeden Abspieler.
    const ff = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
      "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-g", "5", "-keyint_min", "1",
      "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
      "-an", "-movflags", "+faststart", resolve(ziel)], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < n; i++) {
      // Bild i zeigt den Zustand bei i/fps: Der Abspieler setzt currentTime auf
      // die Szenenzeit, und der Browser zeigt das Bild, dessen Beginn davor liegt.
      const png = await bildBei(i / fps);
      if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % 60 === 0) console.log("Bild", i, "/", n);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    console.log("fertig", n, "Bilder →", ziel);
  } else if (modus === "folge") {
    // Alle Bilder als PNG, zum Ausprobieren von Kodier-Einstellungen ohne neu zu rendern
    const fps = parseFloat(rest[0] || "30");
    mkdirSync(ziel, { recursive: true });
    const n = Math.round(dauer * fps);
    for (let i = 0; i < n; i++) {
      writeFileSync(join(ziel, `b${String(i).padStart(4, "0")}.png`), await bildBei(i / fps));
      if (i % 60 === 0) console.log("Bild", i, "/", n);
    }
    console.log("fertig", n);
  } else if (modus === "anker") {
    // Bildschirmlage der beschrifteten Bauteile, 10 Mal je Sekunde, für die
    // Hinweislinien der Szene (funktion3d.js rechnet dazwischen linear).
    const fps = 10, spur = {};
    for (let i = 0; i <= Math.round(dauer * fps); i++) {
      const a = await js(`ANIM.anker(${i / fps})`);
      for (const [n, [x, y]] of Object.entries(a)) (spur[n] ||= []).push(x, y);
    }
    // Ziel ist die Szenendatei selbst: Die Spur wird zwischen den Marken
    // ANKER-ANFANG und ANKER-ENDE ersetzt, so passen Video und Linien immer zusammen.
    const szene = readFileSync(ziel, "utf8");
    const neu = szene.replace(/(\/\* ANKER-ANFANG[^\n]*\n)[\s\S]*?(\/\* ANKER-ENDE \*\/)/,
      `$1const ANKER = ${JSON.stringify({ fps, ...spur })};\n$2`);
    if (neu === szene) throw new Error("Marken ANKER-ANFANG/ANKER-ENDE nicht gefunden in " + ziel);
    writeFileSync(ziel, neu);
    console.log("Anker →", ziel);
  } else {
    throw new Error("Modus: bilder | film | anker");
  }
} catch (f) {
  console.error(f);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
