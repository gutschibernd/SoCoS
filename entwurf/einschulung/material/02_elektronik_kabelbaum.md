# Material-Dossier 02 · Elektronik V3 („FullPCB“) und Kabelbaum

Zusammengestellt am 2026-11-21 als Rohmaterial für ein animiertes Einschulungsvideo (Praktikanten).
Nur Vorhandenes, verdichtet. Nichts davon ist neu entschieden. Preise und Lieferantenkonditionen sind bewusst weggelassen.

Quellordner (im Folgenden `FullPCB/`):
`/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/10_Produkt_Entwicklung/10_AMS_Produktakte/30_Entwicklung/32_Elektronik/3_Entwicklung_Umstieg_FullPCB`

Neuester Stand in den Unterlagen: 2026-11-17 (Fahrplan, Übersicht 21:10 Uhr, Kabelbaum-Werkzeug 20:33 Uhr), Nachtrag 2026-11-18 (Bestückungsvorschau), Angebot Kabel 2026-11-20 (nur als Datei vorhanden, Inhalt nicht maschinenlesbar).

Markierungen: **[LÜCKE]** = in den Unterlagen nicht vorhanden · **[WIDERSPRUCH]** = Unterlagen sagen Verschiedenes · **[VERALTET]** = Datei zeigt einen überholten Stand.

---

## A. Das System in einem Absatz

Das Gerät (AMS, Arzneimittelspender) bekommt statt Lochraster, Schraubklemmen und Einzeladern **vier eigene Platinen**, die nur über **steckbare Einzelkabel** verbunden sind. Ein externes 12-V-Netzteil speist die **Spannungsplatine SB**; sie macht daraus 5,1–5,3 V (Rechner, USB, Logik) und 5,4 V (Servos) und gibt alles über ein kurzes Kabel an die **Hauptplatine MB**. Auf der MB sitzen der **Raspberry Pi 4** (über Flachbandkabel), ein kleiner **IO-Controller RP2354B**, der Motoren, Servos und Sensoren direkt bedient, der **USB-Hub** und alle Stecker zu Antrieben und Sensoren. Hinter der Frontblende sitzt die **Panelplatine PB** (Taste, Ampel, Buzzer, RFID, IR-Sensor der Ausgabe), an der Pumpe die **Vakuumplatine VB** (Pumpe, Ventil, Drucksensor). Der Pi gibt nur noch Ziele vor; die Echtzeit erledigt der Controller.
(Quellen: `FullPCB/00_Uebersicht/Uebersicht_Elektronik_V3.html`, `02_Aenderungsauftrag_RevA2.md`, `20_Systemarchitektur/23_Schnittstellen_Steckverbinder/Steckerliste_v0.3.md`)

### Die Blöcke

| Kürzel | Name | Größe / Stand | Was es tut |
|---|---|---|---|
| SB | Spannungsplatine | 96 × 62 mm, 2 Lagen, 89 Bauteile, Rev A2 | 12-V-Eingang mit Sicherung 8 A, Verpol- und Überspannungsschutz; Wandler 5 V / 6 A (Stufen 5,10 · 5,20 · 5,30 V, ab Werk 5,20 V, D111); Wandler 5,4 V / 3 A für Servos, schaltbar; Status-LEDs, 9 Messösen fürs Oszilloskop (MP1–MP9), 3 Strombügel für die Stromzange (JP10 12 V, JP11 5 V, JP12 5,4 V) |
| MB | Hauptplatine | 165 × 122 mm, 4 Lagen, 409 Bauteile, Rev A2 | 3,3 V aus 5,1 V; alle 12-V-Abgänge mit eigenen Sicherungen; Netzausfall-Erkennung; Pi-Anschluss J2; IO-Controller; Steckplatz TMC2209 (Lift); Anschluss MKS SERVO42D (Karussell); Servo-Ausgänge; Sensoreingänge mit Filter und Schmitt-Trigger; USB-Hub USB2514B mit 4 Ports |
| Pi 4 | Raspberry Pi 4 (Zukauf) | in gedruckter Halterung über der MB, verschraubt | Anwendung, Display, Netz; gespeist über die 5-V-Pins aus der MB (nie über seine USB-C-Buchse, D66) |
| IO-Controller | RP2354B auf der MB | Hardware fest, Firmware offen | Schrittpulse und Rampen, Servo-PWM, Buzzer-Ton, liest Endschalter und Vakuumsensor, stoppt selbst |
| PB | Panelplatine | 60 × 40 mm, 2 Lagen, Rev A | Ringtaste (J51), Ampel rot/gelb/grün (auf der Platine und J53), Buzzer (auf der Platine und J54), RFID RC522 (J52), IR-Sensor FC-51 der Ausgabe (J55) |
| VB | Vakuumplatine | 72 × 50 mm, 2 Lagen, Rev A | Pumpe über FET (J61), Ventil über FET (J62, Ventil sitzt in gedruckter Halterung auf der Platine, D76), Drucksensor XGZP6859D auf der Platine (I²C), 4 Reserve-Leitungen über TCA9534 (J63) |
| Display | 7″ HDMI-Touch (Zukauf) | – | Bild über HDMI vom Pi, Touch über USB am Hub |
| Antriebe | Lift NEMA 11 an TMC2209 · Karussell MKS SERVO42D (closed loop, NEMA 17) · 3 Servos | Zukauf | D5, D115 |
| LTE | USB-Modul, geplant bis 03/2027 | nicht in Rev A2 | Platz am Hub (Port 3) vorgesehen |

### Block → verbunden mit → worüber

| Block | verbunden mit | worüber |
|---|---|---|
| Netzteil 12 V (extern, D8/D20) | SB J70 | Kabel K01, JST VH 2 (12 V · Masse), AWG 16, von der Netzbuchse in der Rückwand |
| SB J71 | MB J1 | Kabel K25, JST VH 8, 1:1: 12 V · Masse · 5,1 V · 5,1 V · Masse · Masse · 5,4 V · Masse; bis 6 A auf 5,1 V; ≤ 10 cm (D99) |
| SB J72 | MB J19 | Kabel K26, JST XH 5: Servo-Freigabe (MB → SB) · Masse · „5 V in Ordnung“ (SB → MB) · Masse · frei |
| MB J2 | Pi 4 | 40-poliges Flachbandkabel 1:1 (Zukauf, 8–10 cm). Pi ↔ Controller über UART0, Pi programmiert Controller über SWD, SPI0 + Reset gehen zum RFID auf der PB |
| MB J16 | Pi 4 USB | kurzes USB-A → USB-C-Kabel mit Winkelstecker (Zukauf) → Hub auf der MB |
| MB J17/J18 | Display-Touch, Scanner, LTE, Kamera | USB-A-Doppelbuchsen, je Port eigene Strombegrenzung |
| MB J10 | PB J50 | Kabel K15, XH 16, 1:1: 5 V, 3,3 V, Taste, LED, Ampel ×3, Buzzer, SPI (SCLK/MOSI/MISO/CE0), RFID-Reset, IR-Analogsignal |
| MB J11 | VB J60 | Kabel K16, XH 8, 1:1: 12 V · Masse · 3,3 V · Masse · I²C SDA · SCL · Pumpe-PWM · Ventil |
| MB J5 | Karussell-Treiber MKS SERVO42D | Kabel K06, XH 10 → offene Litzen: 12 V ×2, Masse ×2, COM 5 V, STP, DIR, EN |
| MB J3 | Lift-Motor NEMA 11 | Motorkabel K02, kommt mit dem Lift (XH 4) |
| MB J4 / J28 / J29 | Lichtschranke Lift oben / unten / Greifer-Kontakt | K03 / K04 / K05 (K05 hochflexibel, fährt 100 mm mit) |
| MB J6 / J30 / J31 | Homing Karussell / Rutsche auf / Rutsche zu | K07 / K08 / K09 |
| MB J9 | Hall-Sensor Deckel Einfüllstutzen | K12 |
| MB J24 / J25 / J26 | Servo 1 Rutsche / Servo 2 Ausgabeklappe / Servo 3 Einfüllstutzen (Riegel) | K17 / K18 / K19, am Servo JST SM 3 |
| PB J51 / J52 / J55 | Ringtaste / RFID RC522 / IR-Sensor FC-51 | K21 / K22 / K10 (K10 kommt mit dem Sensor) |
| VB J61 | Pumpe TM40A | K23, an die Pumpe gelötet |

