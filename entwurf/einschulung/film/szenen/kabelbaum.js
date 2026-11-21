// Szene 08 · kabelbaum — wie aus den Platinensteckern ein geprüfter Kabelbaum wird.
//
// Aufbau: oben der Titel an derselben Stelle wie in `elektronik`, darunter
// links durchgehend die Schrittleiste 1–6, rechts eine Zeichenfläche (ein SVG,
// viewBox 1240 × 740, gezeigt in 1073 × 640 px — Faktor in kabelbaum.css),
// die je Schritt ihr Bild
// wechselt. Jedes Bild ist eine Gruppe mit „ein“ und „aus“; das alte geht
// immer vollständig, bevor das neue einblendet — zwei halbe Bilder über-
// einander liest niemand.
//
// Quellen der Zahlen und Namen:
// - 19 Kabel, Kabelnummern und welche Stecker sie verbinden: Dossier 02 C.
// - Lage der Stecker auf der Hauptplatine (Bild „Steckerplan“ und die
//   Kabelenden im Quader): Steckerplan_Pins.csv aus den Werkzeug-Quellen
//   (Stand Rev A2), in Millimetern übernommen.
// - Beispielkabel K16 MB J11 ↔ VB J60, XHP-8, 8 Adern, Belegung und
//   Aderfarben je Pin: Dossier 02 A/C, cables.json des Werkzeugs.
// - Weg 457 mm: Vorschlag des Werkzeugs (routes.json); daraus nach der
//   Längenregel D89 Zuschlag 69 mm und Musterlänge 530 mm, ±10 mm. Gegenprobe:
//   Bestelllänge daraus (+5 %) = 560 mm, genau der Wert der Anfrage im Dossier.
//
// Der Quader ist schematisch: Er zeigt, dass Kabel rechtwinklig an Wänden
// laufen und bewegte Teile meiden — nicht, wo im Gerät was genau sitzt.
// Darum steht „schematisch“ an jedem Quaderbild.
//
// Alles in einer sofort ausgeführten Funktion: Szenendateien teilen sich den
// globalen Namensraum, ein zweites „const M“ in einer anderen Szene wäre
// sonst ein Ladefehler.
(() => {
  const s = (x) => `${Math.round(x * 100) / 100}s`;
  const r1 = (v) => Math.round(v * 10) / 10;

  // ---------- Isometrische Projektion ----------
  // x nach rechts (Vorderwand), y nach hinten, z nach oben; Gerätemaße frei
  // gewählt (Quader 420 × 280 × 300), nur für das Bild.
  const M = 0.92, OX = 40, OY = 476, C = Math.cos(Math.PI / 6);
  const B = 420, T = 280, H = 300;
  const iso = (x, y, z) => [OX + (x + y) * C * M, OY + (x - y) * 0.5 * M - z * M];
  const pfad3 = (pk, zu) => pk.map((p, i) => {
    const [a, b] = iso(p[0], p[1], p[2]);
    return `${i ? "L" : "M"}${r1(a)} ${r1(b)}`;
  }).join(" ") + (zu ? " Z" : "");
  const kreisPunkte = (cx, cy, z, r, n = 72) => {
    const p = [];
    for (let i = 0; i < n; i++) { const w = (i / n) * 2 * Math.PI; p.push([cx + r * Math.cos(w), cy + r * Math.sin(w), z]); }
    return p;
  };
  // Konvexe Hülle (Monotone Chain) der projizierten Punkte: Das ist genau der
  // Umriss eines Zylinders oder Quaders im Bild — die Sperrzone als Fläche.
  const huelle = (pk3) => {
    const p = pk3.map((q) => iso(q[0], q[1], q[2])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const unten = [], oben = [];
    for (const q of p) { while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop(); unten.push(q); }
    for (const q of p.slice().reverse()) { while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop(); oben.push(q); }
    const h = unten.slice(0, -1).concat(oben.slice(0, -1));
    return h.map((q, i) => `${i ? "L" : "M"}${r1(q[0])} ${r1(q[1])}`).join(" ") + " Z";
  };
  const quaderEcken = (x0, y0, z0, x1, y1, z1) => {
    const e = [];
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) e.push([x, y, z]);
    return e;
  };

  // Gehäuse: sichtbare Kanten durchgezogen, die drei Kanten an der hinteren
  // linken unteren Ecke gestrichelt — sonst kippt der Drahtquader im Auge
  // (Necker-Würfel) und vorne und hinten sind nicht mehr zu unterscheiden.
  const kantenSichtbar = pfad3([[0, 0, 0], [B, 0, 0], [B, T, 0], [B, T, H], [0, T, H], [0, 0, H], [0, 0, 0]]) + " " +
    pfad3([[0, 0, H], [B, 0, H], [B, T, H]]) + " " + pfad3([[B, 0, 0], [B, 0, H]]);
  const kantenVerdeckt = pfad3([[0, T, 0], [B, T, 0]]) + " " + pfad3([[0, T, 0], [0, 0, 0]]) + " " + pfad3([[0, T, 0], [0, T, H]]);

  // Platinen (Lage schematisch, Größenverhältnis grob wie im Dossier).
  const platinen = {
    MB: [[40, 30, 0], [220, 30, 0], [220, 170, 0], [40, 170, 0]],
    SB: [[240, 40, 0], [330, 40, 0], [330, 100, 0], [240, 100, 0]],
    PB: [[250, 2, 200], [340, 2, 200], [340, 2, 250], [250, 2, 250]],
    VB: [[418, 170, 150], [418, 250, 150], [418, 250, 210], [418, 170, 210]],
  };
  const platinenMitte = (k) => { const p = platinen[k]; return p.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4, a[2] + q[2] / 4], [0, 0, 0]); };

  // Stecker der Hauptplatine aus Steckerplan_Pins.csv (Mitte der Pins, mm auf
  // der 165 × 122 mm großen Platine), umgerechnet auf die MB im Quader. Die
  // Oberkante der Platine (Y = 122) liegt dabei an der Vorderwand.
  const mbAufQuader = (X, Y) => [40 + X * 180 / 165, 30 + (122 - Y) * 140 / 122, 0];
  const J = {
    J4: mbAufQuader(27.4, 117), J28: mbAufQuader(38.6, 117), J29: mbAufQuader(49.8, 117),
    J11: mbAufQuader(67.2, 117), J30: mbAufQuader(93, 117), J31: mbAufQuader(104.2, 117),
    J24: mbAufQuader(115.4, 117), J25: mbAufQuader(126.6, 117), J26: mbAufQuader(137.8, 117),
    J6: mbAufQuader(93.5, 103), J5: mbAufQuader(134.1, 103), J9: mbAufQuader(4.9, 42),
    J10: mbAufQuader(4.9, 92.3), J1: mbAufQuader(158.7, 95.2), J19: mbAufQuader(156, 74.6),
    J70: [322, 96, 0], J71: [242, 70, 0], J72: [270, 42, 0],
    J50: [272, 2, 200], J51: [318, 2, 200], J52: [338, 2, 232],
    J60: [418, 200, 150], J61: [418, 238, 150],
  };
  // Enden im Gerät (Sensoren, Servos, Antriebe) — schematisch verteilt.
  const E = {
    netz: [330, 280, 40], liftOben: [60, 240, 280], liftUnten: [60, 240, 40], greifer: [95, 230, 190],
    homing: [230, 235, 100], rutscheAuf: [150, 130, 225], rutscheZu: [195, 130, 225], deckel: [300, 180, 295],
    servo1: [130, 110, 250], servo2: [100, 8, 110], servo3: [330, 230, 285], mks: [230, 150, 40],
    taste: [300, 2, 150], rfid: [260, 40, 280], pumpe: [380, 250, 70],
  };
  // Rechtwinkliger Weg: von a auf Höhe hz, dann Achse für Achse, dann auf b.
  // Die Höhe des ersten Abgangs wird gespreizt (×3): Bei 4 mm Abstand lagen
  // die Kabel an der Hauptplatine als ein Knäuel aufeinander, man sah nicht,
  // dass es neunzehn einzelne sind.
  const SPREIZ = 3;
  const rw = (a, b, hzRoh, folge) => {
    // Nur für Kabel, die am Boden (an einer liegenden Platine) beginnen; PB
    // und VB stehen an der Wand, ihre Höhen sind absolut.
    const hz = a[2] === 0 ? 10 + (hzRoh - 6) * SPREIZ : hzRoh;
    const p = [a.slice()], c = [a[0], a[1], hz];
    p.push(c.slice());
    for (const ax of folge) { c[ax === "x" ? 0 : 1] = b[ax === "x" ? 0 : 1]; p.push(c.slice()); }
    p.push(b.slice());
    return p;
  };
  // Der Weg von K16, wie ihn Schritt 2 vorschlägt: an der Vorderwand, an der
  // rechten Wand, an ihr hinauf. Derselbe Weg schon im Auftakt, damit das
  // Kabel, das später erklärt wird, von Anfang an dasselbe ist.
  const wegK16 = [J.J11, [J.J11[0], J.J11[1], 8], [J.J11[0], 8, 8], [410, 8, 8], [410, 200, 8], [410, 200, 150], J.J60];

  // Die 19 Kabel des Kabelbaums (Dossier 02 C). Farbe: eine echte Aderfarbe
  // je Kabel, reihum — wie das Werkzeug jedes Kabel einzeln einfärbt.
  const kabel = [
    ["K01", rw(J.J70, E.netz, 10, "yx")],
    ["K03", rw(J.J4, E.liftOben, 14, "yx")],
    ["K04", rw(J.J28, E.liftUnten, 18, "yx")],
    ["K05", rw(J.J29, E.greifer, 22, "yx")],
    ["K06", rw(J.J5, E.mks, 10, "xy")],
    ["K07", rw(J.J6, E.homing, 26, "xy")],
    ["K08", rw(J.J30, E.rutscheAuf, 30, "xy")],
    ["K09", rw(J.J31, E.rutscheZu, 34, "xy")],
    ["K12", rw(J.J9, E.deckel, 12, "yx")],
    ["K15", rw(J.J10, J.J50, 6, "yx")],
    ["K16", wegK16],
    ["K17", rw(J.J24, E.servo1, 38, "xy")],
    ["K18", rw(J.J25, E.servo2, 42, "yx")],
    ["K19", rw(J.J26, E.servo3, 46, "xy")],
    ["K21", rw(J.J51, E.taste, 190, "xy")],
    ["K22", rw(J.J52, E.rfid, 232, "yx")],
    ["K23", rw(J.J61, E.pumpe, 150, "xy")],
    ["K25", rw(J.J71, J.J1, 8, "xy")],
    ["K26", rw(J.J72, J.J19, 12, "yx")],
  ];
  const reihum = ["rot", "blau", "gelb", "gruen", "orange", "violett", "braun", "grau", "schwarz"];
  // Zeitplan Auftakt: erstes Kabel 1,0 s, dann alle 0,17 s eines, je 0,6 s.
  // Der Zähler in zeit() rechnet mit denselben Zahlen.
  const KABEL_AB = 1.0, KABEL_TAKT = 0.17, KABEL_DAUER = 0.6;

  const kabelSvg = kabel.map(([name, weg], i) => {
    const ab = KABEL_AB + i * KABEL_TAKT;
    const d = pfad3(weg);
    const [ex, ey] = iso(...weg[weg.length - 1]);
    // Endpunkt nur, wo ein Sensor oder Antrieb sitzt, nicht an einer Platine.
    const istPlatine = ["K15", "K16", "K25", "K26"].includes(name);
    return `<g class="ein" style="--ab:${s(ab)};--dauer:.05s">
      <path class="kb-mantel linie" pathLength="1" style="--ab:${s(ab)};--dauer:${s(KABEL_DAUER)}" d="${d}"/>
      <path class="kb-kern kb-ader-${reihum[i % reihum.length]} linie" pathLength="1" style="--ab:${s(ab)};--dauer:${s(KABEL_DAUER)}" d="${d}"/>
    </g>${istPlatine ? "" : `<circle class="kb-ende ein" style="--ab:${s(ab + KABEL_DAUER - 0.1)};--dauer:.2s" cx="${r1(ex)}" cy="${r1(ey)}" r="6"/>`}`;
  }).join("");

  const platinenSvg = (welche, ab) => welche.map((k, i) =>
    `<path class="kb-platine ein" style="--ab:${s(ab + i * 0.12)}" d="${pfad3(platinen[k], true)}"/>`).join("");
  // Kürzel kommen in eigener Ebene über die Kabel, auf einem hellen Schild —
  // sonst verschwinden sie unter neunzehn Leitungen.
  const platinenSchilder = (welche, ab) => welche.map((k, i) => {
    const [mx, my] = iso(...platinenMitte(k));
    return `<g class="ein" style="--ab:${s(ab + i * 0.12)}">
      <rect class="kb-schild" x="${r1(mx - 26)}" y="${r1(my - 17)}" width="52" height="34" rx="6"/>
      <text class="kb-e tinte kb-mitte" x="${r1(mx + 2)}" y="${r1(my + 8)}">${k}</text>
    </g>`;
  }).join("");

  // ---------- Bild 0 · Auftakt (0–8 s) ----------
  const bildAuftakt = `
  <g class="ein aus" style="--ab:.3s;--dauer:.4s;--aus-ab:8.1s;--aus-dauer:.35s">
    <path class="kb-strich linie" pathLength="1" style="--ab:.4s;--dauer:1s" d="${kantenSichtbar}"/>
    <path class="kb-strich verdeckt ein" style="--ab:.9s" d="${kantenVerdeckt}"/>
    ${platinenSvg(["MB", "SB", "PB", "VB"], 0.8)}
    ${kabelSvg}
    ${platinenSchilder(["MB", "SB", "PB", "VB"], 0.8)}
    <text class="kb-e ged ein" style="--ab:1.2s" x="40" y="726">SCHEMATISCH</text>

    <g class="ein" style="--ab:1.1s">
      <text class="kb-zahl" x="688" y="200" data-kabelzahl>0</text>
      <text class="kb-t gross" x="694" y="260">einzelne Kabel</text>
    </g>

    <!-- Stecker in der Wanne: kodiert (abgeschrägte Ecke passt nur in einer
         Richtung), verriegelnd (Rastnase im Fenster der Wanne). -->
    <g class="ein" style="--ab:5.2s">
      <path class="kb-strich ged" d="M880 600 H1200"/>
      <path class="kb-strich" d="M960 500 V512 M960 536 V600 H1100 L1120 580 V500"/>
    </g>
    <g class="kb-schieben" style="--ab:5.4s;--dauer:.7s;--kb-dy:-120px">
      <g class="ein" style="--ab:5.3s;--dauer:.3s">
        <path class="kb-mantel" d="M1002 470 V372 M1040 470 V372 M1078 470 V372"/>
        <path class="kb-kern kb-ader-rot" d="M1002 470 V372"/>
        <path class="kb-kern kb-ader-gelb" d="M1040 470 V372"/>
        <path class="kb-kern kb-ader-schwarz" d="M1078 470 V372"/>
        <path class="kb-gehaeuse" d="M972 470 H1108 V570 L1088 590 H972 Z"/>
        <path class="kb-strich" d="M972 510 L956 523 L972 536"/>
      </g>
    </g>
    <g class="ein" style="--ab:5.9s">
      <path class="kb-strich petrol linie" pathLength="1" style="--ab:5.9s;--dauer:.4s" d="M1112 586 L1150 630"/>
      <text class="kb-t k kb-ende-rechts" x="1236" y="664">kodiert</text>
    </g>
    <g class="ein" style="--ab:6.6s">
      <path class="kb-strich petrol linie" pathLength="1" style="--ab:6.6s;--dauer:.4s" d="M952 523 H900"/>
      <text class="kb-t k" x="890" y="532" text-anchor="end">verriegelnd</text>
    </g>
    <text class="kb-e ein" style="--ab:7.2s" x="694" y="318">XH · VH</text>
  </g>`;

  // ---------- Bild 1 · Steckerplan (8,5–16 s) ----------
  // Hauptplatine von oben, 3,3 px je mm; Lage aus Steckerplan_Pins.csv.
  const K = 3.3, BX = 30, BY = 150;
  const px = (X) => r1(BX + X * K), py = (Y) => r1(BY + (122 - Y) * K);
  // [Name, X von, X bis, Y von, Y bis, Raster] — Pin-Mitten, Raster in mm
  const mbStecker = [
    ["J4", 24.88, 29.88, 117.08, 117.08], ["J28", 36.08, 41.08, 117.08, 117.08], ["J29", 47.27, 52.27, 117.08, 117.08],
    ["J11", 58.48, 75.97, 117.08, 117.08], ["J30", 90.47, 95.47, 117.08, 117.08], ["J31", 101.67, 106.67, 117.08, 117.08],
    ["J24", 112.88, 117.88, 117.08, 117.08], ["J25", 124.07, 129.07, 117.08, 117.08], ["J26", 135.28, 140.28, 117.08, 117.08],
    ["J27", 146.47, 151.47, 117.08, 117.08], ["J3", 10.97, 18.48, 117.08, 117.08], ["J6", 90.97, 95.97, 103.08, 103.08],
    ["J5", 122.88, 145.38, 103.08, 103.08], ["J13", 113.97, 116.47, 103.08, 103.08], ["J12", 101.16, 108.78, 103.17, 103.17],
    ["J10", 4.92, 4.92, 73.53, 111.03], ["J9", 4.92, 4.92, 39.53, 44.53], ["J8", 4.92, 4.92, 30.83, 33.33],
    ["J33", 4.92, 4.92, 19.62, 24.62], ["J32", 4.92, 4.92, 50.92, 55.92], ["J7", 4.92, 4.92, 62.12, 67.12],
    ["J34", 13.97, 18.98, 16.42, 16.42], ["J15", 13.97, 18.98, 4.92, 4.92],
    ["J1", 158.68, 158.68, 81.31, 109.03, "vh"], ["J19", 151.0, 161.0, 74.62, 74.62],
  ];
  // Stecker, an denen eines der 19 Kabel hängt: Sie leuchten nacheinander
  // auf, von links nach rechts — „Lage“.
  const mitKabel = ["J10", "J9", "J4", "J28", "J29", "J11", "J30", "J6", "J31", "J24", "J25", "J26", "J5", "J19", "J1"];
  const steckerRect = ([n, x0, x1, y0, y1, art]) => {
    const rand = art === "vh" ? 3.9 : 2.45, tiefe = art === "vh" ? 3.8 : 2.9;
    const waag = y0 === y1;
    const X0 = waag ? x0 - rand : x0 - tiefe, X1 = waag ? x1 + rand : x0 + tiefe;
    const Y0 = waag ? y0 - tiefe : y0 - rand, Y1 = waag ? y0 + tiefe : y1 + rand;
    return { x: px(X0), y: py(Y1), w: r1((X1 - X0) * K), h: r1((Y1 - Y0) * K) };
  };
  const steckerSvg = mbStecker.map((st) => {
    const r = steckerRect(st);
    const i = mitKabel.indexOf(st[0]);
    const leuchten = i < 0 ? "" :
      `<rect class="kb-stecker an ein" style="--ab:${s(10.0 + i * 0.12)};--dauer:.3s" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="3"/>`;
    return `<rect class="kb-stecker" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="3"/>${leuchten}`;
  }).join("");
  const pin1J11 = [px(75.97), py(117.08)];

  // Belegung J11 (Dossier 02 A: 12 V · Masse · 3,3 V · Masse · I²C SDA · SCL · Pumpe-PWM · Ventil)
  const belegung = ["12 V", "Masse", "3,3 V", "Masse", "I²C SDA", "I²C SCL", "Pumpe (PWM)", "Ventil"];
  const tabelle = belegung.map((sig, i) => {
    const y = 380 + i * 40;
    return `<g class="ein" style="--ab:${s(12.95 + i * 0.07)};--dauer:.25s">
      ${i === 0 ? `<rect class="kb-zeile-pin1" x="661" y="${y - 30}" width="578" height="40"/>` : ""}
      <text class="kb-e" x="690" y="${y}">${i + 1}</text>
      <text class="kb-t k" x="790" y="${y}">${sig}</text>
    </g>`;
  }).join("");
  // Vergrößerter J11: Pin 1 liegt rechts (größtes X), wie auf der Platine.
  const pinsGross = Array.from({ length: 8 }, (_, i) => {
    const x = 1150 - i * 56;
    const pad = i === 0
      ? `<rect class="kb-pad pin1" x="${x - 15}" y="163" width="30" height="30" rx="3"/>`
      : `<circle class="kb-pad" cx="${x}" cy="178" r="15"/>`;
    return `${pad}<text class="kb-e ged kb-mitte" x="${x}" y="250">${i + 1}</text>`;
  }).join("");

  const bildPlatine = `
  <!-- Die Belegung steht ab 13,7 s fertig, das Bild geht erst ab 16,3 s:
       2,6 s zum Lesen. Darum kommen Lage, Pin 1 und Belegung etwas vor dem
       Wort — eine Tabelle, die gerade fertig ist, wenn sie verschwindet,
       liest niemand. -->
  <g class="ein aus" style="--ab:8.6s;--dauer:.4s;--aus-ab:16.3s;--aus-dauer:.35s">
    <!-- unter der Platine: Oben läuft die Leitung von Pin 1 zum Kasten -->
    <text class="kb-e ein" style="--ab:8.8s" x="30" y="606">HAUPTPLATINE MB · VON OBEN</text>
    <rect class="kb-strich linie" pathLength="1" style="--ab:8.7s;--dauer:1.1s" x="${BX}" y="${BY}" width="${r1(165 * K)}" height="${r1(122 * K)}" rx="10"/>
    <g class="ein" style="--ab:9.5s;--dauer:.5s">${steckerSvg}</g>

    <!-- „Lage · Pin 1 · Belegung“: je ein Wort, wenn es gesprochen wird -->
    <text class="kb-t fett ein" style="--ab:11.2s" x="660" y="48">Lage</text>
    <text class="kb-t ged ein" style="--ab:11.9s" x="748" y="48">·</text>
    <text class="kb-t fett ein" style="--ab:11.9s" x="776" y="48">Pin 1</text>
    <text class="kb-t ged ein" style="--ab:12.7s" x="876" y="48">·</text>
    <text class="kb-t fett ein" style="--ab:12.7s" x="904" y="48">Belegung</text>

    <g class="ein" style="--ab:11.9s">
      <circle class="kb-strich petrol" cx="${pin1J11[0]}" cy="${pin1J11[1]}" r="17"/>
      <path class="kb-strich petrol linie" pathLength="1" style="--ab:12s;--dauer:.45s" d="M${r1(pin1J11[0] + 12)} ${r1(pin1J11[1] - 12)} L660 100"/>
      <rect class="kb-kasten" x="660" y="78" width="580" height="196" rx="16"/>
      <text class="kb-e" x="686" y="120">J11 · XH · 8-POLIG</text>
      <text class="kb-e kb-mitte" x="1150" y="120">PIN 1</text>
      <rect class="kb-gehaeuse" x="722" y="146" width="458" height="64" rx="6"/>
      ${pinsGross}
    </g>

    <g class="kb-aufklappen" style="--ab:12.8s;--dauer:.45s">
      <rect class="kb-kasten weiss" x="660" y="300" width="580" height="400" rx="16"/>
      <text class="kb-e ged" x="690" y="338">PIN</text>
      <text class="kb-e ged" x="790" y="338">SIGNAL</text>
      <path class="kb-strich zart" d="M661 352 H1239"/>
      ${tabelle}
    </g>
  </g>`;

  // ---------- Bild 2/3 · Quader mit Weg, Sperrzone, Prüfen und Länge ----------
  const KZ = { cx: 230, cy: 150, r: 90, z0: 50, z1: 130 };     // Karussell (schematisch)
  const LIFT = [30, 200, 0, 80, 260, 290];                     // Lift-Säule
  const karussellUmriss = huelle(kreisPunkte(KZ.cx, KZ.cy, KZ.z0, KZ.r, 48).concat(kreisPunkte(KZ.cx, KZ.cy, KZ.z1, KZ.r, 48)));
  const liftUmriss = huelle(quaderEcken(...LIFT));
  const w45 = Math.SQRT1_2 * KZ.r;
  const karussellLinien = pfad3(kreisPunkte(KZ.cx, KZ.cy, KZ.z1, KZ.r), true) + " " + pfad3(kreisPunkte(KZ.cx, KZ.cy, KZ.z0, KZ.r), true) + " " +
    pfad3([[KZ.cx + w45, KZ.cy + w45, KZ.z1], [KZ.cx + w45, KZ.cy + w45, KZ.z0]]) + " " +
    pfad3([[KZ.cx - w45, KZ.cy - w45, KZ.z1], [KZ.cx - w45, KZ.cy - w45, KZ.z0]]);
  const [x0, y0, z0, x1, y1, z1] = LIFT;
  const liftLinien = pfad3([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0]]) + " " + pfad3([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]]) + " " +
    pfad3([[x0, y0, z0], [x0, y0, z1]]) + " " + pfad3([[x1, y0, z0], [x1, y0, z1]]) + " " + pfad3([[x1, y1, z0], [x1, y1, z1]]);
  const heber = pfad3([[x0, y0, 90], [x1, y0, 90], [x1, y1, 90], [x0, y1, 90]], true);
  const [j11x, j11y] = iso(...J.J11), [j60x, j60y] = iso(...J.J60);
  // Naiver Weg: gerade von J11 nach J60, mitten durch das Karussell.
  const mitteNaiv = [(j11x + j60x) / 2, (j11y + j60y) / 2];
  // Strang: drei weitere Kabel legen sich an den Weg von K16 (Werkzeug: „die
  // übrigen legen sich als Strang daran“).
  // Sie laufen am Boden (z = 0) zur Vorderwand und steigen an der rechten Wand
  // auf — zwischen Karussell und Vakuumplatine (y 115–160): weiter vorn lägen
  // sie im Bild über der Sperrzone, weiter hinten über dem Kürzel VB.
  const strang = [
    [J.J30, [J.J30[0], 16, 0], [404, 16, 0], [404, 115, 0], [404, 115, 110]],
    [J.J26, [J.J26[0], 22, 0], [398, 22, 0], [398, 140, 0], [398, 140, 230]],
    [J.J29, [J.J29[0], 4, 0], [414, 4, 0], [414, 160, 0], [414, 160, 130]],
  ];
  const [hakenX, hakenY] = iso(410, 8, 8);

  const bildQuader = `
  <g class="ein aus" style="--ab:16.7s;--dauer:.5s;--aus-ab:38.1s;--aus-dauer:.35s">
    <path class="kb-strich linie" pathLength="1" style="--ab:16.75s;--dauer:.9s" d="${kantenSichtbar}"/>
    <path class="kb-strich verdeckt ein" style="--ab:17.1s" d="${kantenVerdeckt}"/>
    ${platinenSvg(["MB", "VB"], 17.2)}
    ${platinenSchilder(["MB", "VB"], 17.2)}

    <!-- bewegte Teile aus dem CAD und ihre Sperrzonen -->
    <g class="ein" style="--ab:19s;--dauer:.6s">
      <path class="kb-sperrzone" d="${karussellUmriss}"/>
      <path class="kb-sperrzone" d="${liftUmriss}"/>
    </g>
    <path class="kb-strich ged linie" pathLength="1" style="--ab:17.7s;--dauer:1s" d="${karussellLinien}"/>
    <path class="kb-strich ged linie" pathLength="1" style="--ab:17.9s;--dauer:1s" d="${liftLinien}"/>
    <g class="ein" style="--ab:19.2s">
      <path class="kb-dreh" pathLength="1" style="--ab:19.2s" d="${pfad3(kreisPunkte(KZ.cx, KZ.cy, KZ.z1, KZ.r), true)}"/>
      <path class="kb-heber" style="--ab:19.2s" d="${heber}"/>
    </g>
    <text class="kb-e ged ein" style="--ab:17.2s" x="40" y="726">SCHEMATISCH</text>

    <!-- Enden von K16 -->
    <g class="ein" style="--ab:17.6s">
      <circle class="kb-punkt" cx="${r1(j11x)}" cy="${r1(j11y)}" r="8"/>
      <circle class="kb-punkt" cx="${r1(j60x)}" cy="${r1(j60y)}" r="8"/>
      <!-- unter dem Punkt, zwischen Kabelweg und Gehäusekante: rechts daneben
           stieß das Kürzel an die Kante des Quaders -->
      <text class="kb-t m fett" x="${r1(j60x + 12)}" y="${r1(j60y + 44)}">J60</text>
    </g>

    <!-- erst gerade: durch die Sperrzone, verworfen -->
    <g class="ein aus" style="--ab:21.2s;--dauer:.2s;--aus-ab:23.3s">
      <path class="kb-naiv linie" pathLength="1" style="--ab:21.2s;--dauer:.8s" d="M${r1(j11x)} ${r1(j11y)} L${r1(j60x)} ${r1(j60y)}"/>
      <path class="kb-naiv fehler ein" style="--ab:22.3s;--dauer:.3s" d="M${r1(j11x)} ${r1(j11y)} L${r1(j60x)} ${r1(j60y)}"/>
      <path class="kb-kreuz linie" pathLength="1" style="--ab:22.4s;--dauer:.3s" d="M${r1(mitteNaiv[0] - 20)} ${r1(mitteNaiv[1] - 20)} l40 40 M${r1(mitteNaiv[0] + 20)} ${r1(mitteNaiv[1] - 20)} l-40 40"/>
    </g>

    <!-- dann rechtwinklig an den Wänden -->
    <path class="kb-weg linie" pathLength="1" style="--ab:23.6s;--dauer:1.7s" d="${pfad3(wegK16)}"/>

    <!-- weitere Kabel als Strang; ab Schritt 3 treten sie zurück -->
    <g class="kb-zurueck" style="--ab:29.1s">
      ${strang.map((w, i) => {
        const [ex, ey] = iso(...w[w.length - 1]);
        return `<path class="kb-strang linie" pathLength="1" style="--ab:${s(27.1 + i * 0.3)};--dauer:.9s" d="${pfad3(w)}"/>
        <circle class="kb-ende strang ein" style="--ab:${s(27.9 + i * 0.3)};--dauer:.2s" cx="${r1(ex)}" cy="${r1(ey)}" r="6"/>`;
      }).join("")}
    </g>

    <!-- Kürzel J11 zuletzt, auf hellem Schild: Strang und Weg laufen darunter durch -->
    <g class="ein" style="--ab:17.6s">
      <rect class="kb-schild ohne-rand" x="${r1(j11x + 10)}" y="${r1(j11y + 8)}" width="52" height="30" rx="6"/>
      <text class="kb-t m fett" x="${r1(j11x + 14)}" y="${r1(j11y + 32)}">J11</text>
    </g>
    <!-- Schritt 3: von einem Menschen geprüft -->
    <g class="kb-pop" style="--ab:29.6s">
      <circle class="kb-haken-kreis" cx="${r1(hakenX)}" cy="${r1(hakenY)}" r="26"/>
    </g>
    <path class="kb-strich weiss linie" pathLength="1" style="--ab:29.9s;--dauer:.4s" d="M${r1(hakenX - 11)} ${r1(hakenY + 1)} l7 8 l15 -17"/>
  </g>

  <!-- rechte Spalte, Schritt 2 -->
  <g class="ein aus" style="--ab:17.2s;--aus-ab:28.7s;--aus-dauer:.3s">
    <text class="kb-e" x="680" y="70">3D-MODELL AUS DEM CAD</text>
  </g>
  <g class="ein aus" style="--ab:19s;--aus-ab:28.7s;--aus-dauer:.3s">
    <rect class="kb-sperrzone" x="680" y="112" width="40" height="30" rx="4"/>
    <text class="kb-t k fett" x="736" y="138">Sperrzone</text>
    <text class="kb-t k" x="736" y="174">Karussell dreht, Lift fährt</text>
  </g>
  <g class="ein aus" style="--ab:21s;--aus-ab:28.7s;--aus-dauer:.3s">
    <text class="kb-t fett" x="680" y="232">Vorschlag für Kabel K16</text>
    <text class="kb-t k ged" x="680" y="272">Hauptplatine J11 → Vakuumplatine J60</text>
  </g>
  <g class="ein aus" style="--ab:22.4s;--dauer:.3s;--aus-ab:23.3s">
    <path class="kb-kreuz" d="M684 336 l24 24 M708 336 l-24 24"/>
    <text class="kb-t k fehler" x="732" y="358">gerade durch die Sperrzone</text>
  </g>
  ${[["rechtwinklig", 24.4], ["an festen Wänden", 25.4], ["nie durch bewegte Teile", 26.6]].map(([t, ab], i) => `
  <g class="ein aus" style="--ab:${s(ab)};--aus-ab:28.7s;--aus-dauer:.3s">
    <path class="kb-strich petrol linie" pathLength="1" style="--ab:${s(ab)};--dauer:.35s" d="M684 ${352 + i * 62} l9 10 l19 -22"/>
    <text class="kb-t" x="732" y="${360 + i * 62}">${t}</text>
  </g>`).join("")}

  <!-- rechte Spalte, Schritt 3 -->
  <g class="ein aus" style="--ab:29.7s;--aus-ab:38.1s;--aus-dauer:.35s">
    <circle class="kb-strich" cx="700" cy="50" r="13"/>
    <path class="kb-strich" d="M676 98 C676 74, 724 74, 724 98"/>
    <text class="kb-t fett" x="746" y="84">geprüft von einem Menschen</text>
  </g>
  <g class="ein aus" style="--ab:32s;--aus-ab:38.1s;--aus-dauer:.35s">
    <text class="kb-e" x="680" y="172">LÄNGE FÜR K16</text>
    <text class="kb-t k" x="680" y="228">Weg im Gerät</text>
    <text class="kb-t k fett kb-ende-rechts" x="1240" y="228" data-weg>0 mm</text>
    <rect class="kb-balken-grund" x="680" y="246" width="560" height="34" rx="6"/>
  </g>
  <rect class="kb-balken wachsen aus" style="--ab:32.4s;--dauer:1.2s;--kurve:linear;--aus-ab:38.1s;--aus-dauer:.35s" x="680" y="246" width="483" height="34" rx="6"/>
  <rect class="kb-balken zuschlag wachsen aus" style="--ab:34.4s;--dauer:.6s;--aus-ab:38.1s;--aus-dauer:.35s" x="1163" y="246" width="73" height="34" rx="6"/>
  <g class="ein aus" style="--ab:34.2s;--aus-ab:38.1s;--aus-dauer:.35s">
    <path class="kb-strich zart" d="M1199 290 V306"/>
    <text class="kb-t k" x="680" y="336">+ Zuschlag</text>
    <text class="kb-t k fett kb-ende-rechts" x="1240" y="336">69 mm</text>
    <text class="kb-t m ged" x="680" y="374">15 %, mindestens 40 mm</text>
  </g>
  <g class="ein aus" style="--ab:35.7s;--aus-ab:38.1s;--aus-dauer:.35s">
    <path class="kb-strich linie" pathLength="1" style="--ab:35.7s;--dauer:.5s" d="M681 400 V416 H1239 V400"/>
    <text class="kb-zahl mittel" x="680" y="512">= 530 mm</text>
    <text class="kb-t" x="680" y="562">Musterlänge</text>
  </g>
  <text class="kb-t m ged ein aus" style="--ab:36.3s;--aus-ab:38.1s;--aus-dauer:.35s" x="680" y="604">auf 10 mm aufgerundet</text>`;

  // ---------- Bild 4 · Kabelblatt (38,5–45 s), nach sheet.js ----------
  // A4 quer, stilisiert: Kopf, zwei Stecker, Adern Ader für Ader in Farbe,
  // Länge mit Toleranz, Etikett. Adern und Farben je Pin aus cables.json.
