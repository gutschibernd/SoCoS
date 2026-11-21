// Szene 04 · produkt — „Der AMS in fünf Schritten“ (58 s, Stand 2026-11-19)
//
// Aufbau: 0–15 s das Zielbild groß (Render, langsam heran), 15–47,5 s rückt
// es nach links unten und oben läuft ein Pfad mit fünf Stationen. Die aktive
// Station steht groß rechts daneben, erledigte bleiben im Pfad als gefüllte
// Punkte stehen. Ab 48 s die zwei Grenzen in Koralle.
//
// Das Render ist so beschnitten, dass das Smartphone mit der App nicht im
// Bild ist: Eine App gehört nicht zum aktuellen Vorhaben, und die App im
// Original zeigt eine Flüssigkeitsmenge — der AMS gibt nur feste Arzneiformen
// aus. Das Etikett „Zielbild (Designstudie)“ steht, solange das Bild steht.
//
// Bilder retuschiert (2026-11-21): Im Render stand auf dem Gerätebildschirm
// „Device Ready / Tap to Dispense“; die Fläche ist neu gefüllt, „Bereit“
// steht in der Neigung des Bildschirms. Im Bildschirmentwurf sind die
// Wirkstoffnamen übermalt und die leere Unterkante abgeschnitten.
(function () {
  "use strict";

  const s = (x) => `${Math.round(x * 100) / 100}s`;
  const rr = (x, y, b, h, r) =>
    `M${x + r} ${y}H${x + b - r}A${r} ${r} 0 0 1 ${x + b} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 1 ${x + b - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  const kreis = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  // Ein Strich, der sich zeichnet
  const L = (d, ab, dauer = 0.8, art = "") =>
    `<path class="pd-strich ${art} linie" pathLength="1" style="--ab:${s(ab)};--dauer:${s(dauer)}" d="${d}"/>`;

  // Startzeit jeder Station — an den Wörtern „Befüllen“, „Sortieren“,
  // „Erinnern“, „Ein Knopfdruck“, „Dokumentieren“ im Sprechtext.
  const AB = [16.5, 25.0, 32.0, 36.3, 40.5];
  const ENDE = 47.6;
  const NAMEN = ["Befüllen", "Sortieren", "Erinnern", "Ausgeben", "Dokumentieren"];

  // Tablettenformen um (0|0)
  const TAB = {
    rund: `<circle class="pd-tab weiss" r="14"/>`,
    klein: `<circle class="pd-tab petrol" r="11"/>`,
    kapsel: `<path class="pd-tab hell" d="${rr(-22, -10, 44, 20, 10)}"/><path class="pd-strich" d="M0 -10V10"/>`,
    oval: `<ellipse class="pd-tab mint" rx="18" ry="12"/>`,
  };

  // ---------- Pfad mit fünf Stationen ----------
  function pfad() {
    const X = [110, 479, 848, 1217, 1586], Y = 44;
    let grund = "", fortschritt = "", punkte = "";
    for (let i = 0; i < 5; i++) {
      if (i < 4) {
        const d = `M${X[i] + 40} ${Y}H${X[i + 1] - 40}`;
        grund += L(d, 15.4 + i * 0.22, 0.5, "zart");
        fortschritt += L(d, AB[i + 1] - 0.35, 0.5, "petrol");
      }
      const aus = i < 4 ? AB[i + 1] : ENDE;
      punkte += `
        <g class="ein" style="--ab:${s(15.5 + i * 0.2)}">
          <circle class="pd-punkt" cx="${X[i]}" cy="${Y}" r="30"/>
          <text class="pd-nr" x="${X[i]}" y="${Y + 9}" text-anchor="middle">${i + 1}</text>
        </g>
        <g class="ein aus" style="--ab:${s(AB[i] - 0.4)};--aus-ab:${s(aus - 0.4)}">
          <circle class="pd-hof" cx="${X[i]}" cy="${Y}" r="42"/>
        </g>
        <g class="ein" style="--ab:${s(AB[i] - 0.3)};--dauer:.4s">
          <circle class="pd-punkt aktiv" cx="${X[i]}" cy="${Y}" r="30"/>
          <text class="pd-nr hell" x="${X[i]}" y="${Y + 9}" text-anchor="middle">${i + 1}</text>
        </g>
        <text class="pd-name ein aus" style="--ab:${s(15.6 + i * 0.2)};--aus-ab:${s(AB[i] - 0.3)}" x="${X[i]}" y="${Y + 82}" text-anchor="middle">${NAMEN[i]}</text>
        <text class="pd-name an ein" style="--ab:${s(AB[i] - 0.3)}" x="${X[i]}" y="${Y + 82}" text-anchor="middle">${NAMEN[i]}</text>`;
    }
    return `<svg class="pd-pfad-svg" viewBox="0 0 1696 150" width="1696" height="150" aria-hidden="true">${grund}${fortschritt}${punkte}</svg>`;
  }

  // ---------- Zeichen je Station (440 × 440) ----------

  // 1 · Befüllen: Packung mit Data-Matrix-Code, Scanstrich, Auffüllschacht
  function zeichenBefuellen() {
    const a = AB[0];
    // 8 × 8 Module: links und unten durchgehend, oben und rechts im Takt,
    // innen ein festes Muster. Kein Zufall: dieselbe Stelle, dasselbe Bild.
    const innen = ["", "0110100", "1001011", "0111001", "1010110", "0100101", "1101010"];
    let module = "";
    const m = 10, x0 = 72, y0 = 196;
    for (let z = 0; z < 8; z++) for (let sp = 0; sp < 8; sp++) {
      let an;
      if (sp === 0 || z === 7) an = true;
      else if (z === 0) an = sp % 2 === 0;
      else if (sp === 7) an = z % 2 === 1;
      else an = innen[z][sp - 1] === "1";
      if (an) module += `<rect x="${x0 + sp * m}" y="${y0 + z * m}" width="${m}" height="${m}"/>`;
    }
    const einwurf = [["rund", 0, 19.9], ["kapsel", -6, 20.3], ["rund", 4, 20.7]]
      .map(([f, dx, ab]) => `<g transform="translate(${350 + dx} 120)"><g class="pd-einwurf" style="--ab:${s(ab)}">${TAB[f]}</g></g>`).join("");
    return `
      ${L("M40 150L80 110H250L210 150", a + 0.2, 0.6)}
      ${L("M210 150L250 110V330L210 370", a + 0.4, 0.6)}
      ${L(rr(40, 150, 170, 220, 10), a + 0.1, 0.9)}
      <g class="pd-code ein" style="--ab:${s(a + 1.6)}">${module}</g>
      <g class="ein aus" style="--ab:${s(a + 1.9)};--aus-ab:${s(a + 4.4)}">
        <path class="pd-strich petrol pd-scan" d="M58 198H166"/>
      </g>
      ${L("M276 210H424L372 290V370M328 370V290L276 210", a + 0.5, 1)}
      ${einwurf}`;
  }

  // 2 · Sortieren: Magazin von oben mit 18 Fächern (Stand laut Dossier 1 C/E,
  // wie in `hardware`), Sauggreifer mit einem einzigen Saugnapf holt Tablette
  // für Tablette und legt sie in den Puffer. Ein Fach = eine Tablette: Bei
  // 20° Teilung ist ein Fach außen nur rund 38 px breit, zwei nebeneinander
  // passten nicht mehr. Längliche Formen liegen deshalb radial im Fach.
  function zeichenSortieren() {
    const a = AB[1];
    const cx = 200, cy = 250, R = 150, RT = 108;
    let speichen = "", tabletten = "";
    // Fach 12 und 11 werden geholt — runde Formen, damit die Tablette im
    // Greifer dieselbe Lage hat wie im Fach.
    const formen = ["rund", "kapsel", "oval", "klein", "kapsel", "rund", "oval", "kapsel", "klein",
      "oval", "kapsel", "rund", "klein", "oval", "rund", "kapsel", "klein", "oval"];
    for (let k = 0; k < 18; k++) {
      const w = (k * 20) * Math.PI / 180;
      speichen += `M${(cx + 44 * Math.cos(w)).toFixed(1)} ${(cy + 44 * Math.sin(w)).toFixed(1)}L${(cx + R * Math.cos(w)).toFixed(1)} ${(cy + R * Math.sin(w)).toFixed(1)}`;
      // Fachmitte bei k·20° + 10°: Fach 13 steht dann genau oben (270°).
      const gm = k * 20 + 10, m = gm * Math.PI / 180;
      const x = cx + RT * Math.cos(m), y = cy + RT * Math.sin(m);
      // Die zwei Tabletten, die gleich geholt werden, tauschen im Moment des
      // Greifens gegen ein ruhendes Gegenstück.
      const weg = k === 12 ? 26.45 : k === 11 ? 28.85 : 0;
      const tab = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${gm})">${TAB[formen[k]]}</g>`;
      tabletten += weg ? `<g class="aus" style="--aus-ab:${s(weg)};--aus-dauer:.05s">${tab}</g>` : tab;
    }
    return `
      <g class="pd-dreh">
        ${L(kreis(cx, cy, R), a + 0.1, 1)}
        ${L(kreis(cx, cy, 44), a + 0.3, 0.6)}
        ${L(speichen, a + 0.4, 0.8, "zart-dunkel")}
        <g class="ein" style="--ab:${s(a + 0.5)}">${tabletten}</g>
      </g>
      ${L("M340 318V404H424V318", a + 0.6, 0.7)}
      <text class="pd-klein ein" style="--ab:${s(a + 4.6)}" x="382" y="436" text-anchor="middle">Dosis</text>
      <g transform="translate(${cx} ${cy - RT})">
        <g class="ein aus" style="--ab:26.45s;--dauer:.05s;--aus-ab:${s(ENDE)}"><g class="pd-ueber1">${TAB.klein}</g></g>
        <g class="ein aus" style="--ab:28.85s;--dauer:.05s;--aus-ab:${s(ENDE)}"><g class="pd-ueber2">${TAB.rund}</g></g>
      </g>
      <g class="ein" style="--ab:${s(a + 0.7)}">
        <g class="pd-greifer1"><g class="pd-greifer2">
          <path class="pd-strich" d="M${cx} 24V112"/>
          <path class="pd-strich petrol" d="M${cx - 12} 112H${cx + 12}L${cx + 17} 124H${cx - 17}Z"/>
        </g></g>
      </g>`;
  }

  // 3 · Erinnern: Ampel, Ton, Uhr
  function zeichenErinnern() {
    const a = AB[2];
    return `
      ${L(rr(70, 40, 120, 330, 28), a + 0.1, 1)}
      ${L(kreis(130, 105, 34), a + 0.3, 0.5)}
      ${L(kreis(130, 205, 34), a + 0.4, 0.5)}
      ${L(kreis(130, 305, 34), a + 0.5, 0.5)}
      ${L("M130 370V418M92 418H168", a + 0.4, 0.5)}
      <g class="ein" style="--ab:${s(a + 1.3)}">
        <circle class="pd-hof" cx="130" cy="205" r="46"/>
        <circle class="pd-licht" cx="130" cy="205" r="34"/>
      </g>
      <g class="ein" style="--ab:${s(a + 1.5)}"><g class="pd-klang">
        <path class="pd-strich petrol" d="M222 175a42 42 0 0 1 0 60"/>
        <path class="pd-strich petrol" d="M246 150a76 76 0 0 1 0 110"/>
        <path class="pd-strich petrol" d="M270 125a110 110 0 0 1 0 160"/>
      </g></g>
      ${L(kreis(352, 352, 56), a + 1.8, 0.7)}
      ${L("M352 352V314M352 352L380 368", a + 2.3, 0.5)}`;
  }

  // 4 · Ausgeben: das Gerät von vorn wie im Zielbild — Bildschirm, Knopf,
  // darunter die Nische mit der Ausgabeöffnung. Ein Finger drückt den Knopf,
  // drei Tabletten fallen aus der Öffnung in den eigenen Becher. Lose Teile
  // ohne Gehäuse las niemand als Vorgang (Abnahme A, produkt 4).
  function zeichenAusgeben() {
    const a = AB[3];
    // Fallen 120 px tief: von der Öffnung (y ≈ 262) bis in den Becher
    const fallen = [["rund", 204, 382, 37.35], ["kapsel", 236, 384, 37.6], ["klein", 218, 358, 37.85]]
      .map(([f, x, y, ab]) => `<g transform="translate(${x} ${y})"><g class="pd-faellt" style="--ab:${s(ab)}">${TAB[f]}</g></g>`).join("");
    return `
      ${L(rr(60, 16, 320, 408, 28), a + 0.1, 0.6)}
      ${L(rr(104, 46, 232, 96, 10), a + 0.25, 0.5, "zart-dunkel")}
      ${L(rr(110, 244, 220, 156, 20), a + 0.3, 0.6)}
      <g class="ein" style="--ab:${s(a + 0.7)}"><path class="pd-oeffnung" d="${rr(186, 244, 68, 14, 4)}"/></g>
      ${L("M162 322L173 400H267L278 322M154 322H286", a + 0.45, 0.5)}
      ${L(kreis(220, 192, 30), a + 0.15, 0.4)}
      <g class="ein" style="--ab:${s(a + 0.35)}"><g class="pd-druck">
        <circle class="pd-knopf" cx="220" cy="192" r="19"/>
      </g></g>
      <g class="ein aus" style="--ab:${s(a + 0.85)};--dauer:.15s;--aus-ab:${s(a + 1.15)};--aus-dauer:.3s">
        <circle class="pd-hof-ring" cx="220" cy="192" r="44"/>
      </g>
      <!-- Finger nur für den Druck da, danach weg: Er reichte sonst in die
           Textspalte und läge auf dem Gehäuse wie ein Stab. -->
      <g class="ein aus" style="--ab:${s(a + 0.2)};--dauer:.3s;--aus-ab:${s(a + 1.5)};--aus-dauer:.4s"><g class="pd-finger">
        <g transform="translate(252 192)">
          <!-- hinten offen: ein geschlossenes Ende sähe aus wie ein Stab -->
          <path class="pd-haut" d="M21 -21H160V21H21A21 21 0 0 1 21 -21Z"/>
          <path class="pd-strich" d="M160 -21H21A21 21 0 0 0 21 21H160"/>
          <path class="pd-strich zart-dunkel" d="${rr(10, -21, 30, 15, 6)}"/>
        </g>
      </g></g>
      ${fallen}`;
  }

  // 5 · Dokumentieren: Liste mit Haken; die ausgebliebene Entnahme wird gemeldet.
  // Glocke statt Briefumschlag: Der Kanal der Benachrichtigung ist offen
  // (Dossier 1 J), ein Umschlag legte Brief oder E-Mail fest.
  function zeichenDokumentieren() {
    const a = AB[4];
    const zeilen = [["08:00", 120], ["12:00", 190], ["18:00", 260]];
    let liste = "";
    zeilen.forEach(([zeit, y], i) => {
      liste += `<text class="pd-klein dunkel ein" style="--ab:${s(a + 0.5 + i * 0.25)}" x="58" y="${y + 8}">${zeit}</text>`;
      liste += L(`M150 ${y}H196`, a + 0.6 + i * 0.25, 0.3, "zart-dunkel");
      liste += L(`M226 ${y}L240 ${y + 14}L266 ${y - 14}`, a + 0.9 + i * 0.45, 0.4, "petrol");
    });
    return `
      ${L(rr(30, 40, 270, 370, 16), a + 0.1, 1)}
      ${L(rr(115, 24, 100, 34, 10), a + 0.3, 0.5)}
      ${liste}
      <text class="pd-klein dunkel ein" style="--ab:43.8s" x="58" y="338">20:00</text>
      ${L("M150 330H196", 43.85, 0.3, "zart-dunkel")}
      <g class="ein" style="--ab:43.95s"><circle class="pd-offen" cx="246" cy="330" r="16"/></g>
      <g class="ein" style="--ab:44.4s"><path class="pd-strich pd-gestrichelt" d="M272 330H326"/></g>
      ${L("M354 352C354 322 362 300 386 298C410 300 418 322 418 352Z", 44.5, 0.7)}
      ${L("M344 352H428M386 298V288", 44.7, 0.4)}
      ${L("M376 362A10 10 0 0 0 396 362", 44.9, 0.3)}
      <g class="ein" style="--ab:45.1s"><g class="pd-klang2">
        <path class="pd-strich petrol" d="M430 300a24 24 0 0 1 8 22"/>
        <path class="pd-strich petrol" d="M342 300a24 24 0 0 0 -8 22"/>
      </g></g>`;
  }

  function station(i, zeichen, oben, unten) {
    const aus = i < 4 ? AB[i + 1] - 0.25 : ENDE;
    return `
      <div class="pd-station ein aus" style="--ab:${s(AB[i] + 0.05)};--dauer:.5s;--aus-ab:${s(aus)};--aus-dauer:.3s">
        <svg class="pd-zeichen" viewBox="0 0 440 440" width="440" height="440" aria-hidden="true">${zeichen}</svg>
        <div class="pd-text">
          <p class="etikett">Schritt ${i + 1} von 5</p>
          <h2 class="titel">${NAMEN[i]}</h2>
          ${oben}
        </div>
      </div>`;
  }

  // ---------- Zeichen der Schlusskarten ----------
  const becherZeichen = `
    <svg viewBox="0 0 160 160" width="160" height="160" aria-hidden="true">
      ${L("M36 56L48 146H112L124 56", 49.1, 0.7)}
      ${L("M26 56H134", 49.4, 0.4)}
      <g class="ein" style="--ab:49.7s">
        <g transform="translate(66 128)">${TAB.rund}</g><g transform="translate(94 130)">${TAB.klein}</g>
      </g>
      ${L("M58 26L74 40L104 10", 50.0, 0.5, "petrol")}
    </svg>`;
  const pflegeZeichen = `
    <svg viewBox="0 0 160 160" width="160" height="160" aria-hidden="true">
      ${L(kreis(58, 46, 22), 53.0, 0.6)}
      ${L("M18 146C18 106 36 86 58 86C80 86 98 106 98 146", 53.2, 0.8)}
      ${L(rr(110, 96, 40, 50, 8), 53.6, 0.6, "petrol")}
      ${L("M120 112H140", 53.9, 0.3, "petrol")}
    </svg>`;

  FILM.szene({
    kennung: "produkt",
    kapitel: "Das Produkt heute",
    titel: "Der AMS in fünf Schritten",
    dauer: 58,
    stand: "2026-11-19",
    html: `
    <div class="inhalt pd-flaeche">

      <!-- Zielbild: groß rechts, ab 15 s klein links unten -->
      <div class="pd-render">
        <figure class="pd-karte ein aus" style="--ab:.4s;--dauer:.9s;--aus-ab:${s(ENDE)}">
          <img src="film/bilder/produkt-render.jpg" alt="">
          <figcaption class="etikett pd-bildstufe">Zielbild (Designstudie)</figcaption>
          <svg class="pd-bildstufe-rahmen ein aus" style="--ab:8.6s;--dauer:.1s;--aus-ab:14.6s" viewBox="0 0 442 72" width="442" height="72" aria-hidden="true">
            ${L(rr(2, 2, 438, 68, 14), 8.6, 0.9, "petrol")}
          </svg>
        </figure>
      </div>

      <!-- 0,8–8,3 s -->
      <div class="pd-links aus" style="--aus-ab:8.3s">
        <p class="etikett ein" style="--ab:.9s">Unser Produkt</p>
        <h1 class="titel ein von-unten" style="--ab:1.1s;--dauer:.8s">Automatisierter<br>Arzneimittelspender</h1>
        <p class="pd-ams ein von-unten" style="--ab:3.6s;--dauer:.7s">AMS</p>
        <div class="pd-groesse">
          <svg viewBox="0 0 100 110" width="100" height="110" aria-hidden="true">
            ${L(rr(12, 8, 76, 96, 12), 5.0, 0.8)}
            ${L(rr(26, 22, 48, 18, 5), 5.4, 0.4)}
            ${L("M34 56H66M40 56V66M60 56V66", 5.6, 0.4)}
            ${L("M40 80L43 96H57L60 80Z", 5.8, 0.4)}
          </svg>
          <p class="fliesstext ein" style="--ab:5.0s">etwa so groß wie ein Kaffeevollautomat</p>
        </div>
      </div>

      <!-- 8,5–14,6 s -->
      <div class="pd-links aus" style="--aus-ab:14.6s">
        <p class="etikett ein" style="--ab:8.6s">Was du hier siehst</p>
        <h2 class="titel pd-gross ein von-unten" style="--ab:8.7s;--dauer:.8s">Ein Zielbild.</h2>
        <p class="pd-zeile ein von-unten" style="--ab:11.6s">Noch kein fertiges Gerät.</p>
      </div>

      <!-- 15–47,6 s: Pfad und aktive Station -->
      <div class="pd-pfad aus" style="--aus-ab:${s(ENDE)}">${pfad()}</div>

      ${station(0, zeichenBefuellen(), `
          <p class="untertitel pd-dunkel ein" style="--ab:17.4s">Pflegeberechtigte Person scannt und befüllt</p>
          <p class="pd-merk ein von-unten" style="--ab:21.7s">höchstens alle 14 Tage</p>`)}
      ${station(1, zeichenSortieren(), `
          <p class="untertitel pd-dunkel ein" style="--ab:25.8s">Tablette für Tablette aus dem Magazin</p>
          <p class="pd-merk ein von-unten" style="--ab:29.5s">die Dosis wird vorbereitet</p>`)}
      ${station(2, zeichenErinnern(), `
          <p class="untertitel pd-dunkel ein" style="--ab:33.3s">Ampel und Ton melden die Zeit</p>
          <figure class="pd-bildschirm ein von-unten" style="--ab:33.8s;--dauer:.7s">
            <img src="film/bilder/produkt-bildschirm.jpg" alt="">
            <figcaption class="etikett">Bildschirmentwurf</figcaption>
          </figure>`)}
      ${station(3, zeichenAusgeben(), `
          <p class="untertitel pd-dunkel ein" style="--ab:36.6s">Ein Knopfdruck – Tabletten im eigenen Becher</p>`)}
      ${station(4, zeichenDokumentieren(), `
          <p class="untertitel pd-dunkel ein" style="--ab:41.2s">Jede Entnahme wird festgehalten</p>
          <p class="pd-merk ein von-unten" style="--ab:43.9s">Ausgeblieben? Nachricht an Angehörige oder Pflege</p>`)}

      <!-- 48–58 s: die Grenzen -->
      <div class="pd-grenzen">
        <p class="etikett ein" style="--ab:48.1s">Wichtig für dich</p>
        <div class="pd-karten">
          <div class="pd-grenze ein von-unten" style="--ab:48.8s;--dauer:.7s">
            ${becherZeichen}
            <p class="pd-grenze-titel">Entnahme <span class="pd-ungleich">≠</span> Schlucken</p>
            <p class="fliesstext">Wir dokumentieren die Entnahme, nicht das Schlucken.</p>
          </div>
          <div class="pd-grenze ein von-unten" style="--ab:52.8s;--dauer:.7s">
            ${pflegeZeichen}
            <p class="pd-grenze-titel">Unterstützung, kein Ersatz für Pflege</p>
            <p class="fliesstext">Der AMS unterstützt die Pflege – er ersetzt sie nicht.</p>
          </div>
        </div>
        <p class="pd-nur ein" style="--ab:54.8s">Nur feste Arzneiformen: Tabletten, Dragees, Kapseln.</p>
      </div>
    </div>`,
    sprechtext: [
      { ab: 0.5, bis: 8.75, text: "Unser Produkt ist der automatisierte Arzneimittelspender, kurz AMS. Er ist etwa so groß wie ein Kaffeevollautomat." },
      { ab: 8.8, bis: 14.49, text: "Was du hier siehst, ist ein Zielbild – eine Designstudie, noch kein fertiges Gerät." },
      { ab: 15.0, bis: 24.02, text: "So ist der Ablauf gedacht. Befüllen: Eine pflegeberechtigte Person scannt die Packung und wirft die Tabletten ein – höchstens alle vierzehn Tage." },
      { ab: 25.0, bis: 30.69, text: "Sortieren: Das Gerät nimmt Tablette für Tablette aus dem Magazin und bereitet die Dosis vor." },
      { ab: 32.0, bis: 39.51, text: "Erinnern und Ausgeben: Ampel und Ton melden die Einnahmezeit. Ein Knopfdruck, und die Tabletten liegen im eigenen Becher." },
      { ab: 40.2, bis: 47.79, text: "Dokumentieren: Jede Entnahme wird festgehalten. Bleibt sie aus, werden Angehörige oder Pflege benachrichtigt." },
      { ab: 48.0, bis: 56.26, text: "Wichtig für dich: Wir dokumentieren die Entnahme, nicht das Schlucken. Und der AMS unterstützt die Pflege – er ersetzt sie nicht." },
    ],
  });
})();