Frei, ohne Kabel (D115): MB J8, J27, J33; Reserve MB J7, J15, J34, VB J63; Optionen MB J12 Lüfter, J13 Lautsprecher (nicht bestückt), PB J53/J54.
Steckernummern gibt es im Gerät nur einmal: MB J1–J40, PB J50–J55, VB J60–J63, SB J70–J79 (D51, D100).

---

## B. Warum der Umstieg auf FullPCB

### Ausgangslage (Gerät V2 / Laboraufbau, Stand 2026-11-09)

Quelle: `FullPCB/10_Erkentisse_Bisher/Elektronik_Erkenntnisse_AMS_2026-11-09.md` (E1–E27), `ELEKTRONIK_BESTAND.md`

- Pi 4 mit SD-Karte, Steuerung direkt über die GPIOs; fast alle Pins belegt.
- Eine einzige eigene Platine (PressureBoard V2), sonst Schraubklemmen und Einzeladern; Verteilerplatte mit Klemmen.
- **E1:** Der Rutschen-Servo riss beim Anfahren die Versorgung herunter, der Pi startete in Schleife neu (Unterspannung).
- **E4:** Der Pi erzeugt die Schrittpulse in Python; der Lift verlor Schritte, Drehzahl auf 617 rpm begrenzt.
- **E5:** Fehler in der Software-PWM (lgpio) gefährdet Servos und Buzzer.
- **E15/E16:** Zwei Geräte, unterschiedlich (falsch) verdrahtet; Adern an Schraubklemmen vertauscht.
- **E8:** SD-Karte als Ausfallursache, keine Maßnahme gegen Verschleiß.
- **E2:** Beim Booten unbestimmte Pegel, Buzzer an, Ausgänge nicht sicher aus.

### Ziel (`00_Fahrplan_Elektronik_V3.md`, Abschnitt 1)

- Ein 12-V-Eingang, eigene Platinen, kodierte und verriegelnde Steckverbinder, konfektionierte Kabel.
- Keine Schraubklemmen mit Einzeladern mehr.
- Weg von der SD-Karte (zuerst am Pi 4 per USB-Boot und schreibgeschütztem System; CM4 später).
- Pi 4 jetzt, Compute Module 4 erst, wenn das Risiko klein ist.
- Termine (Bernd, 2026-11-09): Pi-4-Version bis 12/2026 · LTE bis 03/2027 · CM4-Versuch bis 04/2027 · Pilot ab 05/2027 (etwa 10 Geräte, Pi 4).

### Phasen mit Daten (`00_Fahrplan_Elektronik_V3.md`, Abschnitt 4 und 7; Übersicht)

| Phase | Inhalt | Stand |
|---|---|---|
| 1 | Was bauen wir | erledigt 2026-11-09 |
| 2 | Anforderungen | erledigt 2026-11-09 |
| 3 | Architektur und Stecker (Blockschaltbild, Steckerliste, Leistungsbudget, Messen am Gerät) | erledigt 2026-11-09 |
| 4 | Schaltplan | Rev A freigegeben 2026-11-10, 19:27; Rev A2 gezeichnet und geprüft 2026-11-16 |
| 5 | Bauraum und Layout | Rev A 2026-11-11; Rev A2 neu verlegt 2026-11-16; abgeschlossen 2026-11-17 (CAD: passt ohne Kollision) |
| 6 | Fertigung Rev A2 und Kabelbaum-Muster | **läuft seit 2026-11-17** (Platinen bestellt, Kabelbaum angefragt) |
| 7 | Firmware und Inbetriebnahme | offen (grob 12–20 Arbeitstage) |
| 8 | Rev B und Pilotgeräte | offen |

Nebenstränge: SD-Ausstieg am Pi 4 (offen, etwa 1 Tag), CM4-Evaluierung, MB mit CM4-Sockel (Versuch bis 04/2027).

Wichtige Wendepunkte für die Erzählung:
- 2026-11-12: Wunsch W1 – Versorgung auf eigene Platine.
- 2026-11-16: **Rev A wird nicht bestellt, stattdessen Rev A2** mit vierter Platine SB, ohne Echtzeituhr (Zeit kommt aus dem Netz), MB ganz neu verlegt (D94–D104).
- 2026-11-17, 20:40: alle vier Platinen bestellt.

---

## C. Kabelbaum

### Was er verbindet

19 Einzelkabel im Kabelbaum plus 2 Kabel, die mit dem Gerät kommen (K02 Lift, K10 FC-51); jedes Kabel an beiden Enden steckbar, keine gebündelten Äste, keine Spleiße (D83, D90, D115, D124). Gesamt je Satz etwa 8,95 m Musterlänge bzw. 9,52 m Bestelllänge, 34 Clips je Gerät (Stand 2026-11-17, 20:40, `60_Kabelbaum/Uebergabe_Kabelbaum.md`). Bestellt werden 5 Sätze plus Servo-Anschlussstücke.

