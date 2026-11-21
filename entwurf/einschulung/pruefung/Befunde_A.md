# Abnahme A: willkommen · problem · mission · produkt · arbeitsweise · erste-tage

Geprüft am 2026-11-21 gegen `Drehbuch.md`, `film/LIESMICH_Szenen.md` und die
Dossiers `material/01_firma_produkt.md` und `material/02_elektronik_kabelbaum.md`.
Bilder liegen unter `ausgabe/pruefung_a/`: Kontaktbögen im 2-s-Raster unter `kontakt/`,
Standbilder in voller Größe als `<kennung>_NN.png`, das 0,5-s-Raster ohne Untertitel
für die Stillstandsprüfung unter `raster/`.

**Stufen:** FEHLER = muss vor der Weitergabe behoben werden · SCHWÄCHE = sichtbar besser machbar · IDEE

## Was für alle sechs Szenen ohne Befund ist

- **Sprechtext:** Ein Skript hat das Feld `sprechtext` gegen die Tabellen im Drehbuch geprüft. Alle Zeilen stimmen wörtlich und mit denselben Zeiten. `kennung`, `kapitel`, `titel`, `dauer` und `stand` stimmen mit der Drehbuchtabelle. Einziger Unterschied: In `arbeitsweise`, Zeile 6, steht „soll“/„geplant“ mit typografisch richtigen Schlusszeichen, im Drehbuch mit geraden Anführungszeichen. Das ist nur ein Hinweis und kein Fehler.
- **Verbotene Wörter** stehen weder im Sprechtext noch im eingeblendeten Text. Auch „klinisch erprobt“, „zertifiziert“, „marktreif“, „vollautomatisch“, „garantiert“ und „100 %“ kommen nicht vor.
- **Technik:** Kein `setTimeout`, `setInterval`, `requestAnimationFrame`, keine `transition`, kein SMIL, kein `Date`/`performance`, kein Zufall. Jede CSS-Regel beginnt mit `.szene-<kennung>`, jede `@keyframes` trägt das Präfix der Szene. Es gibt keinen fest eingetragenen Farbwert. Die `zeit()`-Funktionen (`problem`, `arbeitsweise`) sind reine Funktionen von `t`. Kontaktbogen und Standbild haben keine Konsolenmeldung gebracht. Vor- und Zurückspringen ergibt dasselbe Bild, bis auf eine 1-px-Zeile in `mission` (siehe dort) und in `produkt` (vernachlässigbar).
- **Schrift unter 24 px:** Im Markup und im CSS kommt keine vor (gesetzte Größen 24 bis 160 px).
- **Stillstand über 4 s:** Im 0,5-s-Raster gibt es keinen. Der längste ist das Schlussbild von `erste-tage` (27,5–30,5 s, 3 s).
- **Sicherheitszonen:** Nichts reicht in die Kopf- oder Untertitelzone. Der Pfeil in `willkommen` endet bei y = 126, die Namen in `mission` bei y ≈ 891.
- **Etiketten zur Bildstufe:** Vorhanden, wo das Drehbuch sie verlangt. Das sind „Zielbild (Designstudie)“ in `produkt` (0,4–46,6 s), „Designkonzept“ und „Beispiel“ in `problem` sowie zusätzlich „Bildschirmentwurf“ in `produkt`.

---

## 01 · willkommen

Inhaltlich und zeitlich sauber. Ein optischer Befund:

1. **SCHWÄCHE · 5,6–13,3 s · Kapitelnamen in der Leiste umbrochen und getrennt.** „Der Hardware-|aufbau“ wird per `&shy;` getrennt, „Warum es uns | gibt“ lässt „gibt“ allein in der zweiten Zeile stehen. Zu sehen in `willkommen_05.png`.
   *Vorschlag:* Statt `&shy;` einen festen Umbruch setzen („Der<br>Hardwareaufbau“, „Warum es<br>uns gibt“, „Das Produkt<br>heute“) oder `text-wrap:balance`. Die Spalte (236 px) lässt sich auf 240 px verbreitern, der Knotenabstand gibt das her.

