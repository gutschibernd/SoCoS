# Befunde B — Szenen `hardware`, `elektronik`, `kabelbaum`, `zielbild`, `stand`

Prüfung am 2026-11-21. Grundlage: Drehbuch.md, film/LIESMICH_Szenen.md, material/01 und 02.
Bilder: `ausgabe/pruefung_b/kontakt/<nn>_<kennung>.png` (Kontaktbogen, 2-s-Raster),
`ausgabe/pruefung_b/stand/<kennung>_NN.png` (Standbilder 1920 × 1080, Zeiten siehe Anhang),
`ausgabe/pruefung_b/quelle/raster.png` (Stichbilder aus dem Fusion-Quellvideo).

Stufen: **FEHLER** = muss vor der Weitergabe behoben werden · **SCHWÄCHE** = sichtbar besser machbar · **IDEE**.

## Was für alle fünf Szenen geprüft wurde und sauber ist

- **Sprechtext:** Skript-Vergleich mit dem Drehbuch: alle 36 Zeilen wörtlich gleich, alle Zeiten gleich,
  auch die Anführungszeichen. `kennung`, `kapitel`, `titel`, `dauer` und `stand` stimmen in allen fünf Szenen
  mit der Tabelle überein. Am Ende jeweils mindestens 1,0 s Ruhe, Beginn nie vor 0,8 s.
- **Verbotene Wörter:** keines im Sprechtext oder im eingeblendeten Text. „Buffer“, „Vakuumgreifer“ und
  „Einfüllstutzen“ stehen nur im Kommentar von `hardware.js`. Die Texttafeln des Quellvideos sind
  vollständig herausgeschnitten (alle Kapitelstellen angesehen), keine Fußzeile und kein Kapitelschild im Bild.
- **Technik:** kein `setTimeout`/`setInterval`/`requestAnimationFrame`/`transition`/SMIL/`Date`/Zufall.
  Das „Zittern“ in `zielbild` ist eine feste Sinus-Funktion. `zeit()` in `kabelbaum` ist rein.
  Alle CSS-Regeln beginnen mit `.szene-<kennung>`, alle `@keyframes` tragen das Präfix, Masken-IDs auch.
  Feste Farbwerte gibt es nur als `--kabelbaum-ader-…`. Keine Konsolenmeldungen beim Rendern.
  Dieselbe Stelle nach einem Sprung ergibt dasselbe Bild (für alle fünf Szenen bitgleich verglichen).
- **Zonen und Schrift:** kein Text in den Zonen oben/unten, nichts außerhalb der Ränder, nichts unter 24 px.
- **Koralle:** nur für Fehler, Sperrzonen und „noch nicht vorliegt“, nie als Schmuck.
- **Partner/Preise:** keine Partner-, Träger-, Konfektionärs- oder Platinenfertigernamen, keine Preise
  (zu „JST“ siehe `kabelbaum`).

---

## 06 · `hardware`

Inhaltlich passt das Video zu jedem Satz. Greifer senkt sich und hebt die Tablette (16,5/19,7 s), die
Tablette rutscht in den Puffer (22,5/24,7 s), liegt dann im Becher (28 s), der Einsatz kommt seitlich heraus (36,2 s).