| Kabel | von | nach | Stecker Platine → Gegenseite | Adern | Bestelllänge (RFQ) |
|---|---|---|---|---|---|
| K01 | SB J70 | Netzbuchse Rückwand | VHR-2N → Flachsteckhülsen 4,8 mm | 2 × AWG 16 | 380 ± 10 |
| K03 | MB J4 | Lichtschranke Lift oben | XHP-3 → XHP-3 | 3 × AWG 24 | 480 ± 10 |
| K04 | MB J28 | Lichtschranke Lift unten | XHP-3 → XHP-3 | 3 × AWG 24 | 340 ± 10 |
| K05 | MB J29 | Greifer-Kontakt (bewegt 100 mm) | XHP-3 → XHP-3, hochflexibel | 3 × AWG 24 | 890 ± 10 |
| K06 | MB J5 | MKS SERVO42D | XHP-10 → offene Litzen | 8 × AWG 22/24 | 235 ± 5 |
| K07 | MB J6 | Lichtschranke Homing | XHP-3 → XHP-3 | 3 × AWG 24 | 320 ± 10 |
| K08 | MB J30 | Lichtschranke Rutsche auf | XHP-3 → XHP-3 | 3 × AWG 24 | 600 ± 10 |
| K09 | MB J31 | Lichtschranke Rutsche zu | XHP-3 → XHP-3 | 3 × AWG 24 | 590 ± 10 |
| K12 | MB J9 | Hall-Sensor Deckel | XHP-3 → offenes Ende (angelötet) | 3 × AWG 24 | 1110 ± 10 |
| K15 | MB J10 | PB J50 | XHP-16 ↔ XHP-16 | 16 × AWG 24 | 480 ± 10 |
| K16 | MB J11 | VB J60 | XHP-8 ↔ XHP-8 | 8 × AWG 22/24 | 560 ± 10 |
| K17 | MB J24 | Servo 1 Rutsche | XHP-3 → SMR-03V-B (Stifte) | 3 × AWG 22/24 | 860 ± 10 |
| K18 | MB J25 | Servo 2 Ausgabeklappe | XHP-3 → SMR-03V-B | 3 × AWG 22/24 | 800 ± 10 |
| K19 | MB J26 | Servo 3 Einfüllstutzen | XHP-3 → SMR-03V-B | 3 × AWG 22/24 | 770 ± 10 |
| K21 | PB J51 | Ringtaste mit LED | XHP-4 → SMP-04V-BC (Buchsen) | 4 × AWG 24 | 125 ± 5 |
| K22 | PB J52 | RFID RC522 | XHP-7 → offenes Ende (angelötet) | 7 × AWG 24 | 470 ± 10 |
| K23 | VB J61 | Pumpe | VHR-2N → offenes Ende (angelötet) | 2 × AWG 18 | 265 ± 5 |
| K25 | SB J71 | MB J1 | VHR-8N ↔ VHR-8N | 8 × AWG 18 | 145 ± 3 |
| K26 | SB J72 | MB J19 | XHP-5 ↔ XHP-5 | 4 × AWG 24 | 100 ± 3 |
| P1 | Servo-Anschlussstück | – | SMP-03V-BC → offenes Ende | 3 × AWG 22 | 100 ± 5 (18 Stück) |

Quelle: `60_Kabelbaum/63_Konfektion_Muster/AMS_V3_Cable_Assemblies_RFQ_RevA2.pdf` (2026-11-17). Entfallen: K11, K13, K14, K20, K24; K02 und K10 kommen mit dem Gerät.

### Arbeitsschritte in der Reihenfolge der Unterlagen

**Wichtig:** Das Kabelbaum-Werkzeug zeigt **keine Montage- oder Crimp-Schrittfolge** und keine Animation eines Ablaufs. Es ist ein 3D-Planungswerkzeug für Kabelwege und Längen. Die folgenden Schritte sind der dokumentierte Weg vom Platinenstecker bis zum bestellten Kabel (`Uebergabe_Kabelbaum.md` Abschnitte 4–5 und Nachträge, D89, D93, D116, D120–D124) plus die am Gerät verbleibenden Handgriffe.

1. **Steckerplan aus den Platinen.** Lage, Pin 1 und Belegung jedes Kabelsteckers werden direkt aus den Leiterplatten gelesen (`00_Startpaket_Kabelbaum/Steckerplan_Pins_RevA2.csv`, Bilder `Steckerplan_MB/PB/VB.png`).
2. **Gerät als CAD-Modell.** Das ganze Gerät kommt als STEP aus Fusion, mit allen vier Platinen an ihrem Platz (Main Assembly 2026-11-17).
3. **Vorschlag je Kabel im Werkzeug.** Das Werkzeug legt jeden Weg rechtwinklig entlang der Geräteachsen, bevorzugt an festen Wänden und am Boden, lange Kabel zuerst, die übrigen legen sich als Strang daran; bewegte Teile sind Sperrzonen (D120).
4. **Prüfen und Endpunkte setzen.** Bernd prüft jeden Weg, setzt gelb markierte (geschätzte) Endpunkte am Gerät, markiert das Kabel als geprüft und speichert die Wege als JSON.
5. **Länge rechnen.** Musterlänge = Weg ab Steckerrückseite (12 mm über der Platine) plus Bewegung, plus 15 %, mindestens plus 40 mm, auf 10 mm aufgerundet (D89). Kurze Platinenkabel K25/K26: Weg plus Zuschlag, auf 5 mm, ±3 mm.
6. **Bestelllänge.** Musterlänge plus 10 % unter 300 mm, plus 5 % ab 300 mm (D116). Clips alle 90 mm, wo das Kabel an einer festen Wand liegt.
7. **Kabelblatt je Kabel.** Stecker an beiden Enden mit Bestellnummer, Belegung Ader für Ader, Farbe, Querschnitt, Länge mit Toleranz, Etikett. Das Werkzeug zeigt dafür eine Blatt-Vorschau (SVG, A4 quer).
8. **Bestellliste.** Fünf Teile: Kabelbaum · Anschlussstücke vom Kabelhersteller · Zukaufteile mit ihrem Stecker ab Werk · Stecker für die eigene Montage · Montagematerial (Clips) (D122).
9. **Anfragepaket auf Englisch** an mehrere Konfektionäre (PDF + Excel); erste Anfragen an LCSC Cables und NextPCB (D91, D124). Danach Anfragen an Zulieferer (Servos, Lift, Ventil, FC-51).
10. **Fertigung beim Konfektionär** nach IPC/WHMA-A-620 Klasse 2, JST-Originalteile, mit JST-Werkzeug gecrimpt, 100 % elektrisch geprüft mit Protokoll, Etikett an beiden Enden (D87, D124).
11. **Handgriffe am Gerät (Sopharmis selbst).** Servo-Anschlussstück Litze an Litze an das Servokabel löten, mit Schrumpfschlauch (D121); Hall-Sensor an K12, RC522 an K22, Pumpe an K23 anlöten; Stiftwanne B3B-XH-A in jede Lichtschranke einlöten (D115); IR-Sensor FC-51 bekommt einen XH-3-Stecker (1 VCC · 2 AO · 3 GND). Zu kurze Kabel verlängert Bernd von Hand (D122).
12. **Einbau und Muster prüfen.** Kabel an den Wänden mit Clips führen, Überlänge im Gerät bündeln. Erst das erste Muster zeigt, was zu lang oder zu kurz ist; danach werden die Längen für die Pilotgeräte festgeschrieben (D89).

**[LÜCKE]** Eine Einbau-Reihenfolge im Gerät (welches Kabel zuerst, wie die Platinen eingesetzt werden) und eine Inbetriebnahme-Anleitung gibt es noch nicht; die Ordner `Inbetriebnahme` aller Platinen sind leer.

### Steckverbinder- und Crimp-Grundregeln

Quellen: D4, D84–D88, D90, D121, `Steckerliste_v0.3.md` „Regeln für den Kabelbaum“

