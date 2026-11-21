// Szene 11 · arbeitsweise — „So arbeiten wir“, 49 s.
// Fünf Einstellungen, jede liegt als eigene Ebene (.aw-bild) über der ganzen
// Inhaltsfläche und tritt mit .aus ab, bevor die nächste kommt. So überlappen
// sich zwei Einstellungen nie, auch nicht beim Springen.
// Zeiten folgen den Sprechtext-Zeilen; innerhalb einer Zeile ist die Stelle
// des Worts geschätzt (rund 2,6 Wörter je Sekunde).

// Alles in einer eigenen Klammer: Szenen sind klassische Skripte und teilen
// sich den globalen Namensraum. Trüge eine spätere Szene denselben const-Namen,
// fiele sie mit einem SyntaxError als Platzhalter aus.
(function () {
  // Der korrigierte Satz wird Zeichen für Zeichen aufgedeckt. Die Zeichen stehen
  // von Anfang an im Satz (nur durchsichtig): Die Zeilen brechen damit schon im
  // ersten Bild dort um, wo sie am Ende stehen, und nichts rutscht beim Tippen.
  const SATZ = "Der AMS soll Sortierfehler erkennbar machen.";
  const SOLL_VON = SATZ.indexOf("soll");
  // „soll“ steckt in einer eigenen Klammer: Sein Unterstrich ist ein Strich,
  // der sich zeichnet — text-decoration je Zeichen zerfiele in Stücke.
  const zeichen = (von, bis) => [...SATZ.slice(von, bis)].map((z) => `<span class="aw-z">${z}</span>`).join("");
  const SATZ_HTML =
    zeichen(0, SOLL_VON) +
    `<span class="aw-soll">${zeichen(SOLL_VON, SOLL_VON + 4)}<span class="aw-soll-strich wachsen" style="--ab:38.8s;--dauer:.4s"></span></span>` +
    zeichen(SOLL_VON + 4);

  // Schreibmaschine: von 38,2 s bis 40,4 s, mit dem Satz „Wir sagen soll …“.
  const TIPP_AB = 38.2, TIPP_BIS = 40.4;
  // Abhaken der To-dos auf „Meine Aufgaben“. Der dritte bleibt offen: Bei 13 s
  // wechselt das Bild auf die Übersicht, und dort steht „1 To-do offen“.
  // Die Zahl „x/3“ springt, sobald der Haken gezeichnet ist.
  const HAKEN = [11.0, 11.8];
  // Die Uhr startet mit dem Klick und läuft im Zeitraffer (12 min je Sekunde):
  // In Echtzeit stünde sie bis zum Bildwechsel bei „0:00“ und sähe still aus.
  const UHR_AB = 16.5;

  // Ein blasser Baustein der Übersicht: nur Platzhalterbalken, kein Text —
  // er soll die Seite erkennbar machen, nicht gelesen werden.
  const blass = (ab, breiten) =>
    `<section class="aw-baustein aw-blass ein" style="--ab:${ab}s">` +
    breiten.map((b, i) => `<i class="${i === 0 ? "aw-balken-kopf" : "aw-balken"}" style="width:${b}%"></i>`).join("") +
    `</section>`;

  FILM.szene({
    kennung: "arbeitsweise",
    kapitel: "Dein Start",
    titel: "So arbeiten wir",
    dauer: 49,
    stand: "2026-11-21",
    html: `
    <div class="inhalt">

      <!-- 0,8–3,5 s · Auftakt -->
      <div class="aw-bild aw-auftakt aus" style="--aus-ab:3.4s">
        <p class="etikett ein" style="--ab:.5s">Dein Alltag bei uns</p>
        <h1 class="titel gross ein von-unten" style="--ab:.8s">So arbeiten wir.</h1>
        <svg class="aw-strich-unten" width="560" height="20" viewBox="0 0 560 20" aria-hidden="true">
          <path class="linie aw-petrol" pathLength="1" style="--ab:1.3s;--dauer:1.1s" d="M4 10 H556"/>
        </svg>
      </div>

      <!-- 4–18,5 s · SoCoS, gezeichnet: erst „Meine Aufgaben“, ab 13 s die Übersicht -->
      <div class="aw-bild aw-socos aus" style="--aus-ab:18.6s">
        <svg class="aw-rahmen" width="1696" height="740" viewBox="0 0 1696 740" aria-hidden="true">
          <path class="linie aw-tinte" pathLength="1" style="--ab:4s;--dauer:1s"
                d="M23 3 H1673 A20 20 0 0 1 1693 23 V717 A20 20 0 0 1 1673 737 H23 A20 20 0 0 1 3 717 V23 A20 20 0 0 1 23 3 Z"/>
          <path class="linie aw-zart" pathLength="1" style="--ab:4.5s;--dauer:.6s" d="M280 3 V737"/>
          <!-- Platzhalter der übrigen Menüpunkte: Die Anwendung soll erkennbar
               sein, aber nur die zwei Einträge zählen, zwischen denen das Bild wechselt. -->
          <path class="linie aw-zart" pathLength="1" style="--ab:4.7s;--dauer:.5s" d="M44 206 H190"/>
          <path class="linie aw-zart" pathLength="1" style="--ab:4.8s;--dauer:.5s" d="M44 254 H160"/>
          <path class="linie aw-zart" pathLength="1" style="--ab:4.9s;--dauer:.5s" d="M44 374 H196"/>
          <path class="linie aw-zart" pathLength="1" style="--ab:5s;--dauer:.5s" d="M44 422 H150"/>
          <path class="linie aw-zart" pathLength="1" style="--ab:5.1s;--dauer:.5s" d="M44 470 H184"/>
        </svg>
        <p class="aw-marke ein" style="--ab:4.5s">SoCoS</p>
        <!-- Die Markierung im Menü: steht auf „Praktikanten“ (dort liegt „Meine
             Aufgaben“) und springt mit dem Bildwechsel auf „Übersicht“. -->
        <div class="aw-nav-markierung ein" style="--ab:4.9s"><div class="aw-nav-wandern" style="--ab:13s"></div></div>
        <p class="aw-nav-punkt ein" style="--ab:4.7s;top:126px">Übersicht</p>
        <p class="aw-nav-punkt ein" style="--ab:4.8s;top:294px">Praktikanten</p>

        <div class="aw-app aus" style="--aus-ab:13s;--aus-dauer:.35s">
          <div class="aw-app-kopf">
            <h2 class="aw-app-titel ein von-unten" style="--ab:5.1s">Meine Aufgaben</h2>
            <p class="aw-app-zeile ein" style="--ab:8.9s">1 Hauptstrang · 2 Nebenstränge</p>
          </div>

          <div class="aw-raster">
            <!-- Karte und Aufgabe stehen schon mit „deine Aufgaben … in SoCoS“ da;
                 das Etikett „Hauptstrang“ kommt mit seinem Wort. -->
            <section class="karte aw-haupt ein von-unten" style="--ab:5.8s">
              <div class="aw-haupt-kopf">
                <p class="etikett ein" style="--ab:7.6s">Hauptstrang</p>
              </div>
              <h3 class="aw-strang-titel">Usability-Tests am Spender</h3>

              <div class="aw-ziel ein" style="--ab:9.8s">
                <svg width="48" height="56" viewBox="0 0 48 56" aria-hidden="true">
                  <path class="linie aw-petrol" pathLength="1" style="--ab:9.8s;--dauer:.8s" d="M10 52 V6 H38 L30 16 L38 26 H10"/>
                </svg>
                <div>
                  <p class="etikett">Ziel</p>
                  <p class="aw-ziel-text">Zehn Tests mit Senior:innen</p>
                </div>
              </div>

              <div class="aw-todos ein" style="--ab:10.3s">
                <div class="aw-todos-kopf">
                  <p class="etikett">To-dos</p>
                  <p class="aw-stand"><b data-erledigt>0/3</b> erledigt</p>
                </div>
                <ul>
                  <li>
                    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                      <circle class="aw-zart" cx="22" cy="22" r="17"/>
                      <circle class="aw-voll ein" style="--ab:11s;--dauer:.3s" cx="22" cy="22" r="17"/>
                      <path class="linie aw-weiss-strich" pathLength="1" style="--ab:11.1s;--dauer:.4s" d="M13.5 22.5 L19.5 28.5 L30.5 16"/>
                    </svg>
                    <span class="aw-todo-text" style="--ab:11.2s">Testablauf abstimmen</span>
                  </li>
                  <li>
                    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                      <circle class="aw-zart" cx="22" cy="22" r="17"/>
                      <circle class="aw-voll ein" style="--ab:11.8s;--dauer:.3s" cx="22" cy="22" r="17"/>
                      <path class="linie aw-weiss-strich" pathLength="1" style="--ab:11.9s;--dauer:.4s" d="M13.5 22.5 L19.5 28.5 L30.5 16"/>
                    </svg>
                    <span class="aw-todo-text" style="--ab:12s">Fragebogen vorbereiten</span>
                  </li>
                  <li>
                    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                      <circle class="aw-zart" cx="22" cy="22" r="17"/>
                    </svg>
                    <span>Ersten Test durchführen</span>
                  </li>
                </ul>
              </div>
            </section>

            <!-- Auch die Nebenstränge stehen früh als Aufgaben da; Etikett, Ziel
                 und Stand kommen mit ihren Wörtern. -->
            <div class="aw-neben-spalte">
              <section class="karte aw-neben ein von-unten" style="--ab:6.1s">
                <p class="etikett ein" style="--ab:8.9s">Nebenstrang</p>
                <h3 class="aw-neben-titel">Vorlage Testprotokoll</h3>
                <p class="aw-neben-ziel ein" style="--ab:9.8s">Ziel: eine Seite je Test</p>
                <div class="aw-neben-stand ein" style="--ab:10.3s">
                  <svg width="150" height="12" viewBox="0 0 150 12" aria-hidden="true">
                    <path class="aw-zart" d="M6 6 H144"/><path class="aw-petrol" d="M6 6 H75"/>
                  </svg>
                  <span>1/2 To-dos</span>
                </div>
              </section>
              <section class="karte aw-neben ein von-unten" style="--ab:6.3s">
                <p class="etikett ein" style="--ab:9.2s">Nebenstrang</p>
                <h3 class="aw-neben-titel">Fotos vom Laboraufbau</h3>
                <p class="aw-neben-ziel ein" style="--ab:9.9s">Ziel: jede Baugruppe einmal</p>
                <div class="aw-neben-stand ein" style="--ab:10.4s">
                  <svg width="150" height="12" viewBox="0 0 150 12" aria-hidden="true">
                    <path class="aw-zart" d="M6 6 H144"/>
                  </svg>
                  <span>0/3 To-dos</span>
                </div>
              </section>
            </div>
          </div>
        </div>

        <!-- Ab 13 s · die Übersicht (das Dashboard): vorn „Mein Praktikum“ mit
             dem Hauptstrang und seinem Start-Knopf, ringsum blasse Bausteine. -->
        <div class="aw-app aw-dash ein" style="--ab:13.2s;--dauer:.5s">
          <div class="aw-app-kopf">
            <h2 class="aw-app-titel">Übersicht</h2>
            <p class="aw-app-zeile">Was ansteht</p>
          </div>
          <div class="aw-dash-raster">
            <section class="aw-baustein aw-praktikum ein von-unten" style="--ab:13.5s">
              <p class="etikett">Mein Praktikum</p>
              <div class="aw-strang-zeile">
                <div class="aw-markiert" style="--ab:15.2s"></div>
                <div>
                  <h3 class="aw-strang-titel">Usability-Tests am Spender</h3>
                  <p class="aw-strang-unter">Hauptstrang · 1 To-do offen</p>
                </div>
                <div class="aw-knopf">
                  <p class="aw-knopf-start aus" style="--aus-ab:16.4s;--aus-dauer:.15s">
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5 L19 12 L7 19.5 Z"/></svg>
                    Start
                  </p>
                  <p class="aw-knopf-laeuft ein" style="--ab:16.45s;--dauer:.3s">
                    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
                      <circle class="aw-petrol" cx="20" cy="20" r="15"/>
                      <path class="aw-petrol aw-uhr-zeiger" d="M20 20 V10"/>
                    </svg>
                    läuft <b class="aw-uhr" data-uhr>0:00</b>
                  </p>
                  <svg class="aw-klick" width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
                    <circle class="aw-petrol" cx="60" cy="60" r="40"/>
                  </svg>
                  <div class="aw-zeiger"><div class="aw-zeiger-ab">
                    <svg class="aw-zeiger-druck" width="48" height="60" viewBox="0 0 48 60" aria-hidden="true">
                      <path class="aw-zeiger-form" d="M6 4 L6 46 L17 36 L25 54 L33 50.5 L25 33 L41 33 Z"/>
                    </svg>
                  </div></div>
                </div>
              </div>
              <div class="aw-strang-blass"><i class="aw-balken" style="width:46%"></i><i class="aw-balken aw-balken-knopf"></i></div>
            </section>
            ${blass(13.4, [34, 88, 70, 80])}
            ${blass(13.55, [42, 76, 90])}
            ${blass(13.65, [30, 84, 62])}
            ${blass(13.75, [38, 72, 86])}
          </div>
        </div>
      </div>

      <!-- 19–25 s · Vertraulichkeit: vier Wörter kommen durch die Tür ins Haus,
           das Schloss schließt. Durch die Tür statt seitlich: Wörter, die über
           die Wand fliegen, sagen das Gegenteil von „bleibt im Haus“. -->
      <div class="aw-bild aw-haus aus" style="--aus-ab:25.3s;--aus-dauer:.3s">
        <div class="aw-haus-kopf">
          <p class="etikett ein" style="--ab:19.1s">Vertraulich</p>
          <h2 class="titel ein von-unten" style="--ab:20.7s">Bleibt im Haus.</h2>
        </div>
        <svg class="aw-haus-bild" width="1696" height="740" viewBox="0 0 1696 740" aria-hidden="true">
          <g transform="translate(348 132)">
            <path class="linie aw-tinte" pathLength="1" style="--ab:19s;--dauer:1.1s" d="M90 600 H910"/>
            <path class="linie aw-tinte" pathLength="1" style="--ab:19.2s;--dauer:.7s" d="M200 600 V287"/>
            <path class="linie aw-tinte" pathLength="1" style="--ab:19.2s;--dauer:.7s" d="M800 600 V287"/>
            <path class="linie aw-tinte" pathLength="1" style="--ab:19.6s;--dauer:1s" d="M140 330 L500 70 L860 330"/>
            <path class="linie aw-tinte" pathLength="1" style="--ab:19.9s;--dauer:.7s" d="M464 600 V514 A10 10 0 0 1 474 504 H526 A10 10 0 0 1 536 514 V600"/>

            <!-- Schloss im Giebel: zeichnet sich offen, schnappt nach dem letzten Wort zu -->
            <g class="aw-schloss">
              <g class="aw-buegel"><path class="linie aw-petrol" pathLength="1" style="--ab:20.9s;--dauer:.6s" d="M480 206 V188 A20 20 0 0 1 520 188 V206"/></g>
              <rect class="aw-schloss-flaeche ein" style="--ab:23.5s;--dauer:.25s" x="462" y="206" width="76" height="60" rx="10"/>
              <rect class="linie aw-petrol" pathLength="1" style="--ab:20.7s;--dauer:.7s" x="462" y="206" width="76" height="60" rx="10"/>
              <path class="linie aw-petrol" pathLength="1" style="--ab:21.2s;--dauer:.3s" d="M500 228 V244"/>
            </g>

            <!-- --dx/--dy: Weg von der Tür (500 | 552) zur Mitte des Worts -->
            <g class="aw-wort" style="--ab:21.5s;--dx:145px;--dy:190px">
              <rect class="aw-wort-flaeche" x="235" y="330" width="240" height="64" rx="32"/>
              <text class="aw-wort-text" x="355" y="373">Pläne</text>
            </g>
            <g class="aw-wort" style="--ab:22s;--dx:-145px;--dy:190px">
              <rect class="aw-wort-flaeche" x="525" y="330" width="240" height="64" rx="32"/>
              <text class="aw-wort-text" x="645" y="373">Zahlen</text>
            </g>
            <g class="aw-wort" style="--ab:22.5s;--dx:145px;--dy:106px">
              <rect class="aw-wort-flaeche" x="235" y="414" width="240" height="64" rx="32"/>
              <text class="aw-wort-text" x="355" y="457">Partner</text>
            </g>
            <g class="aw-wort" style="--ab:23s;--dx:-145px;--dy:106px">
              <rect class="aw-wort-flaeche" x="525" y="414" width="240" height="64" rx="32"/>
              <text class="aw-wort-text" x="645" y="457">Patent</text>
            </g>
          </g>
        </svg>
      </div>

      <!-- 25,5–33,5 s · drei Regeln an der Hardware -->
      <div class="aw-bild aw-regeln aus" style="--aus-ab:33.5s">
        <h2 class="titel ein von-unten" style="--ab:25.6s">An der Hardware gilt:</h2>
        <div class="aw-regel-reihe">
          <section class="karte aw-regel ein von-unten" style="--ab:27s">
            <!-- Der Blitz steht frei über der Steckstelle, nicht auf dem Stecker. -->
            <svg width="260" height="170" viewBox="0 0 260 170" aria-hidden="true">
              <rect class="linie aw-tinte" pathLength="1" style="--ab:27.1s;--dauer:.8s" x="160" y="68" width="72" height="80" rx="10"/>
              <path class="linie aw-tinte" pathLength="1" style="--ab:27.5s;--dauer:.3s" d="M182 97 V119"/>
              <path class="linie aw-tinte" pathLength="1" style="--ab:27.5s;--dauer:.3s" d="M210 97 V119"/>
              <g class="aw-stecker" style="--ab:28.3s">
                <rect class="linie aw-tinte" pathLength="1" style="--ab:27.1s;--dauer:.8s" x="48" y="78" width="72" height="60" rx="10"/>
                <path class="linie aw-tinte" pathLength="1" style="--ab:27.4s;--dauer:.4s" d="M120 95 H142 M120 121 H142"/>
                <path class="linie aw-tinte" pathLength="1" style="--ab:27.4s;--dauer:.5s" d="M48 108 H8"/>
              </g>
              <path class="linie aw-tinte" pathLength="1" style="--ab:27.4s;--dauer:.5s" d="M160 4 L144 26 H162 L148 48"/>
              <path class="linie aw-koralle" pathLength="1" style="--ab:27.8s;--dauer:.4s" d="M134 10 L176 42"/>
            </svg>
            <p class="aw-regel-text">Nur spannungslos stecken</p>
          </section>

          <section class="karte aw-regel ein von-unten" style="--ab:29.2s">
            <svg width="260" height="170" viewBox="0 0 260 170" aria-hidden="true">
              <rect class="linie aw-tinte" pathLength="1" style="--ab:29.3s;--dauer:.7s" x="12" y="58" width="76" height="54" rx="10"/>
              <path class="linie aw-tinte" pathLength="1" style="--ab:29.3s;--dauer:.7s" d="M142 30 H238 A10 10 0 0 1 248 40 V130 A10 10 0 0 1 238 140 H142 Z"/>
              <path class="linie aw-petrol" pathLength="1" style="--ab:29.8s;--dauer:.7s" d="M88 85 H150"/>
              <rect class="aw-buchse-voll ein" style="--ab:30.4s;--dauer:.3s" x="150" y="72" width="30" height="26" rx="4"/>
              <rect class="linie aw-petrol" pathLength="1" style="--ab:29.6s;--dauer:.4s" x="150" y="72" width="30" height="26" rx="4"/>
              <text class="aw-j70 ein" style="--ab:30s" x="194" y="94">J70</text>
            </svg>
            <p class="aw-regel-text">Netzteil →<br>Spannungsplatine (J70)</p>
          </section>

          <section class="karte aw-regel ein von-unten" style="--ab:31.8s">
            <svg width="260" height="170" viewBox="0 0 260 170" aria-hidden="true">
              <g class="aw-rad" style="--ab:31.8s">
                <circle class="linie aw-tinte" pathLength="1" style="--ab:31.9s;--dauer:.8s" cx="188" cy="85" r="58"/>
                <path class="linie aw-tinte" pathLength="1" style="--ab:32.3s;--dauer:.5s" d="M188 27 V143"/>
                <path class="linie aw-tinte" pathLength="1" style="--ab:32.3s;--dauer:.5s" d="M130 85 H246"/>
                <circle class="aw-nabe" cx="188" cy="85" r="10"/>
              </g>
              <path class="aw-grenze aw-petrol ein" style="--ab:32.4s" d="M110 16 V154"/>
              <path class="linie aw-petrol" pathLength="1" style="--ab:32.6s;--dauer:.5s" d="M22 85 H94 M34 73 L22 85 L34 97 M82 73 L94 85 L82 97"/>
            </svg>
            <p class="aw-regel-text">Abstand zu bewegten Teilen</p>
          </section>
        </div>

        <div class="karte aw-verbot ein von-unten" style="--ab:30.6s">
          <svg width="72" height="44" viewBox="0 0 72 44" aria-hidden="true">
            <rect class="aw-tinte" x="10" y="13" width="52" height="18" rx="9"/>
            <path class="linie aw-koralle" pathLength="1" style="--ab:31s;--dauer:.4s" d="M6 4 L66 40"/>
          </svg>
          <p>Nie ein Netzteil an die USB-C-Buchse des Raspberry Pi</p>
        </div>
      </div>

      <!-- 34–42,5 s · Sprache ohne Versprechen -->
      <div class="aw-bild aw-sprache aus" style="--aus-ab:42.5s">
        <div class="aw-sprache-links">
          <p class="etikett ein" style="--ab:34s">Über das Produkt</p>
          <p class="aw-satz aw-satz-alt ein von-unten" style="--ab:34.3s">
            <span class="aw-alt-text" style="--ab:37.2s">Der AMS verhindert Fehler.</span>
            <span class="aw-streich wachsen" style="--ab:36.6s;--dauer:.7s"></span>
          </p>
          <p class="aw-satz aw-satz-neu" data-satz>${SATZ_HTML}</p>
        </div>
        <div class="aw-sprache-rechts">
          <p class="aw-wortpaar karte mint ein von-unten" style="--ab:38.6s">„soll“</p>
          <p class="aw-wortpaar karte mint ein von-unten" style="--ab:39.6s">„geplant“</p>
          <p class="aw-solange ein" style="--ab:40.5s">solange nicht belegt</p>
        </div>
      </div>

      <!-- 43–47 s · fragen -->
      <div class="aw-bild aw-frag">
        <svg width="340" height="280" viewBox="0 0 340 280" aria-hidden="true">
          <path class="linie aw-tinte" pathLength="1" style="--ab:43s;--dauer:1.1s"
                d="M64 24 H276 A40 40 0 0 1 316 64 V168 A40 40 0 0 1 276 208 H140 L86 254 V208 H64 A40 40 0 0 1 24 168 V64 A40 40 0 0 1 64 24 Z"/>
          <path class="linie aw-petrol" pathLength="1" style="--ab:43.6s;--dauer:.8s"
                d="M138 90 A32 32 0 1 1 184 118 C 172 125, 170 132, 170 146"/>
          <circle class="aw-punkt ein" style="--ab:44.3s;--dauer:.3s" cx="170" cy="174" r="5.5"/>
        </svg>
        <div class="aw-frag-text">
          <p class="aw-frag-gross ein von-unten" style="--ab:44.2s">Frag.</p>
          <p class="aw-frag-klein ein von-unten" style="--ab:45.1s">Lieber einmal zu oft.</p>
          <svg width="620" height="20" viewBox="0 0 620 20" aria-hidden="true">
            <path class="linie aw-petrol" pathLength="1" style="--ab:45.7s;--dauer:1s" d="M4 10 H616"/>
          </svg>
        </div>
      </div>
    </div>`,
    sprechtext: [
      { ab: 0.8, bis: 3.05, text: "Jetzt zu dir: So arbeiten wir." },
      { ab: 3.7, bis: 12.82, text: "Deine Aufgaben findest du in SoCoS, unserem internen Werkzeug. Du hast einen Hauptstrang und Nebenstränge, jeweils mit Ziel und To-dos." },
      { ab: 13.0, bis: 17.71, text: "Deine Stunden buchst du direkt auf dein Paket – mit einem Klick vom Dashboard." },
      { ab: 19.0, bis: 24.99, text: "Was du hier siehst und hörst, bleibt im Haus: Pläne, Zahlen, Partner, Patentthemen." },
      { ab: 25.5, bis: 33.87, text: "An der Hardware gilt: Kabel nur spannungslos stecken. Das Netzteil gehört an die Spannungsplatine. Finger weg von bewegten Teilen." },
      { ab: 34.0, bis: 42.06, text: "Und beim Schreiben und Reden über das Produkt: keine Versprechen. Wir sagen „soll“ und „geplant“, solange etwas nicht belegt ist." },
      { ab: 43.0, bis: 46.8, text: "Wenn du unsicher bist: fragen. Lieber einmal zu oft." },
    ],
    // Reine Funktion von t: jeder Wert wird aus t neu gerechnet, nichts gemerkt —
    // sonst zeigt eine Stelle nach einem Sprung etwas anderes als beim Abspielen.
    zeit(t, wurzel) {
      const erledigt = HAKEN.filter((ab) => t >= ab + 0.3).length;
      wurzel.querySelector("[data-erledigt]").textContent = `${erledigt}/3`;

      const minuten = t < UHR_AB ? 0 : Math.floor((t - UHR_AB) * 12);
      wurzel.querySelector("[data-uhr]").textContent =
        `${Math.floor(minuten / 60)}:${String(minuten % 60).padStart(2, "0")}`;

      const alle = wurzel.querySelectorAll("[data-satz] .aw-z");
      const anteil = Math.min(1, Math.max(0, (t - TIPP_AB) / (TIPP_BIS - TIPP_AB)));
      const sichtbar = Math.round(anteil * alle.length);
      alle.forEach((z, i) => {
        z.classList.toggle("da", i < sichtbar);
        // Schreibmarke am letzten sichtbaren Zeichen, nur solange getippt wird.
        z.classList.toggle("marke", i === sichtbar - 1 && t < TIPP_BIS + 0.5);
      });
    },
  });
})();
