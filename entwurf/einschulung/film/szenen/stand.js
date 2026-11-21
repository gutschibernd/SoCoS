// Szene 10 · stand — wo wir heute stehen, ehrlich in zwei Spalten.
// Links „Was vorliegt“ (Petrol, Haken zeichnen sich), rechts „Was noch nicht
// vorliegt“ (Koralle, offene Kreise). Jede Zeile erscheint mit ihrem Satz im
// Sprechtext und trägt rechts das Datum ihrer Quelle (Dossier 01 Abschnitt E,
// Dossier 02 Abschnitt D) — nicht das Datum der Szene: So sieht man, welche
// Aussage wie alt ist. Über beiden Datumsspalten steht „Stand der Quelle“:
// Ein nacktes Datum neben „Patentanmeldung eingereicht“ läse jeder als Tag
// der Einreichung, und das gibt kein Dossier her.
// Die Wörter rechts sind die aus der Sprachregelung, weder schwächer noch
// stärker. „Firmware und Inbetriebnahme offen“ (Dossier 02 D: Firmware nicht
// begonnen) steht im Drehbuch-Bild und kommt mit „noch marktreif“: Es ist der
// Grund dafür und der offene Punkt, der Praktikant:innen in der Technik am
// meisten betrifft.
(() => {
  // Zeitpunkte: Beginn des Satzes in der Sprechtext-Zeile, nach Zeichenanteil
  // der Zeile geschätzt.
  const vorliegt = [
    { ab: 6.2, text: "Vereinzelung läuft im Laboraufbau", datum: "19.11.2026" },
    { ab: 8.15, text: "PCT-Patentanmeldung eingereicht", datum: "11.11.2026" },
    { ab: 11.5, text: "31 Tiefeninterviews geführt", datum: "11.11.2026" },
    { ab: 13.95, text: "Fokusgruppen mit 10 diplomierten Pflegekräften", datum: "30.09.2026" },
    { ab: 17.1, text: "Vier neue Platinen bestellt", datum: "17.11.2026" },
    // Nur das Anfragepaket ist fertig; Längen und vier Steckertypen sind offen.
    { ab: 18.7, text: "Kabelbaum: Anfragepaket fertig (19 Kabel)", datum: "17.11.2026" },
  ];
  const offen = [
    { ab: 23.1, text: "Zuverlässigkeit noch nicht abgesichert", datum: "19.11.2026" },
    { ab: 25.8, text: "Ein Test im Alltag hat noch nicht stattgefunden", datum: "19.11.2026" },
    { ab: 28.5, text: "Testkund:innen gibt es noch nicht", datum: "30.09.2026" },
    { ab: 32.3, text: "Nicht zugelassen — frühestens Mitte 2028", datum: "19.11.2026" },
    { ab: 34.1, text: "Firmware und Inbetriebnahme offen", datum: "17.11.2026" },
  ];

  const s = (x) => `${Math.round(x * 100) / 100}s`;

  // Zeichen zuerst, Text knapp danach, Datum zuletzt: Das Auge folgt dem Strich.
  const zeile = ({ ab, text, datum }, zeichen) => `
      <li class="st-zeile">
        <svg class="st-zeichen" viewBox="0 0 44 44" aria-hidden="true">${zeichen(ab)}</svg>
        <p class="st-text ein von-links" style="--ab:${s(ab + .05)}">${text}</p>
        <p class="st-datum ein" style="--ab:${s(ab + .4)}">${datum}</p>
        <span class="st-strich wachsen" style="--ab:${s(ab + .1)};--dauer:.9s"></span>
      </li>`;
  const haken = (ab) => `<path class="linie" pathLength="1" d="M8 23 L18 32 L36 11" style="--ab:${s(ab)};--dauer:.6s"/>`;
  // Kreis von oben beginnend, im Uhrzeigersinn: als Pfad, damit der Anfang feststeht.
  const kreis = (ab) => `<path class="linie" pathLength="1" d="M22 7 A15 15 0 1 1 21.99 7" style="--ab:${s(ab)};--dauer:.7s"/>`;

  FILM.szene({
    kennung: "stand",
    kapitel: "Wo wir hinwollen",
    titel: "Wo wir heute stehen",
    dauer: 43.5,
    stand: "2026-11-19",
    html: `
  <div class="inhalt">
    <div class="st-tafel">
      <h1 class="titel ein von-unten" style="--ab:.8s">Wo wir heute stehen</h1>
      <div class="st-spalten">
        <!-- Ab 21,5 s ist links gesagt; die Spalte tritt zurück, damit das Offene trägt. -->
        <section class="st-spalte st-liegt st-zurueck">
          <div class="st-kopf">
            <h2 class="ein von-unten" style="--ab:3.7s">Was vorliegt</h2>
            <span class="st-unterstrich wachsen" style="--ab:5.5s;--dauer:.8s"></span>
          </div>
          <p class="etikett st-quelle ein" style="--ab:6.4s">Stand der Quelle</p>
          <ul class="st-liste">${vorliegt.map((z) => zeile(z, haken)).join("")}
          </ul>
        </section>
        <svg class="st-trenner" viewBox="0 0 4 600" preserveAspectRatio="none" aria-hidden="true">
          <path class="linie" pathLength="1" d="M2 2 L2 598" style="--ab:3.3s;--dauer:1s"/>
        </svg>
        <section class="st-spalte st-offen">
          <div class="st-kopf">
            <h2 class="ein von-unten" style="--ab:3.85s">Was noch nicht vorliegt</h2>
            <span class="st-unterstrich wachsen" style="--ab:21.5s;--dauer:.8s"></span>
          </div>
          <p class="etikett st-quelle ein" style="--ab:23.3s">Stand der Quelle</p>
          <ul class="st-liste">${offen.map((z) => zeile(z, kreis)).join("")}
          </ul>
        </section>
      </div>
    </div>

    <!-- Zwei Teile, je mit seinem Satz: Erst stünde sonst 3 s lang nur eine
         blasse Zeile im leeren Bild. -->
    <div class="st-schluss">
      <p class="titel ein von-unten" style="--ab:36.1s">Das sagen wir auch nach außen genau so.</p>
      <p class="titel gross ein von-unten" style="--ab:39.1s">Nichts stärker,<br>als es <span class="st-belegt">belegt<svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path class="linie" pathLength="1" d="M6 15 Q80 7 150 12 T294 9" style="--ab:41.2s;--dauer:.8s"/></svg></span> ist.</p>
    </div>
  </div>`,
    sprechtext: [
      { ab: 0.8, bis: 4.16, text: "Und wo stehen wir heute? Ehrlich, in zwei Spalten." },
      { ab: 5.5, bis: 16.8, text: "Was vorliegt: Die Vereinzelung läuft im Laboraufbau. Die Patentanmeldung ist eingereicht. Dazu einunddreißig Tiefeninterviews und Fokusgruppen mit zehn Pflegekräften." },
      { ab: 16.85, bis: 21.55, text: "Die neuen Platinen sind bestellt, die Kabelbaum-Anfrage ist fertig." },
      { ab: 21.6, bis: 31.95, text: "Was noch nicht vorliegt: Die Zuverlässigkeit ist nicht abgesichert. Einen Test im Alltag gab es noch nicht. Testkundinnen und Testkunden gibt es noch nicht." },
      { ab: 32.0, bis: 35.2, text: "Und das Gerät ist weder zugelassen noch marktreif." },
      { ab: 36.0, bis: 41.07, text: "Das sagen wir auch nach außen genau so. Nichts stärker, als es belegt ist." },
    ],
  });
})();