- **JST XH** (2,5 mm) für Signale und Motoren; **JST VH** (3,96 mm) für 12 V und das Leistungskabel SB ↔ MB; **JST SM** (Kabel zu Kabel, verrastet) dort, wo das Gerät nur Litzen hat (Servos, Ringtaste).
- Kontakte: XH = Gehäuse XHP-n, Kontakt SXH-001T-P0.6 (AWG 28–22); VH = VHR-nN, SVH-41T-P1.1 (AWG 20–16). Nicht SXH-001T-P0.6N (geringe Steckkraft).
- Nur JST-Originalteile; Ersatz nur mit schriftlicher Freigabe.
- Crimpen mit dem Werkzeug für den Kontakt, **kein Lot an der Crimpstelle**.
- Litze UL1007; AWG 22 für jede Ader, die mehr als 1 A führen kann, sonst AWG 24; 12-V-Eingang AWG 16, Pumpe und Kabel SB ↔ MB AWG 18. Greifer-Kabel: hochflexible Feinstlitze (Silikon), Zugentlastung an beiden Enden.
- **Alle 3-poligen Plätze gleich: 1 Versorgung · 2 Signal · 3 Masse** (auch Servos).
- **Aderfarben (D86):** rot = Versorgung, schwarz = nur echte Masse, orange = zweite Versorgung im selben Kabel, Signale in Pin-Reihenfolge gelb, grün, blau, violett, grau, weiß, braun. Im Kabel K25 zusätzlich violett für 5,4 V (Vorschlag, nicht bestätigt).
- Pin 1 auf Platine und Kabel markiert; auf der Platine ist Pin 1 das eckige Lötauge.
- Etikett an beiden Enden, weißer Schrumpfschlauch, 20–40 mm hinter dem Stecker, Text „Kxx Platine-Jnn NAME“, z. B. „K03 MB-J4 LIFT OBEN“.
- Adern eines Kabels leicht verdrillt; Länge von Steckerende zu Steckerende; Toleranz ±5 mm bis 300 mm, ±10 mm darüber, ±3 mm bei K25/K26.
- Kabel zwischen Platinen 1:1 (Pin n an Pin n). Ausnahme RFID: nach Signalnamen gebaut, IRQ frei.
- K25: Pin 1 liegt an SB J71 und MB J1 an entgegengesetzten Enden – **trotzdem 1:1, nicht kreuzen** (gekreuzt läge 12 V auf Masse, D114).
- USB, HDMI, LAN und das Flachbandkabel zum Pi gehören nicht zum Kabelbaum.

### Typische Fehler (aus den Unterlagen)

| Fehler | Folge | Quelle |
|---|---|---|
| Adern an Schraubklemmen vertauscht (grün/gelb, Buzzer/rot) | falsche Funktion, „Korrektur“ in der Software statt am Draht | E16 |
| Zwei Geräte unterschiedlich verdrahtet | Polaritäten je Gerät verschieden, zwei Deploys Fehlersuche | E15 |
| Netzteil-Stecker (VH 2) auf MB J1 statt SB J70 | 12 V auf der 5,1-V-Schiene; Stecker sind gleiche Familie, nur beschriftet | D110 |
| Kabel unter Spannung gesteckt (J71/J1, Panel, Vakuum, MKS) | Stromspitze 150–200 A über den Kontakt (SB), Signale kurz ohne Masse | Auslegung_SB, Drittprüfung C-12 |
| Sensor an einem Servo-Platz | Sensor bekommt 5,4 V statt 3,3 V (kein Kurzschluss) | Steckerliste v0.3 |
| Servo an einem Sensor-Platz | Servo bekommt 3,3 V, läuft nicht | Steckerliste v0.3 |
| Zwei Lift-Endschalter vertauscht | elektrisch harmlos, Lift fährt in den Anschlag | Steckerliste v0.3 |
| IR-Sensor an PB J55 **und** MB J32 | nicht erlaubt, nur einer der beiden Plätze | Steckerliste v0.3 |
| Panelkabel nach altem Stand (Pin 2 = 3,3 V) | passt seit D58 nicht mehr (Pin 2 = Masse) | D58 |
| TMC2209-Modul verdreht gesteckt | 12 V an der Logikseite | Drittprüfung Bericht B |
| UL1007 am bewegten Greifer-Kabel | nicht für Dauerbiegung | D88 |
| Kabel quer über Platinen oder über den Strombügeln der SB | Stromzange kommt nicht mehr dran | D120 |

---

## D. Aktueller Stand

| Aussage | Stand | Quelle |
|---|---|---|
| Alle vier Platinen bei JLCPCB bestellt: MB Rev A2, SB Rev A2, PB Rev A, VB Rev A, je 5 Stück, alle bestückt | 2026-11-17 | `95_Muster_Bestellungen/README.md`, `02_Aenderungsauftrag_RevA2.md` §11 |
| Bestellt sind die Fertigungsdaten der Endprüfung; seither nichts an den Platinen geändert | 2026-11-17 | `02_Aenderungsauftrag_RevA2.md` §11 |
| Endprüfung: ERC und Regelprüfung KiCad 10.0.8 je 0 Fehler, Schaltplan = Leiterplatte; ein Fehler in der Bestückungsdatei (18 LEDs und Drossel L4 um 180° verdreht) behoben (D112) | 2026-11-16 | `95_Muster_Bestellungen/Endpruefung_2026-11-16.md`, Fahrplan §7 |
| Bestückungsvorschau bei JLCPCB von Claude angesehen: SB 78/78, PB 46/46, VB 44/44, MB 327/328 (es fehlt nur L4); Polung ohne Fehler. **Freigabe durch Bernd noch nicht eingetragen** | 2026-11-18 | `95_Muster_Bestellungen/README.md` |
| Drossel L4 der MB wird nicht bestückt, kommt von DigiKey, Bernd lötet von Hand; Bestellung bei DigiKey nicht eingetragen | 2026-11-17 | D113, `95_Muster_Bestellungen/README.md` |
| Drucksensor XGZP6859D auf der VB wird beigestellt und von Hand gelötet | 2026-11-18 | `95_Muster_Bestellungen/README.md` |
| CAD: SB links neben der MB, vier neue Dome; beide Platinen ohne Kollision | 2026-11-17 | `20_Systemarchitektur/22_Bauraum_Platinenlage/Rueckmeldung_CAD_MB_SB_RevA2.md` |
| Kabelbaum: 19 Einzelkabel + 18 Servo-Anschlussstücke, 5 Sätze; Anfragepaket fertig; Anfragen an LCSC Cables und NextPCB vorbereitet, Bernd schickt ab | 2026-11-17 | D124, `60_Kabelbaum/Uebergabe_Kabelbaum.md` |
| Ein Kabelangebot liegt als PDF vor; Inhalt nicht auswertbar (kein Text im PDF), nicht ausgewertet | 2026-11-20 | `60_Kabelbaum/Zulieferer/CABLE_QUOTATION_11.20.pdf` |
| Offen in Phase 6: Rechnung ablegen, Freigabe der Bestückung, L4 bestellen, Kabelbaum-Angebote vergleichen und bestellen, Zulieferer anfragen | 2026-11-17 | Übersicht „Nächster Schritt“, Fahrplan §7 |
| Offen am Muster: Stufe der 5-V-Schiene festlegen; Obergrenze des Pi an den 5-V-Pins klären | 2026-11-16 | `02_Aenderungsauftrag_RevA2.md` §9 |
| Für Rev B vorgemerkt (W2): SB J71 um 180° drehen, J72 von der Kante weg, Zugang der Stromzange | 2026-11-17 | `02_Aenderungsauftrag_RevA2.md` §11 |
| Firmware IO-Controller: Hardware fest, Firmware nicht begonnen; Rev A läuft zur Not mit der heutigen Software (D2) | 2026-11-17 | Übersicht, `80_Firmware_IO_Controller/README.md` |
| Offen am Kabelbaum: Netzbuchse, Hall-Sensor, Ringtaste, Greifer-Kontakt (Typ) | 2026-11-17 | Übersicht Detail „Kabelbaum“ |
| Entscheidungen insgesamt: 124 (D1–D124) | 2026-11-17 | `20_Systemarchitektur/25_Entscheidungen/Entscheidungen.md` |