## 02 · problem

Fakten stimmen mit Dossier 1 B überein: 7–10 % je Fach, „interne Erhebung, Med Uni Graz, unveröffentlicht“, 1 von 4 Tagesboxen als „eigene Umrechnung“. Der Zähler folgt dem gesprochenen „sieben bis zehn Prozent“. Die korallen Fächer kommen bewusst erst bei 27 s und nicht schon bei 18,5 s wie im Drehbuch. Das ist gewollt und gut begründet: Das Bild folgt dem Wort.

1. **SCHWÄCHE · 14,7–18,4 s · Die Lupe verdeckt die Wochenbox.** Der gestrichelte Korallkreis liegt auf den Fächern Sa/So morgens und mittags, und der Griff ragt über den Schalenrand. Dass der Prüfschritt *fehlt*, liest man daraus nur mit Mühe. Die Beschriftung „niemand prüft“ aus dem Drehbuch fehlt an der Lupe. Zu sehen in `problem_07.png` und `problem_09.png`.
   *Vorschlag:* Die Lupe rechts neben oder über die Schale setzen, in den freien Raum über „SO“, und klein „niemand prüft“ (Etikett, Koralle) darunter schreiben.
2. **SCHWÄCHE · 37–48 s · Das Schlussbild „Lücke“ ist klein und wirkt halb leer.** Die drei Grafiken haben nur 440 × 270 px und stehen im oberen Teil, darunter bleiben rund 250 px leer. Der leere, gestrichelte Korallrahmen in der Mitte sieht eher aus wie ein fehlendes Bild als wie eine Lücke. Zu sehen in `problem_16.png` und `problem_18.png`.
   *Vorschlag:* Grafiken und Ortsnamen auf rund 130 % vergrößern und senkrecht mittig setzen. Unter den Rahmen ein Etikett wie „dazwischen: nichts“ oder „zu Hause sortieren: ungeprüft“; der Rahmen selbst bleibt leer.
3. **IDEE · 0,5–14,7 s · Der Fotoausschnitt schneidet Marias Hände ab.** Ihre Hände und der orange Becher liegen am linken Bildrand. Man sieht eine Geste, deren Ziel außerhalb des Bildes liegt. Zu sehen in `problem_01.png`.
   *Vorschlag:* Ausschnitt etwas nach rechts und oben verschieben, sodass Gesicht und Oberkörper tragen und die Hände bewusst herausfallen, oder das Foto am Rand weich enden lassen.

## 03 · mission

Fakten stimmen: 04/2025 private Recherche, 10/2025–06/2026 FH Kärnten, Villach, die Rollen der drei Gründer:innen und der Beirat ohne Namen. Die Zuordnung im Foto (v. l. Bernd, Anna, Florian) folgt dem Bildkatalog, den Dossier 1 H als selbst angesehen führt.

1. **SCHWÄCHE · 25–35 s · Die Überschrift „Das Gründungsteam“ steht über der Beirat-Spalte und nicht über dem Foto.** Darunter folgen nach einer Lücke von rund 100 px „Dazu ein Beirat …“ und die sechs Fächer. Der Beirat liest sich so als Teil des Gründungsteams. Zu sehen in `mission_11.png`.
   *Vorschlag:* Titel über das Foto setzen (Foto dafür 80 px tiefer) oder in der rechten Spalte ein eigenes Etikett „Beirat“ als Kopf der Liste; die Lücke zwischen Titel und Liste schließen.
2. **IDEE · 16–24,7 s · „2026 · Sopharmis Medical Solutions FlexCo“ am Zielpunkt.** Laut Dossier 1 A ist die Firmenbuchanmeldung erst eingereicht (11/2026) und die Eintragung offen; Dossier 1 J nennt zudem einen ungeklärten Widerspruch beim Sitz (Villach/Graz). Das Drehbuch verlangt diese Marke so, deshalb steht es hier nur als Frage an das Drehbuch. Zu sehen in `mission_08.png`.
   *Vorschlag:* Unterzeile „Firmenbuch angemeldet 11/2026“ oder „in Gründung“.
