// Szene 03 · Woran wir arbeiten. Vier Einstellungen, je eine Sprechtext-Zeile:
//   A  0,8–6,2 s  drei Satzteile groß, je mit einem gezeichneten Zeichen
//   B  6,5–15,6 s Haus mit Person, Linie zum Haus der Familie
//   C 16,0–26,2 s Zeitstrahl: zuerst das Ziel (Villach), dann der Weg dorthin
//   D 26,5–36,5 s Gründungsteam: Überschrift über dem Foto, Namen darunter in
//                 Sprechreihenfolge; rechts zuerst die drei Rollen groß, ab
//                 33,1 s an ihrer Stelle der Beirat mit eigener Überschrift.
// Lagen in Bühnenpixeln (1920 × 1080). Eine Strichstärke: 4 px, runde Enden.
//
// Bei C steht Villach zuerst da, obwohl es zeitlich am Ende liegt: Der Satz
// nennt Villach zuerst, und das Bild folgt dem Wort. Der Weg zeichnet sich
// dann von 04/2025 her auf das schon stehende Ziel zu.
//
// Unter 2026 steht bewusst nicht die FlexCo als fertige Firma: Die
// Firmenbuchanmeldung ist eingereicht, die Eintragung offen (Dossier 1 A).
//
// Personen im Foto: Zuordnung laut Bildkatalog des Dokument-Baukastens
// („von links: Bernd Gutschi, Anna Weissenbacher und Florian Dorighi“).
FILM.szene({
  kennung: "mission",
  kapitel: "Warum es uns gibt",
  titel: "Woran wir arbeiten",
  dauer: 36.5,
  stand: "2026-11-19",
  html: `
  <div class="mi-phase mi-a aus" style="--aus-ab:6.2s;--aus-dauer:.5s">
    <p class="etikett mi-a-etikett ein" style="--ab:.8s">Daran arbeiten wir</p>
    <svg class="mi-flaeche" viewBox="0 0 1920 1080" aria-hidden="true">
      <!-- Tablette: Kapsel, schräg -->
      <g transform="rotate(-35 385 380)">
        <rect class="linie" pathLength="1" x="327" y="356" width="116" height="48" rx="24" style="--ab:2s;--dauer:.8s"/>
        <path class="linie mi-akzent" pathLength="1" d="M385 356V404" style="--ab:2.6s;--dauer:.3s"/>
      </g>
      <!-- Uhr: der Minutenzeiger läuft weiter, solange die Zeile steht -->
      <circle class="linie" pathLength="1" cx="385" cy="550" r="50" style="--ab:3.4s;--dauer:.8s"/>
      <path class="linie" pathLength="1" d="M385 550V518" style="--ab:3.9s;--dauer:.3s"/>
      <g class="mi-zeiger" style="--ab:4s">
        <path class="linie mi-akzent" pathLength="1" d="M385 550H420" style="--ab:3.9s;--dauer:.3s"/>
      </g>
      <!-- Haus -->
      <path class="linie" pathLength="1" d="M333 772V714L385 670L437 714V772Z" style="--ab:4.6s;--dauer:.9s"/>
      <path class="linie mi-akzent" pathLength="1" d="M371 772V742H399V772" style="--ab:5.2s;--dauer:.4s"/>
    </svg>
    <h2 class="titel gross mi-satz ein von-links" style="top:328px;--ab:2s;--dauer:.7s">Die richtige Tablette.</h2>
    <h2 class="titel gross mi-satz ein von-links" style="top:498px;--ab:3.4s;--dauer:.7s">Zur richtigen Zeit.</h2>
    <h2 class="titel gross mi-satz ein von-links" style="top:668px;--ab:4.6s;--dauer:.7s">Zu Hause.</h2>
  </div>

  <div class="mi-phase mi-b aus" style="--aus-ab:15.6s;--aus-dauer:.5s">
    <p class="etikett mi-b-etikett ein" style="--ab:6.6s">Unser Ziel</p>
    <svg class="mi-flaeche" viewBox="0 0 1920 1080" aria-hidden="true">
      <path class="mi-boden ein" d="M250 700H770M1230 700H1670" style="--ab:6.6s"/>
      <!-- Haus der älteren Person: groß, links -->
      <path class="linie" pathLength="1" d="M330 700V470L510 330L690 470V700" style="--ab:6.7s;--dauer:1.3s"/>
      <circle class="linie mi-akzent" pathLength="1" cx="510" cy="540" r="30" style="--ab:7.8s;--dauer:.6s"/>
      <path class="linie mi-akzent" pathLength="1" d="M448 700V656C448 596 572 596 572 656V700" style="--ab:8.1s;--dauer:.7s"/>
      <path class="linie mi-akzent" pathLength="1" d="M598 700L590 616Q588 600 604 600Q614 600 616 612" style="--ab:8.6s;--dauer:.5s"/>
      <!-- Haus der Familie: kleiner, rechts, mit zwei Personen -->
      <path class="linie" pathLength="1" d="M1310 700V560L1450 450L1590 560V700" style="--ab:11.5s;--dauer:1s"/>
      <circle class="linie mi-akzent" pathLength="1" cx="1414" cy="606" r="22" style="--ab:12.2s;--dauer:.5s"/>
      <path class="linie mi-akzent" pathLength="1" d="M1372 700V672C1372 628 1456 628 1456 672V700" style="--ab:12.4s;--dauer:.6s"/>
      <circle class="linie mi-akzent" pathLength="1" cx="1500" cy="624" r="17" style="--ab:12.5s;--dauer:.5s"/>
      <path class="linie mi-akzent" pathLength="1" d="M1470 700V684C1470 650 1530 650 1530 684V700" style="--ab:12.7s;--dauer:.6s"/>
      <!-- Verbindung: zuerst die Linie, dann laufen Punkte darauf — die Familie
           weiß Bescheid, ohne daneben zu stehen. -->
      <path class="linie mi-band" pathLength="1" d="M700 460C880 300 1140 300 1300 540" style="--ab:12.3s;--dauer:1.2s"/>
      <g class="ein" style="--ab:13.4s;--dauer:.4s">
        <path class="mi-fluss" style="--ab:13.4s" d="M700 460C880 300 1140 300 1300 540"/>
      </g>
    </svg>
    <div class="mi-b-text" style="left:510px">
      <p class="mi-gross ein von-unten" style="--ab:8.6s">Länger selbstständig</p>
      <p class="fliesstext ein" style="--ab:9.7s">in den eigenen vier Wänden</p>
    </div>
    <div class="mi-b-text" style="left:1450px">
      <p class="mi-gross ein von-unten" style="--ab:13.3s">Sicherheit und Ruhe</p>
      <p class="fliesstext ein" style="--ab:13.7s">für die Familie</p>
    </div>
  </div>

  <div class="mi-phase mi-c aus" style="--aus-ab:26.2s;--aus-dauer:.5s">
    <svg class="mi-flaeche" viewBox="0 0 1920 1080" aria-hidden="true">
      <path class="mi-achse ein" d="M300 520H1500" style="--ab:16s;--dauer:.5s"/>
      <rect class="mi-spanne ein" x="800" y="498" width="320" height="44" rx="22" style="--ab:20.8s"/>
      <!-- Ziel zuerst: der Ort -->
      <path class="linie" pathLength="1" d="M1500 520C1500 520 1460 478 1460 452A40 40 0 0 1 1540 452C1540 478 1500 520 1500 520Z" style="--ab:16.1s;--dauer:1s"/>
      <circle class="mi-punkt ein" cx="1500" cy="452" r="13" style="--ab:23.6s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1500" cy="452" r="13" style="--ab:16.8s;--dauer:.4s"/>
      <!-- 04/2025 -->
      <circle class="linie mi-knoten" pathLength="1" cx="420" cy="520" r="14" style="--ab:17.9s;--dauer:.5s"/>
      <circle class="mi-punkt ein" cx="420" cy="520" r="8" style="--ab:18.3s;--dauer:.3s"/>
      <path class="linie mi-lauf" pathLength="1" d="M434 520H800" style="--ab:18.6s;--dauer:2.2s;--kurve:ease-in-out"/>
      <!-- 10/2025 – 06/2026: eine Spanne, kein Punkt -->
      <path class="linie mi-lauf" pathLength="1" d="M800 520H1120" style="--ab:20.8s;--dauer:1.2s;--kurve:linear"/>
      <path class="linie mi-lauf" pathLength="1" d="M800 500V540" style="--ab:20.8s;--dauer:.3s"/>
      <path class="linie mi-lauf" pathLength="1" d="M1120 500V540" style="--ab:21.8s;--dauer:.3s"/>
      <!-- 2026: Weg ins Ziel -->
      <path class="linie mi-lauf" pathLength="1" d="M1120 520H1484" style="--ab:22.4s;--dauer:1.2s;--kurve:ease-in-out"/>
    </svg>
    <p class="mi-ort ein von-unten" style="--ab:16.2s">Villach</p>
    <div class="mi-station" style="left:1500px">
      <p class="mi-datum ein" style="--ab:16.6s">2026</p>
      <p class="fliesstext ein" style="--ab:16.8s">Sopharmis · Villach</p>
      <p class="mi-klein ein" style="--ab:17.1s">FlexCo — Firmenbuchanmeldung eingereicht</p>
    </div>
    <div class="mi-station" style="left:420px">
      <p class="mi-datum ein von-unten" style="--ab:18s">04/2025</p>
      <p class="fliesstext ein" style="--ab:18.5s">private Recherche</p>
    </div>
    <div class="mi-station" style="left:960px">
      <p class="mi-datum ein von-unten" style="--ab:20.9s">10/2025 – 06/2026</p>
      <p class="fliesstext ein" style="--ab:21.3s">Forschungsprojekt<br>FH Kärnten</p>
    </div>
  </div>

  <div class="mi-phase mi-d">
    <h2 class="titel mi-d-titel ein von-unten" style="--ab:26.6s">Das Gründungsteam</h2>
    <div class="mi-foto ein von-links" style="--ab:26.5s;--dauer:.8s">
      <img src="film/bilder/mission-team.jpg" alt="Gründungsteam, von links: Bernd Gutschi, Anna Weissenbacher, Florian Dorighi">
    </div>
    <svg class="mi-flaeche" viewBox="0 0 1920 1080" aria-hidden="true">
      <path class="linie mi-akzent" pathLength="1" d="M300 804V818" style="--ab:27.8s;--dauer:.3s"/>
      <path class="linie mi-akzent" pathLength="1" d="M862 804V818" style="--ab:29.3s;--dauer:.3s"/>
      <path class="linie mi-akzent" pathLength="1" d="M571 804V818" style="--ab:31.1s;--dauer:.3s"/>
    </svg>
    <div class="mi-name ein von-unten" style="left:300px;--ab:27.8s"><span>Bernd Gutschi</span><span class="etikett">Technik</span></div>
    <div class="mi-name ein von-unten" style="left:862px;--ab:29.3s"><span>Florian Dorighi</span><span class="etikett">Organisation</span></div>
    <div class="mi-name ein von-unten" style="left:571px;--ab:31.1s"><span>Anna Weissenbacher</span><span class="etikett">Kaufmännisches</span></div>

    <!-- 27,8–33,1 s: rechts die drei Rollen groß, je mit dem Satzteil -->
    <div class="mi-rolle ein von-unten aus" style="top:300px;--ab:27.8s;--aus-ab:32.6s"><p class="untertitel">Bernd für die</p><p class="titel">Technik</p></div>
    <div class="mi-rolle ein von-unten aus" style="top:460px;--ab:29.3s;--aus-ab:32.6s"><p class="untertitel">Florian für die</p><p class="titel">Organisation</p></div>
    <div class="mi-rolle ein von-unten aus" style="top:620px;--ab:31.1s;--aus-ab:32.6s"><p class="untertitel">Anna für das</p><p class="titel">Kaufmännische</p></div>

    <!-- ab 33,1 s: der Beirat, mit eigener Überschrift — kein Teil des Gründungsteams -->
    <h2 class="titel mi-beirat-kopf ein von-unten" style="--ab:33.1s">Beirat <span>· sechs Fachleute</span></h2>
    <svg class="mi-flaeche" viewBox="0 0 1920 1080" aria-hidden="true">
      <circle class="linie" pathLength="1" cx="1146" cy="420" r="10" style="--ab:33.5s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1146" cy="476" r="10" style="--ab:33.75s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1146" cy="532" r="10" style="--ab:34.0s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1146" cy="588" r="10" style="--ab:34.25s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1146" cy="644" r="10" style="--ab:34.5s;--dauer:.4s"/>
      <circle class="linie" pathLength="1" cx="1146" cy="700" r="10" style="--ab:34.75s;--dauer:.4s"/>
    </svg>
    <p class="mi-fach ein" style="top:400px;--ab:33.5s">Pharmazie</p>
    <p class="mi-fach ein" style="top:456px;--ab:33.75s">Medizin</p>
    <p class="mi-fach ein" style="top:512px;--ab:34.0s">Pflege</p>
    <p class="mi-fach ein" style="top:568px;--ab:34.25s">Produktentwicklung</p>
    <p class="mi-fach ein" style="top:624px;--ab:34.5s">Strategie</p>
    <p class="mi-fach ein" style="top:680px;--ab:34.75s">Qualitätsmanagement</p>
  </div>`,
  sprechtext: [
    { ab: 0.8, bis: 5.81, text: "Daran arbeiten wir: die richtige Tablette, zur richtigen Zeit, zu Hause." },
    { ab: 6.5, bis: 15.57, text: "Unser Ziel ist, dass ältere Menschen länger selbstständig in den eigenen vier Wänden leben können – und ihre Familien dabei Sicherheit und Ruhe haben." },
    { ab: 16.0, bis: 26.34, text: "Sopharmis sitzt in Villach. Angefangen hat es 2025 mit einer privaten Recherche, daraus wurde ein Forschungsprojekt an der FH Kärnten." },
    { ab: 26.5, bis: 35.68, text: "Das Gründungsteam: Bernd für die Technik, Florian für die Organisation, Anna für das Kaufmännische. Dazu ein Beirat aus sechs Fachleuten." },
  ],
});