---

## E. Sicherheitsrelevantes für Neulinge an der Hardware

Nur, was in den Unterlagen steht. Eine eigene Sicherheits- oder Arbeitsanweisung für Praktikanten gibt es nicht **[LÜCKE]**.

**Spannungen im Gerät**
- Im Gerät gibt es **kein 230 V**: externes 12-V-Steckernetzteil (D8), Mean Well 12 V / 80 W, 6,67 A verfügbar, Spitze im Betrieb etwa 5 A (D20).
- Schienen: 12 V (Antriebe, Pumpe, Ventil), 5,1–5,3 V bis 6 A (Pi, USB, Logik), 5,4 V bis 3 A (Servos), 3,3 V (Controller, Sensoren).
- Auf der SB: Lötbrücken JP2/JP3 **nie beide** schließen (5,41 V, mit Toleranz über 5,5 V, der Grenze der Bauteile; D111).
- Der Pi wird nur über die MB gespeist: **an die USB-C-Buchse des Pi kommt nie ein Netzteil** (D66).

**Stecken und Ziehen**
- **Kabel nur spannungslos stecken:** SB J71 / MB J1 (Aufdruck „Nur spannungslos stecken“, D105; 150–200 A Spitze über den Kontakt), Kabel zu Panel- und Vakuumplatine und zum MKS (Bestellprozess, Drittprüfung), Motorstecker J3 nie unter Spannung ziehen.
- Netzteil-Stecker gehört an **SB J70**, nicht an MB J1 – beide sind JST VH, unterschieden nur durch Beschriftung (D110).
- TMC2209-Modul nur in der gekennzeichneten Richtung stecken (verdreht: 12 V an der Logikseite).
- Nichts an falsche Plätze stecken (Tabelle „Wenn etwas am falschen Platz steckt“ in `Steckerliste_v0.3.md`); die Tabelle ersetzt die Beschriftung nicht.

**Messen**
- Messösen MP5–MP9 der SB hängen über Schutzwiderstände; ein abgerutschter Tastkopf schließt dann nichts kurz (D105).
- Strom wird mit der Stromzange an den eingelöteten Drahtbügeln JP10–JP12 gemessen, Zange von oben; über den Bügeln bleibt Platz frei (D101, D120).

**Wärme und Bewegung**
- Servo-Wandler U2 und Diode D3 werden bei 3 A Dauer heiß (Drittprüfung A-9). Lift-Motor wird bei Dauerbestromung warm (E21).
- Bewegte Bereiche (Sperrzonen im Werkzeug): Karussell dreht, Lift fährt 100 mm, Greiferkopf, Rutsche/Schublade. Kabel dürfen dort nicht liegen.
- Nie mehr als ein Servo gleichzeitig in Bewegung (D9) – Auslegungsregel, betrifft eher Software.

**ESD und Normen**
- Nur als Auslegungsanforderung: ESD-Schutz an allen Steckern nach außen, Filter am 12-V-Eingang (Anforderung N2); IEC 60601-1, -1-2, -1-11 als Richtschnur (N1). **[LÜCKE]** Regeln zum ESD-Schutz beim Hantieren (Armband, Matte) stehen nirgends.

**Was nicht angefasst wird** **[LÜCKE]**: Eine Liste „nicht anfassen / nicht verstellen“ für Praktikanten gibt es nicht. Ableitbar ist nur: Lötbrücken der SB (JP2/JP3), Strom-Poti/Einstellung des TMC2209 (Strom setzt die Firmware), Menü des MKS („En = L“) sind eingestellt bzw. noch am Gerät zu prüfen.

---

## F. Bild- und Videomaterial

### Videos

Gesucht in: `FullPCB/` (kein Treffer), `/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/10_Produkt_Entwicklung` (alle Tiefen bis 12), `…/05_Präsentationen 2`, `…/40_Finanzen_Förderungen/06_Förderungen/SPG_Incubation` (kein Treffer); Endungen mp4, mov, m4v, avi, webm, gif, mkv.

**Ein Video vom aktuellen Hardwareaufbau wurde nicht gefunden.** Alle drei Treffer sind Cloud-Platzhalter (nicht heruntergeladen, „dataless“); Standbilder wurden deshalb **nicht** erzeugt, um keinen Download zu erzwingen. Dauer und Auflösung stammen aus den Spotlight-Metadaten. Was zu sehen ist, ist ungeprüft.

| Pfad | Inhalt | Format / Größe / Dauer | geeignet für |
|---|---|---|---|
| `/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/05_Präsentationen 2/2026_07_21_MedUni/Sopharmis_Werbevideo_70sec_4K60.mp4` | Werbevideo laut Name; nicht angesehen (Platzhalter) | H.264, 3840 × 2160, 70,0 s, 200,7 MB, geändert 2026-07-14 | evtl. Einstieg „Das Produkt“; zeigt nicht die neue Elektronik (vor V3) |
| `/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/05_Präsentationen 2/2026_07_21_MedUni/IMG_4570.MOV` | Handyvideo, Inhalt unbekannt (Platzhalter) | H.264, 1080 × 1920 hochkant, 15,2 s, 20,1 MB, aufgenommen 2026-03-18 | erst ansehen |
| `/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/10_Produkt_Entwicklung/10_AMS_Produktakte/40_Verifizierung_Validierung/Fehlermodi/WhatsApp Video 2026-07-07 at 09.52.20.mp4` | liegt unter „Fehlermodi“, Inhalt unbekannt (Platzhalter) | H.264 + AAC, 848 × 464, 16,1 s, 2,2 MB, 2026-07-07 | evtl. Szene „Warum wir umbauen“ – erst ansehen |

Auch Fotos des heutigen Aufbaus fehlen: `60_Kabelbaum/62_Steckverbinder_Crimp/Fotos/` ist leer, die Fotoliste F1–F11 (`60_Kabelbaum/Fotoliste_Geraeteseite.md`) ist nicht abgearbeitet. Keine JPG/HEIC im Entwicklungsordner `30_Entwicklung`.

### Bilder (alle lokal vorhanden, PNG)