3. **IDEE · Technik · Das Teamfoto zoomt ohne `will-change`.** Nach einem Sprung weicht bei 28 s eine Pixelzeile ab (Vergleich in `raster/rueck_mission_01.png` gegen `raster/mission_56.png`). `problem` und `produkt` haben dafür eigens `will-change:transform`.
   *Vorschlag:* `.szene-mission .mi-foto img{will-change:transform}`.
4. **IDEE · 3,9–6,3 s · Der Uhrzeiger dreht in 2,4 s um 240°.** Das ist sichtbar schnell und widerspricht „Bewegung ruhig“ (Drehbuch Bildsprache). Zu sehen in `kontakt/03_mission.png`.
   *Vorschlag:* 90–120° in derselben Zeit.

## 04 · produkt

Die Abfolge der fünf Stationen trifft die Wörter genau, das Etikett „Zielbild (Designstudie)“ steht durchgehend, die App im Render ist weggeschnitten, und die Grenzen-Karten halten sich wörtlich an den Sprechtext.

1. **FEHLER · 0,4–46,6 s · Englischer Text im Zielbild.** Auf dem Gerätebildschirm im Render steht „Device Ready / Tap to Dispense“. Bis 15 s ist das groß und gut lesbar, danach klein, aber erkennbar. In derselben Szene zeigt der „Bildschirmentwurf“ (ab 33,8 s) denselben Gerätebildschirm deutsch und ganz anders gestaltet. Zu sehen in `produkt_04.png` und `produkt_02.png`.
   *Vorschlag:* Den Bildschirm im Render (`film/bilder/produkt-render.jpg`) retuschieren: neutrale helle Fläche mit Haken und „Bereit“, oder ein perspektivisch eingepasster Ausschnitt aus `produkt-bildschirm.jpg`. Der Text darf nicht im Bild bleiben.
2. **SCHWÄCHE · 25–31,8 s · Das Magazin im Zeichen „Sortieren“ hat 8 Fächer.** Stand laut Dossier 1 C/E ist 18, und die Szene `hardware` sagt „achtzehn Fächern“. Zu sehen in `produkt_11.png`.
   *Vorschlag:* 18 Speichen zeichnen (20° Teilung; die Drehschritte dann 20° statt 45°), oder die Fächer so andeuten, dass niemand zählt (z. B. nur ein Ausschnitt).
3. **SCHWÄCHE · 1,1–8,3 s · Titel getrennt: „Automatisierter Arznei-|mittelspender“.** Den Begriff, den sich alle merken sollen, sieht man nie am Stück. Zu sehen in `produkt_02.png`.
   *Vorschlag:* `&shy;` durch `<br>` nach „Automatisierter“ ersetzen. Bei 64 px passt „Arzneimittelspender“ in die 680-px-Spalte.
4. **SCHWÄCHE · 36,3–40,2 s · Das Zeichen „Ausgeben“ ist schwer zu lesen.** Zwei lose, senkrechte Striche (Fallschacht) schweben über einem Becher, der Knopf ist ein Punkt im Kreis ohne Bezug zum Gerät. Ohne Text erkennt man den Vorgang nicht. Zu sehen in `produkt_17.png`.
   *Vorschlag:* Den Schacht unten in eine Öffnung oder Gehäusekante münden lassen, den Becher in eine Nische stellen und den Knopf an die Gehäusekante setzen, gleiche Bildsprache wie das Kaffeevollautomat-Zeichen bei 5 s.
5. **IDEE · 36,6–46,6 s · Unterzeilen mit allein stehendem Schlusswort.** Betroffen sind „… im eigenen | Becher“ und „… Angehörige oder | Pflege“. Die zweite hat 7 Wörter, das Drehbuch erlaubt höchstens 6. Zu sehen in `produkt_17.png` und `produkt_20.png`.
   *Vorschlag:* `text-wrap:balance`; kürzen auf „Bleibt sie aus: Angehörige werden benachrichtigt“.
