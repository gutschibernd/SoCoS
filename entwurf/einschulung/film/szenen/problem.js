// Szene 02 · problem — „Der Schritt, den niemand prüft“ (48 s, Stand 2026-11-19)
//
// Das Herz der Szene ist die Wochenbox. Sie bleibt von 6 s bis 36,5 s stehen
// und trägt nacheinander drei Aussagen: so wird sortiert (Fächer füllen sich),
// so sieht ein Fehler aus (zwei Fächer weichen von ihrer Zeile ab), so wird
// daraus „etwa 1 von 4 Tagesboxen“ (vier Spalten = vier Tagesboxen). Eine
// zweite, eigene Grafik für die Tagesboxen hätte den Zuschauer neu suchen
// lassen; so bleibt das Auge auf demselben Gegenstand.
//
// Die Fehler sind von Anfang an in der Box (Mi morgens fehlt eine Kapsel,
// Fr abends liegt eine zu viel) und werden erst bei 27 s markiert: Genau das
// ist die Aussage — beim Befüllen fällt es niemandem auf.
//
// Alle Zeiten sind Sekunden ab Szenenbeginn und hängen an den Sprechtext-Zeilen.
(function () {
  "use strict";

  // ---------- Geometrie der Wochenbox (SVG-Einheiten = Bühnenpixel) ----------
  const FACH_B = 96, FACH_H = 100, SPALTE = 120, ZEILE = 112;
  const X0 = 174, Y0 = 72;                       // linke obere Ecke des Fachs Mo morgens
  const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const ZEITEN = ["morgens", "mittags", "abends", "nachts"];

  // Abgerundetes Rechteck als Pfad: <rect> kennt pathLength nicht in jedem
  // Browser gleich, ein Pfad zeichnet sich überall gleich.
  const rr = (x, y, b, h, r) =>
    `M${x + r} ${y}H${x + b - r}A${r} ${r} 0 0 1 ${x + b} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 1 ${x + b - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  const kreis = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const s = (x) => `${Math.round(x * 100) / 100}s`;

  // Tablettenformen, um den Mittelpunkt (0|0) gezeichnet
  const FORM = {
    rund: `<circle class="pr-tab weiss" r="15"/>`,
    klein: `<circle class="pr-tab petrol" r="11"/>`,
    oval: `<ellipse class="pr-tab mint" rx="19" ry="12"/>`,
    kapsel: `<path class="pr-tab hell" d="${rr(-23, -10, 46, 20, 10)}"/><path class="pr-kerbe" d="M0 -10V10"/>`,
    nacht: `<circle class="pr-tab weiss" r="12"/>`,
  };
  // Was je Tageszeit richtig in ein Fach gehört: [Form, x, y, Drehung]
  const RICHTIG = [
    [["rund", -22, -20, 0], ["kapsel", 18, 4, -60], ["klein", -18, 22, 0]],
    [["oval", 0, 0, -18]],
    [["rund", -16, 10, 0], ["klein", 20, -14, 0]],
    [["nacht", 0, 0, 0]],
  ];
  // Die zwei Fehler: Mi morgens fehlt die Kapsel, Fr abends liegt eine zu viel.
  const FEHLER = { "2-0": [["rund", -22, -20, 0], ["klein", -18, 22, 0]],
                   "4-2": [["rund", -18, 18, 0], ["klein", 20, 22, 0], ["kapsel", 0, -22, 14]] };

  // ---------- Wochenbox ----------
  function wochenbox() {
    let tage = "", zeiten = "", spalten = "", rahmen = "";
    TAGE.forEach((tag, sp) => {
      tage += `<text class="pr-beschrift ein" style="--ab:${s(6.5 + sp * 0.06)}" x="${X0 + sp * SPALTE + FACH_B / 2}" y="40" text-anchor="middle">${tag}</text>`;
    });
    ZEITEN.forEach((z, ze) => {
      zeiten += `<text class="pr-beschrift ein" style="--ab:${s(6.6 + ze * 0.08)}" x="146" y="${Y0 + ze * ZEILE + FACH_H / 2 + 8}" text-anchor="end">${z}</text>`;
    });
    for (let sp = 0; sp < 7; sp++) {
      let faecher = "";
      for (let ze = 0; ze < 4; ze++) {
        const x = X0 + sp * SPALTE, y = Y0 + ze * ZEILE;
        const fehler = FEHLER[`${sp}-${ze}`];
        const nr = sp * 4 + ze;                         // Befüllt wird Tag für Tag, oben nach unten
        const ab = 7.4 + nr * 0.21;
        let tabletten = "";
        (fehler || RICHTIG[ze]).forEach(([form, dx, dy, dreh], m) => {
          tabletten += `<g transform="translate(${x + FACH_B / 2 + dx} ${y + FACH_H / 2 + dy}) rotate(${dreh})">` +
            `<g class="pr-fall" style="--ab:${s(ab + m * 0.06)}">${FORM[form]}</g></g>`;
        });
        let markierung = "";
        if (fehler) {
          const ab2 = sp === 2 ? 27.0 : 27.25;
          markierung =
            `<path class="pr-fach-fehler ein" style="--ab:${s(ab2)}" d="${rr(x, y, FACH_B, FACH_H, 14)}"/>`;
          tabletten +=
            `<g class="ein aus" style="--ab:${s(ab2 + 0.2)};--aus-ab:32.4s"><path class="pr-halo" d="${rr(x - 9, y - 9, FACH_B + 18, FACH_H + 18, 20)}"/></g>`;
        }
        faecher +=
          `<path class="pr-fach-grund ein" style="--ab:${s(6.3 + sp * 0.08 + ze * 0.04)}" d="${rr(x, y, FACH_B, FACH_H, 14)}"/>` +
          markierung +
          `<path class="pr-strich linie" pathLength="1" style="--ab:${s(6.3 + sp * 0.08 + ze * 0.04)};--dauer:.7s" d="${rr(x, y, FACH_B, FACH_H, 14)}"/>` +
          tabletten;
      }
      // Fr–So treten bei 28,8 s zurück: gerechnet wird an vier Tagesboxen.
      spalten += `<g class="${sp >= 4 ? "pr-zurueck" : ""}">${faecher}</g>`;
      if (sp < 4) {
        const x = X0 + sp * SPALTE - 6;
        rahmen += `<path class="pr-strich petrol linie" pathLength="1" style="--ab:${s(28.7 + sp * 0.22)};--dauer:.8s" d="${rr(x, Y0 - 6, FACH_B + 12, 4 * ZEILE - 12 + 12, 18)}"/>`;
      }
    }
    // Die Tagesbox mit dem Fehler (Mi) bekommt bei „etwa eine von vier“ ihren Korallrahmen.
    const xMi = X0 + 2 * SPALTE - 6;
    rahmen += `<path class="pr-strich koralle linie" pathLength="1" style="--ab:32.6s;--dauer:.8s" d="${rr(xMi, Y0 - 6, FACH_B + 12, 4 * ZEILE, 18)}"/>`;

    return `
      <svg class="pr-box-svg" viewBox="0 0 1016 560" width="1016" height="560" aria-hidden="true">
        <path class="pr-schale-grund ein" style="--ab:6.1s" d="${rr(162, 60, 840, 460, 24)}"/>
        <path class="pr-strich linie" pathLength="1" style="--ab:6.1s;--dauer:1.1s" d="${rr(162, 60, 840, 460, 24)}"/>
        ${tage}${zeiten}${spalten}${rahmen}
      </svg>`;
  }

  // ---------- kleine Zeichen ----------
  const dreiTabletten = `
    <svg class="pr-drei" viewBox="0 0 220 60" width="220" height="60" aria-hidden="true">
      <path class="pr-strich linie" pathLength="1" style="--ab:3.3s;--dauer:.6s" d="${kreis(30, 30, 20)}"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:3.5s;--dauer:.6s" d="${rr(72, 16, 64, 28, 14)}"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:3.65s;--dauer:.4s" d="M104 16V44"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:3.7s;--dauer:.6s" d="M186 12a26 18 0 1 0 .1 0Z"/>
    </svg>`;

  // Lupe ohne Haken: der fehlende Prüfschritt (14,5–18,3 s). Sie steht in der
  // linken Spalte und schaut mit dem Glas zur Wochenbox hinüber — auf der Box
  // verdeckte sie genau die Fächer, um die es geht (Abnahme A, problem 1).
  const lupe = `
    <svg class="pr-lupe" viewBox="0 0 600 250" width="600" height="250" aria-hidden="true">
      <g class="ein" style="--ab:14.7s;--dauer:.7s">
        <circle class="pr-lupe-ring" cx="470" cy="112" r="92"/>
        <path class="pr-strich koralle" d="M405 177L346 236"/>
        <path class="pr-geisterhaken" d="M432 114L460 142L510 86"/>
      </g>
    </svg>`;

  const erhebung = `
    <svg class="pr-blatt" viewBox="0 0 80 100" width="80" height="100" aria-hidden="true">
      <path class="pr-strich linie" pathLength="1" style="--ab:18.6s;--dauer:.8s" d="M8 8H52L72 28V92H8Z"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:19.0s;--dauer:.4s" d="M52 8V28H72"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:19.3s;--dauer:.4s" d="M22 48H58"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:19.5s;--dauer:.4s" d="M22 62H58"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:19.7s;--dauer:.4s" d="M22 76H44"/>
    </svg>`;

  // ---------- Schlussbild: Anlage · Lücke · zu Hause (37–48 s) ----------
  // Drei gleich hohe Zeichnungen auf einer gemeinsamen Bodenlinie: links und
  // rechts durchgezogen, in der Mitte gestrichelt und korall. So liest man die
  // Lücke als fehlendes Stück derselben Kette, nicht als fehlendes Bild.
  // Spalten 638 · 420 · 638 px = volle Breite der Inhaltsfläche.

  // Profi-Anlage: ein Schrank mit 3 × 4 Vorratsfächern, unten das Bedienfeld,
  // rechts ein Band, auf dem verschweißte Beutel herauslaufen (ruhig, linear).
  const fachAnlage = (x, y, ab) =>
    `<path class="pr-strich linie" pathLength="1" style="--ab:${s(ab)};--dauer:.4s" d="${rr(x, y, 48, 56, 8)}"/>` +
    `<path class="pr-strich linie" pathLength="1" style="--ab:${s(ab + .2)};--dauer:.25s" d="M${x + 14} ${y + 42}H${x + 34}"/>`;
  let faecherAnlage = "";
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
    faecherAnlage += fachAnlage(118 + c * 64, 70 + r * 72, 37.5 + (r * 4 + c) * 0.05);
  const beutel = [330, 374, 418, 462, 506, 550, 594].map((x) =>
    `<path class="pr-strich" d="${rr(x, 262, 36, 28, 6)}"/><circle class="pr-beutel-tab" cx="${x + 18}" cy="276" r="6"/>`).join("");
  const anlage = `
    <svg viewBox="0 0 638 360" width="638" height="360" aria-hidden="true">
      <defs><clipPath id="pr-band-clip"><path d="M396 240H600V300H396Z"/></clipPath></defs>
      <path class="pr-strich linie" pathLength="1" style="--ab:37.1s;--dauer:.8s" d="M40 340H638"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:37.15s;--dauer:1s" d="${rr(90, 36, 300, 290, 16)}"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:37.4s;--dauer:.3s" d="M130 326V340M350 326V340"/>
      ${faecherAnlage}
      <path class="pr-strich petrol linie" pathLength="1" style="--ab:38.1s;--dauer:.5s" d="${rr(118, 290, 112, 22, 6)}"/>
      <path class="pr-strich petrol linie" pathLength="1" style="--ab:38.3s;--dauer:.4s" d="${kreis(346, 301, 10)}"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:37.7s;--dauer:.6s" d="${rr(390, 292, 210, 24, 12)}"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:37.7s;--dauer:.3s" d="M390 236V292"/>
      <g clip-path="url(#pr-band-clip)">
        <g class="ein" style="--ab:38.2s"><g class="pr-band">${beutel}</g></g>
      </g>
    </svg>`;

  // Die Lücke: das leere Glas der Lupe von 14,5 s noch einmal, ohne Haken.
  const luecke = `
    <svg viewBox="0 0 420 360" width="420" height="360" aria-hidden="true">
      <path class="pr-halo" d="M0 340H420"/>
      <circle class="pr-lupe-ring" cx="210" cy="176" r="104"/>
      <path class="pr-geisterhaken" d="M166 178L196 208L254 146"/>
    </svg>`;

  // Zu Hause: Haus mit Fenstern und Tür, im Giebel eine kleine Glocke —
  // Erinnerung, sonst nichts.
  const zuhause = `
    <svg viewBox="0 0 638 360" width="638" height="360" aria-hidden="true">
      <path class="pr-strich linie" pathLength="1" style="--ab:39.5s;--dauer:.8s" d="M0 340H598"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:39.5s;--dauer:1.1s" d="M189 340V170L319 62L449 170V340"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:39.9s;--dauer:.5s" d="M289 340V266H349V340"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:40.0s;--dauer:.5s" d="${rr(215, 200, 56, 50, 6)}M243 200V250M215 225H271"/>
      <path class="pr-strich linie" pathLength="1" style="--ab:40.1s;--dauer:.5s" d="${rr(367, 200, 56, 50, 6)}M395 200V250M367 225H423"/>
      <path class="pr-strich petrol linie" pathLength="1" style="--ab:40.3s;--dauer:.6s" d="M299 166C299 136 304 120 319 118C334 120 339 136 339 166Z"/>
      <path class="pr-strich petrol linie" pathLength="1" style="--ab:40.5s;--dauer:.3s" d="M291 166H347"/>
      <path class="pr-strich petrol linie" pathLength="1" style="--ab:40.6s;--dauer:.3s" d="M313 176a6 6 0 0 0 12 0"/>
      <g class="ein" style="--ab:40.7s"><g class="pr-klang">
        <path class="pr-strich petrol" d="M354 128a26 26 0 0 1 0 34"/>
        <path class="pr-strich petrol" d="M284 128a26 26 0 0 0 0 34"/>
      </g></g>
    </svg>`;

  FILM.szene({
    kennung: "problem",
    kapitel: "Warum es uns gibt",
    titel: "Der Schritt, den niemand prüft",
    dauer: 48,
    stand: "2026-11-19",
    html: `
    <div class="inhalt pr-flaeche">

      <!-- 0,8–14,3 s: Maria. Erfundene Beispielperson, das Foto ist ein Designkonzept. -->
      <figure class="pr-foto ein von-links aus" style="--ab:.5s;--dauer:.9s;--aus-ab:14.2s;--aus-dauer:.5s">
        <img src="film/bilder/problem-kueche.jpg" alt="">
        <figcaption class="etikett">Designkonzept</figcaption>
      </figure>

      <div class="pr-maria aus" style="--aus-ab:5.8s;--aus-dauer:.4s">
        <p class="etikett ein" style="--ab:1.1s">Beispiel</p>
        <h1 class="titel gross ein von-unten" style="--ab:.9s;--dauer:.8s">Maria, 81</h1>
        <p class="untertitel pr-dunkel ein" style="--ab:3.2s">nimmt täglich mehrere Medikamente</p>
        ${dreiTabletten}
      </div>

      <!-- 6–36,8 s: die Wochenbox -->
      <div class="pr-box aus" style="--aus-ab:36.8s;--aus-dauer:.5s">${wochenbox()}</div>

      <div class="pr-boxtext aus" style="--aus-ab:14.2s">
        <p class="etikett ein" style="--ab:6.3s">Wochenbox · 7 Tage × 4 Fächer</p>
        <p class="fliesstext ein von-unten" style="--ab:10.4s">Oft von einer Angehörigen – ohne zweiten Blick.</p>
      </div>

      <!-- 14,5–18,3 s -->
      <div class="pr-links pr-satz aus" style="--aus-ab:18.3s">
        ${lupe}
        <p class="etikett pr-niemand ein" style="--ab:15.1s">niemand prüft</p>
        <h2 class="titel ein von-unten" style="--ab:14.6s;--dauer:.8s">Genau diesen Schritt prüft niemand.</h2>
      </div>

      <!-- 18,5–28,3 s: die Erhebung, die Zahl -->
      <div class="pr-links pr-erhebung aus" style="--aus-ab:28.3s">
        <div class="pr-quelle">
          ${erhebung}
          <p class="etikett pr-grau ein" style="--ab:18.8s">Interne Erhebung<br>Med Uni Graz<br>unveröffentlicht</p>
        </div>
        <p class="pr-satzteil ein von-unten" style="--ab:23.1s">Selbst Fachpersonal im Krankenhaus:</p>
        <p class="zahl problem pr-grosszahl ein" style="--ab:25.0s;--dauer:.4s" data-zaehler>0&nbsp;%</p>
        <p class="pr-satzteil ein von-unten" style="--ab:26.9s">der Fächer falsch befüllt</p>
      </div>

      <!-- 28,5–36,8 s: von Fächern auf Tagesboxen -->
      <div class="pr-links pr-tagesbox aus" style="--aus-ab:36.8s">
        <p class="etikett ein" style="--ab:28.7s">Tagesbox = 4 Fächer</p>
        <p class="pr-satzteil ein" style="--ab:32.6s">etwa</p>
        <p class="zahl problem pr-grosszahl ein von-unten" style="--ab:32.6s;--dauer:.7s">1 von 4</p>
        <p class="pr-satzteil ein von-unten" style="--ab:34.8s">Tagesboxen mit mindestens einem Fehler</p>
        <p class="pr-fussnote ein" style="--ab:35.3s">eigene Umrechnung aus 7–10&nbsp;% je Fach</p>
      </div>

      <!-- 37–48 s: Profis haben Anlagen, zu Hause nur Erinnerung — dazwischen nichts -->
      <div class="pr-luecke">
        <div class="pr-seite">
          ${anlage}
          <p class="etikett ein" style="--ab:37.3s">Apotheke · Klinik · Heim</p>
          <p class="titel ein von-unten" style="--ab:37.6s">Große Anlagen</p>
        </div>
        <div class="pr-seite pr-mitte">
          <div class="ein" style="--ab:42.3s;--dauer:.8s">${luecke}</div>
          <p class="etikett pr-niemand ein" style="--ab:42.6s">niemand prüft<br>das Sortieren</p>
        </div>
        <div class="pr-seite">
          ${zuhause}
          <p class="etikett ein" style="--ab:39.6s">Zu Hause</p>
          <p class="titel ein von-unten" style="--ab:39.9s">Nur Erinnerung</p>
          <p class="pr-voraus ein von-unten" style="--ab:43.4s">setzt voraus: richtig sortiert</p>
        </div>
      </div>
    </div>`,
    sprechtext: [
      { ab: 0.8, bis: 5.88, text: "Das ist Maria. Sie ist 81 und nimmt täglich mehrere Medikamente." },
      { ab: 6.0, bis: 13.39, text: "Einmal in der Woche werden ihre Tabletten in eine Wochenbox vorsortiert – oft von einer Angehörigen, ohne zweiten Blick." },
      { ab: 14.5, bis: 16.66, text: "Genau diesen Schritt prüft niemand." },
      { ab: 18.5, bis: 28.45, text: "Eine interne, unveröffentlichte Erhebung an der Med Uni Graz zeigt: Selbst Fachpersonal im Krankenhaus befüllt sieben bis zehn Prozent der Fächer falsch." },
      { ab: 28.5, bis: 35.57, text: "Auf eine Tagesbox mit vier Fächern gerechnet heißt das: Etwa eine von vier Boxen enthält mindestens einen Fehler." },
      { ab: 37.0, bis: 46.24, text: "Für Profis gibt es dafür große Anlagen. Zu Hause gibt es bisher nur Erinnerungshilfen – und die setzen voraus, dass richtig sortiert wurde." },
    ],
    // Der Zähler läuft mit dem gesprochenen „sieben bis zehn Prozent“ (ca. 25–26,7 s):
    // erst bis 7, dann öffnet sich die Spanne bis 10. Reine Funktion von t.
    zeit(t, wurzel) {
      const el = wurzel.querySelector("[data-zaehler]");
      const anteil = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
      let text;
      if (t < 25.9) text = `${Math.round(7 * anteil(25.1, 25.9))} %`;
      else if (t < 26.0) text = "7 %";
      else text = `7–${8 + Math.min(2, Math.floor(anteil(26.0, 26.7) * 3))} %`;
      if (el.textContent !== text) el.textContent = text;
    },
  });
})();