Pfadpräfix `FullPCB/` = `/Users/bernd/Library/CloudStorage/SynologyDrive-Sopharmis/10_Produkt_Entwicklung/10_AMS_Produktakte/30_Entwicklung/32_Elektronik/3_Entwicklung_Umstieg_FullPCB/`

| Pfad | Inhalt (angesehen = ✓) | Format / Größe | geeignet für Szene |
|---|---|---|---|
| `FullPCB/00_Uebersicht/Platinenbilder/00_Alle_Platinen_Massstab.png` | ✓ MB, PB, VB Rev A von oben im gleichen Maßstab, grün gerendert, alle Stecker beschriftet (SB fehlt, MB ist Rev A) | 5322 × 3012, 3,6 MB, 2026-11-13 | „Die Platinen“, Größenvergleich, Zoom auf Stecker |
| `FullPCB/00_Uebersicht/Aufdruck_Vorschau.png` | ✓ Rückseiten-Aufdruck MB/PB/VB: Logo, Name, Sprüche („Hier wohnt ein Raspberry Pi. Bitte nicht füttern.“, „Hier herrscht Unterdruck …“) | 1840 × 1244, 0,28 MB, 2026-11-11 | auflockernde Szene, Wiedererkennen der Platinen |
| `FullPCB/20_Systemarchitektur/22_Bauraum_Platinenlage/CAD_MB_SB_RevA2_oben.png` | ✓ CAD von oben: SB links neben MB, Kabel SB↔MB, Strombügel JP10–12, Karussellmotor, Rückwand/Tür beschriftet | 2200 × 1270, 0,13 MB, 2026-11-17 | „Wo sitzt was im Elektronikraum“ |
| `FullPCB/20_Systemarchitektur/22_Bauraum_Platinenlage/CAD_MB_SB_RevA2_kabel.png` | ✓ 3D-Nahaufnahme der zwei kurzen Kabel SB↔MB (rot Leistung, blau Signal) | 1600 × 1200, 0,12 MB, 2026-11-17 | „Spannungsplatine speist Hauptplatine“ |
| `FullPCB/20_Systemarchitektur/22_Bauraum_Platinenlage/CAD_MB_SB_RevA2_von_links.png`, `…_dome.png` | CAD-Ansichten SB/MB (nicht einzeln angesehen) | 1600 × 1200, 2026-11-17 | Einbau, Dome |
| `FullPCB/20_Systemarchitektur/22_Bauraum_Platinenlage/CAD_MB_RevA_oben.png`, `…_motor.png`, `…_tuer.png` | CAD-Prüfung MB Rev A (nicht angesehen) | 2000 × 1500, 2026-11-10 | Hintergrund, Rev A |
| `FullPCB/35_Spannungsplatine_SB/37_RevA2/SB_RevA2_Layout_oben.png` | ✓ Layout SB mit Leistungsbahnen, Messösen MP1–9, Strombügeln, J70–J72 | 1232 × 816, 0,19 MB, 2026-11-16 | „Spannungsplatine“, Messpunkte |
| `FullPCB/35_Spannungsplatine_SB/37_RevA2/SB_RevA2_Aufdruck_Rueckseite.png` | SB-Rückseite mit Logo und Spruch (nicht angesehen) | 1600 × 1034, 2026-11-16 | wie Aufdruck_Vorschau |
| `FullPCB/30_Hauptplatine_MB/33_RevA2/MB_RevA2_Layout.png` | Layout MB Rev A2 (nicht angesehen) | 1554 × 1168, 0,97 MB, 2026-11-16 | aktuelle MB statt Rev-A-Bild |
| `FullPCB/60_Kabelbaum/00_Startpaket_Kabelbaum/Steckerplan_MB.png` | ✓ alle Kabelstecker der MB von oben mit Namen, Pin 1 orange (Rev A: J1 noch 2-polig, J19 fehlt) | 1830 × 1658, 0,15 MB, 2026-11-11 | „Wo steckt welches Kabel“ |
| `FullPCB/60_Kabelbaum/00_Startpaket_Kabelbaum/Steckerplan_PB.png`, `Steckerplan_VB.png` | Stecker PB/VB mit Pin 1 | 1869 × 1347 / 2200 × 1609, 2026-11-11 | dito |
| `FullPCB/00_Uebersicht/Platinenbilder/{MB,PB,VB}_RevA_{Oberseite,Unterseite,Layout,Umriss_DXF}.png` | Einzelbilder je Platine Rev A | 2866–4036 px breit, 2026-11-13 | Detailszenen |
| `FullPCB/20_Systemarchitektur/22_Bauraum_Platinenlage/{MB_RevA2,SB_RevA2,PB_RevA,VB_RevA}_{Bauraum,Umriss}.png` | Hüllmodelle und Umrisse für das CAD | 1300–2850 px, 2026-11-10 … 16 | Technik-Einschub |
| `FullPCB/30_Hauptplatine_MB/32_RevA/Mechanik/Pi_Halterung/Pi_Halterung_RevA.png` | gedruckte Pi-Halterung | 2210 × 952, 2026-11-10 | „Pi steht aufrecht über der MB“ |
| `FullPCB/50_Vakuumplatine_VB/52_RevA/Mechanik/Ventil_Halterung/Ventil_Halterung_RevA.png` | Ventilhalterung auf der VB | 1690 × 780, 2026-11-10 | Vakuum-Szene |
| `FullPCB/*/Fertigung/JLCPCB/*_CPL_Pruefbild.png` (4 Stück) | Prüfbilder der Bestückungsdatei | ~1420 × 1000, 2026-11-11/16 | „Wie geprüft wird“ |
| `FullPCB/20_Systemarchitektur/21_Blockschaltbild/Blockschaltbild_V3.pdf` | Blockschaltbild v0.6 | PDF, 2026-11-09 | **[VERALTET]**, nur als „so fing es an“ |
| `FullPCB/00_Uebersicht/Uebersicht_Elektronik_V3.pdf` | Übersicht auf einer Seite | PDF A4 quer | Standbild Systemgrafik |

---

## G. Wiederverwendbare Animation und Grafik

### G1. `FullPCB/60_Kabelbaum/Kabelbaum_Werkzeug.html` (3,9 MB, 4644 Zeilen, Stand 2026-11-17 20:33)

**Was es ist:** eine einzelne HTML-Datei mit einem interaktiven **3D-Modell des ganzen Geräts** (WebGL über Three.js r187, gebündelt mit esbuild), in dem jedes Kabel als farbige **Röhre** liegt. Kein Canvas-2D, keine CSS-Animation, **keine Zeitleiste oder Schritt-Animation**; Bewegung entsteht nur durch die Kamera (OrbitControls) und das Neuzeichnen beim Ziehen von Punkten.

**Bedienung / Ansichten (die „Schritte“ im Werkzeug sind Modi, kein Ablauf):** Ansehen (V) · Punkt einfügen (P) · Endpunkt (E) · Öse (O) · Messen (M); Röntgen (X), Schnitt (S), Namen (L), Kanten, Sperrzonen, Clips; feste Kameraansichten Iso, Vorne, Tür, Links, Oben, Hinten (1–6); Bauteil-Voreinstellungen Start, Innen, Gläsern, Nur Elektrik, Alles; je Kabel Detailbereich mit Pins/Farben/Längen und „Blatt-Vorschau“ (SVG A4 quer); Bestellliste als Fenster, CSV, PDF.