6. **IDEE · 44,4–46,6 s · Der Briefumschlag als Benachrichtigung legt einen Kanal fest (Brief/E-Mail).** Laut Dossier 1 J ist der Kanal offen. Zu sehen in `produkt_20.png`.
   *Vorschlag:* Ein neutrales Zeichen wie Glocke oder Sprechblase.
7. **IDEE · 33,8–36,3 s · Im Bildschirmentwurf steht eine Wirkstoffzeile in etwa 10 px Bildschrift.** Sie ist unlesbar und zieht trotzdem den Blick. Zu sehen in `kontakt/04_produkt.png` (34 s).
   *Vorschlag:* Ausschnitt ohne die untere Zeile (nur „Maria, Ihre Tabletten sind bereit“ und den Knopf).

## 11 · arbeitsweise

Die Hardware-Regeln stimmen mit Dossier 2 E überein (J70, USB-C des Pi, spannungslos stecken). Der korrigierte Satz und die „soll/geplant“-Karten folgen dem Wort.

1. **SCHWÄCHE · 13–18,5 s · Das Bild passt nicht zum Satz.** Gesprochen wird „mit einem Klick vom Dashboard“, gezeigt wird die Seite „Meine Aufgaben“ mit dem Knopf auf der Hauptstrang-Karte. In SoCoS ist „Zeit buchen“ ein Baustein der Übersicht (`frontend/src/ansichten/UebersichtBausteine.tsx`, Abschnitt „Zeit buchen“). „Meine Aufgaben“ liegt unter „Praktikanten“ (`frontend/src/App.tsx`); der Menüpunkt in der Zeichnung heißt anders als in der Anwendung. Zu sehen in `arbeitsweise_06.png` und `arbeitsweise_07.png`.
   *Vorschlag:* Bei 13 s die Markierung im Menü auf einen Eintrag „Übersicht“ springen lassen, oder Kopf und Menü auf „Übersicht“ stellen. Den Menüpunkt wie in der App benennen.
2. **SCHWÄCHE · 21,9–25,1 s · Das Schlussbild „Bleibt im Haus“ (alle vier Wörter drin, Schloss zu) steht nur etwa 0,3 s.** „Patent“ landet bei 24,8 s, das Schloss schnappt bei 24,6–24,85 s zu, und ab 25,1 s wird ausgeblendet. Die Pointe geht unter. Zu sehen in `arbeitsweise_11.png`.
   *Vorschlag:* Die Wörter je 0,5 s früher einfliegen lassen (21,4 / 22,0 / 22,6 / 23,2 s), das Schloss bei 24,0 s schnappen lassen und das Ausblenden auf 25,3 s legen.
3. **SCHWÄCHE · ganze Szene · Strichstärke 5 px statt 4 px wie in allen anderen geprüften Szenen** (`arbeitsweise.css`, Zeile 8: `--aw-strich:5px`). Im Schnitt mit `erste-tage` direkt danach fällt das auf. Zu sehen in `arbeitsweise_14.png` neben `erste-tage_04.png`.
   *Vorschlag:* `--aw-strich:4px`.
4. **IDEE · 27,1–33,5 s · Im Zeichen „Nur spannungslos stecken“ überlappen Blitz und Korallstrich die Oberkante des Steckers.** Das Zeichen ist klein und gedrängt. Zu sehen in `arbeitsweise_14.png`.
   *Vorschlag:* Den Blitz frei über die Steckverbindung setzen und das Zeichen auf rund 120 % vergrößern; Platz ist in der Karte.
5. **IDEE · Technik · Die Konstanten `AW_SATZ`, `AW_HAKEN` usw. stehen auf oberster Ebene** (`arbeitsweise.js`, Zeilen 11–28). Klassische Skripte teilen sich den globalen Namensraum. Trägt eine spätere Szene denselben Namen, wirft sie einen SyntaxError und fällt als Platzhalter aus. `problem` und `produkt` kapseln ihre Konstanten in einer IIFE.
   *Vorschlag:* Den Szenenkörper in `(function(){ … })();` einschließen.