| Stufe | Zeit | Befund | Bild | Vorschlag |
|---|---|---|---|---|
| SCHWÄCHE | 37,0–46 s | Der Titel in der Spalte wird als „Gesamt-/ansicht“ getrennt (weiches Trennzeichen, 64 px in 340 px Spalte). Es ist der einzige getrennte Titel im ganzen Block. | `stand/hardware_24.png` | Kürzeres Wort („Von außen“) oder diesen einen Titel auf `--g-untertitel` setzen. |
| SCHWÄCHE | 31,5–33 s | Am rechten Videorand steht ein einzelnes großes „S“: Reste des SOPHARMIS-Schriftzugs auf der abgenommenen Seitenwand. Das wirkt wie ein Bildfehler. | `kontakt/06_hardware.png` (32,0 s), `stand/hardware_21.png` | Ausschnitt f im `hardware_schnitt.sh` etwa 60 px weiter links beschneiden oder den Abschnitt 0,8 s später beginnen. |
| SCHWÄCHE | 25,5–30,5 s | Der Satz sagt „öffnet sich die Ausgabe“, im Bild öffnet sich nichts, die Tablette ist nur schon im Becher (das Quellvideo hat an dieser Stelle „wartet im Puffer, bis der Nutzer am Taster bestätigt“). | `stand/hardware_16.png`, `_17.png` | Ausschnitt so wählen, dass Puffer und Becher gleichzeitig im Bild sind und der Fall zu sehen ist. Sonst die Spaltenzeile auf „Aus dem Puffer in den Becher“ ändern. |
| IDEE | ganze Szene | Das Etikett „Schnittansichten aus dem CAD“ steht auch über Explosions- und Außenansicht (0–7,5 s, 37–46 s), und „Stand 17.11.2026“ steht doppelt (Kopfzeile und Etikett). | `stand/hardware_01.png` | „Ansichten aus dem CAD (Fusion)“ ohne Datum. |
| IDEE | 37–46 s | 9 s Standbild. Bewegung gibt es nur durch 4,5 % Zoom, das liegt an der Grenze der 4-s-Regel. | `kontakt/06_hardware.png` | Die Hinweiskarte oder die sechs Punkte als letzte Bewegung ein zweites Mal kurz hervorheben. |

## 07 · `elektronik`

Fachlich passt alles zu Dossier 2. Die Kette Netzteil 12 V → SB → MB stimmt, ebenso Pi am Flachband,
MB → PB/VB/Antriebe, **3 Servos**, Schienen 12 V/5 V/3,3 V auf der MB, eigener Controller für Schrittpulse,
Servos und Sensoren. Der „Leser für den Becher“ ist das RFID der PB. Phasen 1–5 erledigt, 6 läuft seit
17.11.2026, 7 Firmware und Inbetriebnahme. Kein 230 V im Gerät.

| Stufe | Zeit | Befund | Bild | Vorschlag |
|---|---|---|---|---|
| SCHWÄCHE | 9,2–16 s | Das ganze Vorher-Bild fällt auf 35 % Deckkraft, auch die Beschriftungen „Raspberry Pi“, „Servo“, „Lift“, „Schraubklemmen“. Gerechnet sind das 1,6:1 (gedämpft) bzw. 2,0:1 (Tinte). Die Korall-Marken beziehen sich aber genau auf diese Teile („Spannung bricht ein“ neben dem kaum lesbaren „Servo“). | `stand/elektronik_05.png`, `_06.png` | Nur die Adern zurücktreten lassen, Beschriftungen und Umrisse bei mindestens 70 % halten. |
| SCHWÄCHE | 47–53,5 s | Die Zeitleiste zeigt 8 Phasen, benannt sind aber nur 6 und 7. Phase 8 heißt nur „offen“, 1–5 nur „erledigt“. Ein Neuling erfährt nicht, wohin die Leiste führt. | `stand/elektronik_22.png` | Unter 8 „Rev B und Pilotgeräte“ (Dossier 2 B). Für 1–5 genügt „Planung, Schaltplan, Layout“ unter der Klammer. |
| IDEE | 21,5–26,5 s | Auf der Leitung SB → MB steht „12 V · 5 V“. Die SB liefert auch die 5,4 V für die Servos (Dossier 2 A). | `stand/elektronik_10.png` | Lassen oder „12 V · 5 V · 5,4 V“. Bei der Vereinfachung bleiben ist vertretbar. |
| IDEE | 54–61 s | „nur 12 V“ steht unter der SB im Gerät und lässt sich so lesen, als gäbe es im Gerät nur 12 V. Dort gibt es auch 5 V und 3,3 V. | `stand/elektronik_25.png` | „12 V herein“ oder das Etikett an die Leitung an der Gerätekante setzen. |
| IDEE | 53,6–54,1 s | Zwischen Fahrplan und Netzkarte ist das Bild für etwa 0,3 s leer (Ausblenden und Einblenden überlappen nicht). | `kontakt/07_elektronik.png` (54,0 s) | Die Netzkarte schon bei 53,7 s einblenden. |