// Das Blatt trägt die Bestelllänge, wie die Anfrage (Dossier 02 C: K16
// 560 ± 10 mm) — die Musterlänge 530 mm aus Schritt 3 plus 5 % (D116),
// auf 10 mm. So passen Film, Blatt und Anfrage zusammen.
  const adern = [
    ["12 V", "rot"], ["Masse", "schwarz"], ["3,3 V", "orange"], ["Masse", "schwarz"],
    ["SDA", "gelb"], ["SCL", "gruen"], ["Pumpe", "blau"], ["Ventil", "violett"],
  ];
  const farbName = { rot: "rot", schwarz: "schwarz", orange: "orange", gelb: "gelb", gruen: "grün", blau: "blau", violett: "violett" };
  const ADER_AB = 41.6, ADER_TAKT = 0.17;
  const blattAdern = adern.map(([netz, farbe], i) => {
    const y = 236 + i * 44, ab = ADER_AB + i * ADER_TAKT;
    return `
      <g class="ein" style="--ab:${s(ab)};--dauer:.05s">
        <path class="kb-mantel breit linie" pathLength="1" style="--ab:${s(ab)};--dauer:.5s" d="M362 ${y} H878"/>
        <path class="kb-kern breit kb-ader-${farbe} linie" pathLength="1" style="--ab:${s(ab)};--dauer:.5s" d="M362 ${y} H878"/>
      </g>
      <text class="kb-t m ein kb-ende-rechts" style="--ab:${s(ab)}" x="240" y="${y + 8}">${netz}</text>
      <text class="kb-t m ged ein" style="--ab:${s(ab + 0.3)}" x="1000" y="${y + 8}">${farbName[farbe]}</text>`;
  }).join("");
  const blattPins = (xm) => adern.map((_, i) => {
    const y = 236 + i * 44;
    return `<rect class="kb-pinkasten${i === 0 ? " pin1" : ""}" x="${xm - 20}" y="${y - 17}" width="40" height="34" rx="4"/>
      <text class="kb-e tinte kb-mitte" x="${xm}" y="${y + 8}">${i + 1}</text>`;
  }).join("");

  const bildBlatt = `
  <g class="ein aus" style="--ab:38.6s;--dauer:.4s;--aus-ab:45.15s;--aus-dauer:.3s">
    <rect class="kb-blatt" x="111" y="8" width="1018" height="724"/>
    <rect class="kb-strich linie" pathLength="1" style="--ab:38.6s;--dauer:.8s" x="111" y="8" width="1018" height="724"/>
    <g class="ein" style="--ab:39.1s">
      <text class="kb-k kb-t gross" x="148" y="76">K16 · MB J11 → VB J60</text>
      <text class="kb-e kb-ende-rechts" x="1092" y="72">KABELBLATT · ENTWURF</text>
      <path class="kb-strich zart" d="M130 104 H1110"/>
    </g>

    <g class="ein von-unten" style="--ab:40.8s">
      <text class="kb-t k fett kb-mitte" x="310" y="152">MB J11</text>
      <text class="kb-e ged kb-mitte" x="310" y="186">XHP-8</text>
      <rect class="kb-gehaeuse" x="260" y="204" width="100" height="364" rx="10"/>
      ${blattPins(334)}
    </g>
    <g class="ein von-unten" style="--ab:41s">
      <text class="kb-t k fett kb-mitte" x="930" y="152">VB J60</text>
      <text class="kb-e ged kb-mitte" x="930" y="186">XHP-8</text>
      <rect class="kb-gehaeuse" x="880" y="204" width="100" height="364" rx="10"/>
      ${blattPins(906)}
    </g>
    ${blattAdern}

    <g class="ein" style="--ab:43.9s">
      <path class="kb-strich" d="M362 580 V614 M878 580 V614 M362 597 H878 M376 587 l-14 10 l14 10 M864 587 l14 10 l-14 10"/>
      <rect class="kb-blatt" x="448" y="570" width="344" height="54"/>
      <text class="kb-k kb-t gross kb-mitte" x="620" y="611">L = 560 ± 10 mm</text>
      <text class="kb-t m ged kb-mitte" x="620" y="652">Bestelllänge = Musterlänge + 5 %</text>
    </g>
    <!-- Etikett: je ein Fähnchen nahe jedem Stecker, am Bündel befestigt -->
    <g class="ein" style="--ab:44.3s">
      ${[480, 760].map((x) => `
      <path class="kb-strich petrol" d="M${x} 200 V228"/>
      <rect class="kb-etikett" x="${x - 40}" y="162" width="80" height="40" rx="6"/>
      <text class="kb-e tinte kb-mitte" x="${x}" y="191">K16</text>`).join("")}
      <text class="kb-e" x="148" y="704">ETIKETT AN BEIDEN ENDEN: K16 MB-J11 VAKUUM</text>
    </g>
  </g>`;

  // ---------- Bild 5 · Crimpen und Prüfprotokoll (45,5–51 s) ----------
  const protokoll = adern.map(([, farbe], i) => {
    const y = 186 + i * 42, ab = 47.9 + i * 0.15;
    return `
      <path class="kb-mantel" d="M720 ${y - 8} H770"/><path class="kb-kern kb-ader-${farbe}" d="M720 ${y - 8} H770"/>
      <text class="kb-t m" x="794" y="${y}">Ader ${i + 1}</text>
      <text class="kb-t m ged" x="918" y="${y}">Pin ${i + 1} ↔ Pin ${i + 1}</text>
      <path class="kb-strich petrol linie" pathLength="1" style="--ab:${s(ab)};--dauer:.25s" d="M1162 ${y - 10} l7 8 l15 -17"/>`;
  }).join("");

  // Crimpen, schematisch: oben die Seitenansicht (abisolierte Ader im
  // Kontakt), darunter je Krallenpaar ein Querschnitt. Offene Krallen stehen
  // hinter der Ader, geschlossene liegen vor ihr; im Querschnitt drehen sich
  // die beiden Krallen eines Paars um ihren Fußpunkt und legen sich um die
  // Ader — das ist der Handgriff, den die Zange macht.
  const ZU = 46.8;                         // Krallen schließen sich
  const querschnitt = (cx, cy, r, innen) => {
    // Kralle als Kreisbogen um die Ader, Fuß bei 170°, Spitze bei 265°
    const pkt = (grad) => { const w = grad * Math.PI / 180; return [r1(cx + r * Math.cos(w)), r1(cy + r * Math.sin(w))]; };
    const [lx, ly] = pkt(170), [ltx, lty] = pkt(265), [rx, ry] = pkt(10), [rtx, rty] = pkt(275);
    return `
      ${innen}
      <path class="kb-strich" d="M${lx} ${ly} A${r} ${r} 0 0 0 ${rx} ${ry}"/>
      <path class="kb-strich kb-kralle" style="--ab:${s(ZU)};--kb-w:-50deg;transform-origin:${lx}px ${ly}px" d="M${lx} ${ly} A${r} ${r} 0 0 1 ${ltx} ${lty}"/>
      <path class="kb-strich kb-kralle" style="--ab:${s(ZU)};--kb-w:50deg;transform-origin:${rx}px ${ry}px" d="M${rx} ${ry} A${r} ${r} 0 0 0 ${rtx} ${rty}"/>`;
  };

  const bildCrimp = `
  <g class="ein aus" style="--ab:45.6s;--dauer:.4s;--aus-ab:51.15s;--aus-dauer:.3s">
    <text class="kb-e" x="20" y="70">CRIMPEN · KONTAKT XH</text>

    <!-- Seitenansicht: offene Krallen (hinter der Ader) -->
    <g class="ein aus" style="--ab:45.7s;--dauer:.3s;--aus-ab:${s(ZU)};--aus-dauer:.25s">
      <rect class="kb-huelse" x="146" y="196" width="68" height="110" rx="6"/>
      <rect class="kb-huelse" x="296" y="206" width="80" height="100" rx="6"/>
    </g>
    <!-- Kontakt als ein Teil: Boden mit beiden Krallen, vorn das Steckteil -->
    <path class="kb-huelse ein" style="--ab:45.7s;--dauer:.3s" d="M136 296 H452 V196 H606 V312 H136 Z"/>
    <!-- abisolierte Ader schiebt sich hinein -->
    <g class="ein" style="--ab:45.8s;--dauer:.3s">
      <g class="kb-schieben" style="--ab:45.9s;--dauer:.7s;--kb-dx:-90px">
        <rect class="kb-isolierung kb-flaeche-rot" x="20" y="220" width="222" height="60" rx="14"/>
        <path class="kb-strich ged" d="M242 236 H384 M242 250 H390 M242 264 H384"/>
      </g>
    </g>
    <!-- geschlossene Krallen (vor der Ader) -->
    <g class="ein" style="--ab:${s(ZU + 0.1)};--dauer:.3s">
      <path class="kb-huelse" d="M142 296 V236 Q180 202 218 236 V296 Z"/>
      <path class="kb-huelse" d="M292 296 V244 Q336 214 380 244 V296 Z"/>
    </g>
    <g class="ein" style="--ab:46.3s">
      <text class="kb-t m ged" x="20" y="174">Ader, abisoliert</text>
      <text class="kb-t m ged kb-mitte" x="529" y="354">Kontakt</text>
    </g>

    <!-- Querschnitte: je ein Krallenpaar -->
    <g class="ein" style="--ab:46.1s">
      <path class="kb-strich zart" d="M180 318 L172 384 M336 318 L352 384"/>
      ${querschnitt(170, 486, 62, `<circle class="kb-isolierung kb-flaeche-rot" cx="170" cy="486" r="52"/><circle class="kb-lot" cx="170" cy="486" r="22"/>`)}
      ${querschnitt(356, 486, 44, `<circle class="kb-lot" cx="356" cy="486" r="34"/>`)}
      <text class="kb-t m ged kb-mitte" x="170" y="604">Isolierung</text>
      <text class="kb-t m ged kb-mitte" x="356" y="604">Leiter</text>
    </g>

    <!-- Prüfprotokoll -->
    <g class="ein von-unten" style="--ab:47.5s">
      <rect class="kb-kasten" x="680" y="60" width="540" height="620" rx="20"/>
      <text class="kb-t fett" x="718" y="122">Prüfprotokoll K16</text>
      ${protokoll}
    </g>
    <g class="kb-pop" style="--ab:49.2s">
      <rect class="kb-stempel" x="718" y="540" width="464" height="64" rx="12"/>
      <text class="kb-k kb-t gross petrol kb-mitte" x="950" y="584">100 % elektrisch geprüft</text>
    </g>
    <text class="kb-t m ged ein kb-mitte" style="--ab:49.8s" x="950" y="650">beim Konfektionär</text>
  </g>`;

  // ---------- Bild 6 · Löten am Gerät, Muster, Längen fest (51,5–63 s) ----------
  // Drei Adern wie am 3-poligen Servo-Platz (D86: 1 Versorgung rot, 2 Signal
  // gelb, 3 Masse schwarz), Litze an Litze gelötet, Schrumpfschlauch darüber.
  const loetAdern = ["rot", "gelb", "schwarz"].map((farbe, i) => {
    const y = 250 + i * 96, v = i * 0.14;
    return `
    <rect class="kb-isolierung kb-flaeche-${farbe}" x="20" y="${y - 18}" width="222" height="36" rx="10"/>
    <path class="kb-strich ged" d="M242 ${y - 8} H330 M242 ${y - 1} H330"/>
    <g class="kb-schieben" style="--ab:${s(51.9 + v)};--dauer:.6s;--kb-dx:120px">
      <rect class="kb-isolierung kb-flaeche-${farbe}" x="338" y="${y - 18}" width="242" height="36" rx="10"/>
      <path class="kb-strich ged" d="M250 ${y + 1} H338 M250 ${y + 8} H338"/>
    </g>
    <g class="kb-pop" style="--ab:${s(52.9 + v)}"><ellipse class="kb-lot" cx="290" cy="${y}" rx="46" ry="20"/></g>
    <g class="ein" style="--ab:${s(53.7 + v)};--dauer:.3s">
      <g class="kb-schieben" style="--ab:${s(53.8 + v)};--dauer:.8s;--kb-dx:230px">
        <rect class="kb-schlauch kb-schrumpfen" style="--ab:${s(54.7 + v)}" x="218" y="${y - 28}" width="144" height="56" rx="10"/>
      </g>
    </g>`;
  }).join("");
  const lineal = Array.from({ length: 11 }, (_, i) => `M${780 + i * 40} 210 v${i % 5 === 0 ? -22 : -12}`).join(" ");
  const bildLoeten = `
  <g class="ein" style="--ab:51.6s;--dauer:.4s">
    <text class="kb-e" x="20" y="70">AM GERÄT · SERVO-ANSCHLUSSSTÜCK</text>
    <text class="kb-t m ged" x="20" y="186">Servo</text>
    <text class="kb-t m ged kb-ende-rechts" x="580" y="186">Anschlussstück</text>
    <text class="kb-t m ein kb-mitte" style="--ab:52.9s" x="290" y="186">Lötstelle</text>
    ${loetAdern}
    <text class="kb-t m ein kb-mitte" style="--ab:53.9s" x="290" y="520">Schrumpfschlauch</text>

    <!-- rechts: erst das Muster, dann die Längen -->
    <g class="ein" style="--ab:55s">
      <circle class="kb-strich petrol" cx="720" cy="140" r="26"/>
      <path class="kb-strich petrol linie" pathLength="1" style="--ab:55.1s;--dauer:.4s" d="M709 141 l7 8 l15 -17"/>
      <text class="kb-t" x="780" y="150">erstes Muster prüfen</text>
    </g>
    <path class="kb-strich ged linie" pathLength="1" style="--ab:55.4s;--dauer:1.4s;--kurve:linear" d="M780 210 H1180 ${lineal}"/>
    <path class="kb-strich linie" pathLength="1" style="--ab:57.2s;--dauer:.5s" d="M720 190 V320 M706 304 l14 16 l14 -16"/>
    <g class="ein" style="--ab:57.7s">
      <rect class="kb-strich" x="700" y="372" width="40" height="34" rx="6"/>
      <g class="kb-schieben" style="--ab:58.3s;--dauer:.35s;--kb-dy:-12px">
        <path class="kb-strich" d="M708 372 V360 C708 342, 732 342, 732 360 V372"/>
      </g>
      <text class="kb-t" x="780" y="400">Längen festschreiben</text>
    </g>

    <path class="kb-strich zart linie" pathLength="1" style="--ab:59.6s;--dauer:.6s" d="M0 600 H1240"/>
    <text class="kb-t ein" style="--ab:59.8s" x="0" y="660"><tspan class="kb-stand">Stand 17.11.2026:</tspan> Anfragepaket fertig, noch nicht bestellt.</text>
  </g>`;

  // ---------- Schrittleiste ----------
  const schritte = [
    ["Steckerplan", 8.5, 16.5], ["Wege vorschlagen", 16.5, 29.0], ["Prüfen und Länge", 29.0, 38.5],
    ["Kabelblatt", 38.5, 45.5], ["Fertigung und Prüfung", 45.5, 51.5], ["Löten und Muster", 51.5, 3600],
  ];
  const leiste = schritte.map(([name, an, ab], i) => `
      <li class="kb-schritt ein" style="--ab:${s(0.6 + i * 0.08)};--kb-an:${s(an)};--kb-ab:${s(ab)}">
        <span class="kb-pille"></span>
        <span class="kb-kreis"><span class="kb-kreis-voll"></span><span class="kb-kreis-ring"></span><b>${i + 1}</b></span>
        <span class="kb-name">${name}</span>
      </li>`).join("");

  FILM.szene({
    kennung: "kabelbaum",
    kapitel: "Elektronik",
    titel: "Der Kabelbaum in sechs Schritten",
    dauer: 63,
    stand: "2026-11-17",
    html: `
    <h2 class="titel kb-titel ein von-unten" style="--ab:.4s">Der Kabelbaum in sechs Schritten</h2>
    <div class="kb-buehne">
      <aside class="kb-leiste">
        <ol class="kb-schritte">${leiste}</ol>
      </aside>
      <svg class="kb-bild" viewBox="0 0 1240 740" width="1073" height="640" aria-hidden="true">
        ${bildAuftakt}
        ${bildPlatine}
        ${bildQuader}
        ${bildBlatt}
        ${bildCrimp}
        ${bildLoeten}
      </svg>
    </div>`,
    sprechtext: [
      { ab: 0.8, bis: 8.45, text: "Verbunden wird das alles über den Kabelbaum: neunzehn einzelne Kabel, jedes mit kodierten, verriegelnden Steckern." },
      { ab: 8.5, bis: 16.17, text: "So entsteht er. Schritt eins: Den Steckerplan lesen wir direkt aus den Platinen – Lage, Pin eins, Belegung." },
      { ab: 16.5, bis: 28.5, text: "Schritt zwei: Das ganze Gerät kommt als 3D-Modell aus dem CAD. Unser Werkzeug schlägt für jedes Kabel einen Weg vor – rechtwinklig, an festen Wänden, nie durch bewegte Teile." },
      { ab: 29.0, bis: 35.87, text: "Schritt drei: Jeden Weg prüft ein Mensch. Erst dann rechnen wir die Länge – mit Zuschlag, damit nichts spannt." },
      { ab: 38.5, bis: 45.13, text: "Schritt vier: Für jedes Kabel entsteht ein Blatt: Stecker, Belegung Ader für Ader, Farbe, Länge." },
      { ab: 45.5, bis: 51.45, text: "Schritt fünf: Gefertigt und zu hundert Prozent elektrisch geprüft wird beim Konfektionär." },
      { ab: 51.5, bis: 59.31, text: "Schritt sechs: Am Gerät löten wir die letzten Anschlüsse selbst und prüfen das erste Muster. Erst danach schreiben wir die Längen fest." },
    ],
    // Reine Funktion von t: Zähler „19 Kabel“ folgt den einwachsenden Kabeln,
    // „Weg im Gerät“ läuft mit dem Balken (32,4–33,6 s) auf 457 mm.
    zeit(t, wurzel) {
      const n = t < KABEL_AB + 0.3 ? 0 : Math.min(kabel.length, Math.floor((t - KABEL_AB - 0.3) / KABEL_TAKT) + 1);
      const zahl = wurzel.querySelector("[data-kabelzahl]");
      if (zahl) zahl.textContent = String(n);
      const anteil = Math.min(1, Math.max(0, (t - 32.4) / 1.2));
      const weg = wurzel.querySelector("[data-weg]");
      if (weg) weg.textContent = `${Math.round(457 * anteil)} mm`;
    },
  });
})();