**Aufbau der Datei (Zeilen):**

| Zeilen | Inhalt | Wiederverwendbar? |
|---|---|---|
| 7–235 | CSS; Farb-Tokens Z. 8–12 (`--accent:#0f7c8c`, `--accent2:#5b5bd6`, `--grad` Teal→Indigo→Magenta, `--ok/--warn/--bad`) | Farbwelt des Werkzeugs |
| 237–319 | HTML-Gerüst: Kopfleiste mit Logo-SVG (Z. 240, Kabel-Wellenlinie), linke Kabelliste, 3D-Bereich, Legende (Z. 296), Bauteilbaum | Logo-Zeichen (Z. 240 / 321) |
| 326–342 | Hilfe „So geht's“ inkl. Längenregel in Worten | Text für Erklärszene |
| **344** | `data-json`: alle Daten – 38 Stecker mit Pin-Koordinaten im Gerät, **21 Kabel mit Adern (Netz, Farbe, AWG)**, Wege je Kabel (Punktlisten in mm), 13 Ösen, 7 Sperrzonen, Zukaufteile, entfallene Kabel | **Ja – Kerndaten für jede Kabel-Animation** |
| **345** | `mesh-json`: Index von 387 Netzen des CAD-Modells mit Baugruppenpfad (Gehäuse 80, Karussell 78, Schrauben 71, MB 56, Pumpe 19, Display 17, SB 13, VB 10, PB 10, Lift …) | Ja |
| **346** | `mesh-b64`: die Geometrie selbst, gzip + Base64 (~2,75 MB) | **Ja – komplettes Gerät als 3D, ohne Fusion** |
| 347–348 | `grid-b64`, `wedt-b64`: Belegungsraster 2,5 mm und Wandabstand für den Router | nein (nur Routing) |
| 349–4642 | gebündeltes JavaScript (Three.js + App, minifiziert). App-Teil beginnt in Z. 4573 etwa ab Zeichen 159 700: Aderfarben `vh` (Zeichen ~160 203), Blatt-SVG `Og` (~160 468); Detail-Vorlagen Z. 4585–4631 | lieber aus den Quellen nehmen (unten) |

**Lesbare Quellen** liegen als ZIP daneben: `FullPCB/60_Kabelbaum/64_Werkzeug_Quellen/Kabelbaum_Werkzeug_Quellen_2026-11-17_2040.zip` (41 Dateien, mit `LIESMICH_Quellen.md` und Bauanleitung). Zeilen in diesen Quellen:

| Datei, Zeilen | Inhalt | Für das Video |
|---|---|---|
| `colors.js` 104–107 | **Aderfarben** `WIRE_HEX` (siehe unten) | Farben 1:1 übernehmen |
| `colors.js` 2–68 | Farbe je Baugruppe (Platinen grün, Lift orange, Karussell violett/blau, Pumpe türkis, Servos blau …) | Szenenfarben, Wiedererkennung |
| `colors.js` 74–97 | Startsichtbarkeit (Haube, Seitenwände aus, Schrauben halbtransparent) | Startbild „Blick ins Gerät“ |
| `app.js` 291–301 | Kabelfarbe je Kabel (goldener Winkel im HSL-Farbkreis), Bündelradius aus AWG | Kabel unterscheidbar einfärben |
| `app.js` 303–320 | `roundedPath`: rechtwinklige Wege mit gerundeten Ecken (Bezier) | **Kabel „wachsen lassen“** entlang dieses Pfads |
| `app.js` 321–364 | `buildCable`: Röhre (TubeGeometry), Kollision rot, Leuchtsaum für das gewählte Kabel | Hervorheben eines Kabels |
| `app.js` 431–453 | Sperrzonen als halbtransparente rote Körper | Szene „hier nie ein Kabel“ |
| `app.js` 739–760 | Kameraansichten (Richtungsvektoren) und „Kabel ins Bild“ | Kamerafahrten |
| `app.js` 69–92 | Längenformel D89 und Bestelllänge | Erklärgrafik „Wie lang wird ein Kabel“ |
| `app.js` 1196–1232 | Clips alle 90 mm an festen Wänden | Szene „Kabel befestigen“ |
| `sheet.js` 6–85 | **Kabelblatt als reines SVG** (1188 × 840, A4 quer): zwei Steckerkästen, Pins (Pin 1 hervorgehoben), Adern als farbige Linien mit Signalnamen, Etiketten | **direkt als 2D-Grafik/Animation nutzbar** |
| `router.js` (285 Z.) | A*-Router auf dem Raster | nicht nötig |
| `cables.json`, `routes.json`, `conns.json`, `oesen.json`, `keepout.json` | dieselben Daten wie Z. 344, lesbar | Datenquelle |

**Was sich ins Video übernehmen lässt:** das 3D-Gerät (Z. 345–346) und die Kabelwege (Z. 344) als Grundlage einer Kamerafahrt, in der Kabel nacheinander entlang ihrer Punktliste „einwachsen“; die Aderfarben; das Kabelblatt-SVG aus `sheet.js` für eine 2D-Szene „ein Kabel erklärt“; Sperrzonen als rote Volumen. Mit Bildschirmaufnahme des Werkzeugs selbst bekommt man Kamerafahrten ohne Programmierung (Ansichten 1–6, Röntgen, Schnitt). **Nicht** vorhanden: eine Montage-Animation oder Zeitsteuerung.

**Kabel-/Aderfarben (D86, `colors.js` WIRE_HEX):**

| Name | Hex | Bedeutung |
|---|---|---|
| rot | `#e11d48` | Versorgung |
| schwarz | `#111827` | Masse |
| orange | `#f97316` | zweite Versorgung im Kabel (3,3 V, COM, 5,1 V in K25) |
| violett | `#7c3aed` | Signal (bzw. 5,4 V in K25) |
| gelb | `#facc15` | erstes Signal |
| grün | `#16a34a` | Signal |
| blau | `#2563eb` | Signal |
| grau | `#9ca3af` | Signal |
| weiß | `#ffffff` | Signal |
| braun | `#92400e` | Signal |

Weitere Signalfarben im Werkzeug: Konflikt `#ff1f3d`, Sperrzone `#ff3b5c`, Gerät aus CAD (Endpunkt) `#22c55e`, geschätzter Endpunkt `#facc15`, Öse `#f59e0b`, Clips `#0f766e`.

### G2. `FullPCB/00_Uebersicht/Uebersicht_Elektronik_V3.html` (395 Zeilen, Stand 2026-11-17 21:10)

**Technik:** HTML + Inline-**SVG** (viewBox 660 × 410) + CSS + wenig JavaScript (Klick öffnet ein Detailfenster). Keine Animation außer einem CSS-Übergang (`transform .22s`) des Detailfensters.