## 08 · `kabelbaum`

Fachlich stimmt fast alles mit Dossier 2. 19 Kabel in der richtigen Zusammensetzung (K01, K03–K09, K12,
K15–K19, K21–K23, K25, K26). K16 MB J11 ↔ VB J60, XHP-8, Belegung 12 V · Masse · 3,3 V · Masse · SDA · SCL ·
Pumpe · Ventil. Aderfarben nach D86. Pin 1 ist das eckige Lötauge. Längenregel 457 + 15 % = 69 mm, auf 10 mm
aufgerundet 530 mm. 1:1-Prüfprotokoll, Servo-Anschlussstück mit Schrumpfschlauch (1 rot, 2 gelb, 3 schwarz).
Stand „Anfragepaket fertig, noch nicht bestellt“ (17.11.2026).

| Stufe | Zeit | Befund | Bild | Vorschlag |
|---|---|---|---|---|
| SCHWÄCHE | 38,5–45 s | Das Kabelblatt nennt „L = 530 ± 10 mm“ (Musterlänge). Die Anfrage bestellt K16 mit 560 ± 10 mm (Dossier 2 C), und laut Dossier entsteht das Blatt nach der Bestelllänge. Wer später das echte Blatt neben den Film legt, sieht zwei Zahlen. | `stand/kabelbaum_17.png` | Klären, welche Länge das Blatt aus `sheet.js` trägt. Trägt es die Bestelllänge, auf 560 ± 10 mm ändern, dann ist es ein FEHLER. Sonst „Musterlänge 530 ± 10 mm“ ausschreiben. |
| SCHWÄCHE | 14,2–16 s | Die Leitung vom Pin-1-Ring zum J11-Kasten streift die Unterkante von „HAUPTPLATINE MB · VON OBEN“. Das ist eine Leitung durch eine Beschriftung. | `stand/kabelbaum_05.png` | Das Etikett 20 px höher setzen oder die Leitung erst rechts vom Text ansetzen (z. B. senkrecht hoch, dann waagrecht). |
| SCHWÄCHE | 45,5–51 s | Das Crimpbild ist kaum zu lesen: drei leere Rechtecke, zwei Bögen, eine rote Ader. Dass die Hülse die Ader umschließt, sieht man nicht. „Kontakt“ steht an einem leeren Kasten, der mit der Hülse nicht verbunden ist. | `stand/kabelbaum_20.png`, `_21.png` | Den Kontakt als ein zusammenhängendes Teil zeichnen (Hülse + Steckteil), die Zange als Backen, nicht als Kasten. Oder das Crimpbild weglassen: Der Satz spricht nur von „gefertigt und geprüft“, das Prüfprotokoll allein trägt ihn. |
| SCHWÄCHE | 44,3–45 s | Die zwei „Etiketten“ auf dem Kabelblatt sind weiße senkrechte Balken quer über alle acht Adern. Als Etikett erkennt man sie nicht, sie sehen aus wie ein Zeichenfehler. | `stand/kabelbaum_17.png` | Ein kleines beschriftetes Fähnchen an einer Ader („K16“) statt der Balken. |
| SCHWÄCHE | 7,2 s, 8,8 s, 45,6 s | „JST XH · JST VH“, „J11 · JST XH · 8-POLIG“ und „KONTAKT JST XH“ nennen einen Herstellernamen. Das Drehbuch verbietet Lieferantennamen. JST ist zwar Bauteilhersteller, aber vorgeschriebene Bezugsquelle („nur JST-Originalteile“). | `stand/kabelbaum_02.png`, `_05.png` | Entscheiden lassen. Im Zweifel „XH · VH“ bzw. „J11 · XH · 8-polig“: Dem Neuling fehlt dadurch nichts. |
| IDEE | 0,8–8 s | Ist „verriegelnd“ auch für JST XH fachlich haltbar? XH hält nach meinem Kenntnisstand über eine Reibrastung, eine echte Verriegelung hat VH. Sprechtext und Dossier sagen „verriegelnd“. | `stand/kabelbaum_02.png` | Bernd fragen. Gilt es nur für VH, Drehbuch und Bild anpassen. |
| IDEE | 27–29 s | Drei hellpetrol Linien („Strang“) enden in offenen Kreisen frei im Raum. Sie sind nirgends erklärt und lenken von K16 ab. | `stand/kabelbaum_10.png` | Ein Wort „Strang“ daneben oder weglassen. |
| IDEE | 0,3–38 s | Im Quader liegt die SB rechts neben der MB. Laut Dossier (CAD 17.11.) sitzt sie links daneben. Das Bild ist als „schematisch“ beschriftet. | `stand/kabelbaum_02.png` | Wenn ohne Aufwand möglich, spiegeln. Kostet es Aufwand, lassen. |

