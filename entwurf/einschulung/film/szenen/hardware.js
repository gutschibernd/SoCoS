// Szene 06 · hardware — der aktuelle Aufbau aus dem CAD (Fusion, 17.11.2026).
// Links das neu geschnittene Video (bilder/hardware.mp4, 46 s, läuft 1:1 mit
// der Szenenzeit), darunter das Quell-Etikett; rechts eine schmale Spalte:
// Kapitelname, sechs Punkte.
//
// Der Schnitt liegt fertig im MP4 und nicht als sechs Videos mit CSS-Blenden:
// Ein <video> braucht nach jedem Sprung Zeit, bis das Bild steht. Sechs davon
// hintereinander ergäben beim Springen und im Export schwarze Lücken.
// Die Kapitelgrenzen im MP4 (0,5-s-Blenden) liegen genau in den Pausen
// zwischen den Sprechtext-Zeilen; die Spalte wechselt mit denselben Zeiten.
//
// Die Texttafeln des Quellvideos sind herausgeschnitten (Bildausschnitt je
// Kapitel): Sie nennen Teile anders als die Sprachregelung („Buffer“,
// „Vakuumgreifer“, „Einfüllstutzen“). Darum steht hier kein Bauteilname,
// den der Sprechtext nicht sagt.
(() => {
  // Kapitel der Spalte: Zeiten = Sprechtext-Zeilen. „bis“ ist der Beginn des
  // Ausblendens; das nächste Kapitel blendet erst ein, wenn das alte weg ist.
  const kapitel = [
    { name: "Aufbau",           zeile: "Explosionsansicht aus dem CAD‑Modell",      ab: 0.6,  bis: 7.5 },
    { name: "Befüllen",         zeile: "Oben befüllen, in der Mitte das Magazin",   ab: 8.0,  bis: 13.0 },
    { name: "Greifen",          zeile: "Am Lift nach unten, ansaugen, heraus",      ab: 13.5, bis: 20.0 },
    { name: "Übergabe",         zeile: "In den Fallschacht mit Puffer",             ab: 20.5, bis: 25.0 },
    // Im CAD-Ausschnitt ist nur der Fall aus dem Puffer zu sehen, nicht wie
    // sich die Ausgabe öffnet: Die Zeile sagt, was man sieht.
    { name: "Ausgabe",          zeile: "Aus dem Puffer in den Becher",              ab: 25.5, bis: 30.5 },
    { name: "Einsatz wechseln", zeile: "Einsatz mit 18 Fächern, als Ganzes seitlich heraus", ab: 31.0, bis: 36.5 },
  ];
  const SCHLUSS = 37.0;   // Hinweiskarte und ruhiges Schlussbild

  const zwei = (n) => String(n).padStart(2, "0");

  const bloecke = kapitel.map((k, i) => `
      <div class="hw-kapitel">
        <p class="etikett hw-nummer ein aus" style="--ab:${k.ab}s;--aus-ab:${k.bis}s">Kapitel ${zwei(i + 1)} / 06</p>
        <h2 class="titel hw-name ein von-unten aus" style="--ab:${k.ab}s;--aus-ab:${k.bis}s">${k.name}</h2>
        <p class="fliesstext hw-zeile ein aus" style="--ab:${k.ab + 0.25}s;--aus-ab:${k.bis}s">${k.zeile}</p>
      </div>`).join("");

  // Sechs Punkte: Der Ring zeigt das laufende Kapitel, die Füllung bleibt
  // stehen, die Linie wächst zum nächsten Punkt, wenn er an der Reihe ist.
  const ABSTAND = 58, R = 11, X0 = 16;
  const punkte = kapitel.map((k, i) => {
    const x = X0 + i * ABSTAND;
    const linie = i > 0
      ? `<line class="hw-strecke-voll wachsen" x1="${x - ABSTAND + R + 4}" y1="24" x2="${x - R - 4}" y2="24" style="--ab:${k.ab - 0.3}s;--dauer:.5s"/>`
      : "";
    return `${linie}
        <circle class="hw-punkt-leer" cx="${x}" cy="24" r="${R}"/>
        <circle class="hw-punkt-voll ein" cx="${x}" cy="24" r="${R}" style="--ab:${k.ab}s"/>
        <g class="ein aus" style="--ab:${k.ab}s;--aus-ab:${k.bis}s"><circle class="hw-ring" cx="${x}" cy="24" r="${R + 7}"/></g>`;
  }).join("");
  const strecken = kapitel.slice(1).map((k, j) => {
    const x = X0 + (j + 1) * ABSTAND;
    return `<line class="hw-strecke" x1="${x - ABSTAND + R + 4}" y1="24" x2="${x - R - 4}" y2="24"/>`;
  }).join("");

  FILM.szene({
    kennung: "hardware",
    kapitel: "Der Hardwareaufbau",
    titel: "Aktueller Aufbau aus dem CAD",
    dauer: 46,
    stand: "2026-11-17",
    html: `
  <div class="inhalt">
    <div class="hw-raster">
      <div class="hw-videospalte">
      <div class="hw-rahmen ein" style="--ab:.1s;--dauer:.5s">
        <video class="hw-video" src="film/bilder/hardware.mp4" data-ab="0" data-von="0" muted playsinline preload="auto"></video>
        <div class="karte hw-hinweis ein von-unten" style="--ab:${SCHLUSS}s;--dauer:.8s">
          <p class="etikett">Für die Entwicklung</p>
          <p class="fliesstext">Volles Video (76 s) und CAD‑Modell — am Gerät</p>
        </div>
      </div>
      <!-- Dauerhaft: Das Quellvideo deutet den Ablauf aus dem CAD, es ist keine
           Messaufnahme. Ein Datum steht hier nicht, das trägt die Kopfzeile. -->
      <p class="etikett hw-quelle ein" style="--ab:.3s">Ansichten aus dem CAD (Fusion) · Bewegungsablauf vereinfacht dargestellt</p>
      </div>

      <div class="hw-spalte">
        <div class="hw-kapitelflaeche">
          ${bloecke}
          <div class="hw-kapitel">
            <h2 class="titel hw-name ein von-unten" style="--ab:${SCHLUSS}s">Von außen</h2>
            <p class="fliesstext hw-zeile ein" style="--ab:${SCHLUSS + 0.25}s">Das ganze Gerät</p>
          </div>
        </div>
        <svg class="hw-punkte ein" style="--ab:.4s" viewBox="0 0 320 48" aria-hidden="true">
          ${strecken}
          ${punkte}
        </svg>
      </div>
    </div>
  </div>`,
    sprechtext: [
      { ab: 0.8, bis: 7.74, text: "So sieht der aktuelle Hardwareaufbau aus – direkt aus unserem CAD-Modell, Stand siebzehnter November." },
      { ab: 8.0, bis: 12.45, text: "Oben wird befüllt, in der Mitte sitzt das Magazin mit achtzehn Fächern." },
      { ab: 13.5, bis: 18.58, text: "Der Greifer fährt am Lift nach unten, saugt eine Tablette an und hebt sie heraus." },
      { ab: 20.5, bis: 23.83, text: "Bei der Übergabe fällt sie in den Fallschacht mit Puffer." },
      { ab: 25.5, bis: 30.13, text: "Zur Einnahmezeit öffnet sich die Ausgabe, und die Dosis landet im Becher." },
      { ab: 31.0, bis: 36.02, text: "Der Einsatz mit den achtzehn Fächern lässt sich als Ganzes seitlich herausziehen." },
      { ab: 37.0, bis: 43.49, text: "Wenn du in der Entwicklung arbeitest: Das vollständige Video und das CAD-Modell zeigen wir dir am Gerät." },
    ],
  });
})();
