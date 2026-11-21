# Drehbuch — Einschulungsfilm „Willkommen bei Sopharmis"

**Stand: 2026-11-21 · Entwurf 1**
Für neue Praktikant:innen und Mitarbeiter:innen. Länge rund 9 Minuten, 12 Szenen
in 7 Kapiteln, einzeln anspringbar.

Jede Szene trägt ihr eigenes Datum („Stand"). Es ist das Datum der Quelle, aus
der die Aussagen der Szene stammen — nicht das Datum, an dem die Szene gebaut
wurde. Ändert sich etwas, wird die Szene und ihr Datum geändert, sonst nichts.

Maßgeblich für Zeiten sind die Sprechtext-Tabellen (sie stimmen mit den
Szenendateien überein). Die Zeitangaben in den „Bild"-Abschnitten stammen aus
dem ersten Entwurf, vor dem Abgleich mit der Sprecherstimme, und können um
bis zu 3 s abweichen.

Quellen: `material/01_firma_produkt.md`, `material/02_elektronik_kabelbaum.md`.
Technischer Vertrag für Szenen: `film/LIESMICH_Szenen.md`.

---

## Regeln für alle Szenen

### Sprache (aus der Sprachregelung, Dossier 1 Abschnitt F)

- Medizinprodukt in Entwicklung: **nichts stärker sagen, als es belegt ist.**
  Geplantes heißt „geplant" oder „soll". Nie: klinisch erprobt, zertifiziert,
  marktreif, vollautomatisch, garantiert, 100 %.
- Erste Nennung: „automatisierter Arzneimittelspender (AMS)", danach „AMS" oder
  „das Gerät".
- Verwenden: Magazin (Einzahl), Fach, Auffüllschacht, Sauggreifer mit einem
  einzigen Saugnapf, Fallschacht mit Puffer, Einnahmedokumentation,
  Medikationsplan, pflegeberechtigte Person, Tagesbox, Wochenbox, Data-Matrix-Code.
- **Verboten** (auch in eingeblendetem Text): Einnahmekontrolle, Magazine,
  Lagerschale, Barcode, Therapieplan, Notvorrat, Tagesdispenser, Einzeldosis.
- Bilder des Geräts aus Präsentationen sind **Zielbild (Designstudie)** bzw.
  **Designkonzept** und werden im Bild so beschriftet.
- Gendern im eingeblendeten Text mit Doppelpunkt. Du-Form. Österreichisches Deutsch.
- Keine Namen von Partnern, Trägern, Kostenträgern, Lieferanten. Keine Preise,
  keine Finanzzahlen.
- Der **Sprechtext unten ist wörtlich zu übernehmen** (Feld `sprechtext`, mit
  genau diesen Zeiten). Eingeblendeter Text darf kürzen, aber nichts behaupten,
  was der Sprechtext nicht sagt.

### Bildsprache

- Heller Grund, viel Luft. Petrol trägt, Tinte schreibt. **Koralle nur für
  Probleme, Fehler, Grenzen** — nie als Schmuck.
- Selbst gezeichnete Linien-Grafik (SVG): eine Strichstärke, runde Enden,
  Linien zeichnen sich. Keine Emoji, keine Icon-Bibliothek, keine Schatten-Orgien.
- **Eine Aussage je Bild.** Eingeblendeter Text höchstens ~12 Wörter je
  Einblendung. Schriftgrößen aus `kern.css`: Fließtext mindestens 28 px
  (`--g-text`), nichts kleiner als 24 px (`--g-mikro`); Kernaussagen groß
  (`.titel`, `.zahl`).
- **Bild folgt dem Wort:** Jede Einblendung beginnt mit der Sprechtext-Zeile,
  zu der sie gehört (±0,3 s). Nichts steht länger als 4 s still — dann bewegt
  sich etwas Kleines weiter (eine Linie, ein Zähler, eine Markierung).
- Bewegung ruhig: 0,5–0,9 s, sanft auslaufend. Nichts blinkt, nichts hüpft.
- Am Szenenende 0,8 s Ruhe; Szenenanfang beginnt nicht vor 0,3 s.
- **Aus einem Guss (seit der Abnahme, 2026-11-21):** Linien-Zeichnungen 4 px
  Strich. Schriftgrößen nur aus der Skala von `kern.css` (96 · 72 · 64 · 32 ·
  28 · 26 · 24), nichts größer als 96. Zurückgetretener **Text** bleibt lesbar:
  Deckkraft mindestens 0,55; nur reine Grafik darf auf 0,35. Etikett auf einem
  Foto: `.etikett` auf weißem Grund, 2 px Petrol-Rand, Ecke 8 px.
- Ein Datum im Bild sagt, wovon es das Datum ist („Stand der Quelle",
  „eingereicht am"). Ein nacktes Datum neben einem Ereignis liest jeder als
  Tag des Ereignisses.
- Fotos: nie verzerren, mit Kantenradius der Karten, Beschriftung als Etikett.

---

## Kapitel und Szenen

| # | Kennung | Kapitel | Titel | Dauer | Stand |
|---|---|---|---|---|---|
| 01 | `willkommen` | Willkommen | Willkommen bei Sopharmis | 27 s | 2026-11-21 |
| 02 | `problem` | Warum es uns gibt | Der Schritt, den niemand prüft | 48 s | 2026-11-19 |
| 03 | `mission` | Warum es uns gibt | Woran wir arbeiten | 36,5 s | 2026-11-19 |
| 04 | `produkt` | Das Produkt heute | Der AMS in fünf Schritten | 58 s | 2026-11-19 |
| 05 | `funktion3d` | Das Produkt heute | Blick ins Innere | 42 s | 2026-11-17 |
| 06 | `hardware` | Der Hardwareaufbau | Aktueller Aufbau aus dem CAD | 46 s | 2026-11-17 |
| 07 | `elektronik` | Elektronik | Von der Klemme zur Platine | 61 s | 2026-11-17 |
| 08 | `kabelbaum` | Elektronik | Der Kabelbaum in sechs Schritten | 63 s | 2026-11-17 |
| 09 | `zielbild` | Wo wir hinwollen | Projektskizze und Fahrplan | 57 s | 2026-11-19 |
| 10 | `stand` | Wo wir hinwollen | Wo wir heute stehen | 43,5 s | 2026-11-19 |
| 11 | `arbeitsweise` | Dein Start | So arbeiten wir | 49 s | 2026-11-21 |
| 12 | `erste-tage` | Dein Start | Deine ersten Tage | 32 s | 2026-11-21 |

Summe: 563 s = 9:23.

---

### 01 · `willkommen` — 27 s — Stand 2026-11-21

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.5 | 3.96 | Willkommen bei Sopharmis. Schön, dass du da bist. |
| 5.0 | 11.16 | In den nächsten Minuten zeigen wir dir, warum es uns gibt, was wir bauen und wo wir gerade stehen. |
| 13.5 | 20.08 | Ein Hinweis vorweg: Bei uns ändert sich vieles schnell. Darum trägt jede Szene oben rechts ein Datum. |
| 21.0 | 24.87 | Fällt dir etwas auf, das nicht mehr stimmt: Sag es uns. |

**Bild**
- Logo baut sich auf (Zeichen zeichnet sich, Schriftzug folgt), darunter „Willkommen".
- Ab 5 s: die sieben Kapitel als waagrechte Leiste, sie leuchten nacheinander auf
  (Willkommen · Warum es uns gibt · Das Produkt heute · Der Hardwareaufbau ·
  Elektronik · Wo wir hinwollen · Dein Start).
- Ab 13,5 s: ein gezeichneter Pfeil/Kreis weist nach oben rechts auf die
  Stand-Anzeige des Abspielers; daneben ein großer „Datumsstempel"
  „Stand: 21.11.2026", der einrastet.
- Ab 21 s: ein Satz „Stimmt etwas nicht mehr? Sag es uns."

---

### 02 · `problem` — 48 s — Stand 2026-11-19

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 5.88 | Das ist Maria. Sie ist 81 und nimmt täglich mehrere Medikamente. |
| 6.0 | 13.39 | Einmal in der Woche werden ihre Tabletten in eine Wochenbox vorsortiert – oft von einer Angehörigen, ohne zweiten Blick. |
| 14.5 | 16.66 | Genau diesen Schritt prüft niemand. |
| 18.5 | 28.45 | Eine interne, unveröffentlichte Erhebung an der Med Uni Graz zeigt: Selbst Fachpersonal im Krankenhaus befüllt sieben bis zehn Prozent der Fächer falsch. |
| 28.5 | 35.57 | Auf eine Tagesbox mit vier Fächern gerechnet heißt das: Etwa eine von vier Boxen enthält mindestens einen Fehler. |
| 37.0 | 46.24 | Für Profis gibt es dafür große Anlagen. Zu Hause gibt es bisher nur Erinnerungshilfen – und die setzen voraus, dass richtig sortiert wurde. |

**Bild**
- Maria als gezeichnete Figur oder das Küchenbild (dann Etikett „Designkonzept",
  das Gerät im Bild ist nicht das Thema dieser Szene — lieber so beschneiden,
  dass Maria/Küche trägt). „Maria, 81" ist eine erfundene Beispielperson:
  Etikett „Beispiel".
- Wochenbox als SVG: 7 Tage × 4 Fächer = 28 Fächer, füllt sich Fach für Fach
  mit Tabletten (kleine Kreise/Ovale in zwei, drei Formen).
- Bei 14,5 s: Lupe/Prüfhaken, der **fehlt** — ein leerer, gestrichelter Kreis
  „niemand prüft".
- Bei 18,5 s: zwei, drei Fächer färben sich korall; Zähler läuft auf „7–10 %"
  (über `zeit()`); Unterzeile „der Fächer falsch befüllt — selbst im
  Krankenhaus". Quelle klein: „interne Erhebung, Med Uni Graz, unveröffentlicht".
- Bei 28,5 s: vier Tagesboxen nebeneinander, eine korall: „etwa 1 von 4
  Tagesboxen". Unterzeile „eigene Umrechnung aus 7–10 % je Fach".
- Bei 37 s: links „Apotheke · Klinik · Heim: Anlagen", rechts „Zu Hause:
  nur Erinnerung" — die Lücke dazwischen bleibt sichtbar leer.

---

### 03 · `mission` — 36,5 s — Stand 2026-11-19

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 5.81 | Daran arbeiten wir: die richtige Tablette, zur richtigen Zeit, zu Hause. |
| 6.5 | 15.57 | Unser Ziel ist, dass ältere Menschen länger selbstständig in den eigenen vier Wänden leben können – und ihre Familien dabei Sicherheit und Ruhe haben. |
| 16.0 | 26.34 | Sopharmis sitzt in Villach. Angefangen hat es 2025 mit einer privaten Recherche, daraus wurde ein Forschungsprojekt an der FH Kärnten. |
| 26.5 | 35.68 | Das Gründungsteam: Bernd für die Technik, Florian für die Organisation, Anna für das Kaufmännische. Dazu ein Beirat aus sechs Fachleuten. |

**Bild**
- Die drei Satzteile erscheinen nacheinander groß: „Die richtige Tablette." /
  „Zur richtigen Zeit." / „Zu Hause."
- Ab 6,5 s: ein gezeichnetes Haus, darin eine Person; eine zweite Linie verbindet
  es mit einem zweiten, entfernten Haus (Familie).
- Ab 16 s: Zeitstrahl 04/2025 „private Recherche" → 10/2025–06/2026
  „Forschungsprojekt FH Kärnten" → 2026 „Sopharmis Medical Solutions FlexCo,
  Villach". Kleine Kärnten-/Österreich-Andeutung nur, wenn sie sauber gelingt.
- Ab 25 s: Gründungsteam-Foto (`…/03_Bilder/team/gruendungsteam_quer.jpg`, vorher
  ansehen und prüfen, wer wo steht — nur beschriften, wenn die Zuordnung sicher
  ist, sonst drei Namenskarten neben dem Foto): Bernd Gutschi · Technik,
  Florian Dorighi · Organisation, Anna Weissenbacher · Kaufmännisches.
  Darunter sechs Punkte „Beirat: Pharmazie · Medizin · Pflege ·
  Produktentwicklung · Strategie · Qualitätsmanagement" (ohne Namen).

---

### 04 · `produkt` — 58 s — Stand 2026-11-19

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.5 | 8.75 | Unser Produkt ist der automatisierte Arzneimittelspender, kurz AMS. Er ist etwa so groß wie ein Kaffeevollautomat. |
| 8.8 | 14.49 | Was du hier siehst, ist ein Zielbild – eine Designstudie, noch kein fertiges Gerät. |
| 15.0 | 24.02 | So ist der Ablauf gedacht. Befüllen: Eine pflegeberechtigte Person scannt die Packung und wirft die Tabletten ein – höchstens alle vierzehn Tage. |
| 25.0 | 30.69 | Sortieren: Das Gerät nimmt Tablette für Tablette aus dem Magazin und bereitet die Dosis vor. |
| 32.0 | 39.51 | Erinnern und Ausgeben: Ampel und Ton melden die Einnahmezeit. Ein Knopfdruck, und die Tabletten liegen im eigenen Becher. |
| 40.2 | 47.79 | Dokumentieren: Jede Entnahme wird festgehalten. Bleibt sie aus, werden Angehörige oder Pflege benachrichtigt. |
| 48.0 | 56.26 | Wichtig für dich: Wir dokumentieren die Entnahme, nicht das Schlucken. Und der AMS unterstützt die Pflege – er ersetzt sie nicht. |

**Bild**
- Render (`…/2026_11_19_SVS/assets/render.jpg`) groß, fährt langsam heran;
  Etikett „Zielbild (Designstudie)" erscheint spätestens bei 8,5 s und bleibt.
  Zeigt das Render ein Smartphone/eine App mit einer Flüssigkeitsangabe, so
  beschneiden, dass das nicht im Bild ist (keine App im aktuellen Vorhaben,
  nur feste Arzneiformen).
- Ab 15 s: Das Render rückt zur Seite, daneben ein Pfad mit fünf Stationen,
  die sich nacheinander zeichnen — **1 Befüllen · 2 Sortieren · 3 Erinnern ·
  4 Ausgeben · 5 Dokumentieren** — jede mit einem selbst gezeichneten
  Linien-Zeichen (Packung mit Code / Karussell mit einer Tablette / Ampel /
  Becher / Liste mit Haken) und einer Unterzeile (≤ 6 Wörter). Die jeweils
  aktive Station ist groß, die erledigten bleiben klein stehen.
- Bei 32 s darf der Bildschirm „Ihre Tabletten sind bereit"
  (`…/03_Bilder/ui/display_patient_dosis-bereit.jpg`) kurz erscheinen.
- Ab 47 s: zwei Karten mit Korallrand: „Entnahme ≠ Schlucken" und
  „Unterstützung, kein Ersatz für Pflege". Dritte, kleinere Zeile: „Nur feste
  Arzneiformen: Tabletten, Dragees, Kapseln."

---

### 05 · `funktion3d` — 42 s — Stand 2026-11-17

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 7.95 | Schauen wir hinein. Im Inneren dreht sich das Magazin – ein Karussell mit Fächern, in jedem Fach ein Präparat. |
| 8.0 | 11.88 | Beim Befüllen dreht sich das richtige Fach unter den Auffüllschacht. |
| 13.0 | 21.89 | Das Herzstück ist der Sauggreifer mit einem einzigen Saugnapf. Er holt genau eine Tablette aus dem Fach – jeder Griff wird von Sensoren geprüft. |
| 23.5 | 28.58 | Die Tabletten sammeln sich im Fallschacht mit Puffer, bis die Dosis vollständig ist. |
| 29.5 | 33.21 | Erst dann gibt das Gerät sie auf Knopfdruck in den Becher aus. |
| 35.0 | 41.39 | Dieses Greifprinzip ist unser Innovationskern. Die Patentanmeldung dazu ist eingereicht. |

**Bild**
- Die vorhandene Drahtgitter-Animation des Geräts (Three.js, `anim_v3.js` +
  `geo.js`, Dossier 1 Abschnitt I) — helle Markenoptik, Schritte Scannen →
  Lagern → Sortieren → Ausgeben. Zeitlich so gestreckt/geschnitten, dass die
  Phasen zu den Sprechtext-Zeilen passen.
- Beschriftungen **deutsch** und nach Sprachregelung, als HTML-Etiketten über
  dem Bild (Magazin · Auffüllschacht · Sauggreifer mit einem einzigen Saugnapf ·
  Fallschacht mit Puffer · Becher). Präparatenamen im Bild: keine echten
  Markennamen — neutral („Präparat A").
- Bei 35 s: Etikett „PCT-Patentanmeldung eingereicht — Prüfbericht steht aus".
- Etikett dauerhaft klein: „Animation aus CAD-Daten · vereinfachte Darstellung".

---

### 06 · `hardware` — 46 s — Stand 2026-11-17

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 7.74 | So sieht der aktuelle Hardwareaufbau aus – direkt aus unserem CAD-Modell, Stand siebzehnter November. |
| 8.0 | 12.45 | Oben wird befüllt, in der Mitte sitzt das Magazin mit achtzehn Fächern. |
| 13.5 | 18.58 | Der Greifer fährt am Lift nach unten, saugt eine Tablette an und hebt sie heraus. |
| 20.5 | 23.83 | Bei der Übergabe fällt sie in den Fallschacht mit Puffer. |
| 25.5 | 30.13 | Zur Einnahmezeit öffnet sich die Ausgabe, und die Dosis landet im Becher. |
| 31.0 | 36.02 | Der Einsatz mit den achtzehn Fächern lässt sich als Ganzes seitlich herausziehen. |
| 37.0 | 43.49 | Wenn du in der Entwicklung arbeitest: Das vollständige Video und das CAD-Modell zeigen wir dir am Gerät. |

**Bild**
- Ausschnitte aus `Sopharmis_Fusion_Funktionsablauf.mp4` (76 s, 1920 × 1080,
  2026-11-17; Kapitel Aufbau · Befüllen · Greifen · Übergabe · Ausgabe ·
  Einsatz wechseln). Auf 44 s zusammengeschnitten, sodass jedes Kapitel zur
  passenden Sprechtext-Zeile läuft. Das Video in einem Rahmen (Karte) auf der
  Bühne, nicht bildfüllend unter den Abspieler-Anzeigen.
- Neben/unter dem Video eine schmale Spalte mit dem aktuellen Kapitelnamen
  und einem Fortschritt aus sechs Punkten.
- Etikett: „Schnittansichten aus dem CAD (Fusion) · Stand 17.11.2026".
- Letzte Zeile: Hinweiskarte „Für die Entwicklung: volles Video (76 s) und
  CAD-Modell — am Gerät".

---

### 07 · `elektronik` — 61 s — Stand 2026-11-17

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.5 | 8.6 | Jetzt zur Elektronik. Im Laboraufbau hing fast alles an Schraubklemmen und einzelnen Adern, direkt an einem Raspberry Pi. |
| 8.7 | 16.75 | Das hat uns Fehler gekostet: vertauschte Adern, Spannungseinbrüche beim Anfahren eines Servos, verlorene Schritte am Lift. |
| 16.8 | 20.89 | Darum bauen wir die Elektronik neu – mit vier eigenen Platinen. |
| 21.5 | 26.0 | Die Spannungsplatine macht aus zwölf Volt die Versorgung für alles andere. |
| 27.0 | 36.65 | Die Hauptplatine verteilt und steuert: Ein eigener Controller erzeugt die Schrittpulse und bedient Servos und Sensoren. Der Raspberry Pi gibt die Befehle. |
| 37.0 | 45.94 | Die Panelplatine trägt Taste, Ampel, Ton und den Leser für den Becher. Die Vakuumplatine schaltet Pumpe und Ventil und misst den Unterdruck. |
| 47.0 | 53.95 | Alle vier Platinen sind seit dem siebzehnten November bestellt. Firmware und Inbetriebnahme kommen als Nächstes. |
| 54.0 | 60.03 | Im Gerät gibt es übrigens keine Netzspannung – nur zwölf Volt aus einem externen Netzteil. |

**Bild**
- 0–16 s „Vorher": ein Raspberry Pi als Linien-Zeichnung, von dem viele
  Einzeladern wirr zu Klemmen laufen (sie zeichnen sich wild). Bei 9 s drei
  Korall-Marken an den Adern mit Kurztext: „Adern vertauscht" ·
  „Spannung bricht ein" · „Schritte verloren".
- 16,5 s: Das Wirrwarr räumt sich auf / blendet aus; vier Platinen erscheinen
  als saubere Rechtecke an ihren Plätzen mit Kürzel und Name:
  **SB Spannungsplatine · MB Hauptplatine · PB Panelplatine · VB Vakuumplatine**,
  dazu der Pi am Flachbandkabel.
- 21,5–46,5 s: Die Systemgrafik baut sich Block für Block auf, jeweils der
  gerade besprochene Block hervorgehoben: Netzteil 12 V → SB → MB (Leistung);
  MB ↔ Pi (Flachband); MB → PB; MB → VB; MB → Antriebe (Lift, Karussell,
  3 Servos), Sensoren. Leitungen zeichnen sich; ein laufender Punkt zeigt die
  Richtung (Leistung vs. Daten in zwei Linienarten). Schienen als kleine
  Etiketten: 12 V · 5 V · 3,3 V. Vorlage: die Systemgrafik in
  `Uebersicht_Elektronik_V3.html` (Dossier 2 Abschnitt G2) — aber **3 Servos**,
  nicht 4.
- 47 s: Zeitleiste der Phasen 1–8 (Dossier 2 Abschnitt B), 1–5 abgehakt,
  6 „läuft seit 17.11.2026 — Platinen bestellt", 7 und 8 offen.
- 54 s: Karte „Kein 230 V im Gerät · externes Netzteil 12 V".

---

### 08 · `kabelbaum` — 63 s — Stand 2026-11-17

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 8.45 | Verbunden wird das alles über den Kabelbaum: neunzehn einzelne Kabel, jedes mit kodierten, verriegelnden Steckern. |
| 8.5 | 16.17 | So entsteht er. Schritt eins: Den Steckerplan lesen wir direkt aus den Platinen – Lage, Pin eins, Belegung. |
| 16.5 | 28.5 | Schritt zwei: Das ganze Gerät kommt als 3D-Modell aus dem CAD. Unser Werkzeug schlägt für jedes Kabel einen Weg vor – rechtwinklig, an festen Wänden, nie durch bewegte Teile. |
| 29.0 | 35.87 | Schritt drei: Jeden Weg prüft ein Mensch. Erst dann rechnen wir die Länge – mit Zuschlag, damit nichts spannt. |
| 38.5 | 45.13 | Schritt vier: Für jedes Kabel entsteht ein Blatt: Stecker, Belegung Ader für Ader, Farbe, Länge. |
| 45.5 | 51.45 | Schritt fünf: Gefertigt und zu hundert Prozent elektrisch geprüft wird beim Konfektionär. |
| 51.5 | 59.31 | Schritt sechs: Am Gerät löten wir die letzten Anschlüsse selbst und prüfen das erste Muster. Erst danach schreiben wir die Längen fest. |

**Bild**
- Durchgehend links eine Schrittleiste 1–6, der aktive Schritt hervorgehoben:
  **1 Steckerplan · 2 Wege vorschlagen · 3 Prüfen und Länge · 4 Kabelblatt ·
  5 Fertigung und Prüfung · 6 Löten und Muster**.
- 0–8 s: Gerätekörper als Linien-Quader mit den vier Platinen; neunzehn Kabel
  wachsen nacheinander ein, in den echten Aderfarben aus dem Werkzeug
  (Dossier 2 Abschnitt G1, `colors.js`). Zähler „19 Kabel".
- Schritt 1: Platine von oben, Stecker leuchten auf, an einem Stecker wird
  „Pin 1" markiert und eine kleine Belegungstabelle klappt auf.
- Schritt 2: Im Quader zeichnet sich ein Kabelweg rechtwinklig entlang der
  Wände; eine korallfarbene Sperrzone (Karussell dreht, Lift fährt) wird
  umgangen.
- Schritt 3: Prüfhaken am Weg; daneben die Längenrechnung als wachsender
  Balken: „Weg" + „15 %, mindestens 40 mm" = „Musterlänge".
- Schritt 4: ein Kabelblatt (A4 quer, stilisiert nach `sheet.js`): zwei Stecker,
  Adern in Farbe, Länge mit Toleranz, Etikett.
- Schritt 5: Stecker wird gecrimpt (schematisch), Prüfprotokoll mit Haken
  „100 % elektrisch geprüft".
- Schritt 6: Lötpunkt an einem Servo-Anschlussstück mit Schrumpfschlauch;
  danach „Muster prüfen → Längen festschreiben".
- Standzeile am Ende: „Stand 17.11.2026: Anfragepaket fertig, noch nicht bestellt."

---

### 09 · `zielbild` — 57 s — Stand 2026-11-19

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 5.59 | Wo wollen wir hin? Unser Zielbild: sichere Medikation auch zu Hause. |
| 6.2 | 16.07 | Der Weg dorthin, Stufe für Stufe: Sortierfehler werden erkennbar. Angehörige geben das Sortieren ab. Weniger Fehlmedikation, weniger Belastung. |
| 16.12 | 21.75 | Und so sieht der Fahrplan aus – alles Geplante bleibt geplant, zugesagt ist nichts. |
| 21.8 | 27.65 | Bis März 2027 soll der Prototyp der dritten Designgeneration stehen. |
| 27.7 | 37.85 | 2027 folgen Piloten im betreuten Wohnen und in der mobilen Pflege. Einer ist in Vorbereitung, zwei weitere hängen an einer Förderzusage. |
| 37.9 | 43.8 | Die Zulassung als Medizinprodukt ist frühestens Mitte 2028 möglich. |
| 43.85 | 52.25 | Für wen wir das bauen: Menschen mit vielen Medikamenten, ihre Angehörigen, die mobile Pflege und die 24-Stunden-Betreuung. |
| 52.3 | 55.97 | Für Pflegeheime entwickeln wir ein eigenes Dosetten-Modul. |

**Bild** — die „Projektskizze", bewusst wie mit dem Stift gezeichnet
- 0–14,5 s: eine Treppe mit vier Stufen zeichnet sich, auf jeder Stufe ein
  Kurztext: „Sortierfehler erkennbar" → „Angehörige geben das Sortieren ab" →
  „weniger Fehlmedikation, weniger Belastung" → oben ein Haus: „sichere
  Medikation zu Hause".
- 15–40,5 s: ein Weg (geschwungene Linie) mit Wegmarken, der sich von links
  nach rechts zeichnet; ein kleiner Marker „heute · 21.11.2026" steht an
  seiner Stelle. Marken: „2026 · Laboraufbau, Patentanmeldung" (hinter uns) →
  „bis 03/2027 · Prototyp, 3. Designgeneration — geplant" → „2027 · Piloten:
  1 in Vorbereitung, 2 vorbehaltlich Förderzusage" → „frühestens Mitte 2028 ·
  Zulassung als Medizinprodukt". Geplante Marken gestrichelt, Erreichtes
  durchgezogen. Großes Etikett „geplant — keine Zusagen".
- 41 s: vier gezeichnete Figuren/Zeichen mit Unterzeile: Menschen mit
  Polymedikation · pflegende Angehörige · mobile Pflege · 24-Stunden-Betreuung.
- 49 s: kleine Zusatzkarte „Dosetten-Modul für Pflegeheime — in Entwicklung".

---

### 10 · `stand` — 43,5 s — Stand 2026-11-19

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 4.16 | Und wo stehen wir heute? Ehrlich, in zwei Spalten. |
| 5.5 | 16.8 | Was vorliegt: Die Vereinzelung läuft im Laboraufbau. Die Patentanmeldung ist eingereicht. Dazu einunddreißig Tiefeninterviews und Fokusgruppen mit zehn Pflegekräften. |
| 16.85 | 21.55 | Die neuen Platinen sind bestellt, die Kabelbaum-Anfrage ist fertig. |
| 21.6 | 31.95 | Was noch nicht vorliegt: Die Zuverlässigkeit ist nicht abgesichert. Einen Test im Alltag gab es noch nicht. Testkundinnen und Testkunden gibt es noch nicht. |
| 32.0 | 35.2 | Und das Gerät ist weder zugelassen noch marktreif. |
| 36.0 | 41.07 | Das sagen wir auch nach außen genau so. Nichts stärker, als es belegt ist. |

**Bild**
- Zwei Spalten: links „Was vorliegt" (Petrol, Haken zeichnen sich), rechts
  „Was noch nicht vorliegt" (Koralle, offene Kreise). Zeile für Zeile mit dem
  Sprechtext, **jede Zeile mit ihrem eigenen Datum rechts** (z. B.
  „19.11.2026", „17.11.2026", „11.11.2026" — aus Dossier 1 Abschnitt E und
  Dossier 2 Abschnitt D).
  - links: Vereinzelung läuft im Laboraufbau · PCT-Patentanmeldung eingereicht ·
    31 Tiefeninterviews · Fokusgruppen mit 10 DGKP · vier Platinen bestellt ·
    Kabelbaum: Anfragepaket fertig (19 Kabel)
  - rechts: Zuverlässigkeit nicht abgesichert · kein Test im Alltag ·
    keine Testkund:innen · nicht zugelassen (frühestens Mitte 2028) ·
    Firmware und Inbetriebnahme offen
- 34,5 s: beide Spalten treten zurück, groß der Satz „Nichts stärker sagen,
  als es belegt ist."

---

### 11 · `arbeitsweise` — 49 s — Stand 2026-11-21

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 3.05 | Jetzt zu dir: So arbeiten wir. |
| 3.7 | 12.82 | Deine Aufgaben findest du in SoCoS, unserem internen Werkzeug. Du hast einen Hauptstrang und Nebenstränge, jeweils mit Ziel und To-dos. |
| 13.0 | 17.71 | Deine Stunden buchst du direkt auf dein Paket – mit einem Klick vom Dashboard. |
| 19.0 | 24.99 | Was du hier siehst und hörst, bleibt im Haus: Pläne, Zahlen, Partner, Patentthemen. |
| 25.5 | 33.87 | An der Hardware gilt: Kabel nur spannungslos stecken. Das Netzteil gehört an die Spannungsplatine. Finger weg von bewegten Teilen. |
| 34.0 | 42.06 | Und beim Schreiben und Reden über das Produkt: keine Versprechen. Wir sagen „soll“ und „geplant“, solange etwas nicht belegt ist. |
| 43.0 | 46.8 | Wenn du unsicher bist: fragen. Lieber einmal zu oft. |

**Bild**
- 4–18,5 s: stilisierte SoCoS-Ansicht „Meine Aufgaben" (kein Bildschirmfoto,
  gezeichnet): eine große Karte „Hauptstrang" mit Ziel und drei To-dos, die
  sich abhaken; zwei kleinere „Nebenstrang"-Karten. Bei 13 s ein Knopf
  „Zeit buchen" mit laufender Uhr (Zähler über `zeit()`). Beispieltitel
  neutral: „Usability-Tests am Spender".
- 19 s: ein gezeichnetes Haus mit Schloss; vier Wörter fliegen hinein und
  bleiben drin: Pläne · Zahlen · Partner · Patent.
- 25,5 s: drei Regelkarten mit Linien-Zeichen: „Nur spannungslos stecken" ·
  „Netzteil → Spannungsplatine (J70)" · „Abstand zu bewegten Teilen".
  Vierte, klein: „Nie ein Netzteil an die USB-C-Buchse des Raspberry Pi".
- 34 s: ein Satz wird korrigiert — „Der AMS verhindert Fehler" wird
  durchgestrichen (Koralle), darunter schreibt sich „Der AMS soll Sortierfehler
  erkennbar machen" (Petrol).
- 43 s: groß „Frag. Lieber einmal zu oft."

---

### 12 · `erste-tage` — 32 s — Stand 2026-11-21

**Sprechtext**

| ab | bis | Text |
|---|---|---|
| 0.8 | 3.95 | Deine ersten Tage, kurz zusammengefasst. |
| 4.0 | 11.1 | Erstens: Vertrag, Geheimhaltung, Datenschutz. Das gehen wir gemeinsam durch, bevor du loslegst. |
| 11.15 | 18.42 | Zweitens: Zugänge und Arbeitsplatz. Drittens: die Sicherheitsunterweisung, bevor du an die Hardware gehst. |
| 18.5 | 22.97 | Viertens: dein erster Strang in SoCoS – mit einem klaren Ziel. |
| 24.0 | 27.07 | Schön, dass du da bist. Willkommen im Team. |

**Bild**
- Eine Checkliste mit vier Zeilen, die sich nacheinander zeichnen und abhaken:
  1 Unterlagen (Vertrag · Geheimhaltung · Datenschutz) · 2 Zugänge und
  Arbeitsplatz · 3 Sicherheitsunterweisung — vor der Hardware · 4 Erster Strang
  in SoCoS.
- 23 s: Checkliste tritt zurück, Logo groß, „Willkommen im Team".
  Darunter klein: „Fragen? Bernd · Florian · Anna" und
  „Stand dieses Films: 21.11.2026 · Entwurf 1".