## 09 · `zielbild`

Daten einzeln gegen Dossier 1 geprüft: „2026 · Laboraufbau, Patentanmeldung“ (D, Roadmap 2026),
„bis 03/2027 · Prototyp, 3. Designgeneration“ (D/E, 19.11.), „2027 · Piloten · 1 in Vorbereitung,
2 vorbehaltlich Förderzusage“ (E, SVS 19.11.), „frühestens Mitte 2028 · Zulassung“ (E). Alle belegt.
Geplantes ist gestrichelt, Erreichtes durchgezogen, der Stempel „GEPLANT – KEINE ZUSAGEN“ steht die ganze Einstellung.
Dosetten-Modul „in Entwicklung“ ist durch FS 16.11. belegt.

| Stufe | Zeit | Befund | Bild | Vorschlag |
|---|---|---|---|---|
| SCHWÄCHE | 26,5–40,5 s | Abgehandelte Wegmarken fallen auf 42 % Deckkraft. Dadurch liegt das kleine Etikett „GEPLANT“ an der Marke 03/2027 bei 1,8:1 und ist im Schlussbild des Fahrplans praktisch weg. Laut CSS-Kommentar soll der Fahrplan am Ende „als Ganzes“ und „lesbar“ stehen. | `stand/zielbild_13.png`, `_17.png` | Deckkraft auf etwa 70 % anheben (gedämpft hält dann rund 3:1) oder „geplant“ von der Abblendung ausnehmen. |
| SCHWÄCHE | 16,7–40,5 s | „heute · 21.11.2026“ steht im Bild, oben rechts steht „Stand: 19.11.2026“. Zwei verschiedene Daten gleichzeitig, und „heute“ ist ab morgen falsch. | `stand/zielbild_10.png` | Nur „heute“ ohne Datum (die Kopfzeile trägt das Datum) oder „Stand 19.11.2026“. |
| SCHWÄCHE | 2,5–14,5 s | Im Zielbild-Haus steht ein Haken. In `stand`, `elektronik` und `kabelbaum` heißt der Haken „liegt vor / erledigt / geprüft“. Hier steht er an einem Ziel, das ausdrücklich noch nicht erreicht ist. | `stand/zielbild_05.png` | Haken weglassen oder durch ein Herz/eine Person im Haus ersetzen. |
| SCHWÄCHE | 3,5–14,5 s | Die drei unteren Stufen tragen ihren Text **auf** der Trittfläche, die oberste („Unser Zielbild · sichere Medikation zu Hause“) **darunter**, im Raum unter dem Haus. So liest sich die Treppe uneinheitlich. | `stand/zielbild_05.png` | Den Zieltext rechts neben das Haus oder über das Dach setzen. |
| IDEE | 15–40,5 s | Der Fahrplan liegt als schmales Band zwischen y ≈ 560 und 800. Darüber bleiben rund 40 % der Fläche leer, die Marken stehen in 28 px. | `kontakt/09_zielbild.png` | Weg in die Bildmitte schieben, Marken auf 32 px. |
| IDEE | 26,5–35,5 s | Die Marke „2027 · Piloten“ trägt kein eigenes „geplant“, nur den gestrichelten Punkt und den Stempel. | `stand/zielbild_14.png` | Kleines Etikett „geplant“ wie bei 03/2027. |

