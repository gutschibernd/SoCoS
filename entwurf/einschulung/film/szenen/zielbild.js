// Szene 09 · zielbild — die „Projektskizze“: wohin wir wollen und der Fahrplan.
// Drei Einstellungen, jede folgt ihren Sprechtext-Zeilen:
//   1   0–15,5 s  Treppe mit vier Stufen, oben das Haus (Zielbild)
//   2  16–43,6 s  Weg von links nach rechts, Erreichtes durchgezogen,
//                 Geplantes gestrichelt, Marker „heute“
//   3  44–56 s    vier Zielgruppen-Zeichen, dann die Zusatzkarte Dosetten-Modul
// Alles steht in einer IIFE: Alle Szenendateien teilen sich einen globalen
// Namensraum, und eine zweite Szene mit einer Funktion „strich“ würde
// sonst diese hier überschreiben.
(() => {
  // ---------- Stiftstrich ----------
  // Die Linien sollen aussehen wie mit dem Stift gezogen: jede Strecke leicht
  // gebogen, die Enden stehen ein wenig über. Das „Zittern“ ist kein Zufall,
  // sondern eine feste Funktion der Saat — sonst sähe jede Ladung anders aus
  // und kein Standbild wäre wiederholbar.
  const wert = (n) => { const x = Math.sin(n * 91.345 + 7.13) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const r1 = (v) => Math.round(v * 10) / 10;
  const P = (x, y) => `${r1(x)} ${r1(y)}`;

  function verlaengert(a, b, l) {
    const dx = a[0] - b[0], dy = a[1] - b[1], n = Math.hypot(dx, dy) || 1;
    return [a[0] + dx / n * l, a[1] + dy / n * l];
  }

  // Polylinie als Stiftstrich. Ecken bleiben Ecken — ein Stift setzt dort ab.
  function strich(punkte, saat = 1, ueber = 6) {
    const p = punkte.map(([x, y], i) => (i > 0 && i < punkte.length - 1)
      ? [x + wert(saat * 3 + i) * 1.4, y + wert(saat * 5 + i) * 1.4] : [x, y]);
    const k = p.length - 1;
    p[0] = verlaengert(p[0], p[1], ueber * (0.5 + 0.5 * Math.abs(wert(saat))));
    p[k] = verlaengert(p[k], p[k - 1], ueber * (0.5 + 0.5 * Math.abs(wert(saat + 0.5))));
    let d = `M${P(...p[0])}`;
    for (let i = 0; i < k; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[i + 1];
      const dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy) || 1;
      const bogen = Math.min(4, n * 0.012) * wert(saat * 7 + i);
      d += ` Q${P((x1 + x2) / 2 - dy / n * bogen, (y1 + y2) / 2 + dx / n * bogen)} ${P(x2, y2)}`;
    }
    return d;
  }

  // Kreis wie von Hand: etwas mehr als einmal herum, der Radius wandert leicht,
  // das Ende läuft knapp neben dem Anfang aus.
  function kringel(cx, cy, r, saat = 1, umlauf = 380) {
    const start = -100 + wert(saat) * 25;
    const schritte = Math.ceil(umlauf / 7);
    let d = "";
    for (let i = 0; i <= schritte; i++) {
      const anteil = i / schritte;
      const w = (start + umlauf * anteil) * Math.PI / 180;
      const rr = r * (1 + 0.03 * Math.sin(anteil * Math.PI * 2 + saat) + 0.025 * anteil);
      d += `${i ? " L" : "M"}${P(cx + Math.cos(w) * rr, cy + Math.sin(w) * rr)}`;
    }
    return d;
  }

  // Bogen (für den Pfeil um die Uhr), Winkel in Grad, 0° = rechts.
  function bogen(cx, cy, r, von, bis) {
    const schritte = Math.ceil(Math.abs(bis - von) / 6);
    let d = "";
    for (let i = 0; i <= schritte; i++) {
      const w = (von + (bis - von) * i / schritte) * Math.PI / 180;
      d += `${i ? " L" : "M"}${P(cx + Math.cos(w) * r, cy + Math.sin(w) * r)}`;
    }
    return d;
  }

  // Weiche Kurve durch Punkte (Catmull-Rom als kubische Bézier).
  function glatt(punkte) {
    let d = `M${P(...punkte[0])}`;
    for (let i = 0; i < punkte.length - 1; i++) {
      const p0 = punkte[i - 1] || punkte[i], p1 = punkte[i], p2 = punkte[i + 1], p3 = punkte[i + 2] || p2;
      d += ` C${P(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)} ${P(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)} ${P(...p2)}`;
    }
    return d;
  }

  // Kapsel als geschlossene Kontur, um ihren Mittelpunkt gedreht.
  function kapsel(cx, cy, halb, r, winkel) {
    const pts = [];
    for (let i = 0; i <= 18; i++) { const w = (-90 + 180 * i / 18) * Math.PI / 180; pts.push([halb + Math.cos(w) * r, Math.sin(w) * r]); }
    for (let i = 0; i <= 18; i++) { const w = (90 + 180 * i / 18) * Math.PI / 180; pts.push([-halb + Math.cos(w) * r, Math.sin(w) * r]); }
    pts.push(pts[0]);
    const c = Math.cos(winkel * Math.PI / 180), s = Math.sin(winkel * Math.PI / 180);
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${P(cx + x * c - y * s, cy + x * s + y * c)}`).join(" ");
    const teil = `M${P(cx - r * -s, cy - r * c)} L${P(cx + r * -s, cy + r * c)}`;   // Teilungslinie quer
    return [d, teil];
  }

  // Ein Pfad, der sich zeichnet. Jede Zeit steht am Element selbst (--ab
  // vererbt sich nicht).
  const linie = (d, ab, dauer = 0.9, klasse = "") =>
    `<path class="linie ${klasse}" pathLength="1" d="${d}" style="--ab:${ab}s;--dauer:${dauer}s"/>`;
  // Mehrere Striche eines Zeichens nacheinander, wie man es zeichnen würde.
  const zeichen = (ds, ab, takt = 0.2, dauer = 0.7) => ds.map((d, i) => linie(d, r1(ab + i * takt), dauer)).join("");

  // ---------- Einstellung 1: Treppe ----------
  // Stufenkanten in Bühnen-Pixeln; Boden 860, je Stufe 100 hoch, 380 breit.
  // 100 statt 130: Über dem Dach braucht der Zielsatz Platz, und er soll
  // nicht in den Kopf des Abspielers ragen.
  const BODEN = 860;
  const T = [760, 660, 560, 460];                     // Trittflächen (y)
  const ENDE = 1760;
  const vorzeichnung = strich([[120, BODEN], [180, BODEN], [180, T[0]], [560, T[0]], [560, T[1]], [940, T[1]],
    [940, T[2]], [1320, T[2]], [1320, T[3]], [ENDE, T[3]]], 2, 3);
  const stufe1 = strich([[120, BODEN], [180, BODEN], [180, T[0]], [560, T[0]]], 11);
  const stufe2 = strich([[560, T[0]], [560, T[1]], [940, T[1]]], 12);
  const stufe3 = strich([[940, T[1]], [940, T[2]], [1320, T[2]]], 13);
  const stufe4tritt = strich([[1320, T[3]], [ENDE, T[3]]], 14);
  const stufe4kante = strich([[1320, T[2]], [1320, T[3]]], 15, 2);
  const HX = 1532, FIRST = T[3] - 174;                // Hausmitte, Dachfirst
  const haus = strich([[HX - 76, T[3]], [HX - 76, FIRST + 72], [HX, FIRST], [HX + 76, FIRST + 72], [HX + 76, T[3]]], 21, 3);
  const tuer = strich([[HX - 16, T[3]], [HX - 16, T[3] - 48], [HX + 16, T[3] - 48], [HX + 16, T[3]]], 22, 2);
  // Im Haus ein Zielzeichen (Ring mit Mitte), kein Haken: Der Haken heißt in
  // den anderen Szenen „liegt vor“, und das Zielbild liegt noch nicht vor.
  const ZIEL_Y = FIRST + 96;
  const ziel = [kringel(HX, ZIEL_Y, 13, 24, 370), kringel(HX, ZIEL_Y, 3, 25, 360)];

  // ---------- Einstellung 2: der Weg ----------
  // Ansteigend und geschwungen: nach vorn geht es aufwärts, aber nicht gerade.
  // Grundlinie 650 statt 720: Der Weg liegt in der Bildmitte, nicht im unteren Band.
  const wegY = (x) => 650 - 0.11 * (x - 150) + 30 * Math.sin((x - 150) / 230);
  const HEUTE = 560;
  const wegPunkte = (von, bis) => {
    const pts = [];
    for (let x = von; x < bis; x += 60) pts.push([x, wegY(x) + wert(x) * 1.2]);
    pts.push([bis, wegY(bis)]);
    return pts;
  };
  const wegErreicht = glatt(wegPunkte(150, HEUTE));
  const wegGeplant = glatt(wegPunkte(HEUTE, 1770));
  // Pfeilspitze am Ende des geplanten Wegs: zeigt weiter, ohne ein Ziel zu behaupten.
  const pfeil = (() => {
    const x2 = 1770, y2 = wegY(1770), x1 = 1740, y1 = wegY(1740);
    const n = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / n, uy = (y2 - y1) / n;
    const l = 22, b = 14;
    return strich([[x2 + ux * 8 - ux * l + uy * b, y2 + uy * 8 - uy * l - ux * b], [x2 + ux * 8, y2 + uy * 8],
      [x2 + ux * 8 - ux * l - uy * b, y2 + uy * 8 - uy * l + ux * b]], 31, 1);
  })();

  const M = [330, 860, 1230, 1620];                 // Wegmarken (x)
  const my = M.map(wegY);
  const hy = wegY(HEUTE);

  // Beschriftung über (oben) oder unter (unten) dem Weg, um x zentriert und
  // innerhalb der Seitenränder gehalten.
  const BREITE = 460;
  const links = (x) => Math.round(Math.min(1808 - BREITE, Math.max(112, x - BREITE / 2)));
  const oben = (x, y) => `left:${links(x)}px;bottom:${Math.round(1080 - (y - 34))}px`;
  const unten = (x, y) => `left:${links(x)}px;top:${Math.round(y + 34)}px`;

  const ring = (gestrichelt) =>
    `<svg class="zb-ring${gestrichelt ? " gestrichelt" : ""}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11"/></svg>`;

  // ---------- Einstellung 3: Zielgruppen ----------
  const ZX = [324, 748, 1172, 1596];
  const ZY = 372;
  const z = ZX;
  const polymedikation = [
    kringel(z[0] - 34, ZY - 52, 26, 41),
    glatt([[z[0] - 92, ZY + 70], [z[0] - 84, ZY + 22], [z[0] - 34, ZY + 2], [z[0] + 16, ZY + 22], [z[0] + 24, ZY + 70]]),
    ...kapsel(z[0] + 62, ZY - 46, 18, 13, -35),
    kringel(z[0] + 72, ZY + 18, 15, 42),
    kringel(z[0] + 50, ZY + 62, 10, 43),
  ];
  // Zwei Menschen nebeneinander, der zweite kleiner — ohne Hand dazwischen:
  // Sie schnitt sich mit der Schulter und las sich als Kritzelei.
  const angehoerige = [
    kringel(z[1] - 46, ZY - 58, 26, 51),
    glatt([[z[1] - 104, ZY + 70], [z[1] - 96, ZY + 18], [z[1] - 46, ZY - 4], [z[1] + 4, ZY + 18], [z[1] + 12, ZY + 70]]),
    kringel(z[1] + 66, ZY - 16, 20, 52),
    glatt([[z[1] + 28, ZY + 70], [z[1] + 34, ZY + 38], [z[1] + 66, ZY + 22], [z[1] + 98, ZY + 38], [z[1] + 104, ZY + 70]]),
  ];
  const mobil = [
    strich([[z[2] - 58, ZY - 10], [z[2] + 62, ZY - 10], [z[2] + 62, ZY + 70], [z[2] - 58, ZY + 70], [z[2] - 58, ZY - 10]], 61, 2),
    glatt([[z[2] - 22, ZY - 10], [z[2] - 20, ZY - 38], [z[2] + 24, ZY - 38], [z[2] + 26, ZY - 10]]),
    strich([[z[2] + 2, ZY + 8], [z[2] + 2, ZY + 52]], 62, 2),
    strich([[z[2] - 20, ZY + 30], [z[2] + 24, ZY + 30]], 63, 2),
    strich([[z[2] - 108, ZY + 4], [z[2] - 78, ZY + 4]], 64, 2),
    strich([[z[2] - 120, ZY + 30], [z[2] - 78, ZY + 30]], 65, 2),
    strich([[z[2] - 104, ZY + 56], [z[2] - 78, ZY + 56]], 66, 2),
  ];
  const betreuung = (() => {
    const cx = z[3], cy = ZY + 6;
    const a = (-50 + 250) * Math.PI / 180, ex = cx + Math.cos(a) * 86, ey = cy + Math.sin(a) * 86;
    // Pfeilspitze am Bogenende, tangential: Uhr läuft rund um die Uhr.
    const tx = -Math.sin(a), ty = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
    return [
      kringel(cx, cy, 60, 71),
      strich([[cx, cy - 36], [cx, cy], [cx + 28, cy + 14]], 72, 2),
      bogen(cx, cy, 86, -50, 200),
      strich([[ex - tx * 18 + nx * 12, ey - ty * 18 + ny * 12], [ex, ey], [ex - tx * 18 - nx * 12, ey - ty * 18 - ny * 12]], 73, 1),
    ];
  })();

  // Dosette (Wochendosette, 7 Tage × 4 Einnahmezeiten) für die Zusatzkarte.
  const dosette = (() => {
    const x0 = 8, y0 = 8, b = 26, h = 26, sp = 7, zl = 4;
    const ds = [strich([[x0, y0], [x0 + sp * b, y0], [x0 + sp * b, y0 + zl * h], [x0, y0 + zl * h], [x0, y0]], 81, 1)];
    let innen = "";
    for (let i = 1; i < sp; i++) innen += strich([[x0 + i * b, y0], [x0 + i * b, y0 + zl * h]], 82 + i, 0) + " ";
    for (let j = 1; j < zl; j++) innen += strich([[x0, y0 + j * h], [x0 + sp * b, y0 + j * h]], 90 + j, 0) + " ";
    ds.push(innen.trim());
    return ds;
  })();

  FILM.szene({
    kennung: "zielbild",
    kapitel: "Wo wir hinwollen",
    titel: "Projektskizze und Fahrplan",
    dauer: 57,
    stand: "2026-11-19",
    html: `
  <!-- Einstellung 1 · 0–15,5 s: Treppe -->
  <div class="zb-einstellung aus" style="--aus-ab:15.5s;--aus-dauer:.5s">
    <h1 class="titel zb-titel ein von-unten" style="--ab:.8s">Wo wollen wir hin?</h1>
    <svg class="zb-zeichnung" viewBox="0 0 1920 1080" aria-hidden="true">
      ${linie(vorzeichnung, 6.5, 1.8, "zb-vor")}
      ${linie(stufe4tritt, 2.2, .7)}
      ${linie(haus, 2.5, 1.2)}
      ${linie(tuer, 3.2, .5)}
      ${zeichen(ziel, 3.6, .3, .5)}
      ${linie(stufe1, 8.4, 1.0)}
      ${linie(stufe2, 10.2, .9)}
      ${linie(stufe3, 13.15, .9)}
      ${linie(stufe4kante, 14.5, .6)}
    </svg>
    <!-- Der Zielsatz steht zuerst groß links, solange das Haus allein im Bild
         ist; mit „Der Weg dorthin“ zieht er klein über das Dach. Ein Satz, der
         wandert, statt zwei, die einander ablösen. -->
    <div class="zb-zielsatz" style="--zum-haus:calc(${HX - 112}px - 50%);--hoch:${FIRST - 24 - 104 - 300}px">
      <p class="titel gross ein von-unten" style="--ab:2.3s">Unser Zielbild:<br><span>sichere Medikation</span><br><span>auch zu Hause</span></p>
    </div>
    <p class="zb-stufentext ein von-unten" style="--ab:8.5s;left:200px;bottom:${1080 - T[0] + 16}px">Sortierfehler erkennbar</p>
    <p class="zb-stufentext ein von-unten" style="--ab:10.3s;left:580px;bottom:${1080 - T[1] + 16}px">Angehörige geben das Sortieren ab</p>
    <p class="zb-stufentext ein von-unten" style="--ab:13.25s;left:960px;bottom:${1080 - T[2] + 16}px">weniger Fehlmedikation, weniger Belastung</p>
  </div>

  <!-- Einstellung 2 · 16–43,6 s: der Weg -->
  <div class="zb-einstellung aus" style="--aus-ab:43.6s;--aus-dauer:.4s">
    <h1 class="titel zb-titel ein von-unten" style="--ab:16s">Der Fahrplan</h1>
    <div class="zb-stempel">
      <svg class="zb-zeichnung zb-rahmen" viewBox="0 0 600 96" aria-hidden="true">
        ${linie(strich([[10, 12], [588, 8], [590, 86], [12, 90], [10, 6]], 101, 2), 20.0, .9)}
      </svg>
      <p class="ein" style="--ab:20.2s">geplant — keine Zusagen</p>
    </div>
    <svg class="zb-zeichnung" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>
        <!-- Ein gestrichelter Strich kann sich nicht selbst zeichnen (die Striche
             belegen schon stroke-dasharray). Darum deckt eine Maske ihn auf,
             die sich ihrerseits zeichnet. -->
        <mask id="zielbild-plan-maske" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
          <path class="linie zb-maskenstrich" pathLength="1" d="${wegGeplant}" style="--ab:18s;--dauer:2s;--kurve:cubic-bezier(.45,.1,.4,1)"/>
        </mask>
      </defs>
      ${linie(wegErreicht, 16.1, 1.4)}
      <path class="zb-geplant" d="${wegGeplant}" mask="url(#zielbild-plan-maske)"/>
      ${linie(pfeil, 40.3, .6, "zb-pfeilspitze")}
      <circle class="zb-punkt erreicht ein" cx="${M[0]}" cy="${r1(my[0])}" r="14" style="--ab:16.7s"/>
      ${linie(strich([[HEUTE, hy - 44], [HEUTE, hy + 30]], 111, 1), 17.6, .5, "zb-heute")}
      <circle class="zb-punkt geplant ein" cx="${M[1]}" cy="${r1(my[1])}" r="16" style="--ab:22s"/>
      <circle class="zb-punkt geplant ein" cx="${M[2]}" cy="${r1(my[2])}" r="16" style="--ab:27.5s"/>
      <circle class="zb-punkt geplant ein" cx="${M[3]}" cy="${r1(my[3])}" r="16" style="--ab:37.9s"/>
    </svg>

    <div class="zb-marke zb-zurueck" style="${oben(M[0], my[0])};--zurueck-ab:22s">
      <p class="zb-jahr erreicht ein" style="--ab:16.8s">2026</p>
      <p class="zb-was ein" style="--ab:16.9s">Laboraufbau, Patentanmeldung</p>
    </div>
    <!-- Nur „heute“: Das Datum steht oben rechts. Zwei Daten im Bild lesen
         sich als Widerspruch, und ein Datum hier wäre ab morgen falsch. -->
    <p class="etikett zb-heutetext ein" style="${unten(HEUTE, hy)};--ab:17.7s">heute</p>
    <div class="zb-marke zb-zurueck" style="${oben(M[1], my[1])};--zurueck-ab:27.5s">
      <p class="zb-jahr ein" style="--ab:22s">bis 03/2027</p>
      <p class="zb-was ein" style="--ab:22.4s">Prototyp, 3. Designgeneration</p>
      <p class="etikett zb-geplant-text ein" style="--ab:25.6s">geplant</p>
    </div>
    <div class="zb-marke zb-zurueck" style="${unten(M[2], my[2])};--zurueck-ab:37.9s">
      <p class="zb-jahr ein" style="--ab:27.5s">2027 · Piloten</p>
      <p class="zb-was ein" style="--ab:28.8s">betreutes Wohnen · mobile Pflege</p>
      <p class="etikett zb-geplant-text ein" style="--ab:29.4s">geplant</p>
      <p class="zb-was zb-piloten ein" style="--ab:31.9s">${ring(false)}1 in Vorbereitung</p>
      <p class="zb-was zb-piloten ein" style="--ab:33.6s">${ring(true)}${ring(true)}2 vorbehaltlich Förderzusage</p>
    </div>
    <div class="zb-marke" style="${oben(M[3], my[3])}">
      <p class="zb-jahr ein" style="--ab:37.9s">frühestens Mitte 2028</p>
      <p class="zb-was ein" style="--ab:38.7s">Zulassung als Medizinprodukt</p>
      <p class="etikett zb-geplant-text ein" style="--ab:39.3s">geplant</p>
    </div>
  </div>

  <!-- Einstellung 3 · 44–56 s: für wen -->
  <div class="zb-einstellung">
    <h1 class="titel zb-titel ein von-unten" style="--ab:44s">Für wen wir das bauen</h1>
    <div class="zb-zurueck" style="--zurueck-ab:52s">
      <svg class="zb-zeichnung" viewBox="0 0 1920 1080" aria-hidden="true">
        ${zeichen(polymedikation, 45.4, .16)}
        ${zeichen(angehoerige, 47.4, .16)}
        ${zeichen(mobil, 48.5, .12, .5)}
        ${zeichen(betreuung, 49.8, .2)}
      </svg>
      <p class="zb-gruppe ein" style="--ab:45.6s;left:${ZX[0] - 200}px">Menschen mit Polymedikation</p>
      <p class="zb-gruppe ein" style="--ab:47.6s;left:${ZX[1] - 200}px">pflegende Angehörige</p>
      <p class="zb-gruppe ein" style="--ab:48.7s;left:${ZX[2] - 200}px">mobile Pflege</p>
      <p class="zb-gruppe ein" style="--ab:50s;left:${ZX[3] - 200}px">24-Stunden-Betreuung</p>
    </div>
    <div class="karte mint zb-zusatz ein von-unten" style="--ab:52s">
      <svg class="zb-zeichnung zb-dosette" viewBox="0 0 200 120" aria-hidden="true">
        ${zeichen(dosette, 52.5, .5, .9)}
      </svg>
      <div>
        <p class="zb-zusatz-titel">Dosetten-Modul für Pflegeheime</p>
        <p class="etikett ein" style="--ab:53.2s">in Entwicklung</p>
      </div>
    </div>
  </div>`,
    sprechtext: [
      { ab: 0.8, bis: 5.59, text: "Wo wollen wir hin? Unser Zielbild: sichere Medikation auch zu Hause." },
      { ab: 6.2, bis: 16.07, text: "Der Weg dorthin, Stufe für Stufe: Sortierfehler werden erkennbar. Angehörige geben das Sortieren ab. Weniger Fehlmedikation, weniger Belastung." },
      { ab: 16.12, bis: 21.75, text: "Und so sieht der Fahrplan aus – alles Geplante bleibt geplant, zugesagt ist nichts." },
      { ab: 21.8, bis: 27.65, text: "Bis März 2027 soll der Prototyp der dritten Designgeneration stehen." },
      { ab: 27.7, bis: 37.85, text: "2027 folgen Piloten im betreuten Wohnen und in der mobilen Pflege. Einer ist in Vorbereitung, zwei weitere hängen an einer Förderzusage." },
      { ab: 37.9, bis: 43.8, text: "Die Zulassung als Medizinprodukt ist frühestens Mitte 2028 möglich." },
      { ab: 43.85, bis: 52.25, text: "Für wen wir das bauen: Menschen mit vielen Medikamenten, ihre Angehörigen, die mobile Pflege und die 24-Stunden-Betreuung." },
      { ab: 52.3, bis: 55.97, text: "Für Pflegeheime entwickeln wir ein eigenes Dosetten-Modul." },
    ],
  });
})();
