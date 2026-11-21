// Einschulungsfilm · kern.js — der Abspieler.
//
// Zeitmodell: Es gibt genau eine Uhr, die Filmzeit T in Sekunden. Jede
// Bewegung einer Szene ist eine CSS-Animation; der Abspieler lässt keine davon
// frei laufen, sondern setzt in jedem Bild currentTime = Szenenzeit. Darum
// ist jede Stelle exakt anspringbar und zweimal dieselbe Stelle ergibt
// dasselbe Bild — die Voraussetzung für den Export Bild für Bild.
(function () {
  "use strict";

  const BLENDE = 0.4;            // weiche Blende am Beginn jeder Szene (s)
  const DRIFT = 0.15;            // so weit darf Video/Ton abweichen, bevor nachgestellt wird (s)
  const LEISTE_WEG_NACH = 3000;  // ms ohne Mausbewegung
  const KENNUNG_MUSTER = /^[a-z0-9][a-z0-9-]*$/;

  const ablauf = window.FILM_ABLAUF || { stand: "", titel: "Film", szenen: [] };
  const param = new URLSearchParams(location.search);
  const exportModus = param.get("export") === "1";
  // Stumm heißt muted, nicht angehalten: Der Ton läuft weiter mit der
  // Szenenzeit mit, und beim Einschalten ist er sofort an der richtigen Stelle.
  let tonAn = param.get("ton") !== "0";

  const $ = (sel) => document.querySelector(sel);
  const buehne = $("#buehne");
  const szenenFlaeche = $("#szenen");

  // ---------- Anmelden ----------
  // Szenen melden sich beim Laden ihrer Datei an. Was angemeldet wurde, gilt
  // erst, wenn die Datei auch ohne Fehler zu Ende gelaufen ist.
  const angemeldet = new Map();
  let laedtGerade = null;        // Kennung der Datei, die gerade ausgeführt wird
  let ladeFehler = null;

  function szene(def) {
    try {
      if (!def || typeof def !== "object") throw new Error("FILM.szene braucht ein Objekt");
      if (laedtGerade && def.kennung !== laedtGerade)
        throw new Error(`Kennung „${def.kennung}“ passt nicht zur Datei szenen/${laedtGerade}.js`);
      if (!KENNUNG_MUSTER.test(def.kennung || "")) throw new Error(`ungültige Kennung „${def.kennung}“`);
      if (!(typeof def.dauer === "number" && def.dauer > 0)) throw new Error("dauer fehlt oder ist nicht > 0");
      if (typeof def.html !== "string") throw new Error("html fehlt");
      if (def.zeit != null && typeof def.zeit !== "function") throw new Error("zeit ist keine Funktion");
      angemeldet.set(def.kennung, def);
    } catch (f) {
      // Kein throw nach außen: der Rest der Szenendatei soll den Film nicht anhalten.
      ladeFehler = f;
    }
  }

  window.addEventListener("error", (e) => {
    if (laedtGerade) ladeFehler = e.error || new Error(e.message || "Fehler beim Ausführen");
  });

  function ladeCss(kennung) {
    return new Promise((fertig) => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = `film/szenen/${kennung}.css`;
      l.onload = () => fertig(true);
      // Eine Szene ohne eigene Stile ist erlaubt; das ist nur ein Hinweis.
      l.onerror = () => { console.info(`[Film] szenen/${kennung}.css fehlt — Szene läuft ohne eigene Stile.`); fertig(false); };
      document.head.appendChild(l);
    });
  }

  function ladeSkript(kennung) {
    return new Promise((fertig) => {
      const s = document.createElement("script");
      s.src = `film/szenen/${kennung}.js`;
      s.onload = () => fertig(true);
      s.onerror = () => fertig(false);
      document.head.appendChild(s);
    });
  }

  function platzhalter(kennung, grund, kapitel) {
    console.error(`[Film] Szene „${kennung}“: ${grund} — Platzhalter eingesetzt.`);
    return {
      kennung: "platzhalter", fehlt: kennung, kapitel, dauer: 3,
      titel: `Szene ${kennung} fehlt`,
      html: `<div class="inhalt"><p class="etikett">Platzhalter</p>
        <h2 class="titel">Szene ${kennung.replace(/[<&]/g, "")} fehlt</h2>
        <p class="untertitel">${String(grund).replace(/[<&]/g, "")}</p></div>`,
      sprechtext: [],
    };
  }

  // Skripte nacheinander: Nur so ist klar, welcher Fehler zu welcher Datei gehört.
  async function ladeAlle() {
    const liste = [];
    for (const kennung of ablauf.szenen) {
      const vorher = liste.length ? liste[liste.length - 1].kapitel : "";
      if (!KENNUNG_MUSTER.test(kennung)) { liste.push(platzhalter(String(kennung), "ungültige Kennung in ablauf.js", vorher)); continue; }
      await ladeCss(kennung);
      laedtGerade = kennung; ladeFehler = null;
      const da = await ladeSkript(kennung);
      laedtGerade = null;
      const def = angemeldet.get(kennung);
      if (!da) liste.push(platzhalter(kennung, `Datei szenen/${kennung}.js fehlt`, vorher));
      else if (ladeFehler) {
        // Über file:// verschweigt der Browser die Fehlermeldung („Script error.“);
        // die echte steht dann direkt darüber in der Konsole.
        const text = ladeFehler.message && ladeFehler.message !== "Script error." ? ladeFehler.message : "Fehler beim Ausführen (Einzelheiten in der Konsole)";
        liste.push(platzhalter(kennung, text, vorher));
      }
      else if (!def) liste.push(platzhalter(kennung, "Datei meldet keine Szene an (FILM.szene fehlt)", vorher));
      else liste.push(def);
    }
    return liste;
  }

  // ---------- Aufbau ----------
  let szenen = [];               // {def, el, start, dauer, anim:Set, videos, ton}
  let gesamt = 0;

  function aufbauen(liste) {
    let start = 0;
    szenen = liste.map((def) => {
      const el = document.createElement("section");
      el.className = `szene szene-${def.kennung}` + (def.dunkel ? " dunkel" : "");
      el.dataset.kennung = def.fehlt || def.kennung;
      el.innerHTML = def.html;
      szenenFlaeche.appendChild(el);
      const videos = [...el.querySelectorAll("video")];
      for (const v of videos) { v.muted = true; v.playsInline = true; v.preload = "auto"; }
      // Ohne Feld „ton“ gilt ton/<kennung>.m4a — so braucht keine Szenendatei
      // einen Eintrag, und eine echte Aufnahme ersetzt einfach die Datei.
      // Im Export wird nichts geladen: Dort spielt kern.js keinen Ton, das
      // Werkzeug mischt die Dateien selbst ins MP4.
      const tonPfad = def.ton || (def.fehlt ? "" : `ton/${def.kennung}.m4a`);
      let ton = null;
      if (tonPfad && !exportModus) {
        ton = new Audio(`film/${tonPfad}`);
        ton.preload = "auto";
        ton.muted = !tonAn;
        ton.addEventListener("error", () => {
          // Fehlen ist erlaubt (Szene läuft stumm) — darum nur Information.
          console.info(`[Film] Ton ${tonPfad} der Szene „${def.kennung}“ fehlt — Szene läuft stumm.`);
          s.ton = null;
        });
      }
      const s = { def, el, start, dauer: def.dauer, anim: new Set(), videos, ton, zeitFehler: false };
      start += def.dauer;
      return s;
    });
    gesamt = start;
  }

  function szeneBei(T) {
    for (let i = szenen.length - 1; i >= 0; i--) if (T >= szenen[i].start) return i;
    return 0;
  }

  // ---------- Zeichnen ----------
  let jetzt = 0, spielt = false, untertitelAn = param.get("untertitel") !== "0";
  let tonGesperrt = false;       // Browser verbietet Ton bis zur ersten Eingabe

  const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
  const weich = (x) => x * x * (3 - 2 * x);

  function setzeSzenenzeit(s, t, aktiv) {
    // Bekannte Animationen merken: Eine Animation ohne „fill“ fällt nach ihrem
    // Ende aus getAnimations() heraus — beim Zurückspringen muss sie trotzdem
    // wieder auf die richtige Zeit gestellt werden.
    for (const a of s.el.getAnimations({ subtree: true })) s.anim.add(a);
    const ms = t * 1000;
    for (const a of s.anim) {
      if (a.playState === "idle") { s.anim.delete(a); continue; }   // von CSS entfernt
      if (a.playState !== "paused") a.pause();
      a.currentTime = ms;
    }
    if (s.def.zeit) {
      try { s.def.zeit(t, s.el); }
      catch (f) { if (!s.zeitFehler) { s.zeitFehler = true; console.error(`[Film] zeit() der Szene „${s.def.kennung}“:`, f); } }
    }
    stelleMedien(s, t, aktiv);
  }

  function stelleEins(m, soll, laufen) {
    if (laufen) {
      if (m.paused && !(m instanceof HTMLAudioElement && tonGesperrt))
        m.play().catch(() => { if (m instanceof HTMLAudioElement) tonGesperrt = true; });
      if (Math.abs(m.currentTime - soll) > DRIFT) m.currentTime = soll;
    } else {
      if (!m.paused) m.pause();
      if (Math.abs(m.currentTime - soll) > 0.001) m.currentTime = soll;
    }
  }

  function stelleMedien(s, t, aktiv) {
    for (const v of s.videos) {
      const ab = parseFloat(v.dataset.ab) || 0, von = parseFloat(v.dataset.von) || 0;
      let soll = Math.max(0, t - ab) + von;
      const ende = isFinite(v.duration) ? v.duration : Infinity;
      soll = Math.min(soll, ende);
      stelleEins(v, soll, spielt && aktiv && t >= ab && soll < ende);
    }
    if (s.ton) {
      const ende = isFinite(s.ton.duration) ? s.ton.duration : Infinity;
      const soll = Math.min(t, ende);
      stelleEins(s.ton, soll, spielt && aktiv && !exportModus && soll < ende);
    }
  }

  function halteMedien(s) {
    for (const v of s.videos) if (!v.paused) v.pause();
    if (s.ton && !s.ton.paused) s.ton.pause();
  }

  const kapitelEl = $("#kapitel"), standEl = $("#stand"), untertitelEl = $("#untertitel");
  const untertitelText = $("#untertitel span");

  function datumDeutsch(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
  }

  function zeichne(T) {
    if (!szenen.length) return;
    T = klemme(T, 0, gesamt);
    jetzt = T;
    const i = szeneBei(T);
    const seit = T - szenen[i].start;
    szenen.forEach((s, k) => {
      let sichtbar = false, deckkraft = 0;
      if (k === i) { sichtbar = true; deckkraft = i === 0 ? 1 : weich(klemme(seit / BLENDE, 0, 1)); }
      else if (k === i - 1 && seit < BLENDE) { sichtbar = true; deckkraft = 1; }  // liegt unter der Blende, steht auf ihrem Schlussbild
      // visibility statt display:none — sonst verwirft der Browser die Animationen.
      s.el.style.visibility = sichtbar ? "visible" : "hidden";
      s.el.style.opacity = String(deckkraft);
      s.el.style.zIndex = k === i ? "2" : "1";
      if (sichtbar) setzeSzenenzeit(s, klemme(T - s.start, 0, s.dauer), k === i);
      else halteMedien(s);
    });

    const s = szenen[i];
    buehne.classList.toggle("dunkel", !!s.def.dunkel);
    if (kapitelEl.textContent !== (s.def.kapitel || "")) kapitelEl.textContent = s.def.kapitel || "";
    const stand = datumDeutsch(s.def.stand || ablauf.stand);
    const standText = stand ? `Stand: ${stand}` : "";
    if (standEl.textContent !== standText) standEl.textContent = standText;
    const zeile = (s.def.sprechtext || []).find((z) => seit >= z.ab && seit < z.bis);
    const text = zeile ? zeile.text : "";
    if (untertitelText.textContent !== text) untertitelText.textContent = text;
    untertitelEl.classList.toggle("aus", !untertitelAn);
    zeichneLeiste();
  }

  // ---------- Abspielen ----------
  let basisT = 0, basisUhr = 0;

  function bild(uhr) {
    if (!spielt) return;
    let T = basisT + (uhr - basisUhr) / 1000;
    if (T >= gesamt) { T = gesamt; spielt = false; }
    zeichne(T);
    if (spielt) requestAnimationFrame(bild); else zeigeZustand();
  }

  function abspielen() {
    if (!szenen.length) return;
    if (jetzt >= gesamt) jetzt = 0;
    $("#start").hidden = true;
    spielt = true;
    basisT = jetzt; basisUhr = performance.now();
    zeigeZustand();
    zeigeLeiste();    // Uhr für das Ausblenden erst jetzt stellen: vorher lief nichts
    requestAnimationFrame(bild);
  }

  function pausieren() {
    if (!spielt) return;
    spielt = false;
    zeichne(jetzt);   // hält Videos und Ton an
    zeigeZustand();
  }

  function springe(T) {
    T = klemme(T, 0, gesamt);
    basisT = T; basisUhr = performance.now();
    zeichne(T);
  }

  const umschalten = () => (spielt ? pausieren() : abspielen());

  // ---------- Bedienleiste ----------
  const spur = $("#spur"), gelaufen = $("#spur .gelaufen"), knopf = $("#spur .knopf");
  const zeitEl = $("#zeit"), liste = $("#kapitelliste"), leiste = $("#leiste");

  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  function zeichneLeiste() {
    if (exportModus) return;
    const anteil = gesamt ? (jetzt / gesamt) * 100 : 0;
    gelaufen.style.width = anteil + "%";
    knopf.style.left = anteil + "%";
    const z = `${mmss(jetzt)} / ${mmss(gesamt)}`;
    if (zeitEl.textContent !== z) zeitEl.textContent = z;
    const i = szeneBei(jetzt);
    for (const b of liste.querySelectorAll("button")) b.classList.toggle("aktiv", +b.dataset.nr === i);
  }

  function zeigeZustand() {
    const b = $("#knopf-spielen");
    b.querySelector(".zeichen-spielen").style.display = spielt ? "none" : "";
    b.querySelector(".zeichen-pause").style.display = spielt ? "" : "none";
    b.querySelector(".zeichen-pause").removeAttribute("hidden");
    b.setAttribute("aria-label", spielt ? "Pause" : "Abspielen");
    $("#knopf-untertitel").setAttribute("aria-pressed", String(untertitelAn));
    $("#knopf-ton").setAttribute("aria-pressed", String(tonAn));
    if (!spielt) zeigeLeiste(true);
  }

  function baueLeiste() {
    // Kapitelmarken dort, wo das Kapitel wechselt
    let vorher = null;
    let html = "";
    szenen.forEach((s, nr) => {
      const kap = s.def.kapitel || "";
      if (kap !== vorher) {
        if (nr > 0) {
          const m = document.createElement("div");
          m.className = "marke"; m.title = kap;
          m.style.left = (s.start / gesamt) * 100 + "%";
          spur.appendChild(m);
        }
        html += `<h3>${kap.replace(/[<&]/g, "") || "Ohne Kapitel"}</h3>`;
        vorher = kap;
      }
      const titel = (s.def.titel || s.def.kennung).replace(/[<&]/g, "");
      html += `<button type="button" data-nr="${nr}">${titel}<span>${mmss(s.start)}</span></button>`;
    });
    liste.innerHTML = html;
  }

  function zeitAusZeiger(e) {
    const r = spur.getBoundingClientRect();
    return klemme((e.clientX - r.left) / r.width, 0, 1) * gesamt;
  }

  let liefVorZiehen = false;
  spur.addEventListener("pointerdown", (e) => {
    spur.setPointerCapture(e.pointerId);
    liefVorZiehen = spielt;
    pausieren();
    springe(zeitAusZeiger(e));
  });
  spur.addEventListener("pointermove", (e) => { if (spur.hasPointerCapture(e.pointerId)) springe(zeitAusZeiger(e)); });
  spur.addEventListener("pointerup", () => { if (liefVorZiehen) abspielen(); });

  liste.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    springe(szenen[+b.dataset.nr].start);
    liste.hidden = true;
  });

  // Klicks sollen den Fokus nicht auf einen Knopf legen, sonst löst die
  // Leertaste ihn zusätzlich zur Tastenbelegung ein zweites Mal aus.
  for (const b of document.querySelectorAll("#leiste button, #start")) b.addEventListener("mousedown", (e) => e.preventDefault());
  $("#knopf-spielen").addEventListener("click", umschalten);
  $("#start").addEventListener("click", abspielen);
  $("#knopf-kapitel").addEventListener("click", (e) => { e.stopPropagation(); liste.hidden = !liste.hidden; });
  $("#knopf-untertitel").addEventListener("click", () => schalteUntertitel());
  $("#knopf-ton").addEventListener("click", () => schalteTon());
  $("#knopf-vollbild").addEventListener("click", () => vollbild());
  buehne.addEventListener("click", (e) => { if (e.target.closest("#start")) return; liste.hidden = true; umschalten(); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#kapitelliste, #knopf-kapitel")) liste.hidden = true; });

  function schalteUntertitel() { untertitelAn = !untertitelAn; zeichne(jetzt); zeigeZustand(); }
  function schalteTon() {
    tonAn = !tonAn;
    for (const s of szenen) if (s.ton) s.ton.muted = !tonAn;
    zeigeZustand();
  }
  function vollbild() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  function szeneSprung(richtung) {
    const i = szeneBei(jetzt);
    const ziel = i + richtung;
    if (ziel >= szenen.length) return;   // hinter der letzten Szene gibt es nichts
    springe(szenen[Math.max(0, ziel)].start);
  }

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const taste = e.key;
    const belegt = {
      " ": umschalten,
      ArrowLeft: () => springe(jetzt - 5),
      ArrowRight: () => springe(jetzt + 5),
      ArrowUp: () => szeneSprung(+1),
      ArrowDown: () => szeneSprung(-1),
      u: schalteUntertitel, U: schalteUntertitel,
      t: schalteTon, T: schalteTon,
      f: vollbild, F: vollbild,
      r: () => { $("#raster").hidden = !$("#raster").hidden; },
      R: () => { $("#raster").hidden = !$("#raster").hidden; },
      Escape: () => { liste.hidden = true; },
    }[taste];
    if (!belegt) return;
    e.preventDefault();
    tonGesperrt = false;
    belegt();
    zeigeLeiste();
  });

  // Leiste blendet sich beim Abspielen nach 3 s Ruhe aus; in der Pause bleibt sie.
  let leisteUhr = 0;
  function zeigeLeiste(dauerhaft) {
    leiste.classList.remove("weg");
    document.body.classList.remove("leiste-weg");
    clearTimeout(leisteUhr);
    if (dauerhaft || !spielt) return;
    leisteUhr = setTimeout(() => {
      if (!spielt || !liste.hidden) return;
      leiste.classList.add("weg");
      document.body.classList.add("leiste-weg");
    }, LEISTE_WEG_NACH);
  }
  window.addEventListener("mousemove", () => zeigeLeiste());
  window.addEventListener("pointerdown", () => { tonGesperrt = false; });

  // ---------- Skalieren ----------
  function skaliere() {
    if (exportModus) return;
    const f = Math.min(innerWidth / 1920, innerHeight / 1080);
    const x = (innerWidth - 1920 * f) / 2, y = (innerHeight - 1080 * f) / 2;
    buehne.style.transform = `translate(${x}px, ${y}px) scale(${f})`;
  }
  window.addEventListener("resize", skaliere);

  // ---------- Warten auf ein fertiges Bild (für den Export) ----------
  function warteAuf(el, ereignis, ms) {
    return new Promise((fertig) => {
      const t = setTimeout(() => { console.warn(`[Film] ${ereignis} kam nicht binnen ${ms} ms`, el.currentSrc || el.src); fertig(); }, ms);
      el.addEventListener(ereignis, () => { clearTimeout(t); fertig(); }, { once: true });
    });
  }
  const zweiBilder = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));

  async function stelle(t) {
    await bereit;
    pausieren();
    $("#start").hidden = true;
    // Bis zu dreimal zeichnen und warten: Kennt ein Video seine Länge erst
    // nach dem Laden, kann sich die Sollstelle noch einmal verschieben.
    for (let runde = 0; runde < 3; runde++) {
      springe(t);
      const warten = runde ? [] : [...document.querySelectorAll("#kopf img")].map((i) => i.decode().catch(() => {}));
      for (const s of szenen) {
        if (s.el.style.visibility !== "visible") continue;
        for (const v of s.videos) {
          if (v.error) continue;
          if (v.seeking) warten.push(warteAuf(v, "seeked", 5000));
          else if (v.readyState < 2) warten.push(warteAuf(v, "loadeddata", 5000));
        }
        if (runde === 0) for (const img of s.el.querySelectorAll("img")) warten.push(img.decode().catch(() => {}));
      }
      if (!warten.length) break;
      await Promise.all(warten);
    }
    await document.fonts.ready;
    await zweiBilder();
  }

  // ---------- Start ----------
  if (exportModus) document.body.classList.add("export");
  document.title = ablauf.titel || document.title;
  skaliere();

  const bereit = (async () => {
    const geladen = await ladeAlle();
    aufbauen(geladen);
    baueLeiste();
    // Schriften früh anstoßen, damit das erste Bild nicht in Ersatzschrift steht.
    await Promise.all(["700 20px Sansation", "400 20px Sansation", "400 20px 'IBM Plex Sans'", "600 20px 'IBM Plex Sans'",
      "500 20px 'IBM Plex Mono'"].map((f) => document.fonts.load(f).catch(() => {})));
    let start = 0;
    const gesucht = param.get("szene");
    if (gesucht) {
      const s = szenen.find((x) => x.el.dataset.kennung === gesucht);
      if (s) start = s.start; else console.warn(`[Film] ?szene=${gesucht}: keine solche Szene`);
    }
    const t = parseFloat(param.get("t"));
    if (isFinite(t)) {
      // Mit ?szene= zählt t ab dem Szenenbeginn, sonst ab Filmbeginn.
      start += t;
      $("#start").hidden = true;
    }
    if (gesucht && szenen.length) $("#start").hidden = true;
    springe(start);
    zeigeZustand();
  })();

  window.FILM = {
    szene,
    stelle,
    bereit,
    abspielen,
    pausieren,
    springe,
    get gesamtdauer() { return gesamt; },
    get zeit() { return jetzt; },
    get szenen() { return szenen.map((s) => ({ kennung: s.el.dataset.kennung, kapitel: s.def.kapitel, titel: s.def.titel, start: s.start, dauer: s.dauer })); },
  };
})();