## 10 · `stand`

Jedes Datum einzeln nachgesehen: Vereinzelung 19.11. (E), PCT 11.11. (E, PD3), 31 Interviews 11.11. (E),
Fokusgruppen 30.09. (E), Platinen 17.11. (D Dossier 2), Kabelbaum 17.11. (D Dossier 2), Zuverlässigkeit 19.11.,
Alltagstest 19.11., Testkund:innen 30.09., Zulassung 19.11. Alle Daten sind als Datum der Quelle belegt.

| Stufe | Zeit | Befund | Bild | Vorschlag |
|---|---|---|---|---|
| **FEHLER** | 8,15 s (und alle Zeilen) | Die Datumsspalte hat keinen Kopf. Ein Neuling liest „PCT-Patentanmeldung eingereicht · 11.11.2026“ als Tag der Einreichung, „31 Tiefeninterviews geführt · 11.11.2026“ als Tag der Interviews. Beides ist falsch: Die Anmeldung stand schon im Businessplan vom 30.09., die Interviews liegen davor. Das Bild behauptet damit etwas, das kein Dossier hergibt. | `stand/stand_05.png` | Über beide Datumsspalten ein Etikett „Stand der Quelle“ (24 px, gedämpft) setzen, oder vor jedes Datum „Stand“ schreiben. |
| **FEHLER** | 17,5 s | Die Zeile heißt „Kabelbaum fertig geplant, 19 Kabel“. Laut Dossier 2 D ist das Anfragepaket fertig, offen sind aber noch die Typen von Netzbuchse, Hall-Sensor, Ringtaste und Greifer-Kontakt. Die Szene `kabelbaum` sagt selbst, dass die Längen erst nach dem Muster feststehen. Das Drehbuch-Bild verlangt nur „Kabelbaum geplant (19 Kabel)“. Das Bild sagt also mehr, als belegt ist. | `stand/stand_07.png`, `_08.png` | Zeile auf „Kabelbaum geplant, 19 Kabel“ oder „Kabelbaum: Anfrage fertig, 19 Kabel“. Den Sprechtext („fertig geplant“) im Drehbuch nachziehen lassen, das ist eine Sache für den Drehbuch-Verantwortlichen. |
| SCHWÄCHE | 20–34 s | Die linke Spalte fällt auf 45 % Deckkraft. Text und Daten liegen dann bei 1,9–2,6:1, laut CSS-Kommentar sollen beide Spalten „nebeneinander lesbar bleiben“. | `stand/stand_11.png`, `_14.png` | Deckkraft auf etwa 70 %, oder nur die Haken und Daten abblenden, den Text nicht. |
| SCHWÄCHE | 20–34 s | Die vom Drehbuch verlangte Zeile „Firmware und Inbetriebnahme offen“ fehlt. Begründet wird das damit, dass der Sprechtext sie nicht nennt. Dieselbe Regel wird aber bei „frühestens Mitte 2028“ und „PCT-“ nicht angewandt (beides wird hier nicht gesprochen). Firmware ist der wichtigste offene Punkt für Praktikant:innen in der Technik. | `stand/stand_14.png` | Mit dem Drehbuch-Verantwortlichen klären: die Zeile aufnehmen (Dossier 2 D, 17.11.2026) oder im Drehbuch streichen. |
| IDEE | 5,5–34 s | Die Listen füllen nur die obere Hälfte, das untere Drittel der Fläche bleibt leer, Zeilentext 28 px. | `stand/stand_14.png` | Zeilen auf 32 px und mehr Zeilenabstand. Die Spalten tragen die ganze Szene. |

---

## Aus einem Guss?

**Im Großen ja.** Palette, Schriften, Etiketten in Mono-Versalien Petrol, Mint-Hervorhebung des aktiven
Blocks, Kopf- und Untertitel-Zone stimmen überall. Sprechtext und Bild laufen in allen fünf Szenen sauber
zusammen. Ausreißer:

