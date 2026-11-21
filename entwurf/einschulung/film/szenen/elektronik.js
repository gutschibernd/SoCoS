// Szene 07 · elektronik — „Von der Klemme zur Platine“ (61 s).
// Vier Einstellungen: Vorher (0–16 s) · Nachher, Systemgrafik (16,5–46,5 s)
// · Fahrplan (47–53,5 s) · kein 230 V im Gerät (54–61 s).
//
// Die ganze Grafik ist EIN SVG über der vollen Bühne (viewBox = Bühnenpixel).
// Darum lassen sich Sicherheitszonen und Abstände direkt an den Zahlen
// ablesen: y < 110 und y > 930 sind tabu, Inhalt zwischen 150 und 890.
// Die Zahlen stehen bewusst ausgeschrieben statt errechnet — wer eine Zeile
// verschiebt, sieht im Standbild sofort, was er getroffen hat.
(function () {
  "use strict";

  // Abgerundetes Rechteck als Pfad, damit .linie es zeichnen kann
  // (pathLength wirkt auf <path> in jedem Browser, auf <rect> nicht überall).
  const rr = (x, y, w, h, r) =>
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  const kreis = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

  // Ein Strich, der sich zeichnet.
  const zug = (d, ab, dauer, art = "") =>
    `<path class="el-strich ${art} linie" pathLength="1" style="--ab:${ab}s;--dauer:${dauer}s" d="${d}"/>`;

  // Text, der einblendet. Anker „middle“ für zentrierte Beschriftungen.
  const text = (x, y, art, ab, inhalt, anker = "start") =>
    `<text class="${art} ein" x="${x}" y="${y}" text-anchor="${anker}" style="--ab:${ab}s">${inhalt}</text>`;

  // Hervorhebung eines Blocks: Mint-Fläche mit Petrol-Kante, ein und wieder aus.
  const hell = (d, ab, aus) =>
    `<path class="el-hell ein${aus ? " aus" : ""}" style="--ab:${ab}s${aus ? `;--aus-ab:${aus}s` : ""}" d="${d}"/>`;

  // Datenleitung: gestrichelt. Ein gestrichelter Strich kann sich nicht selbst
  // zeichnen (stroke-dasharray ist schon vom Muster belegt) — darum deckt eine
  // Maske ihn auf, deren eigener Strich sich zeichnet. maskUnits auf die Bühne,
  // weil eine waagrechte Linie eine Hüllbox der Höhe 0 hat und die Maske sonst
  // nichts durchließe.
  const masken = [];
  const daten = (d, ab, dauer) => {
    const id = `elektronik-maske-${masken.length + 1}`;
    masken.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">` +
      `<path class="el-maske linie" pathLength="1" style="--ab:${ab}s;--dauer:${dauer}s" d="${d}"/></mask>`);
    return `<path class="el-daten" mask="url(#${id})" d="${d}"/>`;
  };

  // Laufender Punkt: ein Strich der Länge ≈ 0 mit runden Enden ist ein Punkt;
  // stroke-dashoffset schiebt ihn den Pfad entlang. Die Gruppe mit .ein hält
  // ihn bis zu seinem Start verborgen (rückwärts gefüllt stünde er sonst schon
  // vorher am Anfang der Leitung). wdh = Anzahl Durchläufe, damit ein Punkt
  // nur läuft, solange über seine Leitung gesprochen wird.
  const punkt = (d, art, ab, takt, wdh = "infinite") =>
    `<g class="ein" style="--ab:${ab}s;--dauer:.2s"><path class="el-punkt el-punkt-${art}" pathLength="1" ` +
    `style="--ab:${ab}s;--takt:${takt}s;--wdh:${wdh}" d="${d}"/></g>`;

  // ---------------------------------------------------------------------
  // Einstellung 1 · Vorher: Pi, Schraubklemmen, Einzeladern (0–16 s)
  // ---------------------------------------------------------------------
  // Stiftleiste des Pi: 10 Stifte je Reihe statt 20 — die echte Teilung wäre
  // bei dieser Größe nur ein grauer Balken.
  const stiftX = (k) => 222 + 28 * k;
  const stifte = Array.from({ length: 10 }, (_, k) => `M${stiftX(k)} 540h0M${stiftX(k)} 556h0`).join("");
  const klemmeY = (i) => 384 + 48 * i;
  const klemmenTrenner = Array.from({ length: 9 }, (_, i) => `M960 ${408 + 48 * i}H1060`).join("");
  const klemmenSchrauben = Array.from({ length: 10 }, (_, i) =>
    `${kreis(1010, klemmeY(i), 13)}M1003 ${klemmeY(i) + 7}L1017 ${klemmeY(i) - 7}`).join("");

  // Adern vom Pi zu den Klemmen. Bewusst durcheinander zugeordnet
  // (Stift k → Klemme), aber jede Kurve von Hand gesetzt: Es soll wirr
  // wirken, nicht zufällig aussehen — und jede Stelle bleibt reproduzierbar.
  // Stift 3 → Klemme 9 und Stift 6 → Klemme 8 kreuzen sich knapp vor der
  // Leiste: Diese zwei werden bei „Adern vertauscht“ korallrot nachgezogen.
  const adernPi = [
    `M${stiftX(0)} 540C${stiftX(0)} 380 760 420 960 ${klemmeY(3)}`,
    `M${stiftX(1)} 540C${stiftX(1)} 350 820 560 960 ${klemmeY(7)}`,
    `M${stiftX(2)} 540C${stiftX(2)} 400 700 330 960 ${klemmeY(0)}`,
    `M${stiftX(3)} 540C${stiftX(3)} 250 920 640 960 ${klemmeY(9)}`,
    `M${stiftX(4)} 540C${stiftX(4)} 240 900 720 960 ${klemmeY(5)}`,
    `M${stiftX(5)} 540C${stiftX(5)} 430 760 340 960 ${klemmeY(1)}`,
    `M${stiftX(6)} 540C700 300 940 880 960 ${klemmeY(8)}`,
    `M${stiftX(7)} 540C${stiftX(7)} 330 640 600 960 ${klemmeY(2)}`,
    `M${stiftX(8)} 540C${stiftX(8)} 400 900 520 960 ${klemmeY(6)}`,
    `M${stiftX(9)} 540C${stiftX(9)} 450 700 380 960 ${klemmeY(4)}`,
  ];
  // Von den Klemmen weiter zu Servo (3 Adern) und Lift-Motor (4 Adern).
  const adernGeraet = [
    `M1060 ${klemmeY(0)}C1150 ${klemmeY(0)} 1140 440 1240 440`,
    `M1060 ${klemmeY(5)}C1150 ${klemmeY(5)} 1150 700 1250 700`,
    `M1060 ${klemmeY(2)}C1160 ${klemmeY(2)} 1130 425 1240 425`,
    `M1060 ${klemmeY(6)}C1160 ${klemmeY(6)} 1140 640 1250 640`,
    `M1060 ${klemmeY(4)}C1170 ${klemmeY(4)} 1120 455 1240 455`,
    `M1060 ${klemmeY(8)}C1170 ${klemmeY(8)} 1130 680 1250 680`,
    `M1060 ${klemmeY(9)}C1180 ${klemmeY(9)} 1120 660 1250 660`,
  ];
  // Reihenfolge des Zeichnens ≠ Reihenfolge im Feld: Die Adern springen
  // zwischen oben und unten, so entsteht das Durcheinander beim Hinsehen.
  const aderFarben = ["el-ader-a", "el-ader-b", "el-ader-c", "el-ader-d"];
  const piAdernSvg = adernPi.map((d, i) =>
    zug(d, (5.4 + 0.28 * i).toFixed(2), 0.9, aderFarben[i % 4])).join("");
  const geraetAdernSvg = adernGeraet.map((d, j) =>
    zug(d, (6.3 + 0.3 * j).toFixed(2), 0.6, aderFarben[(j + 1) % 4])).join("");

  const vorher = `
    <g class="aus" style="--aus-ab:16s;--aus-dauer:.5s">
      <g class="el-zurueck" style="--ab:9.2s">
        <!-- Raspberry Pi -->
        ${zug(rr(150, 520, 440, 290, 22), 1.8, 1.2)}
        <g class="ein" style="--ab:2.6s">
          <path class="el-strich" d="${kreis(180, 550, 9)}${kreis(180, 780, 9)}${kreis(500, 550, 9)}${kreis(500, 780, 9)}"/>
        </g>
        ${zug(rr(208, 528, 280, 40, 6), 2.4, 0.6)}
        <g class="ein" style="--ab:2.8s"><path class="el-stifte" d="${stifte}"/></g>
        ${zug(rr(300, 630, 84, 84, 8), 2.6, 0.6)}
        <g class="ein" style="--ab:2.7s">
          <path class="el-strich el-weiss" d="${rr(560, 590, 56, 54, 6)}"/>
          <path class="el-strich el-weiss" d="${rr(560, 662, 56, 54, 6)}"/>
          <path class="el-strich el-weiss" d="${rr(560, 734, 56, 54, 6)}"/>
        </g>

        <!-- Servo und Lift-Motor -->
        ${zug(rr(1240, 400, 170, 80, 10), 2.6, 0.8)}
        ${zug(`${kreis(1290, 400, 20)}M1290 400L1360 380`, 2.9, 0.6)}
        ${zug(rr(1250, 600, 140, 140, 12), 2.8, 0.8)}
        ${zug(`${kreis(1320, 670, 40)}${kreis(1320, 670, 10)}`, 3.1, 0.6)}
        <g class="ein" style="--ab:3.3s">
          <path class="el-strich" d="${kreis(1268, 618, 5)}${kreis(1372, 618, 5)}${kreis(1268, 722, 5)}${kreis(1372, 722, 5)}"/>
        </g>

        <!-- Schraubklemmen -->
        ${zug(rr(960, 360, 100, 480, 8), 4.2, 0.9)}
        <g class="ein" style="--ab:4.6s"><path class="el-strich el-zart" d="${klemmenTrenner}"/></g>
        <g class="ein" style="--ab:4.8s"><path class="el-strich" d="${klemmenSchrauben}"/></g>

        <!-- Einzeladern -->
        ${piAdernSvg}
        ${geraetAdernSvg}
      </g>
      <!-- Beschriftungen treten weniger zurück als die Adern: Die Korall-Marken
           beziehen sich auf genau diese Teile („Servo“, „Lift“). -->
      <g class="el-zurueck-text" style="--ab:9.2s">
        ${text(1325, 524, "el-name", 3.2, "Servo", "middle")}
        ${text(1320, 784, "el-name", 3.4, "Lift", "middle")}
        ${text(1010, 338, "el-detail", 4.4, "Schraubklemmen", "middle")}
        ${text(212, 784, "el-name", 7.0, "Raspberry Pi")}
      </g>

      <!-- Drei Fehler (Koralle: hier wirklich Probleme) -->
      ${zug(adernPi[3], 10.6, 0.8, "el-koralle")}
      ${zug(adernPi[6], 10.7, 0.8, "el-koralle")}
      ${text(1010, 880, "el-problem", 10.8, "Adern vertauscht", "middle")}

      ${text(1450, 436, "el-problem", 12.0, "Spannung bricht ein")}
      ${zug("M1450 474H1540L1558 512L1576 474H1720", 12.2, 0.9, "el-koralle")}

      ${text(1430, 662, "el-problem", 14.2, "Schritte verloren")}
      <g class="ein" style="--ab:14.2s">
        <path class="el-strich el-blass" d="M1430 760h28v-12h28v-12h28v-12h28v-12h28v-12h28v-12h28"/>
      </g>
      ${zug("M1430 760h28v-12h28v-12h28v-12h112", 14.4, 0.9, "el-koralle")}
    </g>`;

  // ---------------------------------------------------------------------
  // Einstellung 2 · Nachher: Systemgrafik (16,5–46,5 s)
  // ---------------------------------------------------------------------
  // Anordnung nach der Übersicht Elektronik V3, vereinfacht: Strom fließt
  // von links nach rechts (Netzteil → SB → MB → Verbraucher), der Pi sitzt
  // über der SB am Flachbandkabel. Alle Verbindungen sind gerade Linien —
  // ein Neuling soll den Weg lesen, nicht die Leitungsführung.
  const sb = rr(362, 470, 280, 140, 16);
  const mb = rr(852, 320, 450, 550, 20);
  const pb = rr(1442, 320, 362, 150, 16);
  const vb = rr(1442, 510, 362, 150, 16);
  const pi = rr(362, 320, 280, 110, 16);
  const netz = rr(112, 470, 180, 140, 16);
  const antr = rr(1442, 700, 362, 170, 16);
  const regler = rr(882, 612, 400, 200, 14);

  // Zu jedem Verbraucher zwei Leitungen: Leistung (verteilt) und Daten
  // (steuert) — genau die zwei Verben des Sprechtexts.
  const aus2 = 46.6;
  const nachher = `
    <g class="aus" style="--aus-ab:${aus2}s;--aus-dauer:.4s">
      <!-- Legende -->
      <g class="ein" style="--ab:24.6s">
        <path class="el-strich" d="M1442 200H1502"/>
        <text class="el-legende" x="1522" y="209">Leistung</text>
      </g>
      <g class="ein" style="--ab:28.9s">
        <path class="el-daten" d="M1442 245H1502"/>
        <text class="el-legende" x="1522" y="254">Daten</text>
      </g>

      <!-- Umrisse: vier Platinen (Petrol), Zukaufteile (gedämpft) -->
      ${zug(sb, 17.0, 0.9, "el-petrol")}
      ${zug(mb, 17.3, 1.0, "el-petrol")}
      ${zug(pb, 17.6, 0.9, "el-petrol")}
      ${zug(vb, 17.9, 0.9, "el-petrol")}
      ${zug(pi, 18.6, 0.8, "el-zart")}
      ${zug(netz, 23.3, 0.7, "el-zart")}
      ${zug(antr, 28.3, 0.8, "el-zart")}

      <!-- Hervorhebung: immer genau der Block, über den gerade gesprochen wird -->
      ${hell(sb, 21.6, 26.8)}
      ${hell(mb, 27.0, 34.2)}
      ${hell(pi, 34.2, 36.8)}
      ${hell(pb, 37.0, 41.4)}
      ${hell(vb, 41.6)}

      <!-- Flachbandkabel Pi ↔ MB -->
      ${daten("M642 375H852", 19.0, 0.6)}
      ${text(747, 358, "el-beschr", 19.2, "Flachbandkabel", "middle")}
      ${punkt("M642 375H852", "daten", 34.6, 1.0, 2)}

      <!-- Versorgung: Netzteil → SB → MB -->
      ${zug("M292 540H362", 23.7, 0.4)}
      ${text(327, 524, "el-schiene", 23.8, "12 V", "middle")}
      ${punkt("M292 540H362", "leistung", 24.2, 0.7)}
      ${zug("M642 540H852", 24.4, 0.5)}
      ${text(747, 524, "el-schiene", 24.6, "12 V · 5 V", "middle")}
      ${punkt("M642 540H852", "leistung", 25.0, 1.0)}

      <!-- Innen in der MB: Schienen und eigener Controller -->
      ${zug("M970 480H1272", 28.1, 0.5)}
      ${zug("M970 520H1272", 28.25, 0.5)}
      ${zug("M970 560H1272", 28.4, 0.5)}
      ${text(882, 488, "el-schiene", 28.1, "12 V")}
      ${text(882, 528, "el-schiene", 28.25, "5 V")}
      ${text(882, 568, "el-schiene", 28.4, "3,3 V")}

      <g class="ein" style="--ab:29.5s"><path class="el-weiss" d="${regler}"/></g>
      ${zug(regler, 29.5, 0.8, "el-petrol")}
      ${zug(rr(910, 652, 60, 60, 6), 29.8, 0.5)}
      <g class="ein" style="--ab:30s">
        <path class="el-strich" d="M900 667h10M900 682h10M900 697h10M970 667h10M970 682h10M970 697h10"/>
      </g>
      ${zug("M1150 722h14v-24h14v24h14v-24h14v24h14v-24h14v24h14", 31.0, 0.8, "el-petrol")}

      <!-- Leitungen MB → Verbraucher -->
      ${zug("M1302 385H1442", 28.4, 0.5)}
      ${zug("M1302 575H1442", 28.5, 0.5)}
      ${zug("M1302 775H1442", 28.6, 0.5)}
      ${daten("M1302 405H1442", 28.8, 0.5)}
      ${daten("M1302 595H1442", 28.9, 0.5)}
      ${daten("M1302 795H1442", 29.0, 0.5)}
      ${punkt("M1302 795H1442", "daten", 31.0, 0.9, 4)}
      ${punkt("M1302 405H1442", "daten", 37.2, 0.9, 4)}
      ${punkt("M1302 595H1442", "daten", 41.8, 0.9, 5)}

      <!-- Beschriftungen -->
      ${text(392, 522, "el-kuerzel", 17.3, "SB")}
      ${text(392, 574, "el-name", 17.4, "Spannungsplatine")}
      ${text(882, 378, "el-kuerzel", 17.6, "MB")}
      ${text(944, 378, "el-name", 17.7, "Hauptplatine")}
      ${text(1472, 372, "el-kuerzel", 17.9, "PB")}
      ${text(1530, 372, "el-name", 18.0, "Panelplatine")}
      ${text(1472, 562, "el-kuerzel", 18.2, "VB")}
      ${text(1530, 562, "el-name", 18.3, "Vakuumplatine")}
      ${text(392, 366, "el-name", 18.8, "Raspberry Pi")}

      ${text(202, 530, "el-name", 23.5, "Netzteil", "middle")}
      ${text(202, 570, "el-detail", 23.6, "extern", "middle")}

      ${text(882, 420, "el-detail", 27.4, "verteilt und steuert")}
      ${text(998, 672, "el-name-klein", 29.9, "eigener Controller")}
      ${text(998, 718, "el-detail", 30.8, "Schrittpulse")}
      ${text(998, 760, "el-detail", 32.2, "Servos · Sensoren")}

      ${text(1472, 752, "el-name", 28.6, "Antriebe · Sensoren")}
      ${text(1472, 796, "el-detail", 31.0, "Lift · Karussell")}
      ${text(1472, 834, "el-detail", 32.4, "3 Servos")}

      ${text(392, 404, "el-detail", 35.2, "gibt die Befehle")}

      ${text(1472, 414, "el-detail", 38.1, "Taste · Ampel · Ton")}
      ${text(1472, 450, "el-detail", 39.7, "Leser für den Becher")}
      ${text(1472, 604, "el-detail", 42.8, "Pumpe · Ventil")}
      ${text(1472, 640, "el-detail", 44.4, "misst Unterdruck")}
    </g>`;

  // ---------------------------------------------------------------------
  // Einstellung 3 · Fahrplan, Phasen 1–8 (47–53,5 s)
  // ---------------------------------------------------------------------
  const knotenX = (n) => Math.round(200 + (n - 1) * (1520 / 7));
  const erledigt = [1, 2, 3, 4, 5].map((n, i) => `
      <g class="ein" style="--ab:${(47.4 + 0.12 * i).toFixed(2)}s">
        <circle class="el-knoten-fertig" cx="${knotenX(n)}" cy="600" r="30"/>
      </g>
      <path class="el-haken linie" pathLength="1" style="--ab:${(47.6 + 0.12 * i).toFixed(2)}s;--dauer:.4s"
            d="M${knotenX(n) - 13} 601l8 9l18 -20"/>`).join("");
  const miniPlatinen = ["SB", "MB", "PB", "VB"].map((k, i) => `
      <g class="ein" style="--ab:${(50.0 + 0.12 * i).toFixed(2)}s">
        <path class="el-strich el-petrol el-weiss" d="${rr(1110 + 92 * i, 446, 76, 52, 10)}"/>
        <text class="el-mini" x="${1148 + 92 * i}" y="481" text-anchor="middle">${k}</text>
      </g>`).join("");
  const x6 = knotenX(6), x7 = knotenX(7), x8 = knotenX(8);
  const fahrplan = `
    <!-- Fahrplan geht bis 53,8 s ganz, die Netzkarte kommt ab 53,85 s: kein
         leeres Bild dazwischen, aber auch keine zwei halben übereinander. -->
    <g class="aus" style="--aus-ab:53.5s;--aus-dauer:.3s">
      ${zug("M200 600H1720", 47.1, 0.9, "el-blass")}
      ${zug(`M200 600H${x6}`, 47.4, 1.0, "el-petrol")}
      ${erledigt}
      ${zug(`M170 652v14H${knotenX(5) + 30}v-14`, 48.0, 0.6, "el-zart")}
      ${text(knotenX(3), 708, "el-detail", 48.2, "erledigt: Planung, Schaltplan, Layout", "middle")}

      <!-- Phase 7 und 8: offen -->
      <g class="ein" style="--ab:47.7s">
        <circle class="el-knoten-offen" cx="${x7}" cy="600" r="30"/>
        <text class="el-nummer el-nummer-offen" x="${x7}" y="611" text-anchor="middle">7</text>
        <circle class="el-knoten-offen" cx="${x8}" cy="600" r="30"/>
        <text class="el-nummer el-nummer-offen" x="${x8}" y="611" text-anchor="middle">8</text>
      </g>
      <g class="ein" style="--ab:50.7s"><circle class="el-knoten-naechst" cx="${x7}" cy="600" r="30"/></g>
      ${text(x7, 682, "el-name-klein", 50.7, "Firmware und", "middle")}
      ${text(x7, 716, "el-name-klein", 50.9, "Inbetriebnahme", "middle")}
      ${text(x7, 766, "el-etikett", 52.2, "ALS NÄCHSTES", "middle")}
      ${text(x8, 682, "el-detail", 51.6, "Rev B und", "middle")}
      ${text(x8, 716, "el-detail", 51.7, "Pilotgeräte", "middle")}

      <!-- Phase 6: läuft -->
      <g class="ein" style="--ab:48.1s">
        <circle class="el-knoten-laeuft" cx="${x6}" cy="600" r="38"/>
        <text class="el-nummer" x="${x6}" y="612" text-anchor="middle">6</text>
      </g>
      <g class="ein" style="--ab:48.4s;--dauer:.2s">
        <circle class="el-welle" cx="${x6}" cy="600" r="38" style="--ab:48.4s"/>
      </g>
      ${text(x6, 682, "el-name-klein", 48.3, "Fertigung", "middle")}
      <g class="ein" style="--ab:48.1s">
        <path class="el-karte" d="${rr(1086, 330, 400, 190, 20)}"/>
      </g>
      ${zug(`M${x6} 522V556`, 48.3, 0.4, "el-petrol")}
      ${text(1116, 380, "el-name-klein el-petroltext", 48.4, "läuft seit 17.11.2026")}
      ${text(1116, 424, "el-name", 49.8, "Platinen bestellt")}
      ${miniPlatinen}
    </g>`;

  // ---------------------------------------------------------------------
  // Einstellung 4 · Kein 230 V im Gerät (54–61 s)
  // ---------------------------------------------------------------------
  // Die Gerätekante ist die Aussage: 230 V bleibt links davon, hinein geht
  // nur die 12-V-Leitung zur Spannungsplatine.
  const netzteil4 = rr(1150, 500, 190, 120, 16);
  const netzspannung = `
    <g>
      ${zug(rr(1520, 330, 280, 490, 28), 54.4, 1.0, "el-petrol")}
      ${text(1552, 382, "el-etikett", 54.8, "GERÄT")}

      ${zug(kreis(960, 560, 56), 55.6, 0.7)}
      <g class="ein" style="--ab:56s"><path class="el-strich" d="${kreis(941, 560, 7)}${kreis(979, 560, 7)}"/></g>
      ${text(960, 664, "el-name", 55.9, "230 V", "middle")}
      ${text(960, 702, "el-detail", 55.9, "Steckdose", "middle")}
      ${zug("M1016 560H1150", 55.9, 0.4)}
      ${zug(netzteil4, 56.0, 0.6, "el-zart")}
      ${hell(netzteil4, 57.8)}
      ${text(1245, 554, "el-name", 56.2, "Netzteil", "middle")}
      ${text(1245, 594, "el-detail", 57.8, "extern", "middle")}

      ${zug("M1340 560H1590", 56.8, 0.6)}
      ${text(1430, 540, "el-name el-petroltext", 57.0, "12 V", "middle")}
      ${zug(rr(1590, 520, 140, 80, 12), 57.0, 0.5, "el-petrol")}
      ${text(1660, 572, "el-kuerzel", 57.2, "SB", "middle")}
      ${text(1660, 664, "el-name-klein", 57.2, "12 V herein", "middle")}
      ${punkt("M1340 560H1590", "leistung", 57.2, 1.1, 2)}
    </g>`;

  FILM.szene({
    kennung: "elektronik",
    kapitel: "Elektronik",
    titel: "Von der Klemme zur Platine",
    dauer: 61,
    stand: "2026-11-17",
    html: `
    <svg class="el-bild" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>${masken.join("")}</defs>
      ${vorher}
      ${nachher}
      ${fahrplan}
      ${netzspannung}
    </svg>

    <div class="el-kopf">
      <p class="etikett ein aus" style="--ab:.6s;--aus-ab:16s">Vorher · Laboraufbau</p>
      <h2 class="titel ein von-unten aus" style="--ab:.9s;--aus-ab:16s">Einzeladern an Schraubklemmen</h2>
    </div>
    <div class="el-kopf">
      <p class="etikett ein aus" style="--ab:16.6s;--aus-ab:${aus2}s">Nachher</p>
      <h2 class="titel ein von-unten aus" style="--ab:16.8s;--aus-ab:${aus2}s">Vier eigene Platinen</h2>
    </div>
    <div class="el-kopf">
      <p class="etikett ein aus" style="--ab:47s;--aus-ab:53.5s;--aus-dauer:.3s">Fahrplan Elektronik</p>
      <h2 class="titel ein von-unten aus" style="--ab:47.2s;--aus-ab:53.5s;--aus-dauer:.3s">Alle vier Platinen bestellt</h2>
    </div>

    <div class="karte mint el-netzkarte ein von-unten" style="--ab:53.85s">
      <p class="etikett">Gut zu wissen</p>
      <h2 class="titel">Kein 230 V<br>im Gerät</h2>
      <p class="untertitel ein" style="--ab:57.9s">externes Netzteil 12 V</p>
    </div>`,
    sprechtext: [
      { ab: 0.5, bis: 8.6, text: "Jetzt zur Elektronik. Im Laboraufbau hing fast alles an Schraubklemmen und einzelnen Adern, direkt an einem Raspberry Pi." },
      { ab: 8.7, bis: 16.75, text: "Das hat uns Fehler gekostet: vertauschte Adern, Spannungseinbrüche beim Anfahren eines Servos, verlorene Schritte am Lift." },
      { ab: 16.8, bis: 20.89, text: "Darum bauen wir die Elektronik neu – mit vier eigenen Platinen." },
      { ab: 21.5, bis: 26.0, text: "Die Spannungsplatine macht aus zwölf Volt die Versorgung für alles andere." },
      { ab: 27.0, bis: 36.65, text: "Die Hauptplatine verteilt und steuert: Ein eigener Controller erzeugt die Schrittpulse und bedient Servos und Sensoren. Der Raspberry Pi gibt die Befehle." },
      { ab: 37.0, bis: 45.94, text: "Die Panelplatine trägt Taste, Ampel, Ton und den Leser für den Becher. Die Vakuumplatine schaltet Pumpe und Ventil und misst den Unterdruck." },
      { ab: 47.0, bis: 53.95, text: "Alle vier Platinen sind seit dem siebzehnten November bestellt. Firmware und Inbetriebnahme kommen als Nächstes." },
      { ab: 54.0, bis: 60.03, text: "Im Gerät gibt es übrigens keine Netzspannung – nur zwölf Volt aus einem externen Netzteil." },
    ],
  });
})();
