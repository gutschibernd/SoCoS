// Musterszene zum Abschreiben: zeigt jede Hilfsklasse aus kern.css, eine
// SVG-Linie, die sich zeichnet, und einen Zähler über zeit().
// Alle Zeiten (--ab, --aus-ab) sind Sekunden ab Szenenbeginn.
FILM.szene({
  kennung: "demo",
  kapitel: "Muster",
  titel: "Musterszene: alle Hilfsklassen",
  dauer: 12,
  // stand: "2026-11-21",   // nur, wenn diese Szene einen anderen Stand hat als ablauf.js
  html: `
  <div class="inhalt">
    <div class="demo-kopf">
      <p class="etikett ein" style="--ab:.2s">Musterszene · 12 Sekunden</p>
      <h1 class="titel ein von-unten" style="--ab:.5s">So entsteht eine Szene</h1>
      <p class="untertitel ein von-links" style="--ab:1s">Bewegung ist CSS, Zahlen rechnet zeit(t), die Uhr stellt der Abspieler.</p>
    </div>

    <div class="demo-raster">
      <div class="demo-karten">
        <div class="karte ein von-unten" style="--ab:1.6s">
          <p class="etikett">ein · von-unten · von-links</p>
          <p class="fliesstext">Blendet ein oder schiebt herein. Start mit <span class="demo-code">--ab</span>, Dauer mit <span class="demo-code">--dauer</span>.</p>
        </div>
        <div class="karte ein von-unten" style="--ab:1.9s">
          <p class="etikett">linie · wachsen</p>
          <p class="fliesstext">Zeichnet einen SVG-Pfad mit <span class="demo-code">pathLength="1"</span> oder lässt einen Balken wachsen.</p>
        </div>
        <div class="karte ein von-unten" style="--ab:2.2s">
          <p class="etikett">pulsieren · aus</p>
          <p class="fliesstext">Pulsiert ohne Ende; aus blendet ab <span class="demo-code">--aus-ab</span> wieder aus.</p>
        </div>
      </div>

      <div class="karte mint demo-diagramm ein" style="--ab:2.6s">
        <p class="etikett">Linie zeichnen</p>
        <svg viewBox="0 0 640 330" aria-hidden="true">
          <line x1="20" y1="300" x2="620" y2="300" class="demo-achse"/>
          <rect class="demo-balken wachsen senkrecht" x="120" y="210" width="56" height="90" style="--ab:6s"/>
          <rect class="demo-balken wachsen senkrecht" x="300" y="150" width="56" height="150" style="--ab:6.2s"/>
          <rect class="demo-balken wachsen senkrecht" x="480" y="90" width="56" height="210" style="--ab:6.4s"/>
          <path class="demo-kurve linie" pathLength="1" style="--ab:3s;--dauer:2.5s"
                d="M20 280 C 140 270, 200 200, 300 180 S 480 70, 600 40"/>
          <!-- Pulsieren füllt rückwärts mit seinem ersten Bild: darum steckt es
               in einer Gruppe, die erst ab 5,4 s einblendet. -->
          <g class="ein" style="--ab:5.4s;--dauer:.3s">
            <circle class="demo-welle" cx="600" cy="40" r="16"/>
            <circle class="demo-punkt pulsieren" cx="600" cy="40" r="16" style="--ab:5.7s"/>
          </g>
        </svg>
        <p class="etikett demo-hinweis ein aus" style="--ab:3s;--aus-ab:5.5s">zeichnet sich …</p>
      </div>

      <div class="demo-zahl ein von-unten" style="--ab:7s">
        <p class="zahl akzent" data-zaehler>0,0</p>
        <p class="fliesstext">Sekunden Szenenzeit, jedes Bild neu gerechnet in zeit(t)</p>
        <div class="demo-fortschritt"><div class="wachsen" style="--dauer:12s;--kurve:linear"></div></div>
      </div>
    </div>
  </div>`,
  sprechtext: [
    { ab: 0.3, bis: 4.0, text: "Das ist die Musterszene. Jede Bewegung hier ist eine CSS-Animation mit fester Startzeit." },
    { ab: 4.2, bis: 8.0, text: "Die Linie zeichnet sich, die Balken wachsen, der Punkt pulsiert." },
    { ab: 8.2, bis: 11.8, text: "Die Zahl rechnet zeit(t). Darum zeigt jede Stelle des Films immer dasselbe Bild." },
  ],
  // Reine Funktion der Szenenzeit: kein Zähler, der hochzählt, kein Merken
  // zwischen zwei Aufrufen — sonst stimmt das Bild nach einem Sprung nicht.
  zeit(t, wurzel) {
    wurzel.querySelector("[data-zaehler]").textContent = t.toFixed(1).replace(".", ",");
  },
});