1. **Strichstärke:** `elektronik`, `zielbild` und `stand` zeichnen mit 4 px, `kabelbaum` mit 3 px, die
   Punktleiste in `hardware` ebenfalls mit 3 px. Ausgerechnet die zwei Szenen eines Kapitels (`elektronik` →
   `kabelbaum`) liegen nebeneinander und unterscheiden sich sichtbar. → `kabelbaum` auf 4 px.
2. **Titel:** `elektronik`, `zielbild` und `stand` tragen oben links einen Titel in 64 px. `kabelbaum` hat ein
   Etikett und darunter „in sechs Schritten“ in 44 px in der linken Spalte, also kleiner und als Satzende.
   `hardware` hat oben gar keinen Titel. Beim Wechsel `elektronik` → `kabelbaum` springt die Kopfhöhe.
   → In `kabelbaum` „Der Kabelbaum in sechs Schritten“ als `.titel` über die Breite, die Schrittleiste darunter.
3. **Zurücktreten:** Vier verschiedene Deckkräfte für dasselbe Mittel: 0,3 (`kabelbaum`), 0,35 (`elektronik`),
   0,42 (`zielbild`), 0,45 (`stand`). Alle liegen mit Text unter 2,6:1. → Ein Wert für alle (etwa 0,7) und
   Beschriftungen nie mit abblenden.
4. **Haken-Bedeutung:** Überall heißt der Haken „liegt vor / erledigt“, nur im Zielbild-Haus steht er an etwas
   Geplantem (siehe `zielbild`).
5. **Gewollt anders:** `zielbild` ist als Stiftskizze gezeichnet (Drehbuch: „bewusst wie mit dem Stift“).
   Das fällt auf, aber erkennbar mit Absicht. Der Stempel (Mono 30 px, Tinte, schräg) ist das einzige Etikett,
   das vom Etikettenstil abweicht, und das passt zur Skizze.

---

### Anhang: Zeiten der Standbilder (`ausgabe/pruefung_b/stand/`)

- hardware 01–25: 1.1, 7.2, 7.75, 8.3, 10.5, 12.7, 13.25, 13.8, 16.5, 19.7, 20.25, 20.8, 22.5, 24.7, 25.25, 25.8, 28, 30.2, 30.75, 31.3, 32, 36.2, 36.75, 37.3, 44.2
- elektronik 01–26: 1.1, 8.2, 8.75, 9.3, 12.5, 15.7, 16.25, 16.8, 20.7, 21.8, 26.2, 26.75, 27.3, 32.5, 36.2, 36.75, 37.3, 44.5, 46.2, 46.75, 47.3, 53.2, 53.75, 54.3, 59.7, 60.5
- kabelbaum 01–24: 1.1, 7.7, 8.25, 8.8, 15.7, 16.25, 16.8, 21.8, 22.6, 28.2, 28.75, 29.3, 35, 37.7, 38.25, 38.8, 44.7, 45.25, 45.8, 46.6, 50.7, 51.25, 51.8, 61.2
- zielbild 01–24: 1.1, 5.7, 6.25, 6.8, 14.2, 14.75, 15.3, 20.2, 20.75, 21.3, 25.7, 26.25, 26.8, 35.2, 35.75, 36.3, 40.2, 40.75, 41.3, 48.2, 48.75, 49.3, 52.5, 53.5
- stand 01–19: 1.1, 4.7, 5.25, 5.8, 14.7, 15.25, 15.8, 19.2, 19.75, 20.3, 29.7, 30.25, 30.8, 33.7, 34.25, 34.8, 35.5, 40.2, 41.5

Kontraste gerechnet (auf Weiß): Koralle 3,72:1 (zulässig nur ab 24 px, so verwendet) · gedämpft 5,66:1 ·
gedämpft bei 35/42/45 % Deckkraft 1,65/1,84/1,94:1 · Tinte bei 35/45 % 2,02/2,55:1.