6. **IDEE · 0,8 s · Gesprochen wird „Zum Schluss: So arbeiten wir.“, danach folgt aber noch `erste-tage`.** Das ist eine Frage an das Drehbuch, nicht an die Szene.
   *Vorschlag:* „Zum Schluss“ durch „Noch zwei Dinge“ oder Ähnliches ersetzen.

## 12 · erste-tage

Sauber bis auf einen Befund:

1. **SCHWÄCHE · 10,4–22,4 s · Abgehakte Zeilen treten auf 42 % Deckkraft zurück.** Die gedämpften Unterzeilen („Vertrag · Geheimhaltung · Datenschutz“, „vor der Hardware“) liegen dann bei etwa 2:1 Kontrast und sind nach der Kompression kaum lesbar. Am Ende (21,7 s) ist gerade die Zusammenfassung, die man mitnehmen soll, größtenteils blass. Zu sehen in `erste-tage_11.png`.
   *Vorschlag:* Auf 0,6 statt 0,42 zurücktreten lassen und bei 21,5 s alle vier Zeilen gemeinsam wieder auf volle Deckkraft bringen, als Schlussbild der Checkliste.

---

## Aus einem Guss?

Im Großen ja: Kopf, Farben, Etiketten in Mono-Versalien, selbst gezeichnete Linien mit runden Enden und dieselbe Wortmarke am Anfang (`willkommen`) und am Ende (`erste-tage`) halten die sechs Szenen zusammen. Kein Emoji, keine Schatten, Koralle nur für Probleme und Grenzen. Im Detail laufen sie an fünf Stellen auseinander:

- **Strichstärke:** 4 px überall, nur `arbeitsweise` hat 5 px (siehe dort).
- **Petrol der Linien:** `problem` und `produkt` zeichnen mit `--petrol-text` (dunkel), `willkommen`, `mission`, `arbeitsweise` und `erste-tage` mit `--petrol` (hell). Nebeneinander sieht man das: Die Tagesbox-Rahmen in `problem` wirken dunkler als die Zeitachse in `mission`.
  *Vorschlag:* Eine Regel festlegen, z. B. Linien `--petrol`, Schrift `--petrol-text`.
- **Titelgrößen:** Die Eröffnungstitel springen zwischen 64 px (`produkt`, `erste-tage`), 96 px (`willkommen`, `mission`, `arbeitsweise`) und 128 px („Maria, 81“). Dazu kommen frei gesetzte Größen außerhalb der Skala aus `kern.css`: 30, 36, 42, 44, 48, 52, 56, 88, 150 und 160 px. Am deutlichsten wird das bei `arbeitsweise` („So arbeiten wir.“ in 96 px) und `erste-tage` direkt danach („Deine ersten Tage“ in 64 px), beide im Kapitel „Dein Start“.
  *Vorschlag:* Den Eröffnungstitel einheitlich `.titel.gross` setzen und die Zwischengrößen auf 48 und 72 zusammenziehen.
- **Etikett der Bildstufe:** „Designkonzept“ (`problem`) und „Bildschirmentwurf“ (`produkt`) stehen in Grau, „Zielbild (Designstudie)“ (`produkt`) in Petrol. Innenabstand und Eckradius sind jeweils verschieden (6/14 px, 8/16 px, 4/12 px; Radius 8 bzw. 6 px).
  *Vorschlag:* Ein Stil für alle Bildstufen-Etiketten.
- **„Zurücktreten“:** Die Deckkraft liegt bei 0,22 (`problem`, Fr–So), 0,4 (`willkommen`, `arbeitsweise`) und 0,42 (`erste-tage`).
  *Vorschlag:* Einheitlich 0,4–0,6.

Am meisten fällt **`arbeitsweise`** heraus: dickere Striche, eine dichte UI-Zeichnung mit Mauszeiger, Karten im `.karte`-Grau statt freier Linien. `produkt` ist die vollste Szene, bleibt aber in der Linienführung bei den anderen.