| Zeilen | Inhalt | Wiederverwendbar |
|---|---|---|
| 12–17 | Farb-Tokens: Tinte `#1d2a33`, Teal `#0f7c8c` (festgelegt/aktiv), Amber `#b97a0c` (offen, gestrichelt), Grün `#2e7d4f` (erledigt), Grau `#9aa7b1` (Zukauf/Kabel) | Farbschlüssel der Elektronik-Doku |
| 31–42, 117–127 | Phasenleiste 1–8 mit Punkten und Nebensträngen (CSS) | **Fortschrittsbalken-Animation** „Phase 6 von 8“ |
| 132–229 | **Systemgrafik als SVG**: 12 V → SB → MB (mit 8 Funktionskästen: Versorgung, Pi, Lift, Karussell, Servo, Sensoren, USB-Hub, IO-Controller) → PB, Display, VB, Karussell, Lift, USB-Geräte, LTE (gestrichelt) | **Ja – Kästen einzeln einblenden, Verbindungen (Z. 138–146) nachzeichnen lassen** (stroke-dasharray-Animation) |
| 138–146 | Verbindungslinien: schwarz = festgelegt, grau = Kabel/Zukauf, Amber gestrichelt = geplant (LTE) | Linien einzeln animierbar |
| 230 | Legende | |
| 233–245 | Platinenkarten mit Status | Texttafeln |
| 280–366 | Objekt `D`: kurze Detailtexte je Kasten (kann / geplant / nicht drin) | **Sprechertexte** je Block |
| 368–392 | Klick-Logik Detailfenster | nicht nötig |

---

## H. Lücken und Widersprüche

### Lücken

1. **[LÜCKE] Kein Video und keine Fotos vom aktuellen Hardwareaufbau.** Die drei gefundenen Videos sind Cloud-Platzhalter, Inhalt ungeprüft, keines ist erkennbar der neue Aufbau (die Platinen sind noch nicht geliefert). Fotoliste F1–F11 nicht abgearbeitet, Ordner `62_Steckverbinder_Crimp/Fotos` leer.
2. **[LÜCKE] Keine Montage-/Einbau-Reihenfolge** für Kabel und Platinen im Gerät, keine Crimp-Anleitung für die eigene Montage.
3. **[LÜCKE] Keine Inbetriebnahme-Anleitung, kein Prüfprotokoll:** alle `Inbetriebnahme`-Ordner leer; „nie unter Spannung stecken“ soll laut Bestellprozess erst dort hinein.
4. **[LÜCKE] Keine Sicherheitsunterweisung für Personen** (ESD beim Hantieren, Arbeiten am offenen Gerät, was Praktikanten nicht anfassen).
5. **[LÜCKE] `61_Kabelplaene` leer;** die Kabelblätter existieren nur im Anfrage-PDF (`63_Konfektion_Muster`) und als Vorschau im Werkzeug.
6. **[LÜCKE] `Kabelwege_RevA.json`** (das in D93 genannte Ergebnis) liegt nicht in `60_Kabelbaum`, nur Bernds Zwischenstände in `_Archiv`; die Wege stecken im Werkzeug selbst.
7. **[LÜCKE] Firmware des IO-Controllers** nicht begonnen; `80_Firmware_IO_Controller` enthält nur die README.
8. **[LÜCKE] Kabelangebot vom 2026-11-20** nicht auswertbar (PDF ohne Text).
9. **[LÜCKE] Typen offen:** Netzbuchse, Hall-Sensor, Ringtaste, Greifer-Kontakt, Ventil (nachmessen), Lüfter (Typ und Platz).

### Widersprüche und veraltete Stellen

1. **[WIDERSPRUCH] Kabelnummern SB↔MB:** Bild `CAD_MB_SB_RevA2_oben.png` nennt „Kabel 17 J71→J1, 85 mm“ und „Kabel 18 J72→J19, 78 mm“; im Werkzeug und in der Anfrage heißen sie **K25 und K26**, und K17/K18 sind dort Servo-Kabel.
2. **[WIDERSPRUCH] Länge K25:** D114 nennt Musterlänge 120 mm; D116 gibt K25 20 statt 10 mm Zuschlag (nachgerechnet 130 mm); die Anfrage bestellt 145 ± 3 mm. Das CAD-Bild sagt 85 mm (das wäre der Rev-B-Wert aus W2).
3. **[WIDERSPRUCH] Länge K26:** Übergabe „Muster 80 mm“, Anfrage 100 ± 3 mm – genau an der Grenze „höchstens 10 cm“ (D99).
4. **[WIDERSPRUCH] Servos:** Übersicht (MB-Kasten, Detail „servo“) nennt „4 × Servo“; seit D115 gibt es nur 3, J27 bleibt frei.
5. **[WIDERSPRUCH] SB-Bauteilzahl:** Übersicht-Karte 89, Übersicht-Detail „sb“ 84 (Stand vor D111).
6. **[WIDERSPRUCH] 5-V-Schiene:** Steckerliste/Kabel sprechen von „5,1 V“, ab Werk sind es 5,20 V (D111).
7. **[WIDERSPRUCH] Lift-Motor:** Erkenntnisse (E-Abschnitt 1.4) nennen NEMA 17, Bestand und D5 NEMA 11 (28 × 28 mm).
8. **[WIDERSPRUCH] Karussell-Treiber:** Erkenntnisse (Bernd 09.11.) wollten ein Standard-StepStick-Modul, entschieden ist MKS SERVO42D closed loop (D5); der Fahrplan Abschnitt 3 nennt noch zwei StepStick-Plätze (im Fahrplan selbst als überholt vermerkt).
9. **[WIDERSPRUCH] Ventil:** Blockschaltbild nennt „Skoocom SC0520HVG“, Bestand sagt „Modell unbekannt“, Bestellprozess: „nachmessen, sobald es da ist“.
10. **[VERALTET] Blockschaltbild V3** (v0.6, 2026-11-09): Versorgung noch auf der MB, PB-Stecker J20–J23, VB-Stecker J30–J33, Hubmagnet, Servo 4 – überholt durch D51, D94, D115.
11. **[VERALTET] Übersicht, Detail Phase 3:** „PB J50–J54“ (heute J50–J55, dazu SB J70–J79).
12. **[VERALTET] READMEs:** `30_Hauptplatine_MB/README.md` (Versorgung auf MB), `30_Hauptplatine_MB/33_RevA2/README.md` („Layout noch nicht begonnen“), `35_Spannungsplatine_SB/README.md` („Noch leer“), `50_Vakuumplatine_VB/README.md` („nur nötig, wenn D3“ – entschieden), `80_Firmware_IO_Controller/README.md` (RP2040 statt RP2354B, D15).
13. **[VERALTET] `Uebergabe_Kabelbaum.md` Abschnitt 2:** Kabeltabelle mit Kabel 1 an MB J1, Reed, Hubmagnet, Servo 4 – überholt durch die Nachträge oben in derselben Datei.
14. **[VERALTET] `Steckerplan_MB.png`** zeigt Rev A (J1 2-polig, kein J19); für Rev A2 gilt `Steckerplan_Pins_RevA2.csv`.
15. **[VERALTET] `00_Alle_Platinen_Massstab.png`** zeigt MB Rev A und keine SB.
