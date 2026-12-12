# MEMORY — Warum-Entscheidungen, Fallen, offene Punkte

Neueste Einträge oben. Dieses Dokument beantwortet die Fragen, die man dem Code in
zwei Jahren nicht mehr ansieht. Es wird **im selben Commit** gepflegt, sobald eine
Änderung ein Schema, eine Architekturentscheidung oder einen fachlichen Sonderfall
betrifft.

---

## 2026-12-12 — Security-Audit: was behoben ist und was offen bleibt

Bericht außerhalb des Repositorys (`~/security-audit-skill/SoCoS/run-1/`,
Stand `ba5c271`). Hier steht, was sich daraus an Regeln ergeben hat.

### Die Login-Adresse: gequotet im Befehl, eng am Server (Migration `0073`)

**Der Befund:** Der Passwort-Befehl aus der Nutzerverwaltung
(`serverbefehl.ts`) hängte die Adresse ungequotet an. Ein Bearbeiter darf die
eigene Adresse ändern, und Djangos `EmailValidator` lässt `| $ { } `` ` `` '`
und quoted-strings mit `$(…)` zu. Fügte der Admin den Befehl ein, lief das in
seiner Shell **am Host**, außerhalb des Containers.

- **Beide Ebenen, nicht eine.** Im Frontend setzt `shellWort` jedes Argument
  in einfache Quotes (`'` → `'\''`) und wirft Steuerzeichen weg — ein
  eingefügter Zeilenumbruch wirkt im Terminal, bevor die Shell Quotes zählt.
  Der Test fragt `/bin/sh` selbst, kein Muster. Am Server gilt
  `EINFACHE_ADRESSE` (`socos/models.py`): Buchstaben, Ziffern, `. _ % + -`,
  gewöhnlicher Hostname.
- **Die Regel steht an einer Stelle, greift aber an zweien:** als Validator am
  Feld (API für Profil und Admin, Django-Admin) und in `create_user` /
  `create_superuser` (die Befehle `nutzer_anlegen`, `daten_einspielen` gehen
  nicht über Formulare).
- **Bewusst nicht erlaubt:** quoted-strings und Umlaut-Domains (nur als
  Punycode). Drei Nutzer mit gewöhnlichen Adressen; kein Sonderfall zu stützen.
- **Nicht abgedeckt, bewusst:** Das Einspielen einer Sicherung prüft Adressen
  nicht — es ist dem Admin vorbehalten und spielt zurück, was da war. Deshalb
  quotet das Frontend auch dann, wenn der Server längst prüft. Bestehende
  Konten prüft die Migration nicht; lokal und in `daten/` verstößt keines.
- **Die Adresse bleibt für den Nutzer selbst änderbar.** Sie für Nicht-Admins
  zu sperren (Vorschlag des Berichts) wäre ein geänderter Arbeitsablauf und
  Bernds Entscheidung.

### Der AMS-Monitor sieht keine SoCoS-Cookies mehr — getrennt ist er damit nicht

`/ams-monitor/*` geht am selben Host an einen fremden Stack
(`betrieb/Caddyfile`, Provisorium). Der Browser schickte ihm `sessionid` und
`csrftoken` mit; wer den Monitor kontrolliert, hätte Sitzungen mitgelesen.

- **Jetzt:** `header_up -Cookie` und `header_down -Set-Cookie` im Block. Der
  Monitor braucht keine Cookies (HTTP Basic für die Seite, Bearer-Token fürs
  Gerät; nachgesehen in `sopharmis-ams/production/fernmonitor/monitor.py`).
  Der Test prüft **jeden** `reverse_proxy` im Auftritt von SoCoS, der nicht
  auf `socos:8000` zeigt — der nächste Untermieter fällt von selbst darunter.
- **Was bleibt, und zwar grundsätzlich:** Skript, das der Monitor ausliefert,
  läuft im Ursprung von SoCoS. Es kann `/api/…` mit den Cookies des
  angemeldeten Nutzers aufrufen und das `csrftoken` lesen. Ein Proxy kann das
  nicht verhindern; **die Trennung ist eine eigene Subdomain** (A-Record,
  eigener Block im Caddyfile, Deploy). Offen, Bernds Entscheidung — siehe
  Offene Punkte.
- **Regel daraus:** Kein fremder Stack mehr unter einem Pfad dieses Hosts.
  Der Assistent hat es richtig vorgemacht (eigene Subdomain).
- Wirksam erst nach dem Neuerzeugen von Caddy am Server; lokal nicht mit
  `caddy validate` geprüft (kein Caddy auf dem Laptop).

### djangorestframework 3.17.2 → 3.18.2, und kein eigener Parser daneben

Zwei Lücken der alten Version: `Content-Type: …; charset=bz2_codec` ließ den
JSON-Parser den Body entpacken, an Caddys 13 MB vorbei (angemeldet); ein
Accept-Kopf mit langen Parametern hielt einen Worker sekundenlang fest —
**vor** der Anmeldung, bei drei Workern genügt eine Handvoll Anfragen.

- Behoben allein durch die neue Version. Zwei Tests in `test_sicherheit.py`
  halten es fest; beide waren mit 3.17.2 rot (201 statt 400; 4 s statt
  Millisekunden).
- **Kein eigener Parser, der nur utf-8 zulässt** — erwogen und gelassen: Er
  wäre ein zweiter Mechanismus neben dem, den DRF jetzt selbst hat, und der
  Test meldet, wenn der erste je fehlt.
- Wirksam am Server erst mit dem nächsten Bau des Abbilds (Deploy).

### PDF: getippter Text geht nie roh in einen `Paragraph`

reportlab liest dort Auszeichnung (`<b>`, `<a>`, `<img>`). Der Zeitnachweis
gab Notiz, Projekt- und Pakettitel und Personennamen ungeprüft hinein: Ein
einzelnes `<` in einer Notiz ließ den Nachweis des **ganzen Teams** mit 500
scheitern, `<img src=…>` ließ den Server die Adresse abrufen.

- `_x` in `zeitnachweis.py`, wie in `antragsuebersicht.py`; die anderen drei
  Erzeuger (Designentscheidung, Antragsübersicht, Ausschreibung) waren beim
  Durchsehen aller `Paragraph(`-Stellen schon sauber.
- **Regel:** Wer einen neuen PDF-Erzeuger baut, escapt jeden Wert aus der
  Datenbank; Auszeichnung kommt nur aus dem Code.
- Nicht gesetzt: `rl_config.trustedHosts` (Vorschlag des Berichts als zweite
  Schicht) — mit dem Escapen erreicht kein getippter Text mehr den Bildlader.

---

## 2026-12-07 — Kopie außer Haus: alle zwei Stunden, nach hinten ausgedünnt (kein Schema)

**Bernd:** im Synology-Ordner „stupid viele" Sicherungen (152, 2,2 GB). Dicht
am Heute, nach hinten weniger: heute und gestern alle, Rest der ersten Woche
eine je Tag, zweite Woche drei, Woche 3–4 je eine, dann um einen Monat, zwei
Monate, ein halbes Jahr, ein Jahr.

**Ursache der Menge:** macOS lässt einen launchd-Auftrag in
`~/Library/CloudStorage` den Ordner **nicht auflisten** (`ls`, `find`, Glob,
`os.listdir`: „Operation not permitted"); Dateien mit bekanntem Namen lesen,
schreiben und löschen darf er. Die Prüfung „letzte Kopie älter als sieben
Tage?" lief über `find`, scheiterte still, und jeder Lauf holte. Ausprobiert
mit einem Probe-Auftrag.

- **Jeder Lauf holt**, so wie es de facto schon lief — Bernd will heute und
  gestern alle. Die Siebentagefrist ist weg.
- **Ausgedünnt wird in `sicherung_holen.sh`** (`entbehrlich`, awk, Alter aus
  dem Dateinamen in Kalendertagen). Je Art und Fach bleibt die **älteste**,
  sonst käme keine über den Anfang ihres Fachs hinaus. **Die neueste bleibt
  immer** — war der Laptop wochenlang aus, fiele sonst der letzte Stand weg.
  Ab einem Jahr eine je Jahr; ganz weg fällt nichts nur wegen des Alters.
- **Eine eigene Bestandsliste** (`~/Library/Application Support/SoCoS/bestand.txt`)
  statt Auflisten. Aus dem Terminal (Einrichten, `--aufraeumen`) wird sie aus
  dem Ordner neu geschrieben, im Hintergrund nur fortgeschrieben. Was nicht
  darin steht, wird nie gelöscht. Kein voller Plattenzugriff für bash.
- **Am Server wird die eigens geschriebene Kopie nach dem Ablegen entfernt.**
  Sonst lägen dort mit der 28-Tage-Frist über 300 Laptop-Kopien.
- **Kein Hinweis mehr für ein gelungenes Holen**, nur für Fehler — alle zwei
  Stunden derselbe Hinweis wird nicht mehr gelesen.
- Test: `test_sicherung_holen.py` (Fächer, neueste bleibt, fremde Namen,
  zwei Jahre Simulation: gut 35 Dateien).

---

## 2026-11-29 — Rückerstattung Gesellschafterdarlehen hinter dem Diamanten (Migration 0071)

**Bernd:** zweiter Reiter unter `foerderungen/bisher`, eine Liste Bernd, eine
Florian — kurze Beschreibung und Betrag, ein Knopf „rücküberwiesen", der einen
Betrag vom Guthaben abzieht und die Posten archiviert. Hinter demselben PIN.

- **Zwei Modelle:** `Darlehensposten` (Gesellschafter, Datum, Text, Betrag,
  `rueckzahlung`) und `Darlehensrueckzahlung` (Gesellschafter, Datum, Betrag).
  Gesellschafter ist ein fester Wert (`bernd`/`florian`), **kein Verweis auf
  `Nutzer`**: Das Darlehen gehört der Person, nicht ihrem Konto.
- **Teilrückzahlung (Bernd, 2026-11-29):** Eine Rücküberweisung schließt
  **alle** offenen Posten ab; der Rest steht als Übertrag oben. Der Übertrag
  ist **gerechnet** (abgeschlossene Posten − Rücküberweisungen,
  `bisher.darlehen`), kein Feld. Mehr als das Guthaben wird abgelehnt.
- **Zurücknehmen nur die jüngste Rücküberweisung** — eine ältere hieße, jeden
  Übertrag danach still neu zu rechnen.
- **Ein Weg `POST /bisher/darlehen/ {pin, aktion, …}`**, der PIN bei jedem
  Aufruf, Antwort ist der ganze neue Stand. Eintragen nur Admin
  (`darf_finanzen_eintragen`); lesen jeder mit PIN, wie die Eingänge.
- **Nirgends sonst**, wie die Eingänge: keine Änderungsliste, keine Doku;
  Protokollseite und „Zuletzt passiert" lassen alle drei Modelle über
  `bisher.VERBORGENE_MODELLE` aus. In der Sicherung stehen sie (Test).
- **Die Reiter sind ein Umschalter, kein Weg** — ein eigener Weg hieße, beim
  Wechsel den PIN neu einzugeben.

## 2026-11-28 — Stückliste: Sammelzeilen, Produkte, Gerätekosten (Migrationen 0069, 0070)

**Bernd:** 102 Zeilen sind zu viel, „geht echt nur um die Zukaufteile".
Schrauben, Druckteile und Kleinteile zusammenfassen und nicht verfolgen;
Platinen und Kabelbaum je **ein** Preis für den ganzen Satz, der Raspberry Pi
bleibt eigen. Und: Je Bauteil 2–3 Produkte, eines gewählt, die gewählten
ergeben mit einem Balken oben, was das Gerät kostet. **Kosten im Projekt und
Kosten eines Produkts sind zwei verschiedene Dinge** — keine Verbindung zu
`Projektkosten`.

- **Sammelzeilen entstehen im Befehl** (`zusammenfassen` in
  `stueckliste_aus_fusion`, Regeln `SAMMELZEILEN`, mit Test): Druckteile,
  Schrauben & Muttern, Federn, Magnete, Vakuum-Kleinteile (mit Saugnapf) —
  nicht verfolgt; Platinensatz und Kabelsatz — verfolgt. Menge 1 = ein Satz je
  Gerät. Was zusammengefasst ist, steht in `Bauteil.bestandteile` (JSON:
  Name, Baugruppe, Menge) und kommt **mit jedem Abgleich neu**, wie die Menge.
  Schlüssel `Sammel/…` bzw. `Satz/…`. TMC2209 und Raspberry Pi stecken auf
  der Platine, werden aber eigens gekauft: eigene Zeilen.
- **Der Abgleich nimmt `verfolgt` aus der Datei**, nur beim Anlegen (wie Name,
  Baugruppe, Art). Ohne Angabe: Kaufteil und Platine verfolgt.
- **`Bauteilprodukt`** (Name, Hersteller, Link, Preis je Stück netto — bei
  einer Sammelzeile je Satz —, Notiz, `gewaehlt`). Hersteller und Link sind
  vom Bauteil hierher gewandert; die Migration macht aus Eingetragenem ein
  erstes, gewähltes Produkt. **`gewaehlt` am Produkt statt Verweis am
  Bauteil**, damit Sicherung und Einspielen keine Kreisbeziehung haben;
  „höchstens eines" hält eine bedingte Eindeutigkeit, das Umschalten
  `services/stueckliste.waehlen` (einzeln gespeichert, damit es im Protokoll
  steht). Das erste Produkt ist gleich gewählt; wird das gewählte entfernt,
  rückt das älteste übrige nach.
- **Gerätekosten werden gerechnet** (`geraetekosten`): Σ Menge × Preis des
  gewählten Produkts über alles, was im Gerät ist (im CAD oder von Hand
  dazugelegt). **Ohne Preis zählt null und wird gezählt** (`ohne_preis`),
  damit eine unvollständige Summe nicht fertig aussieht. Der Balken zeigt die
  fünf teuersten einzeln, den Rest zusammen — ein Ton in Stufen, keine
  zweite Palette.
- **Preisstaffeln** (Migration 0070, Bernd: „Preise und Preisstaffeln so
  eintragen", Angebot Schwarzer: Muster 1–5 St. 105,35 €, Serie 100 St. 57 €):
  `Bauteilprodukt.staffeln` als Liste `[{"ab", "preis"}]` neben dem Grundpreis
  (ab 1). **Welche gilt, entscheidet der Bedarf** (Menge je Gerät × Geräte der
  Stückliste, `preis_fuer`) — so rechnen die Gerätekosten mit dem Serienpreis,
  sobald oben 100 Geräte stehen, ohne dass jemand umschaltet. Eine Liste im
  Feld statt eigenem Modell: nur als Ganzes gelesen und geschrieben.
- **Preise sind Stückpreise mit anteiligem Versand** (Bernd, 2026-11-28:
  „Versand überall mit einrechnen, da der geringer wird mit der Anzahl
  bestellter"): Rechnungssumme samt Versand, Zahlungsgebühr, Zoll/DDP geteilt
  durch die Stückzahl; bei einer Rechnung über mehrere Artikel der Versand
  nach Wert verteilt. Netto; wo nur brutto vorliegt (AliExpress), ÷ 1,2. Die
  Rechnung steht als Rechnung in der Notiz des Teils. Eine Staffel aus einem
  Angebot (Serie ab 100) ist ohne Versand, solange keiner bekannt ist.
- Bestellungen bleiben ohne Preis; der Preis steht am Produkt.
- Das RFID-Modul RC522 steht nicht im CAD und wird von Hand dazugelegt.
- Die Pumpe heißt im Befehl jetzt „Pumpe"; TM40A-B und SP 625 EC sind ihre
  Produkte.

---

## 2026-11-27 — Stückliste aus dem CAD (Migration 0068)

**Bernd:** Statt der Bestellungen eine BOM aus der aktuellen CAD-Zeichnung —
eigene Seite in SoCoS, Teile und Platinen je eine Zeile, „was wir haben und
brauchen". Dann nachgeschärft: Nicht jedes Teil wird beschafft; bei manchen nur
eine Notiz, bei anderen Hersteller, Bestellungen mit Zeitleiste und Lagerstand.
Ein eigenes Untermenü, das zum Rest passt.

- **Drei Modelle:** `Stueckliste` (Name, `geraete`, Quelle und Zeit des
  letzten Abgleichs), `Bauteil`, `Bauteilbestellung` (bestellt am, Menge,
  geliefert am, Notiz — **ohne Preis**, Geld steht unter den Kosten der Phase).
  *Seit 2026-11-28 stehen Hersteller und Link an `Bauteilprodukt`, siehe oben.*
  Seite `/module/stueckliste`, je Teil `/module/stueckliste/<id>`, in der
  Leiste unter Arbeit.
- **`verfolgt` schaltet die Beschaffung je Teil.** Ohne: Name, Menge, Notiz.
  Mit: Hersteller, Link, Lager, Bestellungen, und Bedarf/Unterwegs/Fehlt
  werden gerechnet (`services/stueckliste.zahlen`). Ein „fehlt 36" bei
  Schrauben, die niemand zählt, wäre falsch. Kauf- und Platinenteile starten
  verfolgt.
- **`lager` wird gespeichert, nicht gerechnet** — Ausnahme von „abgeleitet
  wird gerechnet", mit Grund: Verbrauch wird nicht gebucht, also folgt der
  Bestand nicht aus den Bestellungen. „Geliefert"
  (`POST /bauteilbestellungen/<id>/geliefert/`) setzt das Datum **und** zählt
  die Menge aufs Lager, in einer Transaktion, nur einmal. Eine entfernte
  gelieferte Bestellung lässt das Lager stehen.
- **Abgleich:** `skripte/fusion/baum_auslesen.py` läuft in Fusion und schreibt
  den Baum; `manage.py stueckliste_aus_fusion baum.json` macht daraus Zeilen
  (`--einspielen` oder `--ausgabe` für den Knopf „CAD-Abgleich einspielen",
  `POST /stuecklisten/abgleich/`). **Die Regeln stehen im Befehl, mit Test**,
  weil der Schlüssel (`Bauteil.schluessel`, der Name im CAD) über Abgleiche
  gleich bleiben muss: Ausgeblendetes zählt nicht (alte Gehäusestände),
  Kaufbaugruppen und Platinen sind eine Zeile, Gleiches wird übers Gerät
  zusammengezählt, Schrauben nach Größe. **Name, Baugruppe, Art nur beim
  Anlegen**, danach gehören sie der Pflege; die Menge kommt jedes Mal aus dem
  CAD. Entfallenes bekommt `im_cad=False` und bleibt; hier Entferntes kommt
  nicht zurück.
- Stand des ersten Abgleichs: 102 Teile aus `Arzneimittelspender_Main_Assembly`
  (lokal eingespielt, am Server noch nicht).
- **Noch nicht verknüpft** mit den Kosten einer Phase und nicht mit KiCad (die
  Bestückung der Platinen).

---

## 2026-11-27 — Kosten einer Phase (Migration 0067)

**Bernd:** Unter der Phase „KWF Umsetzung" neben Pakete & Stunden, Zeitplan
und Antrag die Kosten eintragen — „simple, 1 Zeile und eine Nummer in Euro".
Alles über 200 € grün und für das KWF anrechenbar, alles andere nicht. Zwei
Balken: wie viel der 7.000 € ausgegeben ist, und wie viel davon anrechenbar
ist und in die 7.000 € fällt. **Noch nicht mit der Stückliste verknüpft.**

- **`Projektkosten`** an der `Projektphase` (`text`, `betrag`), nicht am
  Förderantrag: Die Reiter gehören zur Phase, und eine Phase ohne Antrag darf
  auch Rechnungen haben. Weich gelöscht, protokolliert, in der Sicherung.
- **Anrechenbar wird gerechnet, nicht gespeichert** — `services/kosten.py`,
  `ANRECHENBAR_UEBER = 200`, **echt größer**: 200,00 € genau zählt nicht. Die
  Zahl kommt mit der Antwort in die Oberfläche (`anrechenbar_ueber`), steht
  also nur einmal. Ein Häkchen am Eintrag bliebe beim Korrigieren des Betrags
  stehen. Braucht es je eine Ausnahme von Hand, kommt sie dann.
- **Der Rahmen ist ein Feld an der Phase** (`kostenrahmen`), nicht die Summe
  der Antragsposten: Beantragt und zugesagt weichen ab, und die Zusage steht
  sonst nirgends. Leer heißt: keine Balken, nur Summen.
- **`im_rahmen` deckelt das Anrechenbare beim Rahmen** — der zweite Balken
  wird nie länger als der Rahmen; was darüber liegt, steht als „darüber" da.
- Gelesen wird mit `/planung/<phase>/` (Feld `kosten`), geschrieben über
  `/projektkosten/` und `PATCH /phasen/<id>/ {kostenrahmen}`. Eintragen dürfen
  Admin und Bearbeiter, entfernen nur der Admin — wie bei den Antragsposten.

---

## 2026-11-27 — Bestellungen und Zulieferer entfernt (Migration 0066)

**Auftrag Bernd:** „das ganze bestellen und zulieferer modul ist eigentlich
mir vollständig unübersichtlich und ist unnötig" — ganz löschen; an seine
Stelle kommt eine Stückliste (BOM) aus der aktuellen CAD-Zeichnung.

Weg sind die acht Modelle `Lieferant`, `Bestellartikel`, `Bestellung`,
`Bestellposition`, `Lieferantenanhang`, `Zulieferer`, `Zuliefererbestellung`,
`Zuliefereranhang`, ihre Schnittstellen samt `/api/artikelvorschlag/`
(`services/produktlink.py`, `services/bestellung.py`), die Seiten unter
`/module/bestellungen*`, die Zeichen „wagen" und „klammer", der Abschnitt in
der Doku und das CSS. `AnhangViewSet.besitzerangaben` ist wieder in `create`
aufgegangen — der Haken existierte nur für die Rechnung an der Bestellung.
`test_gleichzeitig.py` prüft die Zeilensperre jetzt am Kontakt.

**Die Migration löscht die Tabellen hart**, wie bei der SPG Academy (siehe
2026-10-09): ohne Oberfläche nichts, worüber man zurückholen könnte. Der
Inhalt liegt in jeder Sicherung von vor diesem Tag; die Dateien unter
`MEDIA_ROOT/lieferanten/` und `MEDIA_ROOT/zulieferer/` bleiben liegen.
`ENTFERNTE_MODELLE` nennt alle acht, der Test baut ein solches Archiv nach.

**Stehen geblieben:** die Einträge im Änderungsprotokoll und der Punkt vom
2026-11-12 in `aenderungen.py` (ohne „Ansehen"-Weg). **Der vom 2026-11-23 ist
gestrichen:** Wer ihn noch nicht gesehen hatte, bekam nach der Anmeldung ein
Modul angekündigt, das es nicht mehr gibt, und gleich danach seine Entfernung. Die Abschnitte vom 2026-11-12 und
2026-11-23 weiter unten beschreiben, was es gab.

---

## 2026-11-23 — PUT und PATCH sperren ihre Zeile (kein Schema)

**Der Fehler:** Zwei `Feldtext`-Felder am selben Objekt kurz hintereinander
verlassen — der zweite Aufruf nahm die Änderung des ersten wieder mit.
Aufgefallen am Zulieferer (`whatsapp` leerte die gerade gesetzte
`ansprechperson`), betroffen war jede Seite mit mehreren solchen Feldern.

**Die Ursache:** DRF liest das Objekt, setzt die geschickten Felder und
schreibt **alle** Spalten zurück. Laufen zwei Aufrufe in zwei
gunicorn-Prozessen, lesen beide den alten Stand. Das Protokoll hielt den
Rückwechsel sogar fest — als Änderung, die niemand gemacht hat.

**Die Lösung, an einer Stelle:** `SocosViewSet.update` sperrt die Zeile
(`select_for_update`) in einer Transaktion, bevor `get_object` sie liest. Der
zweite Aufruf wartet und liest dann den Stand des ersten.

**Nicht `update_fields`** (nur die geschickten Felder schreiben), obwohl es
näher liegt: Was ein `save()` am Modell ableitet (`Organisation.kurz`,
`Nutzer.initialen`), fiele weg; Prüfungen über zwei Felder (`von`/`bis`)
rechneten weiter gegen den alten Stand; und das Protokoll vergleicht alle
Spalten und müsste es eigens lernen.

**Die Grenze:** Gesperrt wird nur in `update`. Eine eigene `@action`, die ein
Objekt liest und ganz speichert, sperrt nicht — bisher schickt keine Seite so
etwas gleichzeitig mit einem PATCH. `Feldtext` blieb unverändert: Es zeigte
den eigenen Entwurf weiter, weil `wert` sich nach dem verlorenen Speichern nie
änderte; mit der Sperre kommt der neue Stand an.

Test: `socos/tests/test_gleichzeitig.py` — zwei Fäden mit je eigener
Verbindung, weil sich in einem Faden beide Aufrufe eine Transaktion teilten.

---

## 2026-11-23 — Bestellungen: Zulieferer (Migration 0064)

*Entfernt am 2026-11-27 mit den ganzen Bestellungen.*

**Bernd:** Eine eigene Übersicht, woher die Bauteile der Prototypen kommen —
Kontaktdaten, Bestellhistorie, Rechnungen. Weg `/module/bestellungen/zulieferer`.

- **Bewusst nicht mit `Lieferant` verknüpft** — kein Fremdschlüssel, keine
  gemeinsame Logik, der Sammelkorb bleibt unangetastet. Der Lieferant ist der
  Weg zum Korb, der Zulieferer die Bezugsquelle eines Bauteils; dieselbe Firma
  darf in beiden stehen. Drei Modelle: `Zulieferer`, `Zuliefererbestellung`
  (Historie, neueste zuerst), `Zuliefereranhang` (wie `Lieferantenanhang`,
  über denselben `AnhangViewSet`, Ablage `MEDIA_ROOT/zulieferer/`).
- **Hier stehen Kontaktfelder** (Ansprechperson, Mail, Telefon, WhatsApp,
  Anschrift), obwohl sie beim `Lieferant` bewusst fehlen: Dort bestellt man
  über den Shop, hier **ist** der Kontakt der Zweck — wer nachbestellt, muss
  wissen, wen er fragt. Keine Organisation aus den Kontakten (Stufe,
  Priorität passen nicht).
- ~~Rechnungen hängen am Zulieferer, nicht an der einzelnen Bestellung~~ —
  **revidiert am selben Tag (Migration 0065).** Bernd, 2026-11-23: Er will
  „heute 15 Stk bestellt" schnell und ohne viel Tippen eintragen und die
  Rechnung genau dort anhängen. Jetzt `Zuliefereranhang.bestellung` (null
  erlaubt, `related_name="anhaenge"`). **Ohne Bestellung bleibt ein Anhang
  eine allgemeine Unterlage** des Zulieferers (Preisliste, Datenblatt);
  `zulieferer/<id>/` zeigt unter `anhaenge` nur noch diese, die Rechnungen
  stehen in `bestellungen[].anhaenge` (Prefetch, kein N+1).
- **`zulieferer` bleibt am Anhang Pflicht**, auch wenn er aus der Bestellung
  folgt: Der Upload-Weg bleibt der gemeinsame `AnhangViewSet` (neuer Haken
  `besitzerangaben`). Mit `bestellung` darf `zulieferer` im Formular fehlen;
  passen beide nicht zusammen → 400, statt einen still zu bevorzugen. Eine
  entfernte Bestellung nimmt ihre Rechnungen weich mit.
- **Kategorien fest im Code** (`Zuliefererkategorie`: Elektronik, Mechanik,
  Fertigung, Verpackung, Sonstiges; Vorgabe Sonstiges). Kein Kategorie-Modell
  ohne zweiten Fall.
- **Betrag und Währung sind Eingabe, kein Beleg im Sinn von CLAUDE.md**: von
  Hand eingetragen, nichts daraus gerechnet, nicht umgerechnet (EUR/USD/CNY
  wie auf der Rechnung). Die Grenze „es gibt keinen Beleg" bleibt unberührt.
- Die Liste rechnet `letzte_bestellung` und `anzahl_bestellungen` per
  `annotate` (ein Join; ein zweiter bräuchte `distinct`). **Falle:**
  Mit GROUP BY lässt Django `Meta.ordering` fallen — deshalb `order_by` im
  ViewSet. Weiches Löschen nimmt Historie und Anhänge mit; nichts hält dagegen.
- Alle drei in `MODELLE_IM_ARCHIV` und der Löschreihenfolge, Rundlauf samt
  Datei in `test_zulieferer.py`. Eintrag im Änderungsfenster 2026-11-23.

---

## 2026-11-21 — Unterschriften-Checkliste für neue Leute (kein Schema)

**Bernd:** Für die Geschäftsführung eine Checkliste, was neue Leute
unterschreiben müssen — NDA, Arbeitsvertrag und Ähnliches. Liegt unter
`entwurf/einschulung/checkliste/` (Quelle `.md`, Druckfassung `.html`, PDF).
Eine Arbeitsunterlage, kein Rechtsrat; Rechtsform, Kollektivvertrag und Art
des Praktikums sind dort offene Fragen.

Der Einschulungsfilm im selben Ordner liegt nur lokal (Bernd, 2026-11-28:
nichts davon ins Repository).

## 2026-11-19 — Einstellungen und Profil umgebaut, Passwort-Befehl zum Kopieren

**Bernd:** „könnte ein UI rework vertragen, das ist noch nicht so smooth wie
der rest … die sind noch nicht schön geordnet." Dazu: „ein befehl zum pw
kopieren button soll es geben", damit er als Admin an der Konsole schnell ein
Passwort setzen kann.

**Einstellungen: Umschalter oben statt Leiste links.** Dieselbe Bauart wie
Praktikanten und Module — Umschalter, Leiste mit Name, Zahl und Griffen, Liste.
Die Leiste links nahm 200 px für drei Wörter, und Konten und Protokoll sind
Tabellen, die die Breite brauchen. Die Doku behält ihre Leiste (elf Rubriken).

**Konten: stillgelegte hinter einem Umschalter**, wie das Archiv der
Praktikumsthemen — sie waren die Mehrheit der Zeilen. **Passwort-Befehl** je
Zeile kopiert `cd /opt/socos && docker compose … nutzer_passwort <adresse>`,
**Befehl: Konto anlegen** den `nutzer_anlegen`-Befehl mit Platzhaltern. Das
bleibt der einzige Weg zu Konten und Passwörtern: SoCoS kopiert Text, das
Passwort fragt weiter die Konsole. **Der Vorspann steht zweimal** — in
`frontend/src/basis/serverbefehl.ts` und in `betrieb/LIESMICH.md`. Zieht die
Anwendung um, müssen beide mit; ein Test hält den Wortlaut fest.

**Protokoll: nach Tagen gegliedert, mit Suche** über Wer, Ding, Feld und Wert.
Die Tabelle mit fünf Spalten trug an jeder Zeile das volle Datum, und die
Änderung — worum es geht — stand in der schmalsten Spalte. Werte werden zum
Lesen übersetzt (ISO-Zeit → „19.11.2026, 12:45", true → „ja"); Zeichenketten
wie Beträge bleiben, wie sie kamen.

**Profil: eine Seite statt vier Teile.** Sieben Felder auf vier Seiten hießen
drei Klicks, um Telefon und Adresse nachzutragen. Die Wege `/profil/adresse`,
`/profil/konto` bleiben gültig und springen zur Gruppe. Gespeichert wird weiter
nur, was sich geändert hat; geänderte Felder tragen die Kupferkante.

Kein Eintrag in `aenderungen.py`: Es fällt nichts weg und kein Ablauf geht
anders, die Seiten sind nur geordneter.

---

## 2026-11-19 — Praktikanten: Meine Aufgaben, Stränge am Pensum (Migration 0063)

**Bernd:** 2027 kommen drei Praktikanten (Niki, Karla, Paula). Vorher sollen
klar definierte Pakete und Stränge stehen: je Person ein Hauptstrang und
Nebenstränge, mit Zielen und To-Dos, grafisch, und vom Dashboard aus mit einem
Klick Stunden darauf buchen. Gliederung: Meine Aufgaben · To-Dos ·
Einschulung (später) · Haupt-Aufgabenstellungen hinten. Die „Sonstigen Ideen"
fallen weg — „das fällt jetzt unter To-Do-Ideen".

**Ein Strang ist ein `Pensum` mit `strang` (`haupt`/`neben`), kein eigenes
Modell.** Ein Modell „Strang" wäre Person × Paket × Stunden gewesen — genau
das Pensum, ein zweites Mal. Das Ziel ist `Arbeitspaket.beschreibung`, die
To-Dos sind seine `Unteraufgabe`n (je Person die eigenen und die ohne
Verantwortlichen), gebucht wird aufs Paket wie überall. Damit stehen
Praktikumsstunden auch im Zeitnachweis und — wenn das Paket an einem Antrag
hängt — in der Förderabrechnung, ohne dass eine Auswertung einen zweiten Topf
kennen muss. Gelesen wird alles aus `/api/projekte/`; keine eigene
Schnittstelle.

**Wer Praktikant ist, wird gerechnet: wer mindestens einen Strang hat.** Kein
Schalter am Konto, keine Rolle. Ein Schalter stünde nach dem Praktikum noch
da. Folge: Wer einen Strang hat, landet unter Meine Aufgaben auf seiner Seite
(`/module/praktikum-aufgaben/<id>`), alle anderen auf der Wahl — kein
Rollenwissen im Frontend. Und `uebersicht.vorschlag` stellt „Mein Praktikum"
für jeden mit Strang an die erste Stelle (nur solange die Übersicht nicht
selbst zusammengestellt ist).

**Ein neues Paket entsteht in einer gewählten Phase**, nicht in einem still
angelegten Projekt „Praktikum": Arbeitet ein Praktikant an einem echten Paket
mit, gehört seine Zeit dorthin. „Kein Strang mehr" setzt nur `strang` zurück;
Paket und Stunden bleiben.

**Die Ideen sind beim Umbau als To-Dos umgezogen** (`Nebenaufgabe`, Umfang
„Größer", Beschreibung aus Kurzbeschreibung und Punkten, archiviert →
erledigt), das Thema ist weich gelöscht, das Feld `Praktikumsthema.art` ist
weg. „Größer" ist die Stufe für „weiß nicht" — eine kleinere wäre erfunden.
Test: `test_straenge.py::test_die_sonstigen_ideen_ziehen_als_todos_um`.

**Berechtigung unverändert:** Buchen und Abhaken brauchen `darf_bearbeiten`.
Praktikanten bekommen also die Rolle Bearbeiter — und sehen damit wie Anna
alles, auch Runway und Kontostand. Ist das nicht gewollt, braucht es eine
eigene Rolle; das ist eine Entscheidung, keine Kleinigkeit.

**Bewusst weggelassen:** eine eigene Rolle „Praktikant", Umbenennen und
Entfernen von To-Dos auf dieser Seite (geht auf der Projektseite), die
Einschulung selbst (nur die Kachel steht).

---

## 2026-11-16 — Runway: Kontostand von heute, Vergangenes archiviert

**Bernd:** Oben einen Knopf, um den aktuellen Kontostand einzutragen und mit
der Realität abzugleichen; was davor lag, soll archiviert werden, gerechnet
wird ab heute; ein Haken blendet Vergangenes wieder ein.

- **Kein neuer Mechanismus für die Rechnung.** Ein `Kontostand` ersetzt den
  Plan schon bis zu seinem Tag (Abschnitt 2026-10-14). Neu ist nur, dass
  `POST /api/runway/ist/` statt `monat` ein `datum` nimmt und dann **genau
  diesen Tag** schreibt (die Ist-Zelle schreibt weiter den Monatsletzten).
  Ein Tag in der Zukunft ist 400.
- **„Archiviert" ist gerechnet, nicht gespeichert.** Stichtag ist der letzte
  `ist_datum` der Rechnung (ohne Fortschreiben keiner). Vor ihm liegt eine
  Ausgabe, deren Tag nicht danach liegt, und Fixkosten, die in einem
  *früheren Monat* enden — im Monat des Stichtags kann ihre letzte Zahlung
  noch nach ihm fällig sein (`basis/runway.vergangen`). Kein Flag am Eintrag:
  Ändert sich der Kontostand, wandert die Grenze von selbst mit.
- Ausgeblendet wird in den Registern Fixkosten und Ausgaben und in der
  Auswahl — nicht in der Linie und nicht in den Übersichten, dort ist das
  Vergangene das Ist. Andere Register (Umsätze, Tranchen) bleiben wie sie sind.
- Jahr, Quartal, Auswahl und der Haken stehen jetzt **außerhalb** des
  `fieldset`, das für Leser alles stilllegt — vorher konnte ein Leser nicht
  einmal das Jahr wechseln.

---

## 2026-11-16 — Runway: Fixkosten und Ausgaben getrennt, Auswahl neben der Linie

**Bernd:** Ausgaben besser übersehen — Fixkosten und Ausgaben trennen,
Ausgaben nach Jahr und Quartal überblicken, Positionen verschieben,
deutlich weniger Kategorien mit farblicher Trennung, die Überbrückung unter
die Register, und rechts neben der Linie eine Auswahl, was überhaupt mitrechnet.

- **Kein neues Feld für die Trennung.** Eine Ausgabe ist ein Kosteneintrag mit
  `interval: "einmalig"`, alles andere sind Fixkosten — zwei Register über
  *einer* Liste `kosten`. Der Plan bleibt im Format des Planers.
- **Eine Ausgabe hat ein festes Datum; Jahr und Quartal sind nur Filter.**
  Am selben Tag zuerst als „Quartal statt Datum" gebaut und deployt — Bernd:
  „die Ausgaben hätte ich schon gern auf Datum genau, ich will nur die
  Übersicht für das Quartal". Neue Ausgaben sind mit heute vorbelegt (oder
  dem ersten Tag des gewählten Quartals). Eine Zeile, deren Datum gerade
  bearbeitet wird, bleibt im Filter stehen, bis er wechselt — das Datumsfeld
  meldet beim Tippen Zwischenjahre. Ohne Datum steht die Ausgabe im ersten
  Planmonat — dort bucht sie auch der Server.
- **`aus: true` am Kosteneintrag** heißt: steht im Plan, rechnet nicht mit
  (`services/runway.berechnen` überspringt ihn; Linie, Kennzahlen,
  Überbrückung gehen mit). Wieder angehakt fällt das Feld weg. Gesetzt wird
  es nur in der Auswahl neben der Linie (`RunwayAuswahl.tsx`) — für alle,
  weil der Plan einer ist. Im Register ist die Zeile durchgestrichen.
- **Reihenfolge ist die der Liste.** Gezogen wird am Griff
  (`bausteine/zeilenziehen.ts`, Zeigerereignisse statt `draggable`, das am
  Handy nicht geht; Pfeiltasten am Griff). In einer gefilterten Ansicht wird
  an die Kennung einer sichtbaren Zeile gelegt; Ausgeblendetes bleibt stehen.
- **Sechs feste Kategorien** (`KATEGORIEN` in `basis/runway.ts`): Miete &
  Büro · Beratung, Steuer & Versicherung · Recht & Patente · Entwicklung &
  Prototypen (dazu Material & Labor) · Marketing & Vertrieb · Sonstiges.
  Gestrichen: Software & IT, Zulassung, Klinische Studien, Reisen, Abgaben.
  Die Farben sind Namen (`--rw-kat-*`) für die Töne der Arten, keine neuen.
  **Alte Kategorien werden nicht umgeschrieben** — sie stehen als „(alt)“ mit
  gestricheltem Punkt in der Auswahl, bis jemand sie neu zuordnet. Lokal
  waren es frei getippte aus dem Planer (Material, Overhead, GWG …).
- **Die Seite wird breiter, wenn die Auswahl offen ist** (`.seite:has(…)`),
  statt die Linie zu stauchen; unter 1100 px steht sie darunter.

---

## 2026-11-12 — Bestellungen: Listenpreis und Mengenrabatt (Migration 0061)

*Entfernt am 2026-11-27.*

**Bernd:** Bei Bambu Lab gibt es Bundle-Deals — ab 14 Spulen kostet die
Spule 9 €; das soll gestaffelt mitgerechnet werden. Nachgesehen im Shop:
vier Stufen als **Prozent auf den Listenpreis** (4 Stk. −25 %, 6 −35 %,
10 −43 %, 14 −47 %; 16,99 € → 9,00 €), gezählt über alle Filamente zusammen
(„Kombinieren und maximal sparen").

- **Die Staffel steht am Lieferanten** (`staffel`, JSON `[{ab, prozent}]`,
  geprüft und sortiert in `services/bestellung.staffel_bereinigt`), **der
  Listenpreis am Artikel** (`preis`), dazu `in_staffel` je Artikel — die
  Düse zählt nicht mit. Prozent statt Stufenpreis, weil Basic, Matte und
  Pure verschiedene Listenpreise haben und dieselbe Staffel teilen.
- **Gerechnet, nicht gespeichert** (`services/bestellung.rechnung`): Stück in
  der Staffel über den ganzen Korb, erreichter Rabatt, Preis je Stück auf
  Cent gerundet (ROUND_HALF_UP, wie der Shop), Summe gegen Listensumme,
  nächste Stufe, Zeilen ohne Preis (zählen zur Staffel, fehlen in der Summe).
- **Ein Richtwert, kein Beleg.** Das Archiv zeigt deshalb weiter keine
  Beträge — ein späterer Preis änderte sonst rückwirkend eine alte
  Bestellung. Damit bleibt die Grenze aus CLAUDE.md unberührt.
- Die Zusammenfassung endet mit „Erwartet laut SoCoS: …", damit im
  Warenkorb auffällt, wenn der Shop den Rabatt nicht anwendet.

---

## 2026-11-12 — Modul Bestellungen (Migration 0060)

*Entfernt am 2026-11-27.*

**Bernd:** Wir werden viel Material und Hardware bestellen. Je Lieferant
(Bambu Lab, Amazon, Alibaba, ein Pumpenhersteller) einen Korb, in den man
über die Zeit Links mit Menge legt; „Bestellen" liefert eine Zusammenfassung,
die er Claude im Chat gibt, und Claude füllt damit in Chrome den Warenkorb.
Ausdrücklich: „es soll wirklich kein komplexes Programm sein", kein
„wofür" je Zeile, alle dürfen hineinlegen, nach dem Bestellen ein Archiv,
Mails mit dem Hersteller als .eml am Lieferanten, und beim Einfügen eines
Links soll der Produktname vorgeschlagen werden.

- **Fünf Modelle, kein Korb-Modell.** `Lieferant` (mit `art`: Onlineshop,
  Plattform mit Anfragen, Direkthändler — **ohne Vorgabe**), `Bestellartikel`
  (das Sortiment), `Bestellposition`, `Bestellung` (das Archiv),
  `Lieferantenanhang`. **Der Korb ist die Menge der Positionen ohne
  Bestellung.** Ein eigenes Korb-Modell hätte einen Zustand und die Regel
  „genau ein offener je Lieferant" gebraucht. „Als bestellt markieren"
  (`POST /lieferanten/<id>/bestellt/`) legt die Bestellung an und hängt alle
  offenen Positionen daran — Zeile für Zeile über `save()`, damit jede im
  Protokoll steht. Leerer Korb → 400.
- **Dieselbe Person, derselbe Artikel → die Menge wächst**
  (`services/bestellung.hineinlegen`); eine andere Person bekommt ihre eigene
  Zeile, damit man beim Bestellen weiß, wer was wollte. Die Zusammenfassung
  zählt nach Artikel zusammen (`basis/bestellungen.ts`).
- **Das Archiv steht fest.** Eine bestellte Position lässt sich weder ändern
  noch entfernen (400). Einen versehentlich markierten Korb zurückzuholen
  gibt es nicht; davor steht ein Fenster mit Datum und Notiz.
- **`Bestellposition.artikel` ist `CASCADE`, nicht `PROTECT`.** Sonst ließe
  sich ein Artikel nach der ersten Bestellung nie mehr aus dem Sortiment
  nehmen. Weich gelöscht bleibt er in der Datenbank, das Archiv zeigt ihn
  weiter; `Bestellartikel.delete()` nimmt nur offene Positionen aus dem Korb.
  `Lieferant.delete()` nimmt Sortiment, Korb und Anhänge mit — außer er hat
  Bestellungen im Archiv, dann 409 und nichts ist angefasst (atomar).
- **Keine Preise** (am selben Tag überholt, siehe oben: Listenpreis als
  Richtwert). Ohne Betrag gibt es keinen Beleg und keine Grenze nach
  CLAUDE.md zu ziehen. Kommt der Wunsch nach „was hat das gekostet" (etwa
  für Sachkosten in einer Förderabrechnung), ist ein Preis an der
  *Position* ein eingefrorener Wert — dann hier und in CLAUDE.md neu ziehen.
- **Der Name aus dem Link kommt vom Server** (`services/produktlink.py`,
  `POST /api/artikelvorschlag/`): `og:title` der Seite, sonst das sprechende
  Stück des Pfades, erst dann `<title>` — eine Sperrseite von Amazon heißt
  „Robot Check" und wäre schlechter als der Link. **Der Server ruft dabei
  eine eingetippte Adresse auf**: nur http/https auf 80/443, jede Adresse
  (auch nach Weiterleitung) muss `is_global` sein, 4 s, 400 KB, zurück nur
  ein Titel. DNS-Rebinding ist hingenommen (mehr als der Titel käme nicht
  heraus). POST statt GET, damit kein Link in einer Mail den Abruf auslöst.
  Nicht auf der Erlaubnisliste des Assistenten. Der Web-Container erreicht
  das Internet über `proxy-netz`; `intern` ist `internal: true`.
- **Die Zusammenfassung ist ein Auftrag**: oben steht, was zu tun ist, und
  „Nicht zur Kasse gehen". Beim Direkthändler ist sie die Mail „Anfrage um
  ein Angebot", unterschrieben mit dem eigenen Namen. Geht die Zwischenablage
  nicht (ohne HTTPS), steht der Text in einem Fenster zum Markieren.
- **Unter Extern** in der Leiste, nicht unter Geld: Es geht um Lieferanten
  und den Mailverlauf mit ihnen; Beträge gibt es keine.
- `Anhangkarte` hat jetzt einen `titel` („Mails und Angebote"); der Weg ist
  derselbe `AnhangViewSet` wie an Meeting und Event.
- Alle fünf Modelle stehen in `MODELLE_IM_ARCHIV` und der Löschreihenfolge;
  der Rundlauf samt Datei ist in `test_bestellungen.py` geprüft. Eintrag im
  Änderungsfenster mit Version 2026-11-12.

**Bewusst weggelassen:** Preise, Lagerbestand, Freigabe, „wofür" je Zeile,
Status einer Anfrage („wartet auf Angebot" — den Stand tragen die Mails),
„Nochmal bestellen" aus dem Archiv (das Sortiment macht es zu einem Klick je
Artikel), Bestellungen über den Assistenten.

**Nachtrag 2026-11-23:** Daneben gibt es die **Zulieferer** — eine eigene,
bewusst unverknüpfte Übersicht der Bezugsquellen (siehe Eintrag oben).

---

## 2026-11-09 — Praktikanten: Einstieg mit drei Kacheln, To-Dos (Migration 0059)

**Bernd:** „Praktikantenstellen" heißt jetzt „Praktikanten", und unter Ablage
stehen drei große Kacheln — Haupt-Aufgabenstellungen, Sonstige Ideen und neu
**To-Dos**: kleine Arbeitspakete, die wir jetzt aufschreiben, damit sich
Praktikanten später eines heraussuchen, wenn sie nichts zu tun haben. Gesagt
waren „drei Kacheln", genannt nur Aufgabenstellungen und To-Dos; die dritte
sind die Ideen, die es schon gab.

**`Nebenaufgabe` ist ein eigenes Modell, keine dritte `art` am
Praktikumsthema.** Bernd: „die Hauptaufgabenstellungen sollen getrennt
bleiben". Ein Thema hat Ausschreibung, Auftrag und PDF, ein To-Do nichts
davon, dafür einen **Umfang** in vier Stufen (Vormittag, Tag, Woche, größer)
— eine grobe Stufe statt Stunden, weil man beim Aufschreiben genau so viel
weiß. Der Umfang hat **keine Vorgabe**: Eine vorgewählte Stufe bliebe beim
schnellen Aufschreiben stehen. **Erledigt ist ein Datum** (`erledigt_am`),
wie `archiviert_am`. Im Archiv und in der Löschreihenfolge eingetragen.

**Der Einstieg hat einen eigenen Weg: `/module/praktikanten`.** Bisher war der
Weg des Moduls der seines ersten Teils (`praktikum`). Ein Modul mit mehreren
Teilen bekommt jetzt einen eigenen Weg mit einer Kachel je Teil
(`einstiegAusWeg`); die Wege der Teile sind geblieben (`praktikum`,
`praktikum-ideen`, neu `praktikum-todos`), damit Lesezeichen auf ein Thema
weiter gehen. „Zurück" ohne Geschichte führt von einem Teil zum Einstieg,
nicht zur Startseite.

**Die Liste steht nach Umfang gruppiert**, das Kleinste zuerst: Wer eines
heraussucht, fragt zuerst, wie viel Zeit er hat. Die Farbskala
(`--umfang-1…4`, Grün bis Rot) steht nur an Kante und Balken, nie als Text —
gerechnet auf 3:1, Test in `test_kontrast.py`. Die Zahl gefüllter Balken trägt
die Stufe auch ohne Farbe.

**Bewusst weggelassen:** an wen ein To-Do vergeben ist. Praktikanten sind
keine Nutzer, und bei einer Handvoll To-Dos sagt man das. Kommt der Wunsch,
ist es ein Textfeld.

---

## 2026-11-07 — Schlüssel für den Assistenten (Telegram-Bot)

**Bernd:** ein Agent in einem eigenen Container auf derselben Maschine, über
Telegram erreichbar. Sprachnachricht nach einem Kundengespräch → Eintrag in
SoCoS; Aufgaben, Zeit buchen und starten, Thoughts mit Rückfrage, wo sie
hingehören; Visitenkarte fotografieren → Kontakt. Private Todos führt der Bot
selbst, **nicht** SoCoS. Der Bot lebt im eigenen Repository
`gutschibernd/socos-assistent`; SoCoS liefert nur den Zugang.

- **Ein Schlüssel je Nutzer, als SHA-256 am `Nutzer`** (`assistentschluessel`,
  Migration 0057). Kein DRF-`authtoken`: das hält den Schlüssel im Klartext
  in einer eigenen Tabelle, die erst in die Sicherung müsste. Angezeigt wird
  er einmal, unter Software · Integrationen; erneuern macht den alten tot.
  Steht nicht im Protokoll, wandert mit der Sicherung (sonst bekäme der Bot
  nach einem Wiederherstellen still 403).
- **Eine Erlaubnisliste, keine Sperrliste** (`berechtigung.ASSISTENT_DARF`),
  geprüft bei der Anmeldung (`socos/assistent.py`) — damit für jeden
  DRF-Endpunkt, auch künftige. Nicht drauf: Sicherung, Nutzer schreiben,
  Schlüssel, Kalenderlink, Finanzen, Runway, Protokoll. Entfernen nur bei
  Verbindungen in Thoughts (zum Umhängen). **Warum so eng:** Der Bot liest
  Text von außen (Sprachnachrichten, Fotos), und ein solcher Text kann
  versuchen, ihn umzusteuern. Die Rolle des Nutzers gilt zusätzlich.
- **Im Protokoll steht „Bernd · über Assistent"** — im `nutzer_text`, kein
  eigenes Feld. Die Anmeldung setzt Handelnden und Kanal mitten in der Anfrage
  nach (die Middleware kennt den Schlüssel noch nicht) und die Middleware
  räumt beides am Ende ab.
- **Die Anmeldeklasse steht hinter der Sitzung.** Die erste Klasse entscheidet
  über 401 oder 403, und das Frontend erkennt „nicht angemeldet" an der 403.
- Kein Eintrag in `aenderungen.py`: Für die anderen ändert sich nichts außer
  einer Karte unter Integrationen.

---

## 2026-11-06 — Förderplanung: eine Zeile je Antrag

**Bernd:** Die Folie „Förderübersicht" (Folie 1 alle Möglichkeiten, Folie 2
„Fokus AMS — gereiht nach Prio") soll in SoCoS stehen, als Knopf „Planung"
neben „Auslastung". Anlass: aws Preseed am 06.11. abgelehnt, FFG ALS 24/26
am 05.11. geschlossen, bevor der fertige Antrag eingereicht war.

- **Die Zeile ist der Antrag**, kein eigenes Planungsmodell. Neu am
  `Foerderantrag` (Migration 0056): `schreiben_ab`, `einreichung`,
  `entscheidung`, `prioritaet`, `vermerk`. Ein Programm ohne Antrag wird mit
  „Einplanen" zu einem Antrag im Entwurf. Eine zweite Tabelle hätte einen
  zweiten Stand und ein zweites Ende neben dem Antrag gehabt.
- **Ein Datum je Ereignis, nicht „geplant" und „tatsächlich"**: Vor der
  Einreichung ist `einreichung` die Frist, danach der Tag. Der Server prüft nur
  die Reihenfolge schreiben ≤ einreichen ≤ entscheiden; die Laufzeit darf
  früher beginnen (manche Programme lassen ab Einreichung zu).
- **Fokus = Priorität gesetzt.** Folie 2 war eine Auswahl, gereiht; hier ist
  das eine Zahl, leer heißt „nicht im Fokus". Abgelehnte fallen heraus, auch
  mit Zahl. Gereiht wird 1, 2, 3 … neu durchnummeriert.
- **Neuer Stand `verfallen`** („nicht eingereicht"): nicht „abgelehnt", weil
  niemand Nein gesagt hat und der Text für die nächste Gelegenheit taugt.
- **Ziehen nimmt die ganze Zeile mit** (`basis/foerderplanung.gezogeneDaten`),
  ein Rand ändert nur sein Datum. Folie-3-Fokus (MedUni) bewusst nicht
  abgebildet — ein zweiter Fokus wäre eine zweite Zahl je Antrag; erst wenn
  er gebraucht wird.
- **Ohne Ende** zeichnet die Laufzeit gestrichelt bis zur Höchstlaufzeit des
  Programms (sonst ein Jahr) — eine Annahme, kein gespeicherter Wert.
- **2026-11-07: Quote, Gesamtkosten und PDF.** Rechts je Zeile Quote und
  Gesamtkosten (mit Kalkulation aus `foerderung.kosten`, sonst Grenze ÷ Quote
  auf ganze Euro; ohne Quote 100 %, weil der Server dann die ganze Summe
  fördert). Das PDF (`/api/foerderantraege/planung-pdf/`,
  `services/foerderplanung.py`) ist **immer genau eine A4-Seite quer**: Bei
  vielen Zeilen schrumpfen Höhe und Schrift, die Breite bleibt.
  **Die Regeln (Gruppen, Balken, Name, Quote) stehen damit zweimal** — in
  `basis/foerderplanung.ts` für die Seite, die beim Ziehen sofort zeichnen
  muss, und in Python für das PDF, das ein gewöhnlicher Link bleibt. Beide
  Tests prüfen dieselben Fälle. Ein PDF im Browser hätte eine PDF-Bibliothek
  im Bundle gebraucht, ein vom Browser geschickter Zeilenstapel einen
  POST-Download — beides mehr als die zweite, kleine Regelkopie.

---

## 2026-11-04 — Täglich am Server, wöchentlich außer Haus

**Bernd:** einmal die Woche holt sein Laptop die Daten vom Server und legt sie
in Synology Drive ab; am Server nur die letzten vier Wochen, täglich, „es
sollen nicht ewig viele Daten herumliegen".

- **Am Server:** cron (`betrieb/sicherung.cron` → `/etc/cron.d/socos-sicherung`)
  ruft um 03:15 UTC `sicherung_erstellen --alte-entfernen 28`. Das Aufräumen gilt
  dem ganzen Ordner, also auch den Archiven von `deploy.sh`.
- **Das Alter kommt aus dem Dateinamen**, nicht aus dem Änderungsdatum — ein
  `docker compose cp` setzt das neu. Angefasst wird nur, was genau wie
  `archivname` heißt.
- **Außer Haus:** `skripte/sicherung_holen.sh`, eingerichtet mit
  `sicherung_einrichten.command` als launchd-Auftrag. Er läuft alle zwei
  Stunden an und holt nur, wenn die letzte Kopie älter als sieben Tage ist —
  ein fester Wochentermin fiele aus, wenn der Laptop gerade aus ist.
- **Der Laptop lässt eigens eine frische Sicherung schreiben**, statt die
  letzte nächtliche zu nehmen. Scheitert der cron-Lauf seit Tagen, fiele das
  sonst nicht auf; so wird der ganze Weg jede Woche einmal geprüft. Prüfsumme
  gegen den Server und `datenbank.json` im Archiv, sonst wird nichts abgelegt.
- **Das Skript läuft aus einer Kopie unter `~/Library/Application Support`**,
  nicht aus dem Repository: Unter `~/Documents` verweigert macOS einem
  Hintergrundauftrag das Lesen, solange bash keinen vollen Plattenzugriff hat.
- **Pull statt Push:** Der Server bekommt keinen Zugang zur Synology. Ein
  eigener, eingeschränkter SSH-Schlüssel für das Holen brächte nichts, solange
  derselbe Laptop den root-Schlüssel ohnehin hat — er nimmt `ssh socos`.
- **Unverschlüsselt**, weil das Ziel die eigene Synology ist
  (`00_Managment/SoCoS-Sicherungen`, ein Ordner mit engem Zugriff). Liegt die
  Kopie je bei einem fremden Anbieter, kommt die Verschlüsselung dazu.
- **Auf der Synology wird nichts gelöscht.** Ein Archiv hat heute rund 12 MB,
  im Jahr also gut 600 MB. Wird das zu viel, kommt das Aufräumen dort dazu.
  *(Überholt am 2026-12-07: alle zwei Stunden geholt, dort ausgedünnt.)*

---

## 2026-10-21 — Der Förderzeitraum ist der Rahmen des Zeitplans

**Bernd** (Antrag „Demonstratorentwicklung", Beginn 19.10.2026): „die
arbeitspakete im gantt fangen anfang oktober an; es soll Geplanter Beginn und
ende der förderung ganz oben sein und das soll der rahmen sein, in dem die
arbeitspakete und die entsprechende berechnung stattfindet."

**Ursache:** M1 war der *Kalendermonat* des Beginns (`kalendermonat`, „der Tag
zählt nicht"). Bei Beginn 19.10. stand das erste Paket ab „Okt 26" da, und die
Förderauslastung legte seine Stunden auf den ganzen Oktober. Ein Ende gab es
nicht, nur eine Monatszahl für die Achse (`zeitachse`, Regler über dem Gantt).

**Jetzt** (`services/foerderung.py`, Abschnitt „Der Förderzeitraum"):

- **`Foerderantrag.ende`** („Geplantes Ende") ersetzt `zeitachse`. Migration
  0055 rechnet die Monatszahl in ein Ende um (Beginn + n Monate − 1 Tag) und
  entfernt das Feld; ohne Beginn bleibt das Ende leer. Ohne Beginn ist kein
  Ende erlaubt, vor dem Beginn auch nicht. Ältere Archive tragen noch
  `zeitachse` — `sicherung.ENTFERNTE_FELDER` übergeht es beim Einspielen.
- **Ein Projektmonat beginnt am Tag des Beginns** (`projektmonat`): M1 =
  19.10.–18.11. Gezählt wird immer vom Beginn aus (`monate_dazu`), damit ein
  Beginn am 31. nach dem Februar nicht am 28. hängen bleibt. Das Ende kürzt
  den Monat, in dem es liegt; ein Paket dahinter behält seine Monate, und die
  Reife sagt „Pakete reichen bis M8, das Ende liegt in M6".
- **Laufzeit ist der Förderzeitraum**, wenn er feststeht (`rahmen`), sonst das
  Ende des letzten Pakets (`paketende`). Die Achse des Gantt geht genau über
  den Rahmen und wächst nur, wenn ein Paket überhängt (rot).
- **Die Auslastung teilt nach Tagen** (`kalenderanteile`): Jeder Projektmonat
  trägt gleich viel; einer, der über einen Monatswechsel reicht, teilt seinen
  Teil nach Tagen auf die zwei Kalendermonate. Bewusst nicht „nach Tagen übers
  ganze Paket": Mit Beginn am Ersten bleiben die Zahlen genau die alten, statt
  dass der Jänner mehr trägt als der Februar.
- **Beschriftung:** Beginnt der Antrag am Ersten, stehen Kalendermonate da
  („Mär 27"), sonst der Tag, mit dem ein Monat anfängt („19.10.26"); „bis"
  nennt den letzten Tag. Die Regel steht zweimal — `monatsname` im Frontend
  und `antragsuebersicht.monat` fürs PDF —, die Rechnung (`projektmonat`) am
  Server und als Spiegel in `basis/foerderungen.ts`, beide getestet.
- Die Pfeile der Auslastung verschieben **Beginn und Ende zusammen**.

## 2026-10-21 — Verlaufseinträge im Fenster, mit Aufzählungen (kein Schema)

**Bernd:** „die kontaktverlaufsverwaltung … das feld ist extrem klein was man
dazu schreiben kann und man kann es nicht bearbeiten."

**Vorher:** fünf Felder dauerhaft über dem Verlauf, das Ergebnis ein
einzeiliges `<input>`, keine Bearbeitung, und das Kreuz an der Zeile entfernte
ohne Nachfrage.

**Jetzt** (`bausteine/Verlaufsdialog.tsx`, für Kontakte und Events gleich):

- **Ein Fenster** hinter „Call"/„Mail" (Kontakte) bzw. „Gespräch eintragen"
  (Event). Dasselbe Fenster öffnet einen bestehenden Eintrag — über den Titel
  oder den Stift. Gespeichert wird am Stück wie im Protokolldialog der
  Meetings, mit Nachfrage beim Hinausklicken; sonst stünde jeder
  Zwischenstand im Änderungsprotokoll. Entfernen nur noch dort, mit dem
  Löschdialog, der den Titel nennt.
- **`wer` bleibt beim Bearbeiten der, der den Eintrag geschrieben hat.** Wer
  ändert, steht im Änderungsprotokoll (Test in `test_api.TestVerlauf`).
- **Der Text bleibt Klartext**: Aufzählungen sind Zeilen mit `- `, Nummern
  `1. ` — dieselbe Regel wie im Designtext und im Meetingprotokoll. Kein
  HTML, kein Markdown darüber hinaus: Der Text steht auch im
  Änderungsprotokoll als alt → neu und muss dort lesbar sein. Gezeichnet wird
  daraus eine echte Liste (`bloecke` in `basis/notiz.ts`); auch `– ` (so
  schreibt das Telefonat zur Förderung seine offenen Fragen) und `•` gelten
  als Punkt.
- **Die Knöpfe setzen über `document.execCommand("insertText")` ein**, nicht
  über einen neuen Wert — sonst wäre ⌘Z nach einem Klick auf „Aufzählung"
  wirkungslos. Fällt es weg, geht es ohne Rückgängig weiter (`setRangeText`).

## 2026-10-19 — „Zurück" führt dorthin, woher man kam

**Bernd:** „die zurück buttons führen oft nicht daher wo man herkommt. z.B.
wenn ich im projekt auf eine förderung klicke und dann zurück will, dann soll
ich wieder zurück in das projekt nicht in die förderung."

**Ursache:** Seit 2026-09-10 ging „Zurück" zuerst **eine Ebene im Weg hoch**
und erst dann in der Geschichte zurück (Begründung damals: wer vom Kontakt zum
Event springt, will zur Eventliste). Vom Antrag aus dem Projekt führte es so
ins Programm, zum Fördergeber, zur Liste — nie zurück ins Projekt. Das
`ruecksprung`-Kennzeichen, das genau diese Ausnahme machte, hing nach dem
Umzug der Planung an keinem Verweis mehr.

**Jetzt** (`wohinZurueck`, basis/router.ts):

1. Gibt es Geschichte in SoCoS (`tiefe > 0`): `history.back()` — immer, auch
   aus einer Unterseite heraus.
2. Sonst (Lesezeichen) eine Stufe hoch, sonst zur Startseite. Dieser Schritt
   **ersetzt** den Eintrag; legte er einen an, führte das nächste Zurück
   wieder auf die Seite, die man gerade verlassen hat (das war vorher so:
   `/kontakte/12` → `/kontakte` → wieder `/kontakte/12`).

**Was keinen Eintrag anlegt** (`wechseln(…, { ersetzen: true })`): ein
Umschalter auf derselben Seite — Reiter der Aufgaben, Bearbeiten/Fertig im
Projekt, die gewählte Phase unter dem Gantt — und dasselbe Praktikumsthema,
das in die andere Liste zieht. Sonst führte Zurück durch jede angeklickte
Phase und nach „Fertig" wieder ins Bearbeiten. Die Rubriken von Doku,
Einstellungen und Profil **bleiben** Einträge: Sie sind Orte mit eigenem
Untermenü, und die Zurück-Geste soll vom Teil zurück zum vorigen Teil führen
(siehe 2026-09-10).

- **Die gewählte Phase steht jetzt im Weg** (`/projekt/28`, ersetzt). Ohne
  das landete Zurück vom Förderantrag zwar im Projekt, aber bei der Phase, mit
  der die Seite aufgeht — nicht bei der, aus der man kam. Im Bearbeiten steht
  dort „bearbeiten"; die Phase bleibt dann nur im Zustand.
- **Nach dem Entfernen** (Organisation, Event, Meeting, Praktikumsthema,
  Designentscheidung, Förderantrag) ruft die Ansicht `zurueck()` statt
  vorwärts zur Liste zu wechseln. Sonst stünde das entfernte Ding als nächster
  Schritt zurück in der Geschichte. `zurueck` kommt dafür als Prop aus
  `App.tsx`, wie `wechseln`.
- **Derselbe Ort noch einmal** (zweiter Klick auf „Projekt" im Menü) legt
  keinen Eintrag an. **Eine neue Seite beginnt oben** (`scrollTo(0, 0)` beim
  Anlegen eines Eintrags); beim Zurück stellt der Browser die alte Stelle
  selbst wieder her.
- Wer eine Ebene höher will, hat dafür einen Verweis auf der Seite (den
  Programmnamen über dem Antrag) oder das Menü.

## 2026-10-19 — Projektplanung in die Projektseite gezogen

**Bernd:** „Projekt und Projektplanung etwas aufräumen, ich hab da massiv die
Übersicht verloren." Wichtig sind der Gantt, wo wir heute stehen, und bei
einer Phase mit Förderung, welche Pakete in der Förderung sind — mit den
Stunden, aber kompakter. Die Phasen ohne Zeitraum (Finanzierung, Ziele,
Claire@home, Entwicklung) „laufen immer bissl mit, random" und können weg.

**Entscheidung:** Ein Menüpunkt. Die Projektseite zeigt den Gantt (nur Phasen
mit Zeitraum, außer im Bearbeiten) und darunter **die gewählte Phase als
eigene Karte** mit der Planung (`Phasenplanung` aus ansichten/Planung.tsx):
vier Zahlen in einer Zeile, Reiter „Pakete & Stunden · Zeitplan · Antrag",
je Paket eine Zeile mit Antragsmonaten, Stunden je Person als Kürzel, Status,
Stand gegen Soll und ▶. Pakete sind beim Öffnen zugeklappt. Die alte
Paketliste der Projektseite (`PaketZeile` mit Pensum und Clock-in) ist weg —
dieselben Pakete standen vorher an zwei Orten.

- **Gliedern bleibt unter „Bearbeiten"**, auch für die Planung: Pakete
  anlegen, umbenennen, umordnen, umziehen, entfernen. Status, Aufgaben und
  ▶ gehen in beiden Modi. Vorher legte die Planungsseite Pakete jederzeit an,
  die Projektseite nur im Bearbeiten — zwei Regeln für dieselbe Sache.
- **Wege:** `/projekt/28` öffnet Phase 28; `/module/planung/…` führt dorthin
  (`router.alterWeg`), damit alte Lesezeichen und die „Ansehen"-Knöpfe alter
  Neuigkeiten weiter funktionieren. Das Modul „planung" gibt es nicht mehr.
- **Optik:** Grundoptik. Die Klassen `.pl-*` sind geblieben, weil die
  Designentscheidungen sie weiter in der runden Optik tragen; unter
  `.projektphase .pl` zeigen die `--rw-*`-Namen auf die Grundtöne. Die
  entstehenden Paare sind in test_kontrast.py schon gerechnet.
- **Die vier Phasen ohne Zeitraum** löst `manage.py phasen_aufloesen` auf:
  Buchungen (auch weich gelöschte) gehen aufs Auffangpaket (Overhead), dann
  werden Aufgaben, Pensen, Pakete und Phase weich entfernt — wiederherstellbar.
  Ohne `--ausfuehren` nur Anzeige; `--als` schreibt den Namen ins Protokoll.
  Ein Befehl und kein Knopf: einmaliger Fall, und ein Knopf wäre ein zweiter
  Löschweg neben dem gewöhnlichen.

---

## 2026-10-19 — Zeit in einer Zeile, Runway mit weniger Text

**Bernd:** Bei Zeit sei es „etwas unübersichtlich geworden mit dem Buchen, was
wann auf was"; ein aktuelles Zeiterfassungswerkzeug ansehen, das die UX schon
herausgefunden hat. Bei der Runway-Planung „einfach zu viel Text — mach kleine
Icons, die beschreibend den Text erklären".

**Zeit — nach Toggl, Clockify und Harvest:** Oben eine Zeile zum Buchen
(`bausteine/Uhrstart.tsx`, dieselbe im Baustein „Zeit buchen" der Übersicht),
mit dem Umschalter Uhr · Nachtragen darüber. Ein Startknopf statt drei; seine
Beschriftung sagt, was er tut („Ohne Paket starten", „Start", „Wechseln").
Die zuletzt bebuchten Pakete als ▶ darunter. Die Liste ist nach Tagen gruppiert
mit Tagessumme (`basis/zeit.nachTagen`), jede eigene Buchung mit ▶ zum
Weitermachen.

- **Vorgewählt ist die eigene Zeit, nicht das Team.** Die Seite beantwortet
  zuerst „was habe ich gebucht".
- **„Alle Monate" ist weg.** Der Zeitnachweis kannte ohnehin nur einen Monat, und
  der Satz, der das erklärte, stand nur da, weil es zwei Zeiträume gab.
- **Keine Notiz beim Start**, wie in Toggl: Gefragt wird weiter beim Clock-out.
  Beim Anfangen weiß man oft nicht, was man gemacht haben wird; und der Server
  nähme sie bei `clock_in` heute gar nicht an.
- Die laufende Buchung steht auf der Zeitseite **zusätzlich** zur Leiste, mit
  eigenem Clock-out — dort sucht man ihn.

**Runway:** Die Absätze über jedem Register, die Hinweise unter den
Einstellungen, der Absatz unter der Monatsübersicht und die zwei Absätze im
Fuß sind weg. Was ein Feld oder eine Zahl meint, steht hinter einem ⓘ
(`bausteine/Hinweis.tsx`); die Rechenannahmen stehen in der Doku. Die Kennzahlen
tragen je ein Zeichen für das, was sie messen (`flamme`, `tief`, `waage`,
`bruecke`, `muenze`). Das ist eine bewusste Rückkehr des `?` für „was heißt
dieses Feld" — CLAUDE.md ist angepasst; Anleitungen bleiben in der Doku.

**Projektseite nebenbei:** „Clock-in auf Overhead" war ein kupferner Balken über
die volle Breite, das Lauteste der Seite; jetzt ein stiller Knopf im Kopf.
Filter, Anlegen und „Bearbeiten" stehen in einer Zeile statt in zweien.

---

## 2026-10-19 — Die Übersicht aus Bausteinen (Schema: `Nutzer.uebersicht`, Migration `0054`)

**Bernd:** Dashboard und Startseite zusammenführen; „es soll konfigurierbar
sein und interaktiv mit drag and drop bausteinen zusammenbaubar sein, leg du
jedoch fest aufgrund der nutzung in den letzten 14 tagen was florian und ich
beide mal vorab bekommen".

- **Eine Seite statt zwei.** `start` ist die Übersicht; `dashboard` ist aus
  `SEITEN` gestrichen, `/dashboard` fällt auf sie zurück. `Start.tsx` und
  `Dashboard.tsx` sind weg; ihre Teile leben als Bausteine in
  `ansichten/UebersichtBausteine.tsx` weiter (Buchen, Team, Aktivität, Gantt,
  Geld samt Finanzeingabe).
- **Zehn Bausteine**, Katalog in `basis/uebersicht.ts`, die Schlüssel ein
  zweites Mal in `socos/services/uebersicht.py` (Speichern, Vorschlag). Jeder
  zeigt höchstens fünf Zeilen und führt mit „Alle" auf seine Seite — kein
  Baustein baut seine Seite nach.
- **Die Vorbelegung wird gerechnet, nicht festgelegt:** Protokollzeilen des
  Nutzers der letzten 30 Tage je Baustein, ab fünf Zeilen zählt er; Aufgaben
  zuerst, „Zuletzt passiert" zuletzt, dazwischen höchstens vier. Warum nicht
  je Person fest: Ein Vorschlag nach Namen stünde im Code (CLAUDE.md, „Daten"),
  und er wäre falsch, sobald jemand anders arbeitet. Mit den Live-Zahlen ergibt
  das für Florian Aufgaben · Wir sind am Zug · Termine · Zuletzt passiert, für
  Bernd Aufgaben · Thoughts · Anträge · Termine · Wir sind am Zug · Zuletzt
  passiert. Ab dem ersten Verschieben gilt das Gespeicherte (`eigen: true`);
  eine leere Liste heißt „zurück zum Vorschlag".
- **Ein JSON-Feld am Nutzer, kein Modell:** eine Einstellung eines Kontos;
  eine Tabelle je Baustein bräuchte für jedes Verschieben ein Dutzend
  Schreibvorgänge. Es steht in `protokoll_ohne` — eine Vorliebe ist kein
  Fachbestand, und jedes Ziehen wäre sonst eine Protokollzeile. Es wandert mit
  dem Nutzer durch die Sicherung (Test `test_die_eigene_uebersicht_wandert_mit`).
- **Konfigurierbarkeit trotz „keine ohne zweiten Fall"**: Der zweite Fall ist
  da — zwei Personen, die verschieden arbeiten.
- **Ziehen mit HTML5-Drag-and-drop, am Handy Pfeile.** Ohne Bibliothek gibt es
  kein verlässliches Ziehen auf Touch; die Pfeile tun dasselbe und gehen auch
  mit der Tastatur. Gespeichert wird sofort im Zwischenspeicher und dann am
  Server (`useUebersichtSpeichern`), nicht über `useNeuLaden` — sonst spränge
  ein gezogener Baustein bis zur Antwort zurück.
- **„Anpassen" steht unter den Bausteinen**, nicht darüber: der seltene
  Griff kostete oben jeden Tag eine Zeile.
- **„Bitte bestätigen" (Buchungen ohne Clock-out) ist kein Baustein** und
  steht immer oben: Wer ihn wegnähme, hätte später Lücken im Zeitnachweis.

## 2026-10-19 — Menü nach Nutzung, „Module" aufgelöst (kein Schema)

**Bernd:** Die UI-Durchgänge davor brachten nur Kleinigkeiten; Menüs sollen
einen Rework bekommen, damit das System verständlicher wird — vorher
nachsehen, was wirklich benutzt wird.

**Die Grundlage war das Änderungsprotokoll der Live-Seite** (14 Tage, nur
lesend über `ssh socos` und die Django-Shell, mit Bernds Freigabe). Es zählt
nur Schreiben, nicht Anschauen. Ergebnis: Aufgaben an 12 von 14 Tagen (beide),
Thoughts an 10 (Bernd, ~170 Einträge), Kontakte vor allem Florian, Förderungen
in drei großen Schüben; Zeit **drei Buchungen**, Finanzen **ein** Kontostand
(8.9.), keine Fixkosten. Anna hat sich nie angemeldet. Das Menü stellte
Dashboard und Zeit nach oben und Thoughts und Förderungen in einen
zugeklappten Zweig „Module".

- **Gruppen:** Übersicht · Arbeit (Aufgaben, Thoughts, Projekt,
  Projektplanung, Zeit) · Extern (Kontakte, Meetings, Events) · Geld
  (Förderungen, Runway-Planung) · Ablage und Software (beide klappen ein).
  „Extern" auf Bernds Wunsch, nicht „Außen".
- **Module stehen als Einträge**, ihre Titel und Zeichen kommen aus `MODULE`
  (`modul("thoughts")`), nicht ein zweites Mal aus der Leiste. Die Wege bleiben
  `/module/…`. `istHier()` erkennt auch Unterseiten (Antrag, Phase) als
  „im Modul". „Zurück" aus der obersten Stufe eines Moduls führt nicht mehr in
  die Modulübersicht, sondern wie bei jeder Seite zurück bzw. zur Übersicht.
  Die Seite `/module` gibt es noch (alte Lesezeichen), im Menü nicht.
- **Die Uhr nur, solange sie läuft** (Leiste und Handy). Ihr Ruhezustand mit
  „Paket wählen"/„Ohne Paket" ist entfernt; gestartet wird auf Zeit- und
  Projektseite. Am Handy hängt der Platz unter dem Inhalt an `--unten`, das
  `:has(.uhr-handy)` umschaltet.
- **Fußleiste:** Übersicht · Aufgaben · Kontakte · Thoughts · Mehr.
- **Mit der Maus 36 px je Menüzeile**, am Touchgerät 44 (`pointer: fine`) —
  sonst stand die Leiste bei 800 px Höhe über den Rand.
- **Änderungseintrag mit Version 2026-10-20:** Der vom 19. war schon
  ausgeliefert und gesehen; Punkte dort gingen bei niemandem mehr auf.

## 2026-10-19 — Grundoptik: weiche Ecken, Figtree, helle Leiste (kein Schema)

**Bernd:** „die farben passen aber typografie und diese eckige stört mich
richtig". Gewählt aus vorgelegten Varianten: Ecken „weich, aber straff",
Figtree, helle Leiste, etwas luftiger.

- **Drei Eckstufen statt einer** (`--kante-karte` 8 · `--kante` 6 ·
  `--kante-klein` 4). Eine einzige Stufe ging nicht: 6 px auf einem 7-px-Punkt
  oder einem 16-px-Haken macht daraus einen Kreis, auf einer Karte wirkt es
  kantig. Personenkürzel (Team, Aktivität, Profil) sind jetzt Kreise.
- **Figtree auch für Zahlen**, IBM Plex Mono ist weg. Figtree hat echte
  Tabellenziffern (`tnum`, geprüft mit fontTools — ohne die Funktion hätten
  Beträge untereinander nicht mehr gestimmt). Überall, wo `--schrift-zahl`
  steht, ist `font-variant-numeric: tabular-nums` mit gesetzt.
  `--schrift-zahl` bleibt als Name, damit man die Zahlenstellen weiter findet.
  Code und Schlüssel: `--schrift-mono`, die Systemschrift — dafür eine eigene
  Datei zu laden lohnt nicht. Die Mono-Zeile unter der großen Wortmarke der
  Anmeldeseite steht damit ebenfalls in der Systemschrift.
- **Woher Figtree kommt:** `@fontsource/figtree@5.2.10` (OFL-1.1), latin und
  latin-ext, 400–700, 8 Dateien, ~70 kB — weniger als die 11 Archivo/Plex-Dateien.
- **Die Leiste ist hell** und folgt dem Thema. Die Kupferkante am aktiven
  Eintrag ist weg (Pille + Kupfer am Zeichen sagt dasselbe einmal), die
  Gruppenüberschriften stehen nicht mehr in Versalien mit 72 % Deckkraft —
  die Deckkraft drückte den Ton unter die Schwelle, die er als Farbe hielt.
  `--kopf-auf-kante` ist neu: Auf hellem Kupfer muss die Schrift weiß sein,
  auf dunklem dunkel. Der Kontrasttest prüft jetzt auch `--kopf-aktiv`.
- **Grundgröße 15 px** statt 14.
- **Nicht angefasst:** die zweite Optik (`.pl`, `.rw`) der Runway-Planung,
  Projektplanung und Designentscheidungen. Ihre Ecken sind ohnehin rund; ob
  sie an die Grundoptik herangeführt wird, ist offen.

## 2026-10-19 — Suchen und Anlegen als je ein Baustein (kein Schema)

**Bernd:** Suchfelder und Anlegefelder überarbeiten, das ganze Werkzeug
leichter bedienbar machen, Struktur ungefähr gleich lassen.

- **Ein Suchfeld** (`bausteine/Suchfeld.tsx`) statt eines je Liste: Lupe,
  Kreuz und Esc zum Leeren, die Trefferzahl im Feld („3 von 40"). Die Taste
  „/" springt hinein (`useSuchtaste`, **einmal** in App.tsx eingehängt —
  je Feld zögen zwei Suchfelder auf einer Seite gegeneinander am Fokus).
  Neu dazu: Suche im Archiv der Aufgaben.
- **Eine Anlegekarte** (`bausteine/Anlegekarte.tsx`) statt eines Formulars
  je Liste. Sie steht **hinter einem Knopf** in der Werkzeugleiste
  (`Neuknopf`); vorher stand das Formular auf Events und Meetings dauerhaft
  über der Suche. Nur eine leere Liste zeigt es gleich offen. `<form>`:
  Enter aus jedem Feld (vorher im Datumsfeld nie), Esc bricht ab, gesperrt,
  solange der Server arbeitet (vorher ergab ein Doppelklick zwei Einträge).
  **Beschriftung über jedem Feld**, kein Platzhalter als Beschriftung.
  `eingebettet` für Formulare in einer Karte (Neue Person, Verlauf
  eintragen, Vor Ort kennengelernt) — ohne Rahmen, Knöpfe in der Feldreihe.
- **Am Handy wird aus der Tabelle eine Karte mit zwei Spalten**, nicht mit
  einer: Beschriftung klein über dem Wert, kurze Felder nebeneinander. Die
  erste Zelle und Zellen mit `data-breit` nehmen die ganze Breite. Eine
  Organisation brauchte vorher ~720 px Höhe, jetzt ~290. Die Zeilen trennt
  eine Linie statt einer Karte in der Karte.
- **Kartenüberschriften in der Textfarbe, 15 px** statt im Ton der
  Spaltenköpfe. Abweichung von „Werkbank" — Abschnitt und Spalte sahen
  gleich aus, und beim Überfliegen fand man die Abschnitte nur an den Kanten.
- **Nicht** angefasst: die Neuzeile der Aufgaben und die letzte Zeile der
  Designentscheidungen. Beide sind „Titel tippen, Enter" für etwas, das man
  oft und schnell anlegt — dort ist die immer offene Zeile richtig.
- **Nachgezogen in den Förderungen:** Fragen, Bedarf, Abschnitte und
  Arbeitspakete legt jetzt die eingebettete Anlegekarte an (ein Helfer
  `Anlegen` in `Foerderungen.tsx`, mit Titel als Karte, ohne eingebettet).
  **Bewusst ohne Anlegekarte**, aber mit derselben Sperre während des
  Speicherns: die Zeilen für Stunden und Sachposten (sie stehen im Raster
  der Zeilen darüber, Beschriftungen über den Feldern brächen es auf), das
  neue Paket in der Projektplanung (Optik `.pl`, die Karte ist „Werkbank")
  und das Themenfenster der Praktikumsstellen (legt an und bearbeitet; jetzt
  ein `<form>`, Enter im Titel, ⌘↵ in den Textfeldern).

---

## 2026-10-15 — Designentscheidungen: mit KI überarbeiten (kein Schema)

**Bernd:** alle ausgefüllten Felder als LLM-Befehl kopieren, Rechtschreibung
und Formulierung von einer KI machen lassen und die Antwort in **ein** Feld
zurückkopieren, das sie auf die Felder verteilt.

- **Über die Zwischenablage, keine Anbindung an einen KI-Dienst.** Kein Text
  verlässt SoCoS, ohne dass jemand ihn selbst irgendwo einfügt; kein
  Schlüssel, kein Dienst zu pflegen. Welche KI, entscheidet der Nutzer.
- **Getrennt wird an `=== Titel ===`-Zeilen** (`basis/designtext.ts`), mit
  `=== ENDE ===` am Schluss: Plauderei der KI davor und danach fällt weg,
  ebenso Fettdruck, `#` und Codezäune um die Trenner.
- **Ein leerer oder fehlender Abschnitt ändert nichts** — eine KI, die einen
  verschluckt, löscht damit keinen Text. Unbekannte Abschnitte werden genannt
  und nicht übernommen.
- **Übernommen wird in einem PATCH**, nur was sich unterscheidet. Damit steht
  im Änderungsprotokoll ein Eintrag mit alt → neu je Feld; der Text vor der KI
  ist dort nachlesbar. Die Pflichtregel für „entschieden" prüft der Server
  wie immer.

---

## 2026-10-15 — Designentscheidungen in der zweiten Optik; Regel zur Abweichung

**Bernd:** „geh weg ein bisschen von diesem Werkbank-Design, ich hab das
Gefühl, das macht es künstlich UX-technisch schlechter … wenn eine Änderung
weg von dem Design einen UX-Vorteil bringt, soll diese gemacht werden."
Die Regel steht jetzt in CLAUDE.md (Visuelle Sprache): **Abweichen, wenn es
die Bedienung besser macht, und dann die zweite Optik nehmen (`.pl`,
`--rw-*`), keine dritte.**

**Was das bei den Designentscheidungen heißt (kein Schema):**

- **An Ort und Stelle bearbeiten statt Fenster.** Jeder Abschnitt ist ein
  `Feldtext`, gespeichert beim Verlassen. Eine Begründung wächst Satz für
  Satz; ein Fenster mit zehn Feldern je Satz hält davon ab.
- **Was zu „entschieden" fehlt, steht neben dem Stand.** Der Serializer gibt
  `fehlt` mit — aus `PFLICHT_WENN_ENTSCHIEDEN`, derselben Liste, mit der er
  abweist. Das Frontend kennt nur die Namen dazu, nicht die Regel.
- **Anlegen in der letzten Zeile der Liste** (Titel, Enter), dann geht die
  Seite auf. Filter nach Stand und Suche über alle Texte („R-12" findet jede
  Entscheidung, die auf das Risiko verweist).
- Stand als Segment mit vollem Ton, Pillen wie in der Projektplanung;
  Kontraste in `farben.css`. Die Klassen `.pl-*` werden mitbenutzt, nur was
  fehlt, steht unter `.de-*`.

---

## 2026-10-15 — Modul Designentscheidungen (Migration 0053)

**Wunsch Bernd:** Designentscheidungen mit Beschreibung festhalten und als PDF
erzeugen — für die ISO-13485-Dokumentation, damit sich am Ende begründen
lässt, warum das Produkt so gebaut ist und warum die Sicherheit damit gegeben
ist. Die Entscheidungen prägen die technische Dokumentation.

**Ein Modell, `Designentscheidung`**, mit Freitext je Abschnitt:
Ausgangslage, betrachtete Alternativen, Entscheidung, Begründung,
Auswirkung auf die Sicherheit, Verweise (einer je Zeile). Dazu Stand
(Entwurf · Entschieden · Ersetzt), Datum und „entschieden von" als **Text**
— mitentscheiden kann auch, wer kein Konto hat.

- **Die Nummer (DE-007) wird beim Anlegen vergeben und nie wieder**, auch
  nicht nach dem Entfernen (`save()` zählt weich Entfernte mit). Auf sie
  verweisen Risikoakte und Prüfberichte; eine wiederverwendete zeigte still
  auf die falsche Entscheidung.
- **„Entschieden" verlangt Datum, Entscheidung, Begründung und Sicherheit**
  (`DesignentscheidungSerializer.validate`, auch bei einem PATCH, der nur den
  Stand schickt). Zur Sicherheit wird ein Satz verlangt, auch wenn er „keine
  Auswirkung" lautet — ein leeres Feld lässt offen, ob jemand nachgedacht hat.
- **Ersetzen statt umschreiben.** Eine abgelöste Entscheidung bleibt mit Stand
  „ersetzt" stehen; welche sie ablöst, steht unter den Verweise. **Bewusst
  kein Feld `ersetzt_durch`** und **keine Bindung an ein Projekt** — solange
  es ein Produkt gibt und ein Satz genügt. Kommt ein zweites Produkt, gehört
  ein Projektbezug dazu.

**Das PDF** (`services/designentscheidung.py`, reportlab): Briefkopf, Schriften
und Farben aus dem Aushang (`services/ausschreibung.py`) — beides Blätter der
Firma nach außen. Jede Entscheidung auf eigener Seite, leere Abschnitte als
„—", „Seite x von y" (der Fuß wird gezeichnet, wenn alle Seiten stehen). Der
**Änderungsverlauf kommt aus dem Änderungsprotokoll** — kein zweites,
von Hand gepflegtes Revisionsfeld. Das Gesamt-PDF (`/gesamt/`) nimmt **keine
Entwürfe** und sagt auf dem Deckblatt, wie viele fehlen; Ersetzte gehen mit,
gekennzeichnet. Das Einzel-PDF geht auch für einen Entwurf, mit Schild.

Rechte wie üblich: sehen alle, schreiben Bearbeiter, entfernen Admin (milder:
als ersetzt führen). In der Sicherung, mit Rundlauftest.

---

## 2026-10-15 — Projektplanung neu: drei Ansichten, eigene Optik (kein Schema)

**Bernd:** „sehr unübersichtlich … geh von mir aus in diesem Modul vom
Werkbank-Stil weg, damit das für reale Projektplanung auch machbar ist. Wie in
der realen Welt ist vieles agil und nicht so wie in dem Angebot — die Dinge
müssen bearbeitbar und übersichtlich sein, aber leicht zu bedienen."

**Was unübersichtlich war:** Jedes Paket stand zweimal da — im Gantt und
darunter als Karte, die zum größten Teil aus den Antragstexten bestand. Eine
Aufgabe ließ sich nur in dieser Karte bearbeiten, weit unter dem Gantt; im
Gantt selbst nur abhaken und ziehen. „Als Nächstes" zeigte dieselben
Aufgaben ein drittes Mal.

**Jetzt drei Ansichten** (`ansichten/Planung.tsx`), gemerkt im Browser:

- **Aufgaben** — die Arbeitsliste. Je Paket eine Kopfzeile (Name an Ort und
  Stelle änderbar, Status als Pille, erledigt/gesamt, Stunden gegen Soll),
  darunter die Aufgaben, jede Zeile ganz bearbeitbar. Hinter „…" das Seltene:
  in ein anderes Paket schieben, entfernen. Ein neues Paket wird unten
  angelegt — **hier, nicht nur auf der Projektseite**, weil die Arbeit sich
  nicht an die Pakete aus dem Antrag hält.
- **Zeitplan** — der Gantt-Baustein wie bisher, mit allen Aufgaben der
  offenen Pakete.
- **Stunden & Antrag** — woraus die Phase bezahlt wird, welches Arbeitspaket
  in welches Antragspaket abrechnet, Stunden je Person, Ziele und Texte.
  Nachschlagen, nicht täglich lesen.

**Filter statt „Als Nächstes":** Alle · Offen · Jetzt dran (läuft oder
überfällig) und eine Person, für Liste und Zeitplan zugleich. Die Kachel
„Jetzt dran" setzt den Filter. Ist eine Person gewählt, bekommt eine neue
Aufgabe sie gleich als Verantwortliche. `naechste` liefert der Server
weiterhin; die Seite liest es nicht mehr.

**Kein Schema, kein neuer Endpunkt:** Aufgabe verschieben ist `PATCH
/unteraufgaben/<id>/ {paket}`, Paket anlegen `POST /pakete/` — beides gab es.
Entfernen eines Pakets bleibt auf der Projektseite (dort hängen Zeit und
Pensum dran, und der Dialog dafür steht dort).

**Optik:** wie die Runway-Planung — `.pl` statt `.rw`, aber **dieselben
`--rw-*`-Farben**; eine zweite Palette liefe auseinander. Die Felder einer
Zeile zeigen ihren Rand erst beim Darüberfahren (am Handy immer), sonst wird
aus der Liste ein Formular. Die Lage-Pillen liegen auf der Fläche statt
durchsichtig auf der Zeile: über dem Grau einer überfahrenen Zeile fiel
„überfällig" im dunklen Thema auf 4,49:1 (Zahlen in `farben.css`). In
CLAUDE.md steht die Ausnahme vom Werkbank-Stil jetzt für beide Module.

---

## 2026-10-15 — Runway-Planung 1:1 wie der Planer (Migration 0052)

**Bernd zum ersten Anlauf (0051):** „super unübersichtlich und nicht wirklich
gut nutzbar" — er will den Runway-Planer **1:1**, samt Zeitachse unter der
Linie, **in dessen Farbwelt, poliert**. Was der erste Anlauf weggelassen hatte
(USt/UVA, NeuFöG, Forschungsprämie, Investments, Ratenkredite,
Förder-Rückzahlungen, Zahlungsziel, Gehaltsanpassung, Sicherheitszuschlag,
Vergleichsstand, Notizen, Export/Import, Rückgängig), ist jetzt da.

**Der Plan ist ein Dokument** (`Runwayplan.daten`, Format des Planers v2),
nicht mehr Zeilen je Posten. Speichern beim Tippen, Rückgängig und Import sind
damit je *ein* Schreibvorgang. 0052 überführt die Zeilen aus 0051 verlustfrei;
`socos.planposten` steht in `ENTFERNTE_MODELLE`. Gespeichert wird per `PUT
/api/runway/` mit dem Stand, auf dem die Seite aufbaut — abweichend gibt es
**409** statt still zu überschreiben (`basis/runwaydokument.ts` lädt dann neu).

**Protokoll Feld für Feld trotz Dokument:** `daten` steht in `protokoll_ohne`;
`services/runway.unterschiede` schreibt Pfade wie `kosten[Overhead].amount`
mit alt/neu. **Die Notizen nicht** — sie speichern sich beim Tippen (dieselbe
Ausnahme wie die Mitschrift eines Meetings). Gespeichert wird jede Änderung,
auch eine reine Notiz (ein Test hat gefunden, dass sie sonst verloren ging).

**Die Rechnung ist eine Übertragung von `compute()`** nach
`services/runway.py`, mit `Decimal`. Beim Bau gegen den Planer selbst
geprüft (Node, derselbe Plan, drei Szenarien, alle Töpfe, 24 und 36 Monate,
ein Plan mit jeder Funktion): **keine Abweichung**. Mit Absicht anders:
Ist aus `Kontostand` ab seinem Tag (am Monatsletzten wie die Ist-Zelle des
Planers), Wiederkehrendes zählt ab dem eigenen Beginn (der Planer begann beim
Planstart neu zu zählen). Seit 2026-11-10 außerdem: **Konservativ zählt nur
Umsätze mit 100 % Wahrscheinlichkeit, die voll**, alles darunter mit 0 €
(der Planer nahm die halbe Wahrscheinlichkeit — Bernd: ein unentschiedener
49-%-Umsatz soll konservativ gar nicht kommen). Die Abweichungen des ersten Anlaufs (Gehalt
tageweise, „Ausgaben" statt Burn, Abrufe ab heute) sind zurückgenommen —
1:1 heißt hier auch: dieselben Zahlen.

**Die Ist-Zeile schreibt `Kontostand`** (`POST /api/runway/ist/`): gibt es im
Monat einen, wird er geändert (sein Tag bleibt), sonst entsteht einer am
Monatsletzten; ein weich entfernter am selben Tag wird zurückgeholt, weil das
Datum eindeutig ist.

**Was hier gegen die allgemeinen Regeln steht, auf Bernds Wunsch:** eigene
Farbwelt (`--rw-*` in farben.css, hell und dunkel, Kontraste nachgerechnet —
`--rw-faint` dunkler als im Planer, der lag bei 2,78:1), runde Ecken und
Schatten, erklärende Absätze in den Registern, Löschen ohne Nachfrage mit
„Rückgängig" statt Dialog. Schriften bleiben die lokalen (Archivo statt IBM
Plex Sans, kein Google-Fonts-Verweis).

**Aufbau im Frontend:** `Runway.tsx` (Zusammenbau, Import, Export, Toast),
`RunwayKopf.tsx`, `RunwayVerlauf.tsx` (Linie, Zeitachse, Tooltip),
`RunwayEditor.tsx`, `RunwayTabellen.tsx`; Darstellungshelfer in
`basis/runway.ts`. Die Eingabefelder sind ungesteuert und beginnen neu, wenn
der Plan von außen ersetzt wird (`version`).

---

## 2026-10-14 — Modul Runway-Planung (Migration 0051)

*Überholt am 2026-10-15 (siehe oben): Modell, Rechnung und Oberfläche sind
ersetzt. Stehen geblieben ist: ein Plan, Ist aus `Kontostand`, Rechte wie die
Finanzen, kein Eintrag in `aenderungen.py`, solange es ein Test ist.*

**Wunsch Bernd:** Den eigenständigen Runway-Planer (eine HTML-Datei, Daten im
`localStorage` des Browsers) als SoCoS-Modul, „mal zum Testen". Bewährt es
sich, kommt die Runway des Dashboards von hier. Bis dahin stehen beide
nebeneinander: Das Dashboard rechnet weiter Kontostand ÷ erwartete
Monatskosten (`services/finanzen.py`), das Modul Monat für Monat aus Posten.
**Kein Eintrag in `aenderungen.py`**, solange es ein Test ist (Bernd).

**Bewusst klein (Bernd, „schlanker Kern"):** Förderungen in Tranchen, Umsätze
mit Wahrscheinlichkeit, Team, Kosten, Gesellschafterdarlehen endfällig, drei
Szenarien, Überbrückungsvorschlag. **Nicht** übernommen aus dem Planer:
Umsatzsteuer/UVA, NeuFöG, Forschungsprämie, Kredite mit Raten, Investments,
Gehaltsanpassung, Sicherheitszuschlag, Zahlungsziel, Vergleichsstand, Export
(den deckt die Sicherung). Kommt eines dazu, gehört es in `services/runway.py`.

**Schema (0051):**

- `Runwayplan` — **genau einer** (Serializer verweigert den zweiten, `DELETE`
  gibt es nicht). Varianten laufen über die Szenarien, nicht über zweite Pläne
  mit eigenen Posten (Bernd).
- `Planposten` — **ein Modell für alle fünf Arten** (`art`), nicht fünf.
  Umsatz und Kosten haben dieselbe Form, Tranche und Darlehen sind ein
  Eingang an einem Tag; fünf Modelle hießen fünf Serializer, Wege und
  Sicherungseinträge für Felder, die sich zu vier Fünfteln decken. Was je Art
  gilt (Rhythmus, keine Tranche mit Ende), prüft `Planposten.clean()` —
  **dort**, damit der Einspielbefehl dieselben Regeln prüft wie die API. DRF
  ruft `clean()` nicht selbst; der Serializer tut es (`_modellpruefung`).
  Eine Förderung mit drei Tranchen sind drei Posten mit demselben Namen.

**Rechnung (`services/runway.py`), was nicht offensichtlich ist:**

- **Ist aus dem Dashboard, kein zweites Feld.** Ein `Kontostand`-Stichtag im
  Plan ersetzt den Plan **bis zu seinem Tag**; was im selben Monat danach
  fällig ist, kommt dazu. Ein Stichtag vom 14. als Monatsende genommen ließe
  die Zahlungen der zweiten Monatshälfte verschwinden. Gehälter gehen am
  Monatsende hinaus. Lokal liegt ein Kontostand vom 1.10. (10.000 €) — der
  ersetzt den Startkontostand des Plans (5.000 €) samt Darlehen vom selben Tag.
- **„Ohne Gesellschafterdarlehen" ist herausgerechnet, kein zweiter Lauf:** Ein
  Ist-Kontostand enthält das Darlehen längst; ein zweiter Lauf setzte es dort
  wieder hinein.
- **Gehalt tageweise im Eintritts- und Austrittsmonat.** Der Planer zählte
  volle Monate — 15.1. bis 15.7. waren sieben Gehälter statt sechs.
- **Rhythmus ab dem eigenen Beginn**, nicht ab dem Planbeginn (Quartal ab
  August bleibt im November).
- **„Ausgaben je Monat" statt Burn mit Umsatz dagegen.** Der Planer zog den
  Umsatz ab, und ein einziger Auftrag im Februar machte „positiv" daraus.
- **Abrufe ab dem laufenden Monat**, auf 5.000 € gerundet, je `abruf_monate`
  voraus — wie im Planer. „Als Gesellschafterdarlehen übernehmen" legt sie als
  Darlehen-Posten an.

**Einspielen:** `manage.py runway_einspielen` liest `daten/finance.json`
(Export des Planers). Was die Datei kennt und das Modul nicht rechnet, lässt
ihn **abbrechen**, wenn dabei Geld verloren ginge (Investments,
Förder-Rückzahlungen, Ratenkredite); reine Einstellungen (USt, NeuFöG …)
werden nur gemeldet. Gibt es schon einen Plan, nur mit `--ersetzen`.

**Oberfläche:** eine Seite unter Module · Runway-Planung. Register je Art mit
`.tabelle` (am Handy Karten über `data-spalte`), Felder an Ort und Stelle
(`Feldtext`, `Betragsfeld` aus den Förderungen, `Datumsfeld`). Die Linie ist
selbst gezeichnet wie die Kontostandlinie; ein Monat wird mit Maus oder
Finger gewählt und darunter ausgeschrieben. Rechte wie Kontostand und
Fixkosten: sehen alle, schreiben nur der Admin (`darf_finanzen_eintragen`).

---

## 2026-10-13 — Projektseite als Gantt, Modul Projektplanung (Migration 0050)

**Wunsch Bernd:** Für die KWF-Umsetzung F&E&I ein eigenes Werkzeug, um die
Phase „Laborprototypen entwickeln" mit ihren sieben Paketen und deren
Aufgaben zu planen — mit Gantt, wo man steht, was als Nächstes kommt, und den
eingereichten Zielen und Stunden als Orientierung. **Nicht in den
Förderungen**, sondern eigenständig, mit einem Klick von der Projektseite.
Am selben Tag dazu: die Projektseite selbst als Gantt der Phasen statt der
langen Liste.

**Ein Gantt-Baustein für beide** (`bausteine/Gantt.tsx`, Rechnung in
`basis/gantt.ts`). Die Einheit ist der Tag — Phasen dauern Monate, Aufgaben
Tage; mit Tagen tragen beide dasselbe Raster. Gerechnet in UTC-Tagen, sonst
verschiebt die Zeitumstellung einen Balken. Gespeichert wird beim Loslassen.
**Der Zug steht in einer Referenz, nicht im Zustand:** Ein schnelles Ziehen
schickt Bewegung und Loslassen, bevor React neu zeichnet — aus dem Zustand
gelesen war der Zug dann nie begonnen, und nichts wurde gespeichert (beim
Prüfen gefunden). Heute liegt immer auf der Achse.

**Projektseite:** je Projekt der Gantt der Phasen, darunter nur die gewählte
Phase (beim Öffnen die laufende, in der heute liegt — `startphase`). Die
Projekte stehen jetzt untereinander über die ganze Breite. Unter Bearbeiten
lässt sich eine Phase in ein anderes Projekt und ein Paket in eine andere
Phase (auch projektübergreifend) ziehen — gebraucht, um Claire@home in den
Arzneimittelspender zu legen. Gebuchte Zeit zieht mit, sie hängt am Paket.

**Schema (0050):**

- `Projektphase.foerderantrag` (nullbar, PROTECT) — aus welchem Antrag die
  Phase bezahlt wird. **Ein Verweis, kein zweiter Plan:** Pakete, Monate,
  Stunden je Person, Ziel und Ergebnis stehen im Antrag und werden in der
  Planung als Maßstab gezeigt. Wechselt der Antrag, verlieren die Pakete
  ihre Zuordnung (Serializer, Zeile für Zeile fürs Protokoll).
- `Arbeitspaket.foerderpaket` (nullbar, PROTECT) — in welches Antragspaket
  die Stunden bei der Abrechnung gehören. **Nur aus dem Antrag der Phase**
  (Serializer); zieht das Paket in eine Phase ohne diesen Antrag, fällt die
  Zuordnung weg. Das kippt „die Pakete eines Antrags sind keine
  Projektpakete" (05.10.) nicht: Gebucht wird weiter nur aufs Arbeitspaket,
  der Verweis sagt nur, wohin es abgerechnet wird.
- `Unteraufgabe.von`, `bis` (beide oder keines — Prüfregel in der Datenbank),
  `stunden` (Plan), `verantwortlich` (Nutzer, PROTECT). **Weiter keine
  Buchungen auf Unteraufgaben** (Bernd: die realen Aufgaben dürfen vom Antrag
  abweichen, die Stunden je Paket nicht). Die Stunden einer Aufgabe sind ein
  Plan, der gegen das Soll des Pakets gezeigt wird.

**Rechnung** (`services/planung.py`, `GET /api/planung/<phase>/`, nur lesend):
Soll je Paket aus dem Antrag (Foerderstunden), ohne Antragspaket aus dem
Pensum. **Wer bucht, ohne im Soll zu stehen, steht trotzdem da** („nicht im
Soll") — genau das fällt sonst erst bei der Abrechnung auf. Soll bis heute
gleichmäßig über die Tage der Antragsmonate (dieselbe Annahme wie in der
Förderauslastung, in der Doku genannt). Ohne Beginn am Antrag gilt der der
Phase, und die Seite sagt es. Lage je Aufgabe (erledigt gewinnt vor
überfällig) und „Als Nächstes": überfällig, laufend, dann die nächsten
fünf (`ANSTEHENDE`) — ohne Termin nicht, die werden gezählt.

**Daten:** Die Umstellung der AMS-Phasen (MVP-Entwicklung und Erprobung klein
weg, Full Redesign → „Produktseitige Überarbeitung", Zeiträume bis CE-MDR ab
07/2028, Claire@home als Phase) ist **Bestand, kein Code** — sie geschieht
in der Oberfläche der Live-Seite, nicht in einer Migration.

---

## 2026-10-09 — Thoughts: Erledigtes eingeklappt, Themen abschließen (Migration 0048)

**Wunsch Bernd:** Erledigte Schritte sollen einklappen — erst in den
Strängen, dann auch auf der Sternkarte („drei erledigte Kacheln zu einer") —,
und fertige Themen sollen sich archivieren lassen, damit die Karte
übersichtlich bleibt, wenn viel dazukommt.

**Eingeklappt wird nur der erledigte Vorlauf** (`erledigterVorlauf`,
`buendelVon` in `basis/lagekarte.ts`): erledigt, und alles davor auch. Ein
erledigter Schritt hinter einem offenen bleibt stehen — er steht mitten in
laufender Arbeit, und im Bündel sähe man nicht mehr, dass dort etwas außer
der Reihe fertig wurde. Ein Bündel gibt es ab drei Schritten (`BUENDEL_AB`),
in beiden Ansichten gleich; was aufgeklappt ist, teilen sich die Ansichten.

**Gerechnet, nicht gespeichert.** Wird ein Schritt wieder geöffnet, fällt er
mit allem dahinter von selbst heraus. Was aufgeklappt ist, hält die Bühne nur
bis zum Neuladen — eingeklappt ist der Normalfall. Wer einen eingeklappten
Schritt in der Seitenspalte wählt, bekommt sein Thema aufgeklappt.

**Wo das Bündel steht:** In den Strängen in der ersten Spalte, und das Offene
rückt nach vorn — dort ordnet ohnehin SoCoS. Auf der Sternkarte auf dem Platz
des erledigten Schritts, der seinem Thema am nächsten liegt; die übrigen
Plätze bleiben leer, denn dort hat jemand die Kacheln hingelegt, und
„Neu anordnen" kennt die Bündel nicht. Aufgeklappt ist das Bündel keine
Kachel mehr, sondern ein Griff „… erledigt · einklappen" über dem ersten
Schritt — als Kachel läge es auf der Sternkarte auf ihm.

**Abschließen ist ein Datum am Thema** (`Lagethema.abgeschlossen_am`), kein
zweiter Status für Schritte und kein Löschen. Der Server nimmt es nur an,
wenn kein Schritt des Themas mehr offen ist: Sonst verschwände Offenes von der
Karte, und niemand sähe es wieder. Die Schnittstelle liefert weiter alles;
`offeneKarte` nimmt abgeschlossene Themen samt Schritten und Pfeilen heraus,
bevor Bühne, Lage und Fangfeld sie sehen. Pfeile aus einem abgeschlossenen
Thema sperren deshalb nichts — ihr Anfang war erledigt.

---

## 2026-10-09 — SPG Academy entfernt (Migration 0047)

**Auftrag Bernd:** Das Modul wird nicht genutzt, ganz löschen. Weg sind die
Modelle `Vorhaben`, `Canvaspunkt` und `Persona`, `/api/vorhaben/` und
`/api/personas/`, das PDF der Leinwand (`services/leinwand.py`), die Seiten unter
`/module/spg*`, das Zeichen „akademie" und der Abschnitt in der Doku.
`ascii_teil` ist zur Ausschreibung des Praktikums gezogen, dem einzigen, der es
noch braucht.

**Die Migration löscht die Tabellen hart** — die eine Ausnahme von „es gibt kein
hartes Löschen", und eine mit Absicht: Ohne Oberfläche gibt es nichts, worüber
man ein weich Gelöschtes zurückholen könnte, und eine Tabelle, die nur noch im
Schema steht, muss jede Sicherung weiter mitschleppen. Der Inhalt liegt in jedem
Archiv von vor diesem Tag.

**Ältere Archive lassen sich weiter einspielen.** `loaddata` bricht an einem
unbekannten Modell ab, und damit wäre jede ältere Sicherung wertlos geworden —
auch für alles andere darin. `ENTFERNTE_MODELLE` in `socos/sicherung.py` nennt,
was beim Einspielen übergangen wird; ein Test baut ein solches Archiv nach.
**Wer wieder ein Modell entfernt, trägt es dort ein.**

**Stehen geblieben:** die drei Abgaben des Business Plan Lite als Aufgaben auf
der Tafel (Migration 0025) — sie sind seither gewöhnliche Aufgaben —, die
Einträge im Änderungsprotokoll und die alten Punkte in `aenderungen.py` (ohne
ihren „Ansehen"-Weg, der ins Leere führte). Die Abschnitte vom 2026-09-21 bis
2026-09-25 weiter unten beschreiben, was es gab.

---

## 2026-10-07 — Thoughts: „Neu anordnen" und Pfeile aus der Seitenmitte

**Rückmeldung Bernd:** Die Pfeile sahen nicht gut aus, auch von Hand
hingelegt nicht; Abhängigkeiten sollen **mittig** hinausgehen und dafür alle
vier Seiten nehmen dürfen. Und ein Knopf, der die Sternkarte einmal sauber
und symmetrisch neu anordnet.

**Pfeile setzen jetzt in der Mitte einer Seite an** — das ersetzt die Regel
vom 2026-09-28 (mehrere Pfeile über eine Seite verteilt, 24 px Abstand,
Überlauf auf die Nachbarseite). Die alte Regel hatte den Fehler, dass zwei
Kacheln auf einer Linie trotzdem einen Pfeil mit Versatz bekamen, sobald an
derselben Seite noch ein zweiter hing. Jetzt wird je Pfeil zwischen vier
Wegen abgewogen (`wege` in `basis/lagekarte.ts`): gegenüber (gerade oder mit
zwei Knicken), über Eck mit einem Knick in beide Richtungen, und als letzte
Wahl ein Bogen außen herum. Es zählen Knicke, ob eine Kachel im Weg liegt,
und ob die Seite schon belegt ist. **Zwei Pfeile, die beide hinausgehen (oder
beide hereinkommen), dürfen sich eine Seite teilen** und laufen dann aus
einem Punkt, bis sie sich verzweigen — der Wegsucher lässt „Verwandte" auf
derselben Spur laufen, Fremde weiter nur quer. Geht an einer Seite einer
hinaus und einer herein, bekommen sie zwei Stellen: Ein gemeinsamer Punkt
läse sich wie ein Durchgang.

**„Neu anordnen" (`anordnen`) schreibt die Lage fest**, statt eine dritte
Ansicht zu sein: Danach lässt sich von Hand weiterschieben, und die Stränge
gibt es für das rein Gerechnete schon. Die Themen stehen links und rechts der
Mitte, die Schritte laufen nach außen, eine Spalte je Abhängigkeit (auch über
Themen, aber nur auf derselben Seite). Welche Themen auf welche Seite kommen,
wird unter allen Teilungen ihrer Reihenfolge im Uhrzeigersinn gesucht —
gleich hoch, wenig Pfeile über die Mitte, wenig Seitenwechsel. Das Thema steht
auf Höhe seiner ersten Zeile, damit der Pfeil zur Kette gerade läuft. Lose
Gedanken stehen in Reihen **unter allem**; unter der Mitte selbst hätten die
Pfeile zu den unteren Themen durch sie hindurch gemusst.

Gespeichert werden nur Kacheln, die sich bewegt haben, je eine PATCH-Anfrage
wie beim Ziehen — mit einer Änderung: **Neu geladen wird erst, wenn alle
zurück sind.** Sonst käme zwischendurch ein halb geschriebener Stand, und die
Kacheln sprängen hin und her.

---

## 2026-10-07 — Seite der Förderauslastung (`ansichten/Foerderauslastung.tsx`)

`/module/foerderungen/auslastung`, erreichbar über den Knopf „Auslastung“ über
den Fördergeber-Kacheln. Eine Seite neben den Fördergebern, keine Ebene
darunter (`foerderauslastungAusWeg`, eigener Weg statt Sonderfall in
`foerderungAusWeg`).

- **Entwürfe lassen sich dazuschalten** (Wunsch Bernd): Man plant den Antrag,
  den man schreibt, um das herum, was schon feststeht. Beim Öffnen sind
  *bewilligt* und *eingereicht* gewählt. Mit ‹ › wandert der Beginn eines
  nicht bewilligten Antrags um einen Monat — gespeichert in
  `Foerderantrag.beginn`, **kein zweites Planfeld**. Der Tag bleibt, der 31.
  wird zum Monatsletzten.
- **Muster je Stand statt Farbe:** bewilligt voll, eingereicht hell mit Rand,
  Entwurf gestrichelt — im Balken, an den Paketen und als Legende im Schalter.
  Die geplante Schraffur für „eingereicht“ ist verworfen: Auf ihr war die
  Beschriftung der Pakete nicht zu lesen.
- **Farbe je Antrag = die acht Thementöne aus Thoughts** (`--t1…8`, `--f1…8`),
  fest an der Antragsnummer. Keine zweite Farbreihe.
- **Am Handy rollt die Achse in ihrer Karte**, die Namen bleiben links stehen.
  Die ursprünglich geplante gedrehte Ansicht (Monate als Zeilen) wäre ein
  zweites Markup gewesen. Wichtig dafür: `.fa-seite` hat
  `grid-template-columns: minmax(0, 1fr)` — mit `1fr` wuchs die Spalte auf die
  Breite der Achse, und die ganze Seite rollte waagrecht.
- **Wärmekarte:** Stufen bei 50 / 85 / über 100 % der Kapazität
  (`waermestufe`). Das ist Darstellung, keine Schwelle mit Folgen — sie steht
  deshalb im Frontend und nicht in `berechtigung.py`.
- **Datumsfeld „Vermuteter Beginn“ speichert beim Verlassen**, nicht bei jeder
  Änderung: Chrome meldet das Feld schon nach der ersten Ziffer der Jahreszahl
  als gültig („0002-04-01“).
- Neues Zeichen `saeulen` in `Zeichen.tsx`.

---

## 2026-10-07 — Rechnung der Förderauslastung (`services/foerderung.auslastung`)

`GET /api/foerderauslastung/?stand=eingereicht,bewilligt` legt alle lebenden
Anträge der Stände auf eine Kalenderachse. **Ohne `stand` kommen alle Stände**
— keine stille Vorauswahl, auch nicht die naheliegende (CLAUDE.md).

- **Verteilung:** Die Stunden einer Person in einem Paket liegen gleichmäßig
  auf dessen Monaten, je Monat auf die Viertelstunde abgerundet, der Rest im
  letzten Monat (100 h / 3 = 33,25 · 33,25 · 33,50). Geteilt mit zwei
  Nachkommastellen gingen über ein Jahr Stunden verloren, die keinem Antrag
  mehr zuzuordnen sind. Dass gleichmäßig verteilt wird, ist eine **Annahme**
  — ein Antrag sagt nicht, wann im Paket gearbeitet wird; sie steht in der Doku.
- **M1 ist der Monat von `beginn`**, der Tag zählt nicht.
- **Ohne Beginn kein Platz auf der Achse:** Solche Anträge stehen unter
  `ohne_termin` und zählen in keiner Monatssumme. Den vermuteten Beginn trägt
  man ein (Wunsch Bernd), eine Regel wie „Einreichung + 4 Monate“ gibt es nicht.
- **Alle Summen kommen vom Server**: je Monat, je Antrag und Monat, je Person
  und Monat samt Anteil an der Kapazität (ganze Prozent). `verteilung` ist die
  feinste Ebene (Monat · Antrag · Paket · Person) für das Aufschlüsseln eines
  Monats; die Seite summiert nichts selbst.
- **Personen:** Nutzer über `n<id>`, Namen ohne Konto über ihren Text
  (`p:N. N.`) — zweimal „N. N.“ ist eine Person. Wer eine Kapazität hat, steht
  auch ohne Stunden da (freie Zeit ist eine Antwort); Stillgelegte nur mit
  Stunden.
- `/api/foerderkapazitaeten/` ist ein gewöhnliches ViewSet. **Leeren heißt
  entfernen**, und das darf nach `berechtigung.py` nur der Admin — keine
  Sonderregel für einen Einstellwert.

---

## 2026-10-07 — Grundlagen der Förderauslastung (Migrationen 0045, 0046)

Vorbereitung einer Seite, die alle eingereichten und bewilligten Anträge mit
ihren Paketen und Stunden auf einer Zeitachse übereinanderlegt (Auslastung je
Person und Monat). Drei Schemaänderungen, alle mit Bernd abgestimmt:

- **`Foerderantrag.rolle`** (*Förderwerber* | *Drittleister*). Beim
  Drittleister fördert das Programm einen anderen, wir liefern zu (Land NÖ,
  Förderwerber Gut umsorgt GmbH). Seine Stunden sind **unser geschätzter
  Aufwand**: Sie zählen in der Auslastung, aber nie als Geld (`personal`
  bleibt 0, auch mit Satz) und nie in der Reife — sonst stünde jeder
  NÖ-Antrag mit Aufwand auf „Stunden ohne Stundensatz“
  (`services/foerderung.stunden_kosten_geld`). Ein Paket mit Aufwand, aber
  ohne Betrag, fehlt trotzdem. **Ein Feld, kein Vergleich mit dem
  Förderwerber-Namen:** Die Migration hat den Namen genau einmal gelesen
  (anderer Förderwerber als Sopharmis ⇒ Drittleister), danach gilt das Feld.
  *Partner* gibt es nicht, solange kein solcher Antrag existiert.
- **`Foerderstunden.nutzer`** (nullbar, PROTECT) — **entweder Nutzer oder
  Name**, als Prüfregel in der Datenbank. Mit Freitext wären „BG“ und „B. G.“
  in der Auslastung zwei Leute. Der Name bleibt für „N. N.“. Die API liefert
  `name` (Initialen oder Name), damit das Frontend nicht selbst entscheidet;
  wer `nutzer` schickt, löscht den Namen und umgekehrt. Die Migration ordnete
  einen Namen nur zu, wenn er **genau einen** Nutzer über Initialen oder
  vollen Namen traf (Punkte und Leerzeichen egal); der Rest blieb Text.
- **`Foerderkapazitaet(nutzer, stunden_je_monat)`**, höchstens eine je Person.
  **Nicht am Nutzer** (Wunsch Bernd): eingestellt wird sie hinter einem
  Zahnrad auf der Auslastungsseite, und am Nutzer sähe sie wie eine
  Arbeitszeit aus. Ohne Zeile zeigt die Seite nur den Bedarf.

**Falle beim Migrieren:** Die Prüfregel an `Foerderstunden` steht in einer
eigenen Migration (0046). PostgreSQL verweigert ein `ALTER TABLE`, solange in
derselben Transaktion Fremdschlüssel-Prüfungen für eben geänderte Zeilen
ausstehen — und genau das tut die Datenmigration in 0045.

`foerderungen_einspielen` nimmt `"rolle": "drittleister"` je Antrag; ohne
Angabe Förderwerber. Kapazität und Nutzerverweis wandern mit der Sicherung
(steht vor `Nutzer` in der Löschreihenfolge).

---

## 2026-10-07 — Textabschnitte je Antrag statt fester Felder (Migration 0044)

`Foerderantrag.nutzen`, `mehrwert`, `wirkung`, `regelbetrieb` sind weg. An
ihrer Stelle steht `Foerderabschnitt(antrag, titel, text, reihenfolge)`, frei
je Antrag. **Warum:** Die vier Felder waren die Pflichtinhalte der
NÖ-Richtlinie (V.4 a–e). Sie standen auch im KWF-Antrag und dort in der Reife
als „fehlt“, obwohl das KWF sie nicht verlangt (Rückmeldung Bernd: jeder
Antrag hat eigene Beschreibungen). Verworfen wurden ein Schalter am Programm
(das KWF bekäme dann keine eigenen Abschnitte) und das bloße Ausblenden leerer
Felder (ein neuer NÖ-Antrag hätte sie dann nie).

- **Am Antrag, nicht am Programm**, wie gewünscht — zwei Anträge im selben
  Programm legen dieselben Abschnitte eben zweimal an.
- **Reife:** Jeder lebende Abschnitt ist ein Punkt (`abschnitt-<id>`), offen
  solange sein Text leer ist. Was ein Antrag nicht hat, fehlt ihm auch nicht.
- **Umzug:** Anträge, in denen wenigstens eines der vier Felder Text hatte,
  bekamen alle vier als Abschnitte (auch leere, als offene Punkte). Anträge
  ohne jeden Text (KWF) bekamen keine. Die Migration geht auch zurück.
- `beschreibung` bleibt ein Feld: Die 500 Zeichen des Online-Formulars werden
  gezählt.
- `foerderungen_einspielen` nimmt `"abschnitte": [{"titel", "text"}]` und
  weist die alten Schlüssel mit einer Meldung ab, statt sie still zu
  verlieren.

---

## 2026-10-06 — Länge der Zeitleiste im Antrag (Migration 0043)

`Foerderantrag.zeitachse` (nullbar): wie viele Monate der Zeitplan zeigt
(Wunsch Bernd). Eingestellt mit einem Regler **vom Ende des letzten Pakets
bis zur Höchstlaufzeit des Programms** — länger als das Programm braucht es
nicht (Bernd, nach einer ersten Fassung mit Auswahlliste bis 60 Monate).
Ganz rechts wird als **leer** gespeichert, damit die Achse einer geänderten
Programmgrenze folgt. **Die Einstellung ist ein Wunsch, keine Schere** —
`monatsanzahl()` nimmt nie weniger als die Laufzeit der Pakete, sonst
verschwände ein Balken still über den Rand. Gespeichert statt nur im Browser
gemerkt, weil auch die Kachel am Programm und der kopierte Antragstext
(`projektinhalt`) dieselbe Achse zeichnen. Nur die Länge, kein eigener
Anfang: Monat 1 ist der Projektbeginn, früher liegt kein Paket.

## 2026-10-06 — Stunden und Kalkulation in Förderanträgen (Migration 0042)

Für den eingereichten KWF-Antrag (Umsetzung.F&E&I): Der Kostenplan dort hat
Stunden je Person und Paket, einen Stundensatz, Sachposten, eine
Gemeinkostenpauschale und eine Förderquote. **Das löst „ein Betrag je Paket"
vom 05.10. nicht ab, es steht daneben** (Auftrag Bernd: das Programm so
erweitern, dass der Antrag abgebildet werden kann).

- `Foerderstunden(paket, person, stunden)` — **die Person ist ein Name, kein
  Nutzer**, anders als beim `Pensum`. Gegen Antragsstunden wird nicht gebucht,
  und ein Antrag nennt auch „N. N.".
- `Foerderposten(antrag, paket?, bezeichnung, betrag)` — **am Antrag**, weil
  ein Kostenplan Posten ohne Paket führt (6.000 € eigener Bedarf im KWF-Antrag).
  Wird ein Paket entfernt, verlieren seine Posten nur die Zuordnung; seine
  Stunden gehen mit.
- `Foerderantrag.stundensatz`, `gemeinkosten`, `foerderquote` (Prozent), alle
  nullbar.

**Rechnung** (`services/foerderung.kosten`): Stunden × Satz + Posten +
Pauschalbeträge der Pakete = direkt; + Gemeinkosten = gesamt; × Quote =
Zuschuss, auf Cent kaufmännisch gerundet. **Ohne Quote ist der Zuschuss die
ganze Summe** — damit rechnen die NÖ-Anträge, deren Paketbeträge schon die
Fördersumme sind, genau wie vorher. `summe` ist jetzt der Zuschuss.

In der Zeitleiste steht bei einem aufgeschlüsselten Paket (Stunden oder Posten)
die gerechnete Summe mit Stunden statt des Betragsfelds; der Pauschalbetrag ist
dann im aufgeklappten Paket.

---

## 2026-10-06 — Fördergeber zeigt auf eine Organisation (Migration 0041)

`Foerdergeber.organisation` (nullbar, PROTECT) verbindet den Fördergeber mit
demselben Haus unter Kontakte. **Personen und Telefonate stehen dort, nicht am
Fördergeber** — ein zweites Adressbuch hieße, dass dasselbe Gespräch an zwei
Stellen steht oder an einer fehlt.

Auf der Seite der Organisation stehen die offenen Fragen aller Programme ihrer
Fördergeber (Wunsch Bernd: am Telefon die Fragen abarbeiten). Ein Knopf
„Als Telefonat eintragen" hakt die beantworteten Fragen ab (Quelle „Telefonat
TT.MM.JJJJ · Person") **und** legt einen Call im Verlauf an, mit Fragen,
Antworten und dem, was offen blieb. Kein eigenes Modell dafür: Die Antwort
gehört an die Frage, das Gespräch in den Verlauf — beides gibt es schon.

**Löschreihenfolge:** Die Förder-Modelle stehen jetzt **vor** der Organisation,
sonst hält PROTECT beim Einspielen dagegen. Der Rundlauftest in
`test_foerderungen.py` fällt, wenn das jemand zurückdreht.

---

## 2026-10-05 — Förderungen, ein viertes Modul (Migration 0038)

Für zwei Anträge beim NÖ Pflegeinnovationsprogramm: Programm → Antrag →
Arbeitspaket, dazu die Fragen an die Förderstelle am Programm. Vier Modelle
(`Foerderprogramm`, `Foerderfrage`, `Foerderantrag`, `Foerderpaket`).

**Die Pakete eines Antrags sind keine `Arbeitspaket`e eines Projekts**
(Entscheidung Bernd). Vor der Zusage bucht niemand darauf, und ein Projekt je
Antrag füllte die Projektliste mit Einträgen, die vielleicht nie bewilligt
werden. Wird bewilligt, entsteht das Projekt von Hand.

**Ein Betrag je Paket**, nicht Personal und Sachkosten getrennt (Entscheidung
Bernd): Für den Antrag zählt die Summe, die Aufschlüsselung steht im
Finanzierungskonzept.

**Laufzeit in Projektmonaten (`von`/`bis` ab 1), nicht in Daten.** Der Beginn
hängt an der Förderzusage; mit Daten müsste jedes Paket verschoben werden,
sobald sie kommt. `Foerderantrag.beginn` rechnet nur die Beschriftung um.

**Summe, Laufzeit und Antragsreife werden gerechnet** (`services/foerderung.py`).
Die Reife ist die Liste aus Richtlinie V.4 a–e und Online-Formular — am Server,
damit nicht eine zweite Stelle weiß, was ein Antrag braucht. Die Zeichengrenzen
des Formulars (200/500) stehen dort in `ZEICHEN` und kommen mit dem Antrag zur
Seite. Die Kurzbezeichnung ist auch in der Datenbank auf 200 begrenzt, die
Beschreibung nicht: Beim Schreiben ist ein Satz zu viel normal.

**Eine Frage hat einen eigenen Haken `beantwortet`** (Migration 0039). Zuerst
hieß „beantwortet": eine Antwort steht da. Das ließ sich nicht abhaken
(Rückmeldung Bernd, am selben Tag), und eine offene Frage mit dem, was man
schon weiß, sah beantwortet aus. Die Migration übernimmt den alten Stand.

**Förderungen hat vier Ebenen im Weg** (Wunsch Bernd, am selben Tag, in zwei
Schritten): `/module/foerderungen` die Fördergeber als Kacheln,
`/foerderungen/2` einer mit seinen Programmen, `/foerderungen/2/1` ein
Programm, `/foerderungen/2/1/3` ein Antrag (`foerderungAusWeg`). Was darüber
liegt, steht im Weg, damit „zurück" Stufe für Stufe nach oben führt.

**`Foerdergeber` (Migration 0040)** ist eine eigene Ebene über dem Programm,
`PROTECT`. Die Migration legt „Land Niederösterreich" an und hängt das
bestehende Programm darunter — ein öffentlicher Fördergeber ist kein
Kundendatum. FFG, aws und KWF mit ihren Programmen kommen aus
`daten/foerderprogramme.json` (`foerderungen_einspielen` nimmt jetzt auch
`{"programme": [...]}` mit `"geber"` je Programm). Die Steckbriefe stehen so,
wie die Seiten der Fördergeber am 2026-10-05 lauteten; die Zeile „Stand:"
darin sagt das, denn die Bedingungen ändern sich jedes Jahr.

**Die oberste Ebene sind kleine Kacheln ohne Programmliste** (Rückmeldung
Bernd, am selben Tag): das Kürzel groß (AWS, FFG, KWF, Pflege NÖ), der Name
klein, die Zahl der Programme. Geordnet nach Kürzel. Das Kürzel des Landes NÖ
heißt „Pflege NÖ", weil darunter das Pflegeinnovationsprogramm steht.

**Die langen Antragstexte stehen nicht im Änderungsprotokoll**
(`protokoll_ohne`), aus demselben Grund wie die Mitschrift eines Meetings: Sie
speichern sich beim Tippen. `Entwurfsfeld` ist dafür aus `Meetings.tsx` nach
`bausteine/` gezogen und kann jetzt Zeichen zählen (`hoechstens`).

**Ein Antrag entfernt seine Pakete im ViewSet mit**; `CASCADE` griffe nur beim
harten Löschen. Programm ← Frage/Antrag ist `PROTECT`.

**Die Zeitleiste** rechnet in CSS mit `--monate`, `--von`, `--bis`; ein Balken
ist ein Element. Während des Ziehens zeichnet die Seite eine Vorschau,
gespeichert wird beim Loslassen — jeder Monat dazwischen wäre sonst ein
Protokolleintrag. Tastatur: ← → verschiebt, mit Umschalt das Ende.

**Die Inhalte kommen aus `daten/foerderungen.json`** (`foerderungen_einspielen`),
nicht aus einer Migration: Die Anträge nennen den Förderwerber und Zahlen aus
dessen Betrieb. Die Monatsplanung darin ist ein erster Vorschlag, die Beträge
sind leer.

## 2026-10-04 — Mehr über die Person, und ihre Events an der Kachel (Migration 0037)

Zwei Wünsche aus dem Team: zu Personen festhalten können, was ihr Hintergrund ist,
worüber man persönlich ins Gespräch kommt und was man besser nicht anspricht — und
Kontakte mit Events „vernetzen".

### Drei Textfelder statt einer Notiz

`Kontakt.hintergrund`, `anknuepfen`, `meiden`. Ein einzelnes Notizfeld füllt sich
mit dem Werdegang, und „lieber nicht ansprechen" steht dann im vierten Absatz —
genau der Satz, den man vor dem Gespräch nicht überlesen darf. In der Kachel
zugeklappt unter „Über die Person"; die Zeile nennt, was schon ausgefüllt ist.

### Die Verbindung Kontakt ↔ Event bekam kein neues Feld

Sie stand schon an drei Stellen: Hitlist (`Eventziel.kontakt`), Verlauf mit
`event`, `kennengelernt_auf`. Gefehlt hat nur, dass man sie **an der Person**
sieht. `eventsDerPerson` (frontend/src/basis/events.ts) rechnet daraus je Event
eine Zeile, die stärkste Verbindung gewinnt (kennengelernt > getroffen >
verpasst > auf der Hitlist). Sie ersetzt die frühere Zeile „Kennengelernt auf …".

Von der Kachel aus verbindet man eine Person mit einem Event — es entsteht
dieselbe `Eventziel`-Zeile wie auf der Eventseite. **Auch vergangene Events**
(Nachtrag gewünscht, 2026-10-05: kennengelernt wird auf der Tagung, eingetragen
Tage später). Auf einem vergangenen Event kommt die Zeile gleich als
„getroffen" — „offen" stünde dort für immer als nicht eingelöste Vorbereitung.
Ein eigenes Viertes („Person war auf Event X") wäre eine
zweite Wahrheit neben der Hitlist, die beim ersten Abhaken veraltet.

## 2026-10-01 — Aufgaben: „Meine" und „Allgemein" nebeneinander

Die Tafel zeigt zwei Spalten zugleich: links (schmaler, 2 : 3) **Meine**, rechts
**Allgemein** (niemandem zugeordnet), dort umschaltbar auf „Alle" oder eine
Person. Der Filter wird nicht mehr im Browser gemerkt (`socos.aufgaben.filter`
ist weg) und steht bei jedem Öffnen auf „Allgemein". **Warum:** Bernd wollte
beim Tippen auf „To-do" sicher die eigenen und die allgemeinen Aufgaben vor
sich haben; ein gemerkter Filter zeigte mal das eine, mal das andere, und das
Allgemeine sah dabei keiner.

**„Meine" schließt das Allgemeine nicht ein.** Kurz (am selben Tag, ein Deploy
lang) tat es das — mit „Allgemein" rechts daneben stünde jede solche Zeile aber
doppelt.

Dieselbe Aufgabe kann trotzdem in beiden Spalten stehen (rechts auf „Alle");
welche Zeile aufgeklappt ist, merkt sich die Seite deshalb mit Spalte
(`"meine:12"`), nicht nur mit Kennung.

---

## 2026-09-29 — Kalender-Abo, Uhrzeiten an Events, Pflicht-Uhrzeit bei Meetings (Migration 0036)

**Das kippt „SoCoS ist kein Kalender".** Bernd wollte Events und Meetings in
seinem privaten Kalender (Proton) sehen. Gebaut ist das Kleinste, was das
leistet: ein iCal-Abo (`/kalender/<schlüssel>.ics`, `socos/kalender.py`), nur
in eine Richtung. Keine Erinnerung, keine Einladung, kein Abgleich zurück —
wer im Kalender verschiebt, ändert in SoCoS nichts. Die Punkte weiter unten
(„Kein Kalender", „Ein Event ist kein Termin") gelten seitdem nur noch in
diesem Sinn: SoCoS erinnert an nichts.

**Alle Events und Meetings, nicht nur die eigenen.** Bernds Entscheidung: Bei
drei Leuten ist „wo bin ich eingetragen" die falsche Frage. Kein Zeitfilter.

**Ein Schlüssel je Nutzer, obwohl alle dasselbe sehen.** So stirbt das Abo mit
einem stillgelegten Konto oder einer entzogenen Rolle, ohne dass die anderen
neu eintragen müssen. Der Schlüssel entsteht beim ersten Öffnen von Software ·
Integrationen, lässt sich dort erneuern, steht **nicht** im Änderungsprotokoll
(`protokoll_ohne`) und wandert mit der Sicherung (sonst liefe das Abo nach
einem Wiederherstellen still ins Leere). Unbekannt, stillgelegt, ohne Rolle:
dieselbe 404.

**Im Feed steht nur Titel, Zeit, Ort und ein Link zurück.** Die Datei liegt beim
Kalenderanbieter; Notizen, Vorbereitung und Kontaktnamen bleiben hinter der
Anmeldung.

**Zeiten in UTC, nicht als Ortszeit mit `VTIMEZONE`.** Ein falsch gelesener
Zeitzonenblock verschöbe jeden Termin an den Umstellungstagen um eine Stunde.
Von Hand geschrieben, keine Bibliothek: zwei Eintragsarten, drei Regeln
(maskieren, nach Byte falten, CRLF).

**Dauer pauschal eine Stunde** — Meetings haben kein Ende, und Bernd wollte
keins. Events bekamen `beginn` (am ersten Tag) und `ende` (am letzten), beide
freiwillig; ohne Beginn ganztägig, ohne Ende eine Stunde nach dem Beginn am
letzten Tag. Ein Ende ohne Beginn verbietet die Datenbank.

**Meeting-Uhrzeit ist Pflicht — im Serializer, nicht in der Datenbank.** Ältere
Meetings haben keine, und eine erfundene Uhrzeit wäre schlimmer als keine. Sie
stehen im Kalender ganztägig. Ein PATCH, das nur die Mitschrift schickt, geht
bei ihnen weiter durch; leeren lässt sich eine gesetzte Uhrzeit nicht.

**Proton holt Abos nur alle 4–16 Stunden.** `REFRESH-INTERVAL` ist ein Wunsch,
den Proton nicht erfüllt. Das steht auf der Seite, damit niemand einen Fehler
sucht. Die Anleitung steht dort und nicht in der Doku, anders als sonst: Sie
gehört zu genau diesem Link und wird genau beim Kopieren gebraucht.

**Der Link zeigt auf die Testmaschine** (`socos.test.sopharmis.com`). Zieht
SoCoS auf eine andere Domain, muss jedes Abo neu eingetragen werden — mit
Bernd so besprochen.

---

## 2026-09-29 — Anhänge am Event (`Eventanhang`, Migration 0035)

**Ein eigenes Modell neben `Meetinganhang`, kein gemeinsames „Anhang"** mit
zwei nullbaren Fremdschlüsseln. Das hätte je Zeile eine Bedingung „genau einer
von beiden" gebraucht, und jede Abfrage „Anhänge dieses Meetings" hätte die
andere Hälfte mitgeschleppt. Die Felder sind dieselben (Datei, Name, Größe,
Art, ausgelesener Text); die Datei liegt unter `MEDIA_ROOT/events/`.

**Aber ein Weg dorthin.** Das Hochladen samt Mail-Lesen und „Anhänge ohne"
steht in `AnhangViewSet` (socos/api.py); Meeting und Event setzen nur Modell
und Feldnamen. In der Oberfläche dasselbe: `bausteine/Anhangkarte.tsx` samt
Mailfenster, vorher Teil von `Meetings.tsx`. Zwei Kopien liefen beim ersten
Nachbessern auseinander — und welche Mail an welchem Ort ihre Ausweiskopien
behält, merkte niemand.

**Keine Liste erlaubter Dateitypen.** Gewünscht waren „vor allem PDF und Bilder";
angenommen wird alles bis 12 MB. Eine Endungsliste schützte vor nichts, was der
erzwungene Download nicht ohnehin abfängt, und lehnte die Excel-Ausstellerliste ab.

**Bilder werden nicht in der Seite gezeigt**, auch nicht als Vorschaubild — wie am
Meeting geht jede Datei als Download. Ein Bild inline auszuliefern wäre mit
`nosniff` und festem `image/*`-Typ vertretbar; gebaut wird es, wenn es jemand
vermisst.

Sicherung: `Eventanhang` steht in `MODELLE_IM_ARCHIV` und vor `Event` in der
Löschreihenfolge; ein Test schickt Eintrag und Datei durch Ausfuhr und Einfuhr.

---

## 2026-09-28 — Thoughts, ein drittes Modul (Migrationen 0032–0034)

**Das Modul heißt „Thoughts", die Karte darin im Code weiter Lagekarte.**
Zweimal umbenannt am selben Tag (Wunsch von Bernd): erst Lagekarte →
Stellwerk (0033), dann Stellwerk → Thoughts (0034). Weg `/module/thoughts`,
Titel, Doku, Änderungsfenster, der Einspielbefehl und die Namen im Protokoll
(nur `verbose_name`) sagen Thoughts. Modelle, API-Wege und die Rechnung
(`Lagethema`, `/api/lageschritte/`, `basis/lagekarte.ts`, CSS `lk-`) heißen
weiter Lage…: **Die Modellnamen stehen in jeder Sicherung**, und ein
Umbenennen machte vorhandene Archive uneinspielbar. Der alte Weg
`/module/stellwerk` führt nirgends mehr hin — er war nur Stunden in Gebrauch.

**Mausrad zoomt immer, Pfeile halten Abstand** (Rückmeldung 2026-09-28). Die
Unterscheidung „Mausrad zoomt, Trackpad schwenkt" riet am Mac falsch, weil ein
Mausrad dort geglättete Pixel liefert; jetzt zoomt jedes senkrechte Rollen,
geschwenkt wird durch Ziehen. Pfeile docken nie näher als 12 px an einer
Kachelecke an und an derselben Seite mindestens 24 px auseinander; passen
nicht alle, weichen die äußeren auf die Nachbarseite aus — das jetzt auch in
der schnellen Führung beim Ziehen, damit ein Pfeil beim Loslassen nicht die
Seite wechselt. Dazu, nach „die Anordnung überlappt, soll symmetrisch sein und nicht
überkreuzen": Ein Pfeil geht **waagrecht** hinaus, sobald daneben Platz für
einen Knick ist (früher gewann die Richtung mit mehr Platz, und ein Fächer
ging halb oben und unten hinaus, durch den Spalt zwischen zwei Themen). An
einer Seite wird **nach dem Winkel zum Ziel** sortiert statt nach dessen Lage
— zwei Ziele gleich weit rechts hatten sonst Zufallsreihenfolge und kreuzten.
Die Andockpunkte liegen **symmetrisch um die Mittellinie**, und der Wegsucher
zahlt für jede Kreuzung einen Aufschlag. In der schnellen Führung nimmt die weiteste Strecke
die Mittelspur, die anderen weichen zum Ziel hin aus — innen vorbei.

**Die Karte selbst kommt aus `daten/thoughts.json`** (`thoughts_einspielen`),
im Format des Entwurfs. Sie ist mit Bernd im Entwurf erarbeitet worden und
stand dort als Beispieldaten; der Browserspeicher des Prototyps, in dem sie
weiterbearbeitet worden sein könnte, war nicht mehr auffindbar. Nicht als
Migration und nicht als Fixture: Sie nennt Personen und Vorhaben.

Eine Karte, auf der steht, was in welchem Themenfeld ansteht und worauf
gewartet wird — Gründung, Praktikantinnen, Pilotpatient. Entwurf in
`entwurf/module/Lagekarte.html`.

**Drei Modelle: `Lagethema`, `Lageschritt`, `Lageverbindung`.** Gespeichert
wird nur, was jemand hingestellt hat: Titel, Art, Status, Frist, Notiz, wer an
wem hängt, und wo eine Kachel auf der Sternkarte liegt. **„Wartet" und „als
Nächstes frei" werden gerechnet** — ein gespeichertes „wartet" wäre nach dem
ersten Abhaken eines Vorgängers falsch, und niemand würde es merken. Ebenso die
Anordnung der Stränge und die Führung der Pfeile.

**Nur zwei Status: offen und erledigt** (Rückmeldung 2026-09-28). „Läuft" und
„wartet" gab es im Entwurf: „wartet" folgt aus offenen Vorgängern, und was von
außen kommt, hat die **Art** „Warten auf". Dazu die Arten Schritt, Entscheidung,
Termin.

**`x`/`y` stehen nicht im Änderungsprotokoll** (`protokoll_ohne`). Jedes
Verschieben schriebe sonst einen Eintrag, und „wer hat hier etwas geändert"
ginge zwischen hundert Mausbewegungen unter.

**Kreise weist der Server ab** (`services/lagekarte.py`), auch beim Umhängen und
Umdrehen — dort zählt die Verbindung, die gerade geändert wird, nicht mit, sonst
meldete „Umdrehen" einen Kreis mit sich selbst. Doppelte Verbindungen und
Verbindungen auf sich selbst hält die Datenbank; die Eindeutigkeit gilt nur
unter den lebenden, damit eine gelöste Verbindung neu gezogen werden darf.
Deshalb hat der Serializer `validators = []` und prüft selbst — DRF läse aus
der Einschränkung sonst einen Prüfer, der die gelösten mitzählt.

**„Nächster Schritt" legt Schritt und Pfeil in einer Anfrage an**
(`haengt_an`, nur beim Anlegen). Mit zwei Anfragen stünde nach einer
gescheiterten zweiten ein Schritt ohne seinen Pfeil da.

**Beim Entfernen:** Ein Thema aufzulösen lässt seine Schritte als lose Gedanken
um die Mitte liegen; mit einem Schritt gehen seine Verbindungen. Beides steht
im ViewSet, nicht in der Oberfläche. Die Verbindungsliste zeigt nur
Verbindungen, deren beide Enden leben — über eine Beziehung sähe Django auch
weich gelöschte Schritte. Entfernen darf, wie überall, nur der Admin — auch
das Lösen einer Verbindung.

Alle drei Modelle stehen in `MODELLE_IM_ARCHIV` und in der Löschreihenfolge
(Verbindungen vor Schritten vor Themen); ein Test schickt eine Karte durch
Ausfuhr und Einfuhr.

### Die Oberfläche

**Die Bühne ist kein React** (`bausteine/Lagebuehne.ts`). Beim Zoomen und
Ziehen gleiten alle Kacheln und Pfeile sechzigmal in der Sekunde; über React
liefe jeder Schritt durch einen Abgleich des ganzen Baums. Ein Takt setzt nur
`left`/`top` und zeichnet die Pfeile neu, die Kacheln werden nur bei neuen
Daten gebaut. Werkzeugleisten und Seitenspalte sind React
(`ansichten/Lagekarte.tsx`). **Die Bühne speichert nichts** — jede Handlung
geht als Ereignis an die Ansicht, die schreibt und den neuen Stand
hereinreicht. Was sich ohne Bildschirm rechnen lässt (wartet/frei, Stränge,
Pfeilführung, Platzsuche), steht in `basis/lagekarte.ts` und ist mit vitest
geprüft.

**Ein neuer Gedanke lebt als Entwurf in der Bühne, bis er einen Titel hat.**
Der Server nimmt keinen Schritt ohne Titel, und ein leerer Datensatz, der
beim Verlassen wieder gelöscht wird, stünde doppelt im Protokoll. Während
gezogen oder ein Titel geschrieben wird, wartet ein neuer Stand vom Server —
sonst risse ein Neuladen die Kachel unter dem Zeiger weg.

**Geschrieben wird optimistisch**, dann neu geholt. Die Lage einer Kachel
wird beim Loslassen gespeichert, nicht während des Ziehens. Titel und Notiz
beim Verlassen des Feldes, nicht je Tastendruck — sonst schriebe jeder
Buchstabe einen Protokolleintrag.

**Tasten:** Tiefe und Zoom (1, 2, 3, +, −, Escape) gelten überall außer in
Feldern. Tab, Enter, Leertaste und Entf nur, wenn kein Knopf den Fokus hat —
sonst nähme Tab der Seitenspalte das Weiterspringen, und Enter auf
„Stränge" hakte den gewählten Schritt ab.

**Zwei Fallen, die beim Prüfen aufgefallen sind:** `overflow: hidden` lässt
sich programmatisch noch scrollen — der Fokus im Fangfeld schob die ganze
Bühne 62 px nach links; deshalb `overflow: clip`. Und die Seitenleiste ragte
bei 800 px Fensterhöhe mit aufgeklapptem Modulzweig 184 px aus der Seite; die
ganze Seite rollte, und die fensterhohe Karte rutschte unter die
Kontextleiste. Die Leiste rollt jetzt in sich selbst (`overflow-y: auto`,
auch außerhalb der Lagekarte).

**Beim Merge nach main** traf die Lagekarte auf die neue Dashboard-Kachel
„Zuletzt passiert". Deren Tafel `NAMEN` in `services/aktivitaet.py` kannte die
drei Modelle nicht — der Satz hätte „einen neuen Eintrag" gelautet. Sie sind
nachgetragen, und ein Test prüft jetzt, dass jedes Modell aus
`MODELLE_IM_ARCHIV` dort einen Namen hat.

**Die acht Thementöne** (`--f1…--f8` als Fläche, `--t1…--t8` als Ton) stehen
in `farben.css`, gerechnet gegen jeden Untergrund, auf dem sie vorkommen.

**Offen:** Einen Pfeil lösen darf wie jedes Entfernen nur der Admin. Ein
Bearbeiter kann Pfeile ziehen und umhängen, aber keinen wieder lösen. Wenn
das im Alltag stört, wäre `Lageverbindung` der erste Fall, in dem ein
Bearbeiter entfernen darf — das gehört dann nach `berechtigung.py`.

---

## 2026-09-28 — Dashboard: „Zuletzt passiert" und das Team in einer Kachel

**Die Aktivität wird aus dem Änderungsprotokoll gelesen, es gibt keine eigene
Ereignistabelle** (`socos/services/aktivitaet.py`). Eine zweite Liste müsste
jede Schreibstelle mitbedienen; die, die es vergisst, fehlte still in der Kachel.

Das Protokoll ist zum Nachweisen gebaut, nicht zum Vorlesen. Ausgedünnt wird
deshalb beim Lesen, nie beim Schreiben:

- **je Objekt nur der neueste Eintrag** — Clock-in und Clock-out sind eine Zeile;
- **gleiche Handgriffe hintereinander werden ein Satz** („hat 12
  Protokollabschnitte angelegt"), Buchungen ausgenommen;
- **es fehlt, was niemand getan hat**: Einträge ohne Nutzer, Änderungen am
  Nutzer selbst (dort landet jedes „Neuigkeiten gelesen") und die am Tagesende
  abgeschnittene Buchung. Die hat zwar einen Nutzer im Protokoll — den, der
  gerade das Dashboard öffnete —, aber keinen Handelnden.

Genus und Mehrzahl stehen als eigene Tabelle im Dienst, weil `verbose_name_plural`
Überschriften sind („Hitlist", „Wünsche und Fehler") und in „hat 3 … angelegt"
nicht passen. **Ein neues Modell ohne Eintrag dort erscheint als „Eintrag"** —
grammatisch richtig, aber nichtssagend.

Beträge (Kontostand, Kosten) stehen nicht im Satz; die Zahl steht formatiert in
den Kennzahlen darüber.

Die Kachel „Team jetzt" und die Säulen „Stunden pro Person" sind **eine Kachel**
geworden: je Person Status und Stunden in einer Zeile. Zweimal dieselben Namen
nebeneinander war Platz, der nichts Neues sagte. `team[].zuletzt_bis` ist das
Ende der letzten abgeschlossenen Buchung — gerechnet, nicht gespeichert.

---

## 2026-09-28 — Aufgaben als eine Liste, mehrere Personen, Archiv (Migration 0031)

### Aus den Spalten wird eine Liste nach Fälligkeit

Die Tafel mit einer Spalte je Person ist ersetzt: **eine** Liste, gruppiert nach
Überfällig / Heute / Nächste 7 Tage / Später / Ohne Frist, darüber ein Filter
Meine · Alle · je Person · Allgemein (Vorgabe „Meine", gemerkt im Browser unter
`socos.aufgaben.filter`). **Warum:** Überfälliges stand in einer fremden Spalte,
wo es niemand sah. Die Frage beim Öffnen ist „was drängt", nicht „was hat Anna".
Das Zuklappen von Spalten (`socos.aufgaben.zugeklappt`) ist damit weg.

### `Aufgabe.person` → `Aufgabe.personen` (ManyToMany)

Manches machen zwei gemeinsam. Zweimal abgetippt wird es einmal abgehakt und
einmal vergessen. Leere Menge heißt weiter „Allgemein". Die Migration hängt die
Menge erst unter `personen_neu` an (der `related_name="aufgaben"` war noch
belegt), überträgt jede Person, entfernt das alte Feld und benennt um. Rückwärts
geht nur die erste Person zurück.

**Das Protokoll sieht keine Mengen** — die Signale in `protokoll.py` laufen über
`concrete_fields`. Der `AufgabeSerializer.update` schreibt deshalb selbst einen
Eintrag `personen: alt → neu`. Kein allgemeines `m2m_changed`: Das feuert auch
beim Einspielen einer Sicherung, ohne `raw`, und schriebe dann Einträge, die
niemand gemacht hat. Meeting- und Event-Teilnehmer bleiben damit wie bisher
ohne Protokoll ihrer Menge — bekannt, nicht neu.

Die Sicherung braucht nichts Neues: Die Menge wandert mit der Aufgabe (wie bei
den Meeting-Teilnehmern), der Test schickt eine Aufgabe mit zwei Personen durch.

### Eine Aufgabe wechselt jetzt die Person

Früher bewusst ausgeschlossen („abhaken und drüben neu schreiben"). Mit einer
Menge ist Umverteilen ein Tipp in der aufgeklappten Zeile, und das Protokoll
hält fest, wer es war.

### Erledigtes steht im Reiter „Archiv"

Nicht mehr unten an der Liste. Nach Monaten aus `geaendert_am` geteilt — ein
eigenes „erledigt am" gibt es nicht; wer es genau wissen muss, liest das
Protokoll. Abgehakte Ideen („vom Tisch") stehen dort auch.

### Neue Zeile mit Menü, Bearbeiten in der Zeile

Das Eingabefeld öffnet beim Hineintippen ein Menü mit Frist (morgen, in 3/7/14
Tagen — gezählt ab heute, nicht Wochentage) und Personen. Die Knöpfe darin
nehmen dem Feld den Fokus nicht (`preventDefault` auf `pointerdown`), sonst
klappte es beim Tippen zu. Das Feld wird **vor** der Serverantwort geleert —
wer gleich weitertippt, verlöre sonst seinen Text.

Das Fenster zum Bearbeiten ist weg: Die Zeile klappt auf, jeder Knopf speichert
sofort, der Text beim Verlassen oder mit Enter. Die Priorität wird dort
gewählt, nicht mehr durch Tippen weitergedreht (`naechstePrioritaet` ist weg).

---

## 2026-09-26 — Praktikantenstellen, ein zweites Modul (Migration 0029)

**`Praktikumsthema`: Titel, Kurzbeschreibung, Punkte, Ausschreibung** — ein
Modell, keine Unterpunkte. Die Punkte sind **ein Text, eine Zeile je Punkt**:
Sie sind Rohstoff für das LLM, an ihnen wird nicht einzeln gefeilt wie am
Canvas. Ein Modell dafür hieße Sicherung, Abgleich und Fenster für ein paar
Zeilen Notiz. Das Modell steht in `MODELLE_IM_ARCHIV` und in der
Löschreihenfolge; ein Test schickt es durch Ausfuhr und Einfuhr.

**Zwei Listen, ein Modell: `art` = „aufgabe" oder „idee"** (Migration 0030,
noch am selben Tag). Die sonstigen Ideen sind Themen, die noch keine
Haupt-Aufgabe sind; ein eigenes Modell hieße, beim Hochstufen abzuschreiben.
Jede Liste ist ein Eintrag in `teile` von `basis/module.ts`
(`praktikum`, `praktikum-ideen`), gefiltert wird im Frontend.

**Haupt-Aufgaben als Kacheln, jedes Thema mit eigener Seite**
(`/module/praktikum/12`, `/module/praktikum-ideen/7`). Dafür liest der Router
jetzt **alles** hinter der Seite als `unter` (vorher nur die zweite Stufe) —
ob eine dritte Stufe erlaubt ist, entscheidet weiterhin allein `UNTERWEG`, und
„Zurück" geht mit `darueber()` eine Stufe hoch statt zur Seite. Die Liste steht
mit im Weg, damit „Zurück" in die Liste führt, aus der man kam; ein Thema, das
die Art wechselt, zieht mit um. Die Kachel ist per `::after` des Titellinks
ganz klickbar, die Knöpfe liegen darüber — ein Knopf in einem Link ginge nicht.

**Auftrag und Parser stehen im Backend** (`services/ausschreibung.py`), anders
als bei den Meetings. Das PDF wird dort gezeichnet und muss die Antwort
zerlegen; stünde der Auftrag im Frontend, lägen die zwei Hälften eines
Formats in zwei Sprachen. Der Auftrag kommt über den Serializer mit — nicht
auf Knopfdruck geholt, weil Safari nach einer Anfrage nicht mehr in die
Zwischenablage schreiben lässt. Gespeichert wird die Antwort **roh** und erst
beim PDF zerlegt: Man bessert sie nach, ohne das LLM erneut zu fragen.

**Der Aushang hat genau eine Seite A4.** Zu langer Text wird bis 72 %
verkleinert; passt er auch dann nicht, weist schon **das Speichern** ihn ab,
nicht erst das PDF. A4 und nicht größer: Alle A-Formate haben dasselbe
Seitenverhältnis, ein Plakat ist dieselbe Datei größer gedruckt.

**Kein Signet im Briefkopf.** `socos/marke.py` ist das Zeichen von SoCoS, dem
internen Werkzeug, und gehört nicht auf einen Aushang nach außen. Ein Logo
der Firma liegt nicht im Repository; bis eines da ist, trägt die Schrift den
Kopf („Sopharmis / MEDICAL SOLUTIONS").

**Schriften im Aushang:** Überschriften in Sansation (der Schriftzug der Firma
nach außen, wie im Businessplan), Fließtext in Archivo wie in SoCoS. Die TTF
liegen in `socos/schriften/` — Archivo dort ein zweites Mal, weil reportlab
die variablen woff2 aus `statisch/schriften/` nicht liest; die beiden Schnitte
sind daraus mit fontTools auf 400 und 600 festgelegt. Aufbau nach dem Entwurf
vom 2026-09-26: Überschrift links, Punkte rechts, Haarlinien dazwischen; der
erste Abschnitt wird gezählt, der zweite hat volle Kupfer-, alle weiteren
leere Quadrate.

**Archiv: `archiviert_am`, ein Datum** (Migration 0049, 2026-10-12), wie
`abgeschlossen_am` in Thoughts — kein Status-Feld, kein eigener Ort.
Archivierte Themen stehen nicht in der Liste und nicht in der Zählung der
Übersicht; der Umschalter „Archiv" ist Zustand der Seite, kein Weg. Archivieren
ist jetzt der mildere Weg im Löschdialog (vorher „Zu den Ideen legen").

**„Alle PDFs" ist ein ZIP** (`GET /api/praktikumsthemen/pdfs/?art=…`), kein
zusammengeheftetes PDF: Jede Datei bleibt die, die der einzelne Knopf liefert.
Mit geht jedes nicht archivierte Thema mit Ausschreibung; gleiche Titel
bekommen `_2`, sonst überschriebe die zweite Datei die erste im ZIP still.

**Offen:** In Österreich muss eine Stellenausschreibung das Mindestentgelt
nennen (§ 9 GlBG), sofern das Praktikum ein Arbeitsverhältnis ist. Der
Auftrag verbietet dem LLM, eine Vergütung zu erfinden — steht sie nicht als
Punkt im Thema, fehlt sie auf dem Aushang.

---

## 2026-09-23 — Sicherheitsprüfung

Code von Hand durchgesehen, dazu `check --deploy`, `pip-audit`, `bandit` und
`npm audit`. Behoben, jeweils mit Test in `socos/tests/test_sicherheit.py`:

- **Abhängigkeiten:** Django 5.2.7 → 5.2.17, DRF → 3.17.2, pytest → 9.0.3.
  61 bekannte Lücken, danach keine. `npm audit --omit=dev` ist sauber; die
  Meldung zu `vitest` betrifft nur den Testläufer, die Behebung wäre der
  Sprung auf vitest 4 und steht noch aus.
- **Das Änderungsprotokoll zeigte fremde Stammdaten.** Es hält alt → neu je
  Feld fest und ist für alle lesbar — Adresse und Geburtsdatum, die der
  Nutzer-Serializer verbirgt, standen dort im Klartext. Jetzt filtert der
  `ProtokollSerializer` mit **derselben** Liste (`NutzerSerializer.STAMMDATEN`).
  Wer dem Nutzer ein neues privates Feld gibt, trägt es dort ein.
- **Ein Bearbeiter konnte per `POST /api/nutzer/` Konten anlegen.** Die
  gewöhnliche Regel sagt „POST = bearbeiten"; Konten sind aber
  Nutzerverwaltung. `perform_create` prüft jetzt `darf_nutzer_verwalten`.
- **`/healthz/` gab die Treibermeldung nach außen** (Rechner, Adresse,
  Datenbanknutzer). Der Grund steht jetzt nur noch im Server-Protokoll.
- **Content-Disposition im Zeitnachweis** über `content_disposition_header`,
  weil der Dateiname den Personennamen enthält.
- **Content-Security-Policy** (`socos/sicherheitskoepfe.py`): `script-src
  'self'` ohne `unsafe-inline`. Dafür ist das Skript der Anmeldeseite nach
  `statisch/anmelden.js` gewandert. **Kein eingebettetes Skript mehr, nirgends**
  — ein Test sieht in `anmelden.html` nach. Geprüft: Anmeldung, Anwendung,
  Admin, API-Ansicht ohne Verstoß.

Danach, auf Wunsch:

- **Sitzung hält fünf Tage** (`SESSION_COOKIE_AGE`), nicht Djangos zwei Wochen.
- **vitest 4** — damit ist auch `npm audit` ohne Meldung.
- **Anfragen höchstens 13 MB** (`request_body` im Caddyfile), Anhänge
  höchstens 12 MB (`ANHANG_HOECHSTENS`). Die Caddy-Grenze liegt knapp darüber,
  damit man bei einer zu großen Datei Djangos Satz sieht und nicht die nackte
  413. **Ausgenommen ist nur `/api/sicherung/einspielen/`** — ausdrücklich
  ohne Grenze: Das Archiv wächst mit allen Anhängen, und eine Grenze dort
  fiele erst auf, wenn man die Sicherung braucht. `deploy.sh` fasst Caddy
  **nicht** an. Und ein `caddy reload` genügt nicht: Das Caddyfile ist als
  Einzeldatei eingehängt, und nach `git pull` sieht der Container weiter die
  alte. Container neu anlegen, siehe betrieb/LIESMICH.md. Am Server geprüft:
  14 MB → 413 von Caddy, 5 MB gehen durch.

---

## 2026-09-23 — Anhänge am Meeting, und ein neuer Auftrag an das LLM (Migration 0026)

### `Meetinganhang`: die Datei unter `MEDIA_ROOT`, der Mailtext daneben

Eine Datei je Zeile, `upload_to="meetings/%Y/%m/"` — **unter `MEDIA_ROOT`**, damit
sie mit dem Medienordner in die Sicherung wandert. Das Modell steht in
`MODELLE_IM_ARCHIV` und vor `Meeting` in der Löschreihenfolge; ein Test schickt
Eintrag und Datei durch Ausfuhr und Einfuhr.

**Ausgeliefert wird nur über `GET /api/meetinganhaenge/<id>/datei/`**, hinter der
Anmeldung und immer als Download. `/medien/` bedient am Server niemand, und das
bleibt so: In der ersten Mail, die hier hing (Steuerberater), steckten
Ausweiskopien. Als Download, nie im Browser geöffnet, weil eine .eml oder ein
HTML-Anhang unter unserem Ursprung mit der Sitzung dessen liefe, der klickt.

**Eine .eml wird beim Hochladen gelesen** (`socos/services/mailtext.py`): Kopf,
Inhalt (Klartext, sonst HTML ohne Auszeichnung), die *Namen* ihrer Anhänge —
deren Inhalt nie. Das Ergebnis steht in `Meetinganhang.text`. Einmal beim
Hochladen und nicht beim Anzeigen, weil der Text in die Suche und den Auftrag
geht, und beides läuft über die Liste aller Meetings. Kein PDF-Text: Das bräuchte
eine Bibliothek je Format, und vermisst hat es noch niemand.

**Anhänge einer Mail fallen auf Wunsch am Server weg** (`anhaenge=ohne` beim
Hochladen, `mailtext.ohne_anhaenge`). Gefragt wird in der Oberfläche, und nur
wenn die Mail welche hat — erkannt grob an `filename=` im Rohtext
(`mailHatAnhaenge`); die Probe schlägt eher zu oft an als zu selten, und ohne
Frage geht die Mail unverändert hoch. Weggelassen wird **vor** dem Ablegen, nicht
danach: Die Mail an den Steuerberater trug Ausweiskopien, und die sollen gar nicht
erst auf die Platte. Was wegfiel, steht im Text („Anhänge (nicht mit abgelegt)"),
sonst liest sich „siehe Anhang" wie ein Versehen. Mit dem Logo der Signatur schrumpfte
die Mail von 16 MB auf 46 KB.

Eine Mail öffnet ein Fenster (Kopf, Text, Herunterladen), jede andere Datei lädt
direkt herunter.

Kein PATCH: Eine Datei ersetzt man durch eine neue. `Meeting.delete()` nimmt die
Anhänge weich mit; die Dateien bleiben auf der Platte.

`hole()` setzt bei `FormData` keinen JSON-Typ mehr — der Browser setzt ihn samt
Grenze selbst.

### Der Auftrag an das LLM, zweite Fassung

Die erste Fassung taugte für Stichworte und scheiterte an einem Transkript:

- „Nichts weglassen, auch den halben Satz" ergab Protokolle voller Begrüßung.
  Jetzt: **inhaltlich** vollständig — jede Zahl, Frist, Zusage —, Füllwerk darf
  weg.
- Feste Abschnitte (Besprochen / Entscheidungen / …) zerrissen jedes Thema.
  Jetzt: **Kurzfassung, ein Abschnitt je Thema** (Entschiedenes darin mit
  „Entschieden:"), Offene Fragen, **Aufgaben als „Wer: Was — bis wann"**.
- Hörfehler wurden übernommen („Sofarmis"). Jetzt stehen im Rahmen unsere Firma
  (`UNSERE_FIRMA`), die Rolle und das Haus jeder Person, und eine Regel, Namen
  danach zu schreiben — Unsicheres als „unklar:".
- Tabellen und Fettdruck kamen als Zeichensalat an, weil Abschnitte reiner Text
  sind. Jetzt ausdrücklich verboten.

**Mailtexte gehen als UNTERLAGE mit**, getrennt und mit derselben Regel wie die
Vorbereitung: Hintergrund, nie Gesprächsinhalt; bei Widerspruch gilt das
Gespräch, und der Widerspruch steht dabei. „Nicht zur Sprache gekommen" erfasst
jetzt auch, was in einer Mail erbeten wurde und im Termin nicht vorkam — genau
dafür hängt die Mail am Meeting.

---

## 2026-09-25 — Vision Statement, der dritte Workshop (Migration 0027, 0028)

*Entfernt am 2026-10-09 mit der ganzen SPG Academy.*

**Ein Satz: „Our Vision is …"**, darin drei Kernstellen fett. **Derselbe
Mechanismus wie Canvas und Plan**: `Visionsteil` als weiterer Wert für
`Canvaspunkt.feld`, höchstens **ein** Punkt (geprüft in `feld`). Ein Textfeld am
Vorhaben wäre kürzer gewesen, hätte aber einen zweiten Weg zum Schreiben,
Zählen und Anzeigen gebraucht.

**Fett markiert man im Text selbst, mit `**…**`** (`fettStellen` in
`basis/module.ts`). Welche Stellen es sind, entscheidet, wer den Satz schreibt;
drei feste Felder für drei Wörter hätten jede Umformulierung zu einer Frage an
die Datenstruktur gemacht. Ein `**` ohne Gegenstück bleibt als Zeichen stehen.

**Der Titel ist das feste Stück Satz davor**, nicht ein Name für das Feld.
Bearbeitet wird an Ort und Stelle, nicht im Feldfenster.

**Einen Tag lang** hatte der Satz zwei weitere Lücken („hereby we want to help …
by building …", `wem`/`womit`, Migration 0027). Migration 0028 nimmt sie heraus
und löscht, was darin stand, **weich** — ein aktiver Punkt in einem Feld, das es
nicht mehr gibt, wäre nirgends mehr zu sehen, zählte aber bei „zuletzt" mit.

Migration 0027 trägt die Vision vom 2026-09-25 ein, nur in eine leere Lücke.

Am Handy passen drei Workshops nicht mehr in eine Zeile des Umschalters. Er
steht dort als drei gleiche Spalten mit umbrechendem Titel, sonst schnitte
`overflow: hidden` den dritten still ab.

---

## 2026-09-22 — Business Plan Lite als Überblick, Aufgaben mit Frist (Migration 0025)

*Der Business Plan Lite ist am 2026-10-09 mit der SPG Academy entfernt.
`Aufgabe.frist` gilt weiter.*

### Der Plan wird nicht in SoCoS geschrieben

Geschrieben wird er im Dokument, das bei der SPG Academy abgegeben wird. Ein
zweiter Ort für denselben Text liefe ihm hinterher, und beim Abgeben gälte doch
nur das Dokument. SoCoS zeigt je Abschnitt die Leitfragen („was hinein muss") und
einen Stand. Das Feldfenster und das PDF des Plans sind weg; `feld` nimmt nur
noch Canvas-Felder an. Punkte, die schon in einem Abschnitt standen, bleiben
sichtbar (unter den Fragen), statt still zu verschwinden.

### Der Stand ist ein JSON-Feld am Vorhaben (`Vorhaben.planstand`)

`{"markt": "entwurf", …}`, was fehlt, ist offen. Kein eigenes Modell: acht
Wörter, für die sonst Sicherung, Löschweitergabe und Abgleich nachgezogen werden
müssten. Mit dem Vorhaben wandert es ins Archiv, und das Protokoll zeigt alt → neu
wie bei jedem Feld. Gesetzt wird es über `POST /vorhaben/<id>/stand/` — **ein**
Abschnitt je Aufruf unter `select_for_update`. Ein PATCH mit dem ganzen
Wörterbuch hieße: Zwei drehen gleichzeitig verschiedene Abschnitte weiter, und der
Zweite überschreibt den Ersten.

### Die Abgaben stehen zweimal da, und das ist Absicht

Als Fahrplan in `basis/module.ts` (`PLANVERSIONEN`: 12.10., 27.10., 19.11.2026) —
dort zeigt die Plan-Seite, welche die nächste ist. Und als drei Aufgaben mit Frist
unter „Allgemein" auf der Tafel (angelegt von Migration 0025), wo sie abgehakt
werden. Die Plan-Seite liest die Aufgaben nicht: Eine Verbindung über den Text
einer Aufgabe bräche beim ersten Umformulieren. **Verschiebt die Academy eine
Abgabe, wird sie an beiden Stellen geändert** — in `module.ts` und an der Aufgabe.
Die Frist setzt man im Fenster, das ein Tipp auf die Aufgabe öffnet.

### `Aufgabe.frist` — die Tafel bekommt doch ein Datum

Bisher bewusst nicht (siehe 2026-09-14). Mit den Abgaben kam der erste Termin,
den ein Dritter setzt; ohne Datum stünde „Version 1 abgeben" neben „Version 2
abgeben", und keiner sähe, welche drängt. Die Frist ist freiwillig.

**Anlegen bleibt eine Zeile und Enter.** Text und Frist ändert man in einem
kleinen Fenster, das ein Tipp auf die Aufgabe öffnet — es ersetzt das Ändern an
Ort und Stelle (`Feldtext`) auf der Tafel. Ein Datumsfeld in jeder Zeile oder
in der Neuzeile stünde jedem im Weg, der keine Frist braucht, und das sind die
meisten. Auf der Ideenliste hat das Fenster kein Fristfeld: Eine Idee, die bis
zu einem Tag entschieden sein muss, ist schon eine Aufgabe.

Die Stichworte je Abschnitt des Plans und der Seitenumfang (`UMFANG`) sind aus
der Vorlage der SPG („Business Plan Lite — Structure example & guidelines")
zusammengefasst und stehen in `LEITFRAGEN` wie beim Canvas.

Sortiert wird: Priorität, dann Frist (frühere zuerst, ohne Frist hinten), dann
das Neueste. Die Frist schlägt die Priorität nicht — die setzt man von Hand.
Tage werden über UTC-Mitternacht gezählt: Am 25. Oktober hat der Tag 25 Stunden,
und zwei Ortsmitternächte ergäben dort 1,04 Tage.

## 2026-09-21 — Module und die SPG Academy (`Vorhaben`, `Canvaspunkt`, Migration 0021)

*Die SPG Academy ist am 2026-10-09 entfernt. Was über „Module" unter Intern
steht, gilt weiter.*

### „Module" steht unter Intern und klappt nur auf, wenn man drin ist

Zusätzliche Werkzeuge, die mit Projekt und Zeit nichts zu tun haben, stehen unter
**Intern · Module** und nicht in einer eigenen Gruppe der Leiste: Sie werden selten
gebraucht, und eine vierte Gruppe hätte jeden Tag zwei Zeilen gekostet. Der Zweig
ist **genau dann offen, wenn man in einem Modul ist** — kein gemerkter Zustand. Ein
Klick auf „Module" führt zur Übersicht (`/module`) und klappt damit auf.

Die Module stehen in **einer** Liste (`frontend/src/basis/module.ts`), aus der die
Leiste und die Übersichtskacheln leben. Neue Module entstehen im Code, nicht in der
Oberfläche — die Übersicht verweist dafür auf „Wünsche & Fehler".

### Es gibt genau ein Vorhaben, und es hängt an keinem Projekt

**Nachtrag, am selben Tag:** In der SPG Academy gibt es nur „Sopharmis
Arzneimittelspender". Die Migration 0022 legt es an, falls keines da ist; die
Oberfläche wählt nichts aus, sie zeigt es — samt Leinwand mit allen Fragen, auch
wenn noch kein Punkt eingetragen ist. Anlegen, Umbenennen und Entfernen gibt es in
der Oberfläche nicht mehr. Der erste Wurf hatte eine Auswahl, und ohne Vorhaben
stand statt der Leinwand nur „Noch kein Vorhaben" da — genau das, woran man sieht,
worum es geht, war damit versteckt. Das Modell `Vorhaben` bleibt getrennt von den
Punkten: Ein zweites wäre eine Auswahl in der Oberfläche, kein Umbau der Daten.

Im Workshop wird oft über etwas nachgedacht, das noch kein Projekt ist. Ein Verweis
auf ein Projekt zwänge dazu, zuerst eines anzulegen, und die Projektliste füllte
sich mit Einträgen, auf die nie jemand bucht. Das Vorhaben ist vom Workshop
getrennt: Kommt ein zweiter (Pitch, Finanzplan), hängt er am selben Vorhaben.

### Punkte je Feld, nicht ein Text je Feld — und abgeglichen, nicht ersetzt

`POST /api/vorhaben/<id>/feld/` nimmt die ganze Liste eines Feldes. Punkte mit
`id` werden geändert, ohne `id` angelegt, fehlende weich entfernt. Ersetzen wäre
kürzer, schriebe aber bei jedem Speichern jeden Punkt einmal als entfernt und einmal
als neu ins Änderungsprotokoll — auch die unveränderten. Eine `id` aus einem anderen
Feld wird nicht übernommen, sondern legt einen neuen Punkt an.

**Ein Bearbeiter darf dabei Punkte streichen**, obwohl Löschen sonst dem Admin
vorbehalten ist: Das ist Arbeit am Text des Feldes, wie ein ersetzter
Protokollabschnitt eines Meetings. Ein ganzes Vorhaben entfernt nur der Admin.

### Die Felder und Leitfragen stehen am Server

`Canvasfeld` (Reihenfolge = Nummerierung der SPG Academy) und `LEITFRAGEN` stehen in
`socos/models.py`; die Oberfläche holt beides über `/api/vorhaben/felder/`, das PDF
liest es direkt. Wo welches Feld auf der Leinwand steht, sagt nur
`bausteine.css` (über `data-feld`) — und im PDF `ANORDNUNG` in
`socos/services/leinwand.py`. **Die Namen bleiben englisch**, wie im
Workshop-Material. „Key Metrics" hat im Workshop keine Frage; die eine ist ergänzt.

Daneben steht `AUFGABEN`: was im Feld verlangt ist, aus den Vorbereitungsvideos
mitgeschrieben (erst für die Felder 1–6). Die Leitfragen sagen, *worüber* man
nachdenkt, die Aufgabe, *wie* das Ergebnis aussehen soll. Sie steht nur im
Feldfenster, nicht auf der Leinwand — dort bleibt Platz für die Ergebnisse.

### Business Plan Lite: derselbe Mechanismus, ein zweiter Satz Felder

Der zweite Workshop hat acht Abschnitte (`Planabschnitt`) statt neun Felder. Er
lebt im **selben** Modell: `Canvaspunkt.feld` nimmt die Werte beider Workshops, und
`WORKSHOPS` ordnet sie zu. Ein eigenes Modell hieße ein zweites Mal Sicherung,
Protokoll, Abgleich und Fenster für dieselbe Sache — Felder mit Punkten an einem
Vorhaben. Der Name `Canvaspunkt` stammt vom ersten Workshop und ist geblieben.

Die Leitfragen zum Plan sind aus der Kursbeschreibung abgeleitet, nicht aus den
Videos; die Aufgaben daraus kommen nach, wie beim Canvas. „Tips & Tricks" ist kein
Kapitel eines Plans, sondern die letzte Lektion — steht aber als Abschnitt da, damit
das Mitgeschriebene einen Ort hat.

`ausgefuellt()` bekommt die Felder des Workshops mit: An einem Vorhaben hängen die
Punkte aller Workshops, und ohne das zählte das Canvas die Abschnitte des Plans mit.

Das PDF des Plans fließt (platypus), das des Canvas bleibt eine feste Seite.
**Überholt am 2026-09-22:** Der Plan wird nicht mehr in SoCoS geschrieben, das
PDF des Plans ist weg (siehe oben).

### Personas (`Persona`, Migration 0024) — ein eigenes Modell

Steckbriefe zu Customer Segments: Name, Rolle (Nutzer · Kunde · beides — die
Aufgabe verlangt die Unterscheidung), Alter, Geschlecht, Wohnort, Beruf, Haushalt,
Einkommen, Bedürfnisse, Probleme. **Ein eigenes Modell und kein Punkt**, weil ein
Steckbrief Felder hat, nach denen man ihn liest; ein Freitext hätte bei jeder Persona
eine andere Reihenfolge. Das Einkommen ist `Decimal` (netto im Monat) wie jedes Geld.

Die Personas sind **erfunden** und fallen deshalb nicht unter „Personendaten aus
`daten/`". Gespeichert werden sie für sich im Steckbrief, nicht mit dem Speichern der
Punkte; entfernen darf sie nur der Admin — die gewöhnliche Regel.

Im PDF steht im Feld je Persona eine Zeile, der ganze Steckbrief folgt auf eigenen
Seiten (so vielen, wie es braucht — `addFromList` verwirft sonst still den Rest).

### Die Mittellinie ist ein Hintergrund, kein Pseudoelement

Die Linie Product | Market läuft durch die Mitte des Nutzenversprechens, hinter dem
Text. Der erste Versuch war ein `::before` mit `z-index: -1` in einem isolierten
Feld; das hing am Stapelkontext. Jetzt ist sie ein Hintergrundbild des Feldes
(ein Pixel breit, senkrecht wiederholt), und Überschrift und Listen decken sie mit
dem Grund ab — den eigenen Hintergrund malt der Browser immer unter die Inhalte.

### Das PDF zeichnet von Hand

Eine reportlab-Tabelle mit verbundenen Zellen rechnet die Höhe nach der ersten
Zeile; ein volles Feld schöbe die Leinwand über den Seitenrand. Gezeichnet wird
deshalb auf die Seite, und was nicht passt, wird bis 6,5 pt kleiner gesetzt. Reicht
auch das nicht, nennt das Feld die fehlenden Punkte, statt still abzuschneiden.

### Kleinigkeiten

- „zuletzt" am Vorhaben ist gerechnet (jüngstes `geaendert_am` von Vorhaben und
  Punkten, auch gestrichenen), nicht gespeichert.
- Das Feldfenster speichert beim Weiterblättern mit, was offen ist. Beim Tippen
  speichert es nicht — jede Pause stünde sonst im Änderungsprotokoll.
- `--text-sehr-leise` kommt auf der Leinwand nicht vor: auf `--akzent-hell` hielte
  es nur 4,41:1. Geprüft in `test_kontrast.py`.

---

## 2026-09-18 — Die Stufenleiste ist weg; der Fortschritt ist gebucht gegen Pensum

### Was raus ist

`Arbeitspaket.stufen` und `.stufenstand` (Migration `0019`), die drei Vorlagen
`STUFENVORLAGEN`, `stufenvorlage()`, die Aktionen `POST /pakete/<id>/stufe/` und
`/vorlage/`, die Stufenprüfung im Serializer, die Stufenbearbeitung im Frontend.
Der Abschnitt „Stufen" weiter unten (vom 2026-09-08) beschreibt den alten Stand
und bleibt als Begründung stehen, warum die Leiste am Paket hing — gilt nicht mehr.

**Warum:** „Konzept 1 Mon. · Umsetzung 3 Mon. · Test 2 Mon. · Abschluss" hat für
kein Paket je gestimmt. Der Stand war ein Klick, die Monate eine Vorlage; die
Prozentzahl, die daraus kam, sah wie eine Messung aus und war eine Schätzung.
Seit `0018` gibt es das Pensum je Person, und zwischen gebuchter Zeit und Pensum
liegt die einzige Zahl, die jemand nachrechnen kann.

### Wie der Fortschritt jetzt rechnet

`auswertung.fortschritt(gebuchte_sekunden, pensum_stunden)`, Prozent, kaufmännisch
gerundet. Drei Entscheidungen:

- **`None` statt 0 ohne Pensum.** 0 % hieße „nichts geschafft" — an einem
  Förderantrag oder einem Ziel gibt es keine Zahl, gegen die man rechnen könnte.
  Die Oberfläche zeigt dort keinen Balken, nur die gebuchte Zeit (und die nur,
  wenn es eine gibt).
- **Über 100 % bleibt über 100 %.** Der Balken läuft voll und wechselt auf
  `--warnung`. Ein überzogenes Paket soll auffallen, nicht aussehen wie ein
  fertiges.
- **Je Person, nicht nur je Paket.** `PensumSerializer.gebuchte_sekunden` kommt aus
  `sekunden_je_paket_und_person()`. Die Summe oben beantwortet nicht, wie viel
  *ich* noch offen habe, wenn der eine 270 Stunden trägt und der andere 140.

Die Summen (`sekunden_je_projekt`, `_je_paket`, `_je_paket_und_person`) werden
**einmal je Antwort** gerechnet und über den Serializer-Kontext gereicht
(`_mit_buchungssummen` in `api.py`) — für Projekt-, Phasen-, Paket- und
Pensum-ViewSet. Ohne Kontext steht 0 da; ein Test prüft den Projektbaum, nicht
nur das einzelne Paket, weil die Projektseite den Baum liest.

### Overhead quer über den Projekten

`ProjektSerializer.ist_auffang` (abgeleitet aus dem Merkmal am Paket, nicht aus
dem Titel — der wird umbenannt). Die Projektseite stellt das Projekt mit dem
Auffangpaket **vor** die anderen, in voller Breite — als Kopf mit **einem**
Knopf (`OverheadKarte`), nicht als Baum: Phase und Paket gibt es nur, weil jede
Buchung eines braucht; niemand gliedert Overhead. In den Auswahllisten bleibt es hinten (`reihenfolge` 900). Der Untertitel sagt jetzt,
was hineinfällt (`AUFFANG_UNTERTITEL`: Networking, Meetings, Gespräche) — damit
niemand ein eigenes Paket „Networking" daneben anlegt.

### Phasen haben einen Stand: offen · läuft · abgeschlossen

`Projektphase.stand` (Migration `0020`) ersetzt das Ja/Nein `abgeschlossen` aus
`0018`. Ein Ja/Nein konnte nicht sagen, ob eine Phase erst ansteht oder gerade
läuft — und genau das entscheidet, was auf der Projektseite aufgeklappt ist.
`abgeschlossen` bleibt als **Property** am Modell, damit `grund_gegen_buchung`
und die Tests weiter dieselbe Frage stellen. Die Migration übernimmt: abgeschlossen
bleibt, eine Phase mit Paketen wird „läuft", eine leere „offen" — eine Annahme,
aber die, die dem bisherigen Bild entspricht.

In `daten/sopharmis-daten.json` heißt das Feld `stand`; ein altes
`abgeschlossen: true` weist `daten_einspielen` laut ab (wie „bereiche"), weil
eine still übergangene Sperre eine Phase wieder Zeit annehmen ließe.

**Aufgeklappt ist, was läuft** — Phasen mit `stand == laeuft`, Pakete mit gebuchter
Zeit oder Status „läuft". Der Zustand lebt nur in der Komponente (kein Feld, kein
`localStorage`): Beim nächsten Öffnen gilt wieder die Regel.

---

## 2026-09-15 — Zeit nachtragen: der 400er, die Felder, mehrere Personen

### Der Fehler: `person` war ein Pflichtfeld

Jedes Nachtragen endete mit **400 „Dieses Feld ist zwingend erforderlich"** — über
einem Feld, das das Formular gar nicht kennt. `ZeitbuchungSerializer` ist ein
`ModelSerializer`; `Zeitbuchung.person` ist ein FK ohne `null`, also war das Feld
verpflichtend. `perform_create` hätte die Person aus der Sitzung gesetzt
(`validated_data.get("person") or request.user`) — nur kam es nie so weit, weil die
Prüfung davor abbrach.

Jetzt steht `person` ausdrücklich als `PrimaryKeyRelatedField(required=False)` im
Serializer. **Kein `read_only`**: Wer fremde Zeiten ändern darf, soll auch für
andere nachtragen können, und die Prüfung dafür steht schon in `_pruefe_fremde`.

Gefehlt hat der Test: Getestet waren `clock_in`, `clock_out`, `entwurf_bestaetigen`
und PATCH — der gewöhnliche POST auf `/api/zeiten/` nicht. `TestNachtragen` in
`test_api.py` deckt ihn jetzt ab, in beiden Richtungen (mit und ohne Person).

### Mehrere Personen, eine Spanne — im Frontend, nicht am Server

An einem Meeting sitzen zwei oder drei. Das Formular schickt deshalb **eine Anfrage
je angehakter Person**, nacheinander.

Kein Sammelaufruf am Server: Paket und Spanne sind für alle dieselben, was
schiefgehen kann (Paket weg, Spanne verdreht, Recht fehlt) trifft also entweder
alle oder keinen. Ein zweiter Weg, auf dem Buchungen entstehen, wäre ein zweiter
Weg, den man beim nächsten Feld vergisst.

**Überschneidungen sind erlaubt und bleiben es.** Die einzige Bedingung in der
Datenbank ist „höchstens eine **laufende** Buchung je Person"; zwei abgeschlossene
Buchungen zur selben Zeit sind fachlich in Ordnung (zwei Projekte in einem Termin)
und werden nicht abgewiesen.

### Tag + zwei Uhrzeiten statt zweimal `datetime-local`

Zwei `datetime-local` heißt: der Tag steht zweimal da und beide müssen stimmen. Wer
nur im ersten Feld das Datum ändert, bucht eine Spanne über Wochen — und sieht es
nicht. Jetzt: ein `date`, zwei `time`, die Dauer als Satz darunter, dazu Knöpfe für
15 min bis 8 h, die das Ende vom Beginn aus setzen.

**Ein Ende, das nicht nach dem Beginn liegt, gilt als Folgetag** (`spanne()` in
`basis/zeit.ts`, getestet). Ohne diese Regel ließe sich 22:00–01:00 gar nicht
eintragen. Damit es nicht still geschieht, nennt der Satz unter den Feldern den Tag
des Endes.

Dieselben Felder nimmt „Buchung ändern"; die laufende Buchung darf „bis" leer
lassen. Die Entwurfszeile fragt nur noch die **Uhrzeit** — der Tag ist der des
Beginns und kann nichts anderes sein.

### `bausteine/Paketwahl.tsx` — ein Feld mit Suche statt `<select>`

Zugeklappt zeigte das Auswahlmenü eine Zeile, und die hieß oft „Allgemein"; zu
welchem Projekt das gehört, stand im Gruppenkopf, den man zugeklappt nicht sieht.
Aufgeklappt war es der ganze Projektbaum ohne Suche, am Handy ein Rad des
Betriebssystems.

Die Wahl steht jetzt an **einer** Stelle und wird an drei Plätzen benutzt
(nachtragen, ändern, Clock-out). Gesucht wird wortweise über Projekt **und** Paket
(`paketeSuchen` in `basis/start.ts`, getestet); die zuletzt bebuchten Pakete stehen
oben und liefern auch die Vorauswahl beim Nachtragen.

### Kleinigkeiten

- `.paketwahl` hat **kein** `flex-basis`: In der Spalte `.feldblock` wäre das eine
  Höhe, und die Wahl stünde mit 240 px Luft unter ihrer Beschriftung. Genau so ist
  es beim ersten Versuch auch ausgesehen.
- Die Liste liegt auf `z-index: 86`, ihr Klickfänger auf 85 — über dem Dialog (80),
  sonst ginge sie in „Buchung ändern" nicht mehr zu.

---

## 2026-09-15 — Die Ideenliste (`Aufgabe.ist_idee`, Migration 0016)

### Kein eigenes Modell `Idee`

Der naheliegende Weg wäre eine zweite Tabelle gewesen — **genau den nicht.** Eine
Idee ist dasselbe wie eine Aufgabe, solange niemand entschieden hat, dass sie
getan wird: eine Zeile Text, eine Einschätzung, ein Haken. Der Unterschied ist
ein Zustand, kein Ding.

Was ein Kennzeichen an derselben Tabelle mitbringt:

- **„Das machen wir" ist ein PATCH.** Mit zwei Tabellen wäre es Löschen plus
  Anlegen — und damit eine neue Kennung, ein abgetippter Text und ein
  Änderungsprotokoll, das an der Stelle abreißt, an der die interessante Frage
  steht: *wer hat das entschieden.*
- **Sicherung, Protokoll und Berechtigung gelten ohne Zutun weiter.** Ein neues
  Modell müsste in `sicherung.py` (zwei Listen), in der Löschreihenfolge und in
  einem eigenen ViewSet nachgetragen werden. Drei Stellen, an denen ein
  Vergessen erst beim Wiederherstellen auffällt.

Der Preis: `erledigt` heißt auf der Ideenliste „vom Tisch" statt „erledigt". Das
ist dieselbe Aussage — *nicht mehr offen* —, nur in einem anderen Zusammenhang
gelesen; die Beschriftung sagt es, das Feld muss es nicht.

### Eine Unterseite, keine vierte Spalte

Eine Spalte „Ideen" neben den Personen stünde jeden Tag im Blick und wüchse mit
der Zeit länger als alle anderen zusammen. Dann sieht man die Tafel nicht mehr —
und die Tafel ist das, was *jetzt* zu tun ist. Deshalb `/aufgaben/ideen` und auf
der Tafel nur ein Knopf mit der Zahl der offenen Ideen.

Die Liste hat **keine Spalten je Person**: Wer eine Idee macht, ist ja gerade
die Frage, die noch offen ist. „Auf die Tafel" landet darum immer in
„Allgemein". Eine Personenauswahl an dieser Stelle wäre der einzige Ort in der
Anwendung, an dem eine Aufgabe doch die Spalte wechselt — und damit die Ausnahme
von der Regel, die die Tafel klein hält.

### Kein `?idee=` an der API

Tafel und Ideenliste kommen aus **einer** Antwort (`/api/aufgaben/`) und werden
in `basis/aufgaben.ts` getrennt — dort steht ohnehin die Sortierung. Ein Filter
am Server hätte keinen Aufrufer. Der Filter sitzt in `spalten()` selbst und
nicht beim Aufrufer: Eine durchgerutschte Idee sähe auf der Tafel aus wie jede
andere Zeile, und niemand fände den Grund (`aufgaben.test.ts` prüft beide
Richtungen).

---

## 2026-09-15 — Meetings (`Meeting`, `Meetingabschnitt`, Migration 0015)

### Ein Meeting hängt an nichts

Personen (`kontakte`) und Häuser (`organisationen`) sind **zwei Mengen, beide
optional** — kein Besitzer, kein Pflichtfeld. So entsteht ein Meeting im Alltag:
Zuerst steht der Termin, dann erst, wer kommt. Ein Pflichtfeld hätte dazu
geführt, dass man beim Anlegen irgendetwas einträgt, und das stünde danach
falsch im Verlauf.

**Nachgetragen gehören sie trotzdem** — nur über sie taucht das Meeting beim
Kontakt auf. Danach fragt die Oberfläche (ein Satz statt eines Gedankenstrichs,
solange nichts eingetragen ist), nicht die Datenbank.

Ein M2M kennt kein `on_delete=PROTECT`. Eine weich gelöschte Person bleibt
deshalb am Meeting stehen — **und das ist richtig so**: Sie war dort. Ein
Protokoll, das seine Teilnehmer im Nachhinein verliert, ist keines mehr.

### Drei Texte, drei Leben

`vorbereitung` (vorher, in Ruhe), `mitschrift` (währenddessen, schnell), die
Abschnitte (danach, gegliedert). Die Mitschrift wird beim Aufbereiten **nicht**
überschrieben: Sie ist die einzige Stelle, an der nachzulesen wäre, ob beim
Glattziehen etwas verrutscht ist. Steht ein Protokoll, rückt es in der Ansicht
nach oben; Vorbereitung und Mitschrift klappen zugeklappt ans Ende, in ihrer
Reihenfolge.

**„Verwerfen" ist kein eigener Endpunkt.** Es ist `POST …/protokoll/` mit einer
leeren Liste — dasselbe Ersetzen wie beim Übernehmen, nur durch nichts. Darf,
wer übernehmen darf (Bearbeiter): Es ist der Rückweg aus dem eigenen Schritt,
kein Löschen im Sinn der Rollen. Die Abschnitte sind danach weich gelöscht.

### `protokoll_ohne` — zwei Felder stehen nicht im Änderungsprotokoll

Vorbereitung und Mitschrift speichern sich beim Tippen selbst. Jede Schreibpause
schriebe sonst einen Protokolleintrag mit dem ganzen alten *und* dem ganzen
neuen Text; nach einer Stunde Mitschreiben ginge darin jeder echte Vorgang
unter. Was am **fertigen** Protokoll geändert wird, steht vollständig drin —
das sind die Abschnitte, und die schreibt niemand im Sekundentakt.

Umgesetzt als Klassenattribut am Modell, nicht als Eintrag in
`FELDER_OHNE_PROTOKOLL`: Ein global gesperrter Feldname träfe still auch das
gleichnamige Feld eines anderen Modells.

### Der Weg über ein LLM führt über die Zwischenablage

**SoCoS ruft kein Sprachmodell auf.** Was in einer Mitschrift steht, geht keinen
Dienst etwas an, den wir nicht selbst gewählt haben — und ein eingebauter Aufruf
wäre ein Schlüssel, eine Abrechnung und eine Abhängigkeit für drei Nutzer. Der
Kopierknopf legt Auftrag und Mitschrift in die Zwischenablage; wohin das
eingefügt wird, entscheidet der Mensch, der es sieht.

Auftrag und Parser stehen **in derselben Datei** (`frontend/src/basis/
meetings.ts`), weil sie dasselbe Format beschreiben. Stünde die eine Hälfte im
Backend, hätte sie beim nächsten Nachbessern ein Format, das die andere nicht
mehr liest — und auffallen würde es an einem Protokoll, das als ein Klumpen
hereinkommt.

Zwei Festlegungen im Auftrag, die nicht kosmetisch sind:

- **Die Vorbereitung geht mit — in einem eigenen Block, mit eigener Regel.**
  (Bis 2026-09-17 ging sie bewusst nicht mit.) Sie ist der Plan, nicht das
  Gespräch; läge sie unmarkiert neben der Mitschrift, machte das Modell aus
  „wollten wir ansprechen" still ein „wurde besprochen". Deshalb steht sie
  getrennt und beschriftet, und die Regel sagt, wofür sie da ist: Namen,
  Abkürzungen, Zusammenhang — und ein letzter Abschnitt „Nicht zur Sprache
  gekommen" für das, was geplant war und nicht vorkam. Das ist der Grund, sie
  mitzuschicken: Daran misst sich die Vorbereitung hinterher.
- **Was vor der ersten Überschrift steht, wird ein Abschnitt ohne Titel.** Ein
  Modell, das sich nicht an das Format hält, darf keinen Text kosten; sonst
  verschwände er genau dann, wenn man hinsehen müsste.

Ein zweiter Durchlauf **ersetzt** das Protokoll (mit Nachfrage), statt anzuhängen:
Wer noch einmal aufbereiten lässt, will das Ergebnis, nicht beides untereinander.

### `Meeting.delete()` nimmt die Abschnitte mit

Weiches Löschen ist ein UPDATE — `on_delete=CASCADE` löst dabei nie aus. Ohne
die eigene `delete()` bliebe das Protokoll als Satz Abschnitte zurück, die auf
nichts Sichtbares mehr zeigen. Erst das Meeting, dann die Abschnitte: Wehrt sich
das Meeting, bleiben sie unangetastet.

Und CASCADE statt des sonst üblichen PROTECT: Ein Abschnitt hat außerhalb seines
Meetings kein Leben. „Erst das Protokoll löschen" wäre die falsche Nachfrage.

### Verschoben wird am Server

`POST /api/meetingabschnitte/<id>/verschieben/`. Ein Tausch zweier
`reihenfolge`-Werte im Frontend bewegte nichts, wenn beide gleich sind — und das
sind sie bei von Hand angefügten Abschnitten. Der Server nummeriert die ganze
Liste in ihrer sichtbaren Ordnung neu durch; danach ist der Tausch immer echt.

### Meetings stehen im Verlauf, gespeichert werden sie nur einmal

`Verlaufszeile` (frontend/src/basis/kontakte.ts) hat ein Feld `quelle` und
kommt aus einem Verlaufseintrag **oder** aus einem Meeting. „Was war mit diesem
Haus zuletzt?" ist eine Frage mit einer Antwort; zwei Listen untereinander
hießen, sie beim Lesen im Kopf zusammenzuführen. Das Meeting selbst steht nur
auf seiner Seite — die Zeile im Verlauf ist ein Verweis mit einem Pfeil, kein
zweiter Datensatz.

Die Verlaufsart „Meeting" bleibt daneben bestehen: Für ein Telefonat von drei
Sätzen ist eine eigene Seite zu viel.

`letzter_kontakt` am Kontakt zählt Meetings mit — sonst stünde eine Person als
„seit Monaten nichts" da, mit der man vorige Woche eine Stunde geredet hat.

### Das Feld, das sich selbst speichert (`basis/entwurf.ts`)

Gespeichert wird nach 1,5 s Schreibpause, beim Verlassen des Feldes, beim
Wechsel in den Hintergrund (`visibilitychange` — am Handy jeder App-Wechsel),
bei `pagehide` und beim Abbauen des Feldes. Solange etwas offen ist, hält
`beforeunload` den Browser an; das ist die einzige Stelle, an der wirklich etwas
verlorengehen könnte.

**Der Server ist der Zwischenspeicher, nicht `localStorage`:** Ein Entwurf im
Browser liegt auf genau einem Gerät. Wer am Laptop mitschreibt und am Handy
nachsieht, fände dort nichts — und merkte es, wenn er es braucht.

**Die Falle:** Nach dem Speichern lädt die Liste neu und schickt denselben Wert
zurück herein. Ein Übernehmen ohne Prüfung nähme jemandem den Satz unter den
Fingern weg. Übernommen wird nur, solange nichts Eigenes offen ist.

Die Meetingseite bekommt `key={meeting.id}`: Ohne den trüge das Feld beim
Wechsel die Mitschrift des vorigen Meetings weiter — und speicherte sie beim
nächsten Tastendruck am falschen Ort.

### Kleinigkeiten

- `uhrzeit` ist nullbar und `ordering` sortiert sie mit `nulls_last`: „irgendwann
  am Dienstag" stünde sonst über „Dienstag 16:00".
- Der heutige Tag zählt zu „Kommend", bis er vorbei ist. Ein Meeting um 16:00
  gehört am Morgen nicht unter „Gewesen".
- **Start liegt auf dem Logo.** Der eigene Menüeintrag kostete eine Zeile in
  einer Leiste, die mit jeder Rubrik länger wird; ein Signet, das zur
  Startseite führt, ist ohnehin das, was jeder zuerst anklickt. Am Handy bleibt
  „Start" in der Fußleiste — dort ist das Logo erst zu sehen, wenn die
  Schublade offen ist.

### Was bewusst nicht gebaut wurde

- **Kein Kalender, keine Erinnerung, keine Einladung.** Ein Meeting ist ein
  Zettel mit einem Datum, kein Termin mit Benachrichtigung (siehe auch Event).
  *Seit 2026-09-29 gibt es ein Kalender-Abo in eine Richtung — siehe oben;
  erinnert wird weiterhin an nichts.*
- **Keine Anhänge.** Käme das, müsste es unter `MEDIA_ROOT` liegen, sonst
  wandert es nicht in die Sicherung.
- **Keine Aufgaben aus dem Protokoll.** „Nächste Schritte" ist ein Abschnitt,
  keine Verknüpfung auf die Aufgabentafel. Die Verbindung wäre reizvoll und
  wäre der zweite Ort, an dem dieselbe Zusage steht.
  *Seit 2026-12-02 darf eine Tafel-Aufgabe von Hand an ein Meeting gehängt
  werden (Bernd: „Aufgaben mit Meeting oder Personen verknüpfen", siehe die
  Aufgabentafel unten). Aus dem Protokoll entsteht weiterhin nichts von selbst.*

---

## 2026-09-14 — Die Aufgabentafel (`Aufgabe`, Migration 0014)

### Warum überhaupt ein eigenes Modell

Gesucht war „eine stumpfe Liste": allgemeine Punkte, dazu je Person eine Spalte,
alle sehen alles. Der naheliegende Weg wäre gewesen, das an die vorhandene
`Unteraufgabe` zu hängen — **genau den nicht:** Die hängt an einem Arbeitspaket
und ist Projektarbeit. Ein „ohne Paket" daneben hieße, dass dieselbe Tabelle zwei
Dinge bedeutet, und jede Projektauswertung müsste ab da beide auseinanderhalten.

### `person = NULL` heißt „Allgemein"

Kein zweites Feld `ist_allgemein` daneben. Zwei Zustände für dieselbe Auskunft
können sich widersprechen, und dann entscheidet die Reihenfolge im Code, welcher
gilt.

`on_delete=SET_NULL` und nicht PROTECT: Nutzer werden nicht gelöscht, sondern
stillgelegt (`is_active`) — der Fall tritt also praktisch nie ein. Tritt er doch
ein (Einspielen einer Sicherung), ist eine Aufgabe ohne Person immer noch eine
lesbare Zeile, während PROTECT das Leeren blockieren würde.

### Drei Prioritätsstufen, kein „offen"

Die Organisation hat vier (`Prioritaet`, mit „noch nicht eingeschätzt"). Die
Aufgabe hat drei, weil die Priorität hier **mit einem Tipp weitergedreht** wird:
Ein Rundlauf über vier Werte ist einer zu viel, um ihn im Vorbeigehen zu treffen.
Wer eine Aufgabe aufschreibt, hat sie außerdem schon eingeschätzt — im Zweifel
als „mittel", und das ist die Vorgabe.

### Sortiert wird im Frontend (`basis/aufgaben.ts`)

In der Datenbank stünden „gering", „hoch", „mittel" alphabetisch — also genau
falsch. Ein `ORDER BY CASE` wäre ein zweiter Ort für den Rang der Stufen; er
liefe beim nächsten Anfassen gegen `PRIORITAETEN` auseinander, und auffallen
würde es niemandem.

Innerhalb einer Stufe steht **das Neueste oben**, nicht das Älteste: Das
Schreibfeld steht oben, und eine gerade eingetippte Zeile, die unten anklebt,
tippt man im Zweifel ein zweites Mal.

### Zugeklappte Spalten stehen im Browser, nicht am Server

`localStorage` unter `socos.aufgaben.zugeklappt`. Es ist keine Auskunft über die
Aufgaben, sondern darüber, wie einer von dreien gerade sitzt. Am Server wäre es
eine Einstellung, die alle drei teilen — und dann klappt einer dem anderen die
Spalte zu. Der Preis: An einem zweiten Gerät steht die Tafel wieder offen. Das
ist der billigere Fehler.

### Was die Tafel bewusst nicht hat

Kein Fälligkeitsdatum (seit 2026-09-22 doch eine freiwillige Frist, siehe dort),
keine Beschreibung, kein Verweis auf ein Arbeitspaket,
kein Verschieben zwischen Spalten, kein Feld „erledigt von". Das Letzte braucht
sie nicht: Das Änderungsprotokoll hängt an jedem Fachmodell und damit auch hier
(`test_aufgaben.py` prüft genau das).

Weiches Löschen gibt es wie überall, aber **keinen Knopf dafür in der Tafel** —
abgehakt wird mit dem Haken, und das genügt für einen Vertipper. Entfernen ist
Adminsache und geht über die API.

### Nachtrag 2026-12-02: Meeting und Kontakte an der Aufgabe (Migration 0072)

Auf Bernds Wunsch „Aufgaben mit Meeting oder Personen verknüpfen" darf eine
Tafel-Aufgabe **von Hand** an höchstens ein Meeting (`meeting`, FK) und an
beliebig viele Kontakte (`kontakte`, M2M) gehängt werden. Automatisch aus dem
Protokoll eines Meetings entsteht weiterhin keine Aufgabe; Praktikanten-To-Dos
und Unteraufgaben bleiben unverknüpft.

- `on_delete=SET_NULL` am Meeting, nicht PROTECT: Ein Zettel darf das Löschen
  eines Meetings nicht mit 409 blockieren. Nicht CASCADE: Beim echten Löschen
  (Einspielen) ginge sonst eine offene Aufgabe mit.
- Weich Gelöschtes bleibt verknüpft, die API blendet es aber aus (`meeting`
  wird null, `meeting_zeile`/`kontakte_zeilen` lassen es weg). Wiederhergestellt
  ist die Verknüpfung wieder da. Gelöschtes neu anzuhängen lehnt die API ab.
  Ausnahme: Ein voller PUT, der `meeting: null` für eine Aufgabe schreibt,
  deren Meeting weich gelöscht ist, löst die Verknüpfung endgültig — sie kommt
  beim Wiederherstellen des Meetings dann nicht zurück; die Oberfläche schickt
  deshalb nur PATCH mit dem geänderten Feld.
- Kontakte protokolliert der Serializer selbst (wie `personen`), aber mit
  Namen statt Nummern; das Meeting läuft als Spalte über die Signale.
- In `LOESCHREIHENFOLGE` steht die Aufgabe jetzt vor Meeting und Kontakt.

---

## 2026-09-14 — Die Uhr darf ohne Paket starten (Auffangpaket „Overhead")

### Warum

Die Uhr verlangte vor dem ersten Tick eine Entscheidung: auf welches Arbeitspaket?
Im Alltag steht die Entscheidung am Ende, nicht am Anfang — man fängt an und weiß
erst danach, woran man gearbeitet hat. Wer nicht suchen will, bucht gar nicht, und
dann fehlt die Stunde ganz.

### Eine Buchung ohne Paket gibt es weiterhin nicht

Der naheliegende Weg wäre `Zeitbuchung.paket = null` gewesen. **Genau den nicht:**
Dann gäbe es zwei Arten von Buchungen, und jede Auswertung, jeder Nachweis und jede
Summe müsste beide kennen — dieselbe Begründung, aus der „Overhead" schon immer ein
gewöhnliches Projekt ist und kein Sonderfall im Code.

Stattdessen: `clock_in` **ohne** `paket` bucht auf das **Auffangpaket**. Das ist ein
ganz normales Paket in einem ganz normalen Projekt; ab da ist die Buchung von jeder
anderen ununterscheidbar.

### `Arbeitspaket.ist_auffang` — ein Merkmal, kein Titelvergleich

Migration `0013`. Genau ein Paket im Bestand trägt es.

**Warum nicht `Projekt.objects.filter(titel="Overhead")`:** Ein Titel wird umbenannt.
Danach legte der nächste Klick still ein zweites Overhead-Projekt an — zwei Töpfe mit
demselben Namen, die Zeit auf beide verteilt, und in keiner Auswertung fiele das auf.
Das Merkmal überlebt jede Umbenennung.

**Es gibt keine DB-Bedingung „höchstens eines".** Bewusst: Der Schaden bei zweien wäre
ein Topf zu viel, kein falscher Wert — dafür lohnt kein partieller Index. Gelesen wird
ohnehin nur über `auffangpaket()` (in `socos/models.py`), und die nimmt das älteste.

**Angelegt wird beim ersten Griff, nicht in einer Migration.** Eine Migration legte es
auch dort an, wo nie jemand den Knopf drückt. Gibt es schon ein Projekt „Overhead",
wird das benutzt statt ein zweites daneben zu stellen — genau der Fall auf dem Server,
wo eines von Hand existiert.

### Umgebucht wird an zwei Stellen, und beide sind dieselbe Frage

- **Beim Clock-out**: Das Paket steht als Auswahlfeld im Notizfenster. Der Clock-out
  ist der Moment, in dem man es weiß.
- **In der Buchungsliste**: „Ändern" öffnet jetzt auch das Paket — **für jede
  Buchung**, nicht nur für die von Overhead. Ein Fehlgriff beim Start war vorher nur
  über Entfernen und Nachtragen zu beheben, und das ist zweimal Protokoll für eine
  Korrektur.

Serverseitig war dafür nichts nötig: `paket` war im `ZeitbuchungSerializer` immer
schreibbar. `clock_out` nimmt es neu entgegen.

### Die Falle im Auswahlfeld

Die Feldliste zeigt nur **buchbare** Pakete (nicht `fertig`/`verworfen`). Beim Ändern
einer alten Buchung hängt die aber vielleicht an genau so einem — ohne Ausnahme
verschwände es aus dem Feld, und **Speichern schöbe die Zeit still auf das erstbeste
andere**. Deshalb nimmt `paketgruppen(projekte, auch)` das Paket der Buchung
ausdrücklich mit auf.

### Kleinigkeiten

- `frontend/src/basis/uhr.ts`: `clockIn`/`clockOut` an einer Stelle. Vier Plätze
  starten die Uhr inzwischen; vier eigene `hole`-Aufrufe liefen beim nächsten Feld
  auseinander.
- Am Handy verschwindet „Keine Buchung läuft" aus der Uhrzeile, sobald dort zwei
  Knöpfe stehen — der Satz sagt nichts, was die stehende Uhr und der graue Punkt
  nicht schon sagen.

---

## 2026-09-13 — Das Zeichen bekommt einen Rand und einen Untergrund

### Warum

Am iPhone sah das Signet auf dem Homescreen schlecht aus. Der Befund war kein
Farbproblem: Der oberste Balken stand bei `y = 4` und lief von `x = 12` bis
`52`. iOS rundet die Kachel mit rund 22 % der Kante und beschneidet sie
zusätzlich als Superellipse — genau dort verlor der breiteste Balken beide
Enden, und weil die Treppe bündig links steht, kippte das Zeichen zusätzlich
nach links.

### Was jetzt gilt

**Die Treppe hat ringsum Luft.** Der Abstand zwischen den Balken geht von 8 auf
4, die Treppe wird damit 44 statt 56 hoch und sitzt bei y 12..56, x 12..52.

**Oben 12, unten 8 — und das ist keine Schlamperei.** Auf einem Raster von 4
ist der Schritt von Balken zu Balken zwangsläufig 12, die Treppe also 44 hoch;
die übrigen 20 Einheiten teilen sich nur in 12/8 oder 8/12. Der breiteste
Balken steht oben und läuft als einziger in die Rundung — er bekommt den
größeren Rand. 10/10 ist auf diesem Raster nicht erreichbar, und ein krummer
Wert wäre der teurere Fehler (siehe unten).

**Der Untergrund ist „Terrazzo":** `#072B2D` mit 26 gestreuten Quadraten aus der
Palette. Sie stehen als **feste Liste** in `socos/marke.py`, nicht als Zufall
zur Laufzeit — sonst sähe jeder Lauf von `manage.py symbole` anders aus, und
der Unterschied fiele erst im Reiter neben einem alten Lesezeichen auf. Die
Deckung der Entwürfe ist in die Farbwerte gerechnet, weil PIL und ein Browser
sonst zweimal dieselbe Mischung treffen müssten und es nicht täten.

**Kein Splitter liegt im Feld der Balken** (`SCHUTZHOF`, x 10..54, y 10..58).
Ohne diesen Hof wäre das Zeichen bei 16 px ein gesprenkeltes Quadrat statt
vier Balken.

### Zwei Fallen

**`x = 14` war die erste Fassung — und falsch.** 14 ist nicht durch 4 teilbar;
bei 16 px hätte jede linke Balkenkante auf einem halben Pixel gelegen. Genau
der Fehler von 2026-09-08, im zweiten Anlauf wiedergekommen. Gefangen hat ihn
`socos/tests/test_marke.py`, der neu dazu ist und beides prüft: dass alle Maße
durch 4 teilbar sind und dass kein Balken in den Rand von 8 läuft.

**Der PDF-Kopf zeichnete nur `BALKEN`.** Mit einem Untergrund wären daraus
zwei Zeichen geworden, und das zweite wäre erst auf einem Blatt aufgefallen,
das schon verschickt ist. SVG, PIL und `services/zeitnachweis.py` gehen jetzt
alle durch `marke.flaechen()`.

---

## 2026-09-13 — Das Fragezeichen ist weg: Doku, Neuigkeiten, Wünsche & Fehler

### Warum

Die Erklärungen hingen als `?` neben einzelnen Beschriftungen — zwölf Stück, verteilt
über acht Dateien. Das ist die richtige Form für „was heißt dieses Feld" und die
falsche für „wie arbeite ich damit": Wer die Frage stellt, bevor er auf der Seite
steht, findet die Antwort dort nicht, und wer sie zweimal gelesen hat, überfährt sie
nie wieder. Dazu kam: Was jemandem an der Software auffiel, blieb ein Zuruf über den
Tisch, und was sich geändert hatte, merkte man daran, dass ein Knopf woanders war.

Drei Dinge, eine Gruppe in der Leiste: **Software · Doku** und **Software · Wünsche
& Fehler**, dazu ein Fenster nach der Anmeldung.

### Die Änderungsliste steht im Quelltext, nicht in der Datenbank

`socos/aenderungen.py` ist die **einzige** Liste. Aus ihr leben beide Seiten: das
Fenster, das jeder einmal je Änderung sieht, und die Rubrik „Änderungen" in der Doku.

**Warum nicht als Modell:** Ein Eintrag gehört zu einem Deploy, nicht zu einem
Bestand. Er entsteht im selben Commit wie die Änderung, wandert mit ihr auf den
Server und ist auf einer frisch aufgesetzten Datenbank sofort da. Als Tabelle müsste
ihn jemand nach dem Deploy von Hand nachtragen — und genau das passiert beim dritten
Mal nicht mehr.

**Die Version ist das Datum** (`JJJJ-MM-TT`). Sie sortiert sich selbst, beantwortet
nebenbei „seit wann", und der Vergleich „was ist für diesen Nutzer neu" ist ein
Zeichenkettenvergleich. Zwei Änderungen an einem Tag bekommen **einen** Eintrag mit
zwei Punkten.

**Nur größere Änderungen kommen hinein** (Entscheidung 2026-09-28): neues Modul,
geänderter Ablauf, etwas fällt weg oder zieht um. Kleinigkeiten nicht mehr — ein
Fenster, das nach jeder Anmeldung wegen eines umbenannten Knopfs aufgeht, wird
ungelesen weggeklickt, auch wenn es einmal darauf ankommt.

### Warum `neuigkeiten_bis` eine Version ist und kein Zeitstempel

`Nutzer.neuigkeiten_bis` merkt sich die zuletzt bestätigte **Version**, nicht den
Moment des Ansehens. Mit einem Zeitstempel entschiede die Uhr darüber, ob jemand eine
Änderung kennt, die vor seinem letzten Besuch veröffentlicht wurde — und nach einer
Zeitumstellung oder einem Restore wäre die Antwort eine andere.

Bestätigt wird immer bis `NEUESTE`, auch wenn jemand nach der ersten Seite schließt:
Sonst stünde das Fenster beim nächsten Anmelden wieder da, und die Zusage „einmal und
nie wieder" wäre keine. Was jemand überspringt, steht in der Doku.

**Neue Konten starten auf `NEUESTE`** (`NutzerVerwaltung.create_user`). Wer heute
dazukommt, braucht keine Führung durch die Änderungen der Monate davor — für ihn ist
nichts davon neu, es ist einfach die Anwendung.

### Wünsche & Fehler: die einzige Stelle, an der ein Leser schreibt

`Rueckmeldung` (Art · Titel · Text · Melder · Stand · Antwort · `erledigt_in`).

- **Melden darf jede Rolle** — `berechtigung.darf_melden` gilt für alle drei, auch für
  den Leser. Wem ein Fehler auffällt, der soll ihn melden können; was dabei entsteht,
  ist keine Fachinformation, sondern ein Zettel an uns. Dafür gibt es eine eigene
  Berechtigungsklasse (`RueckmeldungsBerechtigung`), weil die gemeinsame beim
  Schreiben `darf_bearbeiten` verlangt.
- **Stand, Antwort und Version setzt nur ein Admin.** Die Prüfung sitzt im
  Serializer und ist **feldweise** (`ADMINFELDER`): Ein Melder darf seinen eigenen
  Text nachschärfen, aber nicht nebenbei auf „erledigt" setzen. Fremde Texte fasst
  nur ein Admin an — das prüft das ViewSet, weil es dafür das Objekt braucht.
- **`erledigt_in` ist eine Zeichenkette, kein Verweis.** Die Versionen stehen im
  Quelltext; ein Fremdschlüssel bräuchte eine zweite Liste in der Datenbank daneben.
  Die Ansicht bündelt Erledigtes **nach dieser Version** — „was kam mit dem letzten
  Update?" ist die Frage, die dort gestellt wird.
- Abgelehntes zählt **nicht** zu den offenen Punkten. Ein Wunsch, der nicht kommt,
  muss das sagen dürfen, sonst steht er für immer auf „neu" und niemand traut der
  Liste mehr.

### Kleinigkeiten, die Zeit gekostet hätten

- **`.meldung` war schon vergeben** — das ist der kurze Hinweis, der oben rechts
  aufgeht. Die Liste der Wünsche heißt im Stil deshalb `.zettel`.
- Das Fenster nach der Anmeldung ist **eine Seite je Punkt**. Drei Absätze
  hintereinander liest niemand zu Ende; die Punkte darunter sagen ohne Lesen, wie
  viel noch kommt.
- Ob jemand Rückmeldungen verwalten darf, kommt aus `/api/ich/`
  (`darf.rueckmeldungen_verwalten`) und **nicht** aus `ich.rolle === "admin"` im
  Frontend. Sonst stünde eine Schwelle an einer zweiten Stelle.

---

## 2026-09-12 — Neue visuelle Sprache: Entwurf „Werkbank" (Etappe 1 von 3)

### Warum überhaupt

Bernd war mit Farbe, Schrift, Kontrast und Interaktivität unzufrieden. Aus zwei
Entwürfen (A „Ruhig" — gleiche Struktur, nur optimiert; B „Werkbank" —
Seitenleiste statt Kopfleiste) ist **B** gewählt worden. Die Entwürfe liegen als
Design-Canvas in `entwurf/redesign/` (Arbeitsdateien) und als Artefakt unter
`claude.ai/code/artifact/73c6181d-5e37-4e19-8ac5-a8c26ddfe79d`.

**Das ersetzt die bis dahin verbindliche visuelle Sprache** aus
`entwurf/Sopharmis Internal v6 leer.dc.html` (Figtree, `#0F4448`/`#EFEDE6`).
CLAUDE.md ist im selben Zug nachgezogen. Der alte Entwurf bleibt liegen — er ist
weiterhin die Quelle für *Layout und Beschriftungen*, nur nicht mehr für Farbe
und Schrift.

### „Kontrast stört mich" waren drei Fehler, nicht einer

Gemessen, nicht geschätzt:

1. **Die Fläche trennte nicht.** Karte zu Seitengrund **1,17:1**, Kante zu Karte
   **1,38:1** — Beige, Weiß und Rand lagen in einem Band. Jetzt Grund `#FAFAF7`,
   Kante `#D2CCBC` (**1,60:1**), und die Trennung trägt die Kante, nicht die
   Erhebung; Schatten gibt es keine.
2. **Die Kopfleiste schlug zu laut an.** Inaktive Einträge auf **4,82:1** (knapp
   über der Schwelle, also mühsam), aktiv als cremefarbener Block `#E8D9BE` —
   der hellste Fleck der Seite saß dort, wo man nicht hinsieht. Jetzt inaktiv
   auf **6,77:1**, aktiv ein ruhig aufgehellter Block mit Kupferkante unten.
3. **Elf Pixel, gesperrt, in Versalien** — und zwar **elfmal in bausteine.css
   einzeln hingeschrieben**. Das war der eigentliche Befund: Wer den Ton ändert,
   ändert ihn an einer Stelle und übersieht zehn. Jetzt **eine** Regel
   (`.karte > h2, .kennzahl .beschriftung, .tabelle th, …`), 12,5 px in
   gemischter Schreibung.

### Die Falle, die zweimal zugeschlagen hat

**Ein Textton muss gegen *jeden* Untergrund gerechnet werden, auf dem er steht —
nicht nur gegen Weiß.** `--text-sehr-leise` stand erst auf `#6F7671`: hält 4,66:1
auf Weiß und fällt auf dem Seitengrund (4,46) und auf der leisen Fläche (4,16)
durch. `#69706B` hält alle drei. Genau dieser Fehler stand in der Vorfassung von
`farben.css` schon einmal kommentiert und ist wiedergekommen, weil beim zweiten
Anlauf wieder nur gegen Weiß geprüft wurde.

Dasselbe bei `--ruhend`: als Punkt unauffällig, als **Text** auf
`--ruhend-hell` (`.status-verworfen`) nur **2,86:1**. Auf `#6B6F6B` gesetzt.

Alle 25 Paare (Text, Marke, Akzent, vier Zustände, Leiste) sind in beiden Themen
gerechnet und liegen über 4,5:1.

### Was die Farben jetzt bedeuten

**Das Kupfer führt, das Grün zieht sich in die Leiste zurück.** Vorher trugen
Grün, Kupfer, Grün-Hell, Creme und vier Zustandsfarben gleichzeitig Bedeutung,
und keine stach heraus, weil alle es taten. Jetzt heißt `--akzent` (`#A2552C`)
„das ist die Handlung"; `--marke` (`#0D4E52`) bleibt für Verweise und den
Zustand „läuft"; die Leiste ist in **beiden** Themen dunkel.

Daraus folgen zwei neue Namen in `farben.css`: `--kopf-aktiv-text` und
`--kopf-kante`. Grund: `--auf-marke` und `--akzent` kippen zwischen den Themen,
die Leiste nicht — wer dort `--marke-dunkel` benutzt, bekommt im dunklen Thema
Hell auf Hell. Das ist an drei Stellen tatsächlich passiert (`.uhr-knopf:hover`,
`.kopf-knopf[aria-current]`, die Initialen in `.profil i` / `.personen i`) und
dort behoben; die Initialen stehen jetzt auf `--marke-tiefer`, dem einzigen Ton,
der in beiden Themen dunkel ist.

### Schrift: Archivo statt Figtree, und sie liegt lokal

Archivo läuft enger und kantiger — bei 14 px Grundgröße (vorher 15) passt in
eine Tabellenzeile spürbar mehr, ohne dass sie gedrängt wirkt.

**Die Schriften kommen nicht mehr von Google** (`statisch/schriften.css`, 11
woff2-Schnitte, 294 kB). Ein Verweis auf `fonts.googleapis.com` meldet bei jedem
Seitenaufruf die IP des Nutzers an einen Dritten; in einem MedTech-Umfeld ist das
kein theoretisches Argument. Nur `latin` und `latin-ext` — `latin-ext` bleibt,
weil darin die tschechischen, polnischen und ungarischen Zeichen stehen, die in
Kontaktnamen vorkommen. Feste Pfade statt `{% static %}`, dieselbe Begründung
wie beim Favicon: Die Anmeldeseite muss stehen, bevor `collectstatic` gelaufen ist.

### Entschieden, nicht offen

- **Start bleibt eine eigene Seite** und bekommt in Etappe 2 einen Menüeintrag
  ganz oben. Mit Seitenleiste gibt es kein Logo mehr zum Klicken — heute ist das
  der einzige Weg dorthin.
- **Menügruppen heißen „Intern" (Dashboard, Projekt, Zeit) und „Extern"
  (Kontakte, Events).** „Arbeit"/„Leute" trennte nicht sauber: Zeit ist auch
  Leute, Events sind auch Arbeit.
- **Die Seitenleiste ist am Rechner fest 232 px, ohne Einklappknopf.** Eingeklappt
  wird nur am Handy — dort ist sie ohnehin eine Fußleiste mit fünf Einträgen.
- **Kontostand wird ein Liniendiagramm** mit gestrichelter Fortschreibung. Die
  Fortschreibung benutzt *dieselbe* Formel wie die Kennzahl Runway
  (Kontostand ÷ erwartete Monatskosten) — zwei Darstellungen desselben Werts,
  die sich widersprechen, wären schlimmer als eine weniger. Selbst gezeichnetes
  SVG, kein Diagrammpaket (dieselbe Regel wie bei den Zeichen).

### Etappe 2: die Seitenleiste (2026-09-12)

`Kopf.tsx` heißt jetzt `Seitenleiste.tsx`. Das Menü steht als **eine** Liste
(`GRUPPEN`) da; die vier Abkürzungen der Fußleiste am Handy (`FUSS`) nennen nur
Seitennamen und suchen Zeichen und Titel dort heraus — sonst hätte ein
umbenannter Eintrag am Handy noch den alten Namen.

Am Handy wird dieselbe Leiste zur Schublade hinter „Mehr" — kein zweites Menü.
Die Uhr ist ein eigener Baustein (`Uhrblock`) und steht an zwei Plätzen: am Fuß
der Leiste und am Handy über der Fußleiste, wo der Daumen liegt.

**Zwei Schwellen, und das ist Absicht.** Die Leiste klappt bei **900 px** weg,
die Tabellen werden erst bei **720 px** zu Karten: 232 px Leiste plus eine
brauchbare Inhaltsspalte gehen sich unter 900 nicht mehr aus, lange bevor eine
Tabelle bricht. Zwei verschiedene Fragen, zwei verschiedene Antworten.

**Die Falle, die hier drinsteckt:** Die Schublade fährt über `left` herein und
nicht über `transform`. `transform` macht aus einem Element einen Bezugsrahmen
für alles, was darin `position: fixed` ist — der dunkle Schatten und die Uhr
über der Fußleiste würden mit der Schublade mitwandern, statt stehen zu
bleiben. Das sieht man erst am Gerät.

Die alte Medienabfrage für 721–1279 px ist ersatzlos weg: Sie löste, dass die
Kopfzeile ihre eine Zeile sprengte. Es gibt keine Kopfzeile mehr.

### Etappe 3: Zeitraum, Linie, Farbwerte raus (2026-09-12)

**Der Zeitraum steht über den Zahlen, die er ändert** — nicht in der
Kontextleiste. Ein Filter oben in der Ecke sähe aus, als gälte er für die ganze
Seite; er gilt für vier Werte, und das steht jetzt daneben. Drei Spannen:
Woche · Monat · Jahr. „Woche" schickt **gar nichts** mit — ohne Angabe nimmt der
Server die laufende Woche und schreibt sie in die Antwort. Die Grenzen hier noch
einmal auszurechnen hieße, dieselbe Regel an zwei Stellen zu haben.

Der Endpunkt konnte `?von=&bis=` schon; am Server war nichts zu ändern. Die
Beschriftung der vierten Kennzahl wechselt mit („Woche Team" → „Jahr Team"), und
die beiden Karten heißen nicht mehr fest „· diese Woche". Eine Zahl, die
plausibel aussieht und einen anderen Zeitraum meint, ist die schlimmere Sorte
Fehler.

**Der Kontostand ist eine Linie** (`bausteine/Kontostandlinie.tsx`), selbst
gezeichnet, kein Diagrammpaket — dieselbe Begründung wie bei den Zeichen. Die
Tabelle mit den genauen Beträgen steht zugeklappt darunter; gebraucht wird sie,
wenn jemand einen einzelnen Stichtag nachschlägt, und das ist nicht der Grund,
warum man aufs Dashboard geht.

**Gerechnet wird in `basis/finanzen.ts`, nicht in der Komponente.** Was rechnet,
wird getestet (acht Fälle: Ordnung, Kappung bei null, glatte Teilung,
Jahreswechsel, fehlende Kosten, leeres Konto). Die Fortschreibung benutzt
dieselbe Formel wie der Runway — deshalb trifft die gestrichelte Linie die Null
genau dort, wo die Kennzahl es sagt.

**Zwei Fallen im SVG**, beide im Baustein kommentiert:

- `preserveAspectRatio="none"` zieht die Linienstärke waagrecht mit — an flachen
  Stellen wäre die Linie dünner als an steilen. Dagegen hilft
  `vector-effect: non-scaling-stroke`.
- Aus demselben Grund gibt es **keine Kreise**: Ein Punkt würde zur Ellipse. Der
  Übergang von „erfasst" zu „fortgeschrieben" ist eine senkrechte Marke.
- Die Beschriftung steht als HTML daneben, nicht im SVG — Text würde mitverzerrt.

**Die Farbwerte sind aus den Ansichten heraus.** Der `3px`-Strich oben stand
zweimal als `style={{ borderTop: "3px solid var(--warnung)" }}` in `Dashboard.tsx`
und `Zeit.tsx`; jetzt ist es die Klasse `.karte-achtung` mit Kante **links** und
getönter Fläche. Oben war derselbe Strich auch auf den vier Kennzahlen, wo er
nichts bedeutete — und was überall ist, sieht niemand mehr. `projekt.farbe` und
`person.farbe` bleiben inline: Das sind Daten, keine Palettenwerte.

**Vier Kennzahlen werden unter 1200 px zwei mal zwei.** Neben der Leiste bleiben
darunter keine 190 px je Karte übrig, und „142.860 €" brach in der Ziffernschrift
auf zwei Zeilen — ein Betrag, der umbricht, liest sich als zwei Zahlen. Zwei mal
zwei statt kleinerer Schrift: Die Zahl ist das, wofür die Karte da ist.

### Was noch offen ist

Der Augenschein in der laufenden Anwendung. Geprüft ist bisher die Anmeldeseite
(hell und dunkel, 375 und 1280) und ein Prüfgerüst aus dem gebauten CSS mit dem
echten Markup — Geometrie und Kontraste sind **gemessen**, nicht geschätzt. Die
acht Ansichten mit echten Daten hat noch niemand gesehen.

In `Dashboard.tsx` und `Zeit.tsx` stehen noch `style={{ borderTop… }}`-Angaben
mit Farbwerten — sie verstoßen gegen „kein Farbwert in einer Komponente" und
sind seit dem Wegfall der farbigen Kennzahl-Oberkante zum Teil wirkungslos.
Aufräumen in Etappe 3.

## 2026-09-11 — Die Anmeldeseite bekommt einen lebenden Hintergrund

Wunsch von Bernd: Die Anmeldung soll einen interaktiven, animierten Hintergrund
bekommen.

### Ein Raster aus Quadraten, kein Partikelnebel

Gebaut ist ein Feld kleiner Quadrate auf einem festen Raster (40 px am Rechner,
34 px am Handy), gezeichnet auf ein `<canvas>` hinter der Karte. Es hat drei
Antriebe, die sich addieren:

1. **Zwei überlagerte Sinuswellen** als Grundatmen. Zwei schiefe Wellen ergeben
   ein Muster, das sich nicht erkennbar wiederholt; eine allein zöge als
   sichtbarer Streifen durch.
2. **Der Zeiger** zieht die Quadrate in einem Umkreis von 230 px zu sich, lässt
   sie wachsen und färbt sie von `--rand-stark` über `--marke` bis `--wortmarke-o`.
   Solange niemand die Maus bewegt hat — am Handy also immer — wandert ein
   gedachter Zeiger in einer weiten Acht über die Fläche.
3. **Ringe**, die von einem Punkt auslaufen: beim Aufschlagen der Seite aus der
   Karte, bei jedem Klick, bei jedem Anschlag in einem Feld, beim Absenden.

Der dritte Punkt ist der eigentliche: Man tippt sein Passwort, und die Seite
antwortet. Das ist die Stelle, an der der Hintergrund aufhört, Zierde zu sein.

**Warum kein Partikelsystem und keine Bibliothek:** Die Formensprache steht fest
(eckige Kanten, 4-Spalten-Raster). Ein Raster ist das Zeichen, das diese Anwendung
ohnehin führt. Und die Seite läuft **ohne** das React-Bundle — sie muss stehen,
bevor irgendetwas gebaut ist. Also eine Schleife und drei Zustandsgrößen, inline
in der Vorlage.

### Die Falle: ein Formular, das erst durch eine Animation sichtbar wird

Die Karte und ihre Teile kommen versetzt herein — aus `opacity: 0`. Beim Prüfen
stand das Formular unsichtbar da: Der Browser hält die Zeitleiste in einem
verdeckten Tab an, die Animationen blieben bei 193 ms stehen, und in der Karte
war nichts als die Wortmarke.

Das war hier eine Eigenart der Prüfumgebung. Die Lehre ist es nicht: **Eine
Anmeldemaske, die bei `opacity: 0` beginnt, ist einen Aussetzer davon entfernt,
unbenutzbar zu sein** — und das ist die eine Seite, die stehen muss. Zwei
Festlegungen deshalb:

- Der ganze Auftritt hängt an der Klasse `.belebt`, und die setzt das Skript als
  erste Anweisung. Ohne Skript steht das Formular schlicht und sichtbar da.
- `animation-fill-mode: backwards`, nicht `both`. Nach dem Lauf gilt wieder der
  normale Zustand des Elements, nicht der letzte Bildschritt.

### Gemessen wird die Leinwand, nicht das Fenster

`window.innerWidth` ist in einem Rahmen, der beim Laden noch keine Größe hat, 0 —
das Raster wäre dann leer und bliebe es, weil kein `resize` mehr käme. Gemessen
wird deshalb `leinwand.clientWidth`, und neu vermessen wird über einen
`ResizeObserver` auf der Leinwand (entprellt um 120 ms, weil am Handy jedes Ein-
und Ausblenden der Adressleiste eine Messung auslöst).

### Der Test, der `--verzug` nicht durchgelassen hat

Die Verzögerung der einzelnen Teile stand zuerst als `--verzug` am Element.
`test_die_anmeldeseite_erfindet_keine_eigenen_farbnamen` hat das abgelehnt: Der
Test prüft **alle** `--namen` der Anmeldeseite gegen `farben.css`, nicht nur die,
die nach Farbe aussehen. Das ist richtig so — sonst käme irgendwann eine Farbe auf
demselben Weg herein. Die Verzögerung steht jetzt als `animation-delay` direkt am
Element.

Aus demselben Grund ist der Schatten der Karte neutrales Schwarz mit wenig
Deckkraft und kein getöntes Grün: Ein eigener Farbwert an vierter Stelle wäre
genau der, der beim nächsten Umstellen der Palette stehen bleibt.

### Offen

Die Bewegung selbst ist **nicht Bild für Bild geprüft** — die Prüfumgebung hatte
die Zeitleiste angehalten. Nachgewiesen sind: das Raster, der Zeigerhof, dass ein
Ring seinen Ursprung verlässt, hell und dunkel, 1280×800 und 375×812.

---

## 2026-09-11 — Anrede am Kontakt, und der Mailentwurf daraus

Zwei Wünsche von Bernd an einem Tag: Der Knopf „Umhängen" in der Personenkachel
sollte weg, und aus einer hinterlegten Mailadresse sollte sich das Mailprogramm
mit fertiger Anrede öffnen lassen.

### „Umhängen" ist ersatzlos weg

Der Knopf klappte in einer Organisation das Feld „Gehört zu" erst auf; bei den
losen Personen stand dasselbe Feld offen da. Die Begründung von damals — in einer
Organisation steht in jeder Kachel dasselbe Haus, das ist Rauschen — stimmt
optisch und war praktisch trotzdem falsch: Das Zuordnen *ist* das Auswählen, ein
Knopf davor ist ein Griff ohne eigene Bedeutung. Beim **Anlegen** war es ohnehin
nie nötig; eine Person, die in einer Organisation angelegt wird, bekommt die
Organisation gleich mit. Jetzt steht das Feld immer offen.

### `Kontakt.anrede` ist ein Feld, keine Ableitung

Für „Sehr geehrte Frau Muster" braucht es das Geschlecht, und das stand nirgends.
Naheliegend wäre eine Ableitung aus dem Vornamen. **Sie kommt nicht in Frage:**
Eine Vornamensliste trifft bei Kurzformen, bei Namen aus anderen Sprachen und bei
allen daneben, die in keine der beiden Schubladen passen — und zwar in der
Anrede einer Mail, also genau dort, wo es auffällt und verletzt.

Leer ist deshalb ein **gültiger Endzustand** und kein halb gepflegtes Feld: Der
Entwurf beginnt dann mit „Guten Tag Anna Muster," — richtig für jede Person, nur
weniger förmlich. „Sehr geehrte/r" mit Schrägstrich gibt es nicht; das wäre eine
Lücke, die jede einzelne Mail aufhalten würde.

### Der Nachname ist eine Faustregel, und das ist hier tragbar

`anredezeile` schneidet für die förmliche Anrede alles bis zum letzten
Leerzeichen weg. Das geht bei „Anna Muster, MSc" und bei „van der Berg" daneben.
Der Grund, es trotzdem so zu machen: Das Ergebnis ist ein **Entwurf im
Mailprogramm**, keine gesendete Mail. Was danebengeht, steht vor jemandem, der es
in zwei Sekunden ausbessert. Die Alternative — Vor- und Nachname als zwei Felder
— hieße, jede Person doppelt zu pflegen, damit ein Sonderfall seltener wird.

**Wo die Grenze läge:** Sobald aus dem Entwurf ein Versand ohne Blick darauf wird
(Serienmail, automatische Erinnerung), ist die Faustregel nicht mehr tragbar.
Dann braucht es getrennte Namensfelder — nicht vorher.

### Kein Betreff im Entwurf

`mailentwurf` setzt nur den Rumpf. Ein geratener Betreff („Kontaktaufnahme")
müsste jedes Mal gelöscht werden, und genau einmal geht er so hinaus.

---

## 2026-09-10 — Der Kontakt bekommt Erreichbarkeit und eine Herkunft

Ausgelöst von einer Meldung von Bernd: Zwei Personen, die er am Server im
Event-Bereich angelegt hatte, seien in den Kontakten „nicht zu finden".

### Was der Befund war

Sie waren angelegt, nichts war verloren. Die Kontakteseite listet seit dem
Umbau vom 8. September **Organisationen**, und ein Personenname steht dort
grundsätzlich nirgends: Der eine steckte hinter der Zeile seines Hauses, der
andere — ohne Organisation angelegt — hinter „Lose Kontakte". Die Suche fand
zwar beide, zeigte aber wieder nur die Organisationszeile.

**Die Ursache war nicht der Speicher, sondern eine Vorbelegung.** Im Formular
„Steht noch nicht in den Kontakten" stand „Keine Organisation" oben und war
vorausgewählt. Wer im Gespräch schnell tippt, lässt so etwas stehen.

### Drei Festlegungen

**1. `Kontakt.kennengelernt_auf` ist ein Feld, keine Ableitung.**
Naheliegend wäre gewesen, die Herkunft aus dem frühesten Verlaufseintrag mit
einem Event zu rechnen — das ist die Regel „Abgeleitete Werte werden
gerechnet" aus CLAUDE.md. Sie greift hier nicht: Trifft man jemanden, den man
seit Jahren kennt, auf einer Tagung wieder, stünde bei ihm plötzlich
„kennengelernt auf dem FFG Forum". Woher jemand kommt, ist eine Tatsache von
damals, keine Rechnung über den heutigen Verlauf. Sie entsteht an genau einer
Stelle — beim Anlegen im Event — und ist später nicht zu rekonstruieren.

`on_delete=PROTECT` wie überall: Ein Event, auf dem jemand kennengelernt
wurde, lässt sich nicht mehr entfernen (409). Sonst zeigte die Kachel auf
etwas, das es nicht mehr gibt, und die Auskunft verschwände still.

**2. Die Löschreihenfolge der Sicherung dreht sich um.**
`socos.Kontakt` steht jetzt **vor** `socos.Event`. Das ist die eigentliche
Falle an dieser Änderung: Das Archiv sähe weiter vollständig aus, und erst das
Einspielen bräche mitten im Leeren ab — mit halb geleerter Datenbank und dem
Archiv als einziger Quelle. `test_kontakt_mit_erreichbarkeit_und_herkunft_wandert_mit`
hält die Reihenfolge fest; wird sie zurückgedreht, fällt der Test.

**3. „Ohne Organisation" bleibt möglich, wird aber eine Wahl.**
Das Feld startet leer und verlangt eine Entscheidung; „Ohne Organisation"
steht als letzte Möglichkeit darin. Nicht verboten — es gibt echte lose
Kontakte —, aber nicht mehr das, was man aus Versehen bekommt.

### Personen sind in der Übersicht wieder auffindbar

`gesuchtePersonen` in `basis/kontakte.ts`: Bei gesetzter Suche stehen die
passenden Namen unter der Organisationszeile. **Nur bei gesetzter Suche** —
ohne sie wäre die Übersicht wieder die lange Personenliste, die sie bewusst
nicht mehr ist.

Der Helfer sucht ausdrücklich **nicht** über `passtKontakt`: Das nimmt den
Namen der Organisation mit, und wer „Förderstelle" eingibt, bekäme die ganze
Belegschaft unter die Zeile geschrieben. Gesucht wird in Name, Rolle, Mail und
Telefon — dem, was eine Person ausmacht. Der offene Punkt bleibt draußen: Er
sagt, was ansteht, nicht wer jemand ist.

### Telefon ist Text, kein zerlegtes Feld

Was auf einer Visitenkarte steht, ist mal `+43 664 …`, mal `0664 …`, mal eine
Durchwahl in Klammern. Ein erzwungenes Format hieße, dass die Nummer gar nicht
eingetragen wird.

### Offen

Mail und Telefon gibt es bisher nur bei der **Person**, nicht bei der
Organisation. Eine Zentrale („office@…") hat noch keinen Platz. Kommt sie
dazu, gehört sie an `Organisation` und nicht als Schein-Person daneben.

---

## 2026-09-10 — Ein dritter Ball, und aus drei Stufen wird eine Skala

Zwei Änderungen an derselben Seite, beide von Bernd angestoßen.

### „nichts offen" als dritter Stand

Der Ball kannte `uns` und `ihnen`. Ein Kontakt, bei dem gerade schlicht nichts
ansteht, hatte keinen richtigen Platz: Er stand auf „bei ihnen", und der Filter
„Wir warten" zeigte damit Leute, auf die niemand wartet.

- **`Ball.NICHTS` ist ein eigener Wert, kein leeres Feld.** Leer wäre von „noch
  nie eingetragen" nicht zu unterscheiden; „nichts offen" ist aber eine
  Aussage, die jemand getroffen hat.
- **Der Chip ist grün (`--gut`), nicht grau.** Grau sähe aus wie „nie gepflegt"
  — genau die Zeile, über die man hinwegliest.
- **`BAELLE` in `basis/kontakte.ts` löst `ball === "uns" ? … : …` ab.** Beim
  dritten Wert wird aus so einer Bedingung still eine falsche Aussage, und
  auffallen würde es niemandem. Dieselbe Reihung ordnet jetzt auch die Spalte
  „Offener Punkt": erst was wir schulden, dann worauf wir warten, dann die
  stehengebliebene Notiz einer Person, bei der nichts offen ist.
- **In der Übersicht gewinnt der dringendste Stand.** Eine Organisation zeigt
  „bei uns", sobald eine Person dort auf uns wartet; „nichts offen" steht nur
  da, wenn es für alle gilt.

### Die Stufe einer Organisation ist jetzt eine Leiter

Vorher drei Kategorien: Erstkontakt · Antrag läuft · Partner. **Eine davon war
ein Vorgang, kein Verhältnis** — ein Haus, das man gut kennt und mit dem gerade
kein Antrag läuft, fiel auf „Erstkontakt" zurück.

Jetzt fünf Stufen derselben Art, von fern nach nah: Erstkontakt ·
Kennengelernt · Im Austausch · Angebahnt · Partner.

- **Die Reihenfolge in `Organisationsstufe` ist die Skala.** `stufenrang` in
  `basis/kontakte.ts` zählt die Stellung in derselben Liste; wer eine Stufe
  einschiebt, schiebt sie an ihren Platz, und die Anzeige stimmt weiter.
- **Angezeigt wird sie als fünf Marken, eine Farbe.** Fünf Farben nebeneinander
  sähen aus wie fünf Bedeutungen; die Aussage steckt in der Anzahl. Drei Chips
  konnten das nicht: Dass einer über dem anderen steht, sah man ihnen nicht an.
- **`antrag` wandert per Migration auf `angebahnt`** (0007). Zurück fallen
  `kennengelernt` und `austausch` auf `erstkontakt` — die alte Leiter kennt die
  Zwischenstufen nicht, und sie zu `partner` zu machen wäre eine Behauptung.
- **Wer nicht bearbeiten darf, sieht die Stufe jetzt überhaupt.** Sie hing
  vorher allein an der Auswahlliste, und die gab es für Leser nicht.
- **Ein unbekannter Wert bekommt keine Marke** (`stufenrang` → 0) statt der
  ersten. Ein alter Wert soll die Leiter nicht füllen und nicht behaupten, das
  Haus stünde am Anfang.

**Offen:** `Organisationsstufe` und `Ball` stehen im Frontend ein zweites Mal
(`STUFEN`, `BAELLE`) — wie `VERLAUFSARTEN` seit dem Event-Reiter. Solange die
Listen kurz sind, ist das billiger als ein Endpunkt, der Auswahlwerte ausliefert.
Beim nächsten Wert, der auseinanderläuft, ist die Entscheidung neu zu treffen.

---

## 2026-09-10 — Prioritäten: was ein Haus uns bringt, neben dem, wie nah es ist

Bernd wollte eine Prio-Spalte in der Organisationsübersicht — auswählbar in der
Zeile, sortierbar per Klick auf den Kopf.

**Warum ein eigenes Feld neben der Stufe und keine sechste Stufe:** Die Stufe
sagt, wie nah wir uns sind; die Priorität, wie viel es bringt, näher zu kommen.
Eine Förderstelle, mit der wir noch nie geredet haben, kann das Wichtigste auf
der Liste sein — und ein alter Partner, an dem nichts mehr hängt, das
Unwichtigste. Auf einer gemeinsamen Leiter ließe sich genau das nicht mehr
sagen.

**`offen` ist ein Wert, kein leeres Feld.** „Noch nicht eingeschätzt" ist eine
Auskunft; `""` wäre keine, und `mittel` als Vorgabe wäre eine Behauptung, die
niemand aufgestellt hat. Die Migration setzt darum alle bestehenden Häuser auf
`offen` und rät nichts (etwa: Partner = hoch).

**In der Sortierung steht `offen` hinten — auch umgekehrt.** Was niemand
angesehen hat, gehört nicht an die Spitze einer Liste, die nach Wichtigkeit
sortiert. Ein unbekannter Wert (eine Stufe, die es einmal gab) landet ebenfalls
hinten statt vor „hoch": `findIndex` gibt −1, und −1 sortiert nach vorn.

**Gleichstand fällt immer auf den Namen zurück.** Sonst stünden die Häuser mit
„hoch" bei jedem Neuladen anders — `sort` ist zwar stabil, aber die Liste wird
vorher gefiltert.

**Sortiert wird im Browser, nicht am Server.** Drei Nutzer, eine vollständig
geladene Liste. Ein `?sortiere=` brächte einen zweiten Ort, an dem die
Reihenfolge steht.

**Zweimal bedienbar, ein Zustand:** Am Rechner sortiert der Klick auf den
Spaltenkopf. Am Handy wird aus der Tabelle eine Karte, `thead` ist dort
ausgeblendet — und mit ihm wäre die Sortierung unerreichbar. Deshalb steht in
der Filterzeile ein Auswahlfeld, das nur unter 720 px sichtbar ist und in
denselben Zustand schreibt. Zwei Formen, eine Wahrheit.

**Beim Prüfen aufgefallen, nicht von mir behoben:** KWF steht in der Datenbank
auf `stufe = "antrag"` — ein Wert, den es seit der Skala-Migration (0007) nicht
mehr gibt. Die Übersicht zeigt ihn deshalb als „antrag" ohne gefüllte Marke.
Der Datensatz muss nach dem Lauf der Migration so gesetzt worden sein.

---

## 2026-09-10 — Zurück-Knopf, Profil in vier Teilen, Events umgestellt

Vier Befunde von Bernd an einem Nachmittag. Der Reihe nach.

### Der Zurück-Knopf fehlte auf sechs von acht Seiten

Er stand in zwei Ansichten (Kontakte, Events) als „Alle Organisationen" /
„Alle Events" **in** der Ansicht. Überall sonst führte der einzige Weg zurück
über die Kopfleiste — und auf Profil und Einstellungen, die dort keinen Eintrag
haben, gar keiner.

Jetzt steht er **einmal** in der Titelzeile in `App.tsx`, für alle Seiten. Was
in acht Ansichten steht, weicht in der neunten ab.

**Was er tut, in dieser Reihenfolge** (`useSeite().zurueck`, basis/router.ts):

1. Steht etwas hinter der Seite (`/kontakte/12`, `/events/3`,
   `/projekt/bearbeiten`), geht es **eine Ebene hoch** — nicht in der Geschichte
   zurück. Wer über einen Verlaufseintrag von einem Kontakt zu einem Event
   gesprungen ist, will von dort zur Eventliste.
2. Sonst `history.back()`, **solange die Geschichte in SoCoS bleibt**.
3. Sonst zur Startseite.

**Die Falle, deretwegen gezählt wird:** Ein blindes `history.back()` trägt
jemanden, der eine Seite direkt aufgerufen hat (Lesezeichen, Neuladen), aus
SoCoS heraus — auf die Seite davor im Browser. Deshalb schreibt `wechseln` eine
Tiefe in `history.state`. Sie steht im Zustand des Eintrags und nicht in einer
Variablen: Eine Variable zählt nur hoch, der Browser gibt beim Vor und Zurück
den Zustand des jeweiligen Eintrags zurück.

Die beiden Zeilen in Kontakten und Events sind auf ihre Brotkrume
zusammengeschrumpft — die Ortsangabe bleibt, der zweite Knopf daneben wäre
Doppelung.

### Das Profil war eine Liste, kein Aufbau

Sieben Felder untereinander. Jetzt vier Teile mit einer Leiste — **rechts**,
nicht links wie in den Einstellungen: Hier wird geschrieben, und das Formular
soll am selben linken Rand beginnen wie jede andere Seite; die Leiste ist die
Übersicht daneben.

- **Person** (Name, Rolle, Geburtsdatum) · **Kontakt** (E-Mail, Telefon) ·
  **Adresse** (Straße, Ort) · **Konto**.
- **Konto ist nur zum Ansehen**: Berechtigung, Kürzel, Farbe, und der Hinweis,
  dass das Passwort ein Admin am Server setzt. Ein Passwortfeld im Browser
  hieße, dass das Passwort in Verlauf und Passwortspeicher landet — dieselbe
  Entscheidung wie beim Anlegen von Konten (siehe `Team.tsx`).
- **Der Teil steht im Weg** (`/profil/adresse`), wie die Rubriken der
  Einstellungen. Sonst würfe die Zurück-Geste jemanden aus dem Profil heraus,
  statt vom Teil zum Profil.
- **Gespeichert wird alles Geänderte, nicht nur der offene Teil.** Sonst
  verlöre ein Wechsel von „Person" zu „Adresse" die angefangene Zeile — an
  einer Stelle, die aussieht, als hätte man bloß umgeblättert. Unverändertes
  geht gar nicht erst hinaus; es stünde sonst als „alt = neu" im
  Änderungsprotokoll.

### Events: der Verlauf gehört über die Hitlist

Die Hitlist stand über dem Verlauf und war immer offen. Wer auf einer Tagung
schnell ein Gespräch festhalten wollte, scrollte erst an zwanzig geplanten
Namen vorbei.

- **Verlauf oben, Hitlist darunter — und zugeklappt**, bei jedem Aufruf neu
  (`<details>`, kein gemerkter Zustand: Gemerkt wäre sie genau dann offen, wenn
  man sie am wenigsten braucht). Zugeklappt zeigt die Zeile trotzdem, wie viele
  offen sind.
- `<details>` und kein Knopf mit Zustand: Auf- und Zuklappen kann der Browser
  selbst, samt Tastatur und Vorlesen. Ein Klick auf das `?` im `<summary>`
  bekommt ein `preventDefault` — sonst klappte jede Erklärung die Karte zu.

### Ein Verlaufseintrag hängt an keiner Hitlist-Zeile mehr

**Das war der eigentliche Fehler.** Der Verlauf bot nur die Namen von der
Hitlist an. Wer jemanden traf, der nicht auf dem Plan stand, musste ihn erst auf
die Planungsliste setzen — und die Liste erzählte danach eine Vorbereitung, die
es nie gab.

Jetzt bietet `wenGetroffen` (basis/events.ts) **alle** Kontakte und
Organisationen an, die Hitlist-Namen zuerst gruppiert. Die Hitlist ist wieder
das, was sie sein soll: der Plan von vorher.

**Und das Formular legt die Organisation gleich mit an.** „Vor Ort
kennengelernt" ist aus der Hitlist- in die Verlaufskarte gewandert (dort, wo die
Hitlist zugeklappt ist, hätte es niemand mehr gefunden), es steht still
zugeklappt hinter einem Knopf, und die Organisation kann neu sein: Wer auf einer
Tagung jemanden von einem unbekannten Haus trifft, hätte sonst drei Stationen
vor sich — Kontakte, Organisation, Person, zurück zum Event. Nach der dritten
notiert das niemand mehr.

Die neue Person landet **nicht** mehr auf der Hitlist (das tat sie vorher, als
„getroffen"), sondern ist oben im Feld „Mit wem" gleich ausgewählt.

**Nicht abgenommen:** Wieder ohne die Prüfung an 1280×800 und 375×812 in hell
und dunkel — die Oberfläche verlangt eine Anmeldung. Auf Bernds Wunsch trotzdem
committet.

---

## 2026-09-10 — Das Zahnrad führt auf eine Seite, nicht in einen Dialog

Bernd wollte hinter dem Zahnrad rechts oben „ein gesamtes Untermenü, kein Popup".
Aus dem Sicherungsdialog ist die Seite **`/einstellungen`** geworden, mit drei
Rubriken im Untermenü links: **Konten · Änderungsprotokoll · Sicherung**.

**Warum eine Seite und nicht der Dialog:** Der Dialog konnte genau eine Sache.
Alles Weitere hätte ihn in eine zweite Anwendung im Fenster verwandelt — mit
eigenem Zurück, eigener Tiefe und ohne Weg, den man sich merken kann. Auf einer
Seite hat jede Rubrik einen Pfad, ein Lesezeichen und die Zurück-Geste des
Geräts.

**Die Rubrik steht im Weg, nicht im Zustand der Ansicht.** `RUBRIKEN` liegt in
`basis/router.ts` neben `SEITEN`, `/einstellungen/protokoll` überlebt ein
Neuladen. Derselbe Grund wie bei den Kontakten: Zwei Geschichten nebeneinander —
eine im Browser, eine in der Ansicht — sind der schlechtere Weg.

**Team und Protokoll sind aus dem Profil hierher gewandert.** Sie standen dort
unter den eigenen Stammdaten, weil es keinen anderen Ort gab. Das Profil ist
jetzt, was sein Untertitel sagt: die eigenen Stammdaten.

**Wer welche Rubrik sieht, entscheiden die Rechte aus `/api/ich/`** —
`nutzer_verwalten` für die Konten, `sichern` für die Sicherung, das Protokoll
sehen alle drei Rollen („wer hat diese Zeit nachträglich geändert" ist keine
Admin-Frage). Was jemand nicht darf, steht gar nicht erst im Untermenü, und wer
gar nichts davon darf, sieht das Zahnrad nicht. Geprüft wird trotzdem am Server
bei jedem Aufruf: Eine versteckte Rubrik ist nur eine ungenannte URL.

**Ein Redirect gibt es bewusst nicht.** `/einstellungen` ohne Rubrik und
`/einstellungen/konten` ohne das Recht dazu zeigen beide die erste offene
Rubrik. Der Weg ohne Rubrik bleibt gültig, damit ein Lesezeichen darauf auch
nach einer Rechteänderung noch irgendwohin führt.

**Die Nachfrage vor dem Ersetzen des Bestands bleibt ein Dialog**, obwohl die
Rubrik eine Seite ist. Sie soll den Blick festhalten und zwei Wege offen lassen;
ein Abschnitt weiter unten auf derselben Seite wäre wegscrollbar.

**Nicht abgenommen:** Die Prüfung an 1280×800 und 375×812 in hell und dunkel
steht aus — die Oberfläche verlangt eine Anmeldung, und Passwörter tippt der
Assistent nicht ein. Auf Bernds Wunsch ohne diese Abnahme committet.

---

## 2026-09-09 — Formulare, die auf einen Klick geschwiegen haben

Bernd hat gemeldet: Formular leer, Knopf gedrückt, **nichts passiert**. Zwei
verschiedene Ursachen mit demselben Bild.

### Der stille Abbruch

Zwölf Anlege-Handler begannen mit `if (!name.trim()) return;`. Der Klick kam an,
der Handler war sofort wieder draußen, und die Seite sagte kein Wort. Der Grund
war überall derselbe: Die Prüfung war als Schutz vor einer sinnlosen Anfrage
gedacht, nicht als Auskunft an den, der davorsitzt.

Jetzt antwortet jeder dieser Handler mit einem Satz, der sagt, **was fehlt**,
über einen Baustein `Fehlerzeile` unter der Feldreihe.

- **Nicht über `melden`** (die Meldungen oben rechts): Die sind für das, was der
  Server sagt. Ein leeres Pflichtfeld gehört neben das Feld, sonst sucht man am
  anderen Ende des Bildschirms nach dem Satz.
- **`role="alert"` steht im Baustein**, nicht an den zwölf Aufrufstellen — an
  zwölf Stellen wird es vergessen.
- Weil die Zeile oft mitten in einer `.feld-reihe` landet, steht in
  `bausteine.css` eine Regel `.feld-reihe > .rueckmeldung { flex: 1 0 100% }`.
  Volle Breite heißt bei `flex-wrap: wrap`: eigene Zeile. Sonst stünde die
  Meldung als schmale Spalte neben dem Knopf.

### Kein Absendeknopf ist mehr stillgelegt

`disabled={!zeile.ziel}` und Geschwister waren die zweite Hälfte desselben
Problems: **Ein grauer Knopf kann nicht sagen, warum er grau ist.** Er nimmt den
Klick jetzt an und antwortet. Stillgelegt bleibt nur, was gerade läuft (das
Einspielen einer Sicherung) — dort steht der Grund im Knopf selbst.

### Der Entwurf, der einen RangeError warf

`EntwurfZeile.bestaetigen` rief bei leerem Feld `new Date("").toISOString()`.
Das ist ein `RangeError`: in der Konsole ein Fehler, auf der Seite nichts. Die
schlimmste Sorte, weil niemand sie meldet — es sieht aus, als hätte man
danebengeklickt.

### Die Anmeldeseite sagte die falsche Wahrheit

Zwei leere Felder ergaben „E-Mail oder Passwort stimmen nicht". Man sucht dann
den Fehler bei seinem Passwort, dabei stand nur nichts im Feld. Unterschieden
wird an der Stelle, an der Django den Fehler ablegt: Ein fehlendes Pflichtfeld
hängt am **Feld**, falsche Zugangsdaten hängen am **Formular**.

**Falle nebenbei:** `{# … #}` gilt in einer Django-Vorlage nur bis zum
Zeilenende. Ein dreizeiliger Kommentar damit stand zu zwei Dritteln als Text auf
der Seite. Mehrzeilig geht nur `{% comment %}`.

---

## 2026-09-09 — Der Feldtext übernahm die Änderung nicht (Projekttitel)

Wer den Titel eines Projekts änderte und herausklickte, sah wieder den alten
Titel. Gespeichert war er trotzdem — man sah es erst nach dem Neuladen.

**Zwei Ursachen übereinander:**

1. `Projekt.tsx` rief an genau zwei von dreizehn Stellen `aendern(…)` **ohne**
   `neuLaden()` danach: bei Titel und Untertitel eines Projekts. Der PATCH ging
   durch, die Liste wurde nie neu geholt.
2. Der `Feldtext` zeigte nach dem Schließen wieder den Prop `wert` — und der
   trägt bis zum Nachladen den alten Stand. Selbst mit `neuLaden` blitzte der
   alte Text auf.

**Behoben:** Der Feldtext zeigt nach dem Schließen seinen eigenen Entwurf.
Scheitert das Speichern, geht er auf `wert` zurück — sonst stünde ein Text auf
dem Bildschirm, den der Server nicht hat.

**Warum das wichtig ist:** Der Feldtext hat bewusst keinen Speichern-Knopf. Damit
ist der neue Text selbst die einzige Bestätigung. Fällt die weg, sieht es aus,
als sei die Eingabe verworfen worden.

**Wächter dagegen:** `test_jede_feldtext_aenderung_laedt_neu` in
`socos/tests/test_oberflaeche.py` liest jeden `speichern={…}`-Block mit
Klammerzählung und verlangt darin `neuLaden` (oder die Weitergabe an einen
örtlichen `speichern`, der es tut). Eine Regex je Zeile hätte den Block nicht
gesehen — er geht über acht Zeilen.

---

## 2026-09-09 — Abmelden: es gab einen Knopf, und er hat nie abgemeldet

Der einzige Weg hinaus war ein `knopf-still` unten auf der Profilseite, und der
war ein Anker auf `/abmelden/`. **Djangos `LogoutView` nimmt seit 5.0 nur noch
POST** — ein GET darauf ist 405. Der Knopf sah richtig aus, war an der
unauffälligsten Stelle der Anwendung versteckt und tat nichts.

Das ist die unangenehme Sorte Fehler: Nichts stürzt ab, nichts wird rot, die
Sitzung bleibt einfach stehen. Wer ihn drückte, blieb angemeldet.

**Jetzt:** ein Formular mit `method="post"` und dem CSRF-Feld, in der
Kopfleiste ganz außen neben dem Zahnrad. Ein Zeichenknopf mit `aria-label`,
44 px, dieselbe Form wie das Zahnrad — beide tragen darum jetzt eine gemeinsame
Klasse `.kopf-knopf` statt zweier gleicher Regelsätze, die beim ersten
Nachbessern auseinanderlaufen.

- **Formular statt `fetch`:** Nach dem POST soll der Browser der Weiterleitung
  auf `/anmelden/` folgen und dabei den ganzen Zustand im Speicher wegwerfen —
  React Query mitsamt Cache. Ein `fetch` hätte die abgemeldete Oberfläche
  stehen lassen und den Aufräumweg selbst nachbauen müssen.
- **Auf der Profilseite steht er nicht mehr.** Die Kopfleiste ist auf jeder
  Seite da, die Profilseite eingeschlossen. Zwei Wege wären zwei Stellen, an
  denen der 405 wieder einziehen kann.
- Zwei Tests halten das fest (`test_oberflaeche.py`): dass GET auf `/abmelden/`
  405 liefert und die Sitzung stehen bleibt, und dass in `frontend/src` kein
  `href` auf `/abmelden/` mehr vorkommt.

**Preis, bewusst bezahlt:** Der vierte Griff im rechten Block kostet bei genau
1280 px rund 60 px, und die kürzt sich die Uhr am Beschriftungstext ab („keine
B…"). Das ist genau das Nachgeben, das in `bausteine.css` für `.uhr-chip .wo`
vorgesehen ist — der einzige Teil der Leiste, der schrumpfen darf. Die
Alternative wäre die zweizeilige Kopfleiste gewesen, und die war eine Stunde
vorher ausdrücklich abgeschafft worden.

Geprüft an 1280×800 und 375×812, hell und dunkel; am Handy stehen die drei
Zeichenknöpfe rechts unter der Uhr.

---

## 2026-09-09 — Ein leerer Zustand darf den Weg hinein nicht verstellen

Auf der Kontakteseite war das Anlegen unerreichbar, solange es nichts anzuzeigen
gab: Der frühe Rücksprung für „noch keine Kontakte" stand **vor** der Karte
„Neue Organisation". Bei leerem Bestand sah man also nur den Satz, wofür die
Seite gut wäre — und der Bestand blieb leer. Dasselbe eine Ebene tiefer: Die
Zeile „Lose Kontakte" war der einzige Weg zu den Personen ohne Organisation und
stand nur da, wenn es schon welche gab; die erste ließ sich nie anlegen.

**Die Regel, die daraus folgt:** Was etwas anlegt, steht **über** der
Leerstelle, nicht dahinter. Die Leerstelle erklärt, sie ersetzt den Weg nicht.
`Events.tsx` hatte es von Anfang an so; die Kontakteseite war die Ausnahme.

- `zeigtLoseZeile` in `basis/kontakte.ts` hält die zweite Hälfte davon fest:
  ungefiltert steht die Zeile immer da, auch mit null Personen. Sobald welche da
  sind, folgt sie dem Filter wie jede andere Zeile — eine leere Zeile neben
  „Nichts gefunden" wäre eine Antwort, die der Suche widerspricht.
- Die Regel steht in `basis/`, nicht in der Ansicht, weil sie prüfbar ist.

Geprüft an 1280×800 und 375×812, hell und dunkel, mit Daten und ohne.

---

## 2026-09-09 — Startseite, und warum die Kopfleiste einzeilig bleiben muss

### Die Kopfleiste war bei 1280 px zweizeilig

Uhr, Name und Zahnrad sind in eine zweite Zeile gerutscht. Nachgemessen fehlten
gut fünfzig Pixel: Logo 188 + Menü 530 + rechter Block 623 + Abstände gegen
1236 px Innenbreite.

**Zwei Ursachen, zwei Antworten.**

- Der Zusatz „Sopharmis" neben „SoCoS" kostete allein rund achtzig Pixel. Er ist
  aus der Kopfleiste heraus. Groß und zweifarbig steht die Wortmarke weiter auf
  der Anmeldeseite — die Entscheidung vom 2026-09-08 gilt dort unverändert, in
  der Leiste ist jetzt nur noch Signet + „SoCoS".
- `flex-wrap: wrap` war die eigentliche Falle. **Flexbox bricht um, bevor
  irgendetwas schrumpft.** Ein Pakettitel, der sich um vierzig Pixel kürzen
  ließe, verhindert den Umbruch also nicht — er wird gar nicht erst gefragt.
  Deshalb ist die Leiste jetzt `nowrap`, alle Teile sind `flex: 0 0 auto`, und
  **genau eines** darf nachgeben: der Pakettitel in der Uhr (`flex: 0 1 auto;
  min-width: 0`), mit Auslassungspunkten.

**Drei Breiten, drei Formen** (`bausteine.css`, ganz unten):

| ab | Form |
|---|---|
| 1280 px | eine Zeile, der Pakettitel gibt nach |
| 721–1279 px | Logo und rechter Block oben, Menü über die volle Breite darunter |
| bis 720 px | wie gehabt: Logo, Menü, Uhr über die Breite, Knöpfe darunter |

Die Untergrenze 721 px im mittleren Bereich ist Absicht: Die Handy-Aufteilung
von 2026-09-09 soll davon nicht mitgeändert werden.

**`min-width: 0` auf der Navigation nicht vergessen.** Ohne das bleibt sie bei
ihrer Wunschbreite von gut 500 px stehen und ragt rechts aus dem Bild, statt
ihre fünf Einträge auf zwei Zeilen zu verteilen — ein Flex-Kind schrumpft
standardmäßig nicht unter seinen Inhalt.

### Die Startseite

Neue Seite `start`, **die Wurzel** (`/`) und zugleich der Rückfall für einen
Pfad, den es nicht gibt. Vorher fiel beides auf das Dashboard.

**Sie steht in keinem Menü.** Hin kommt man über das Logo links oben. Ein
sechster Eintrag neben Dashboard, Projekt, Zeit, Kontakte und Events wäre
neben seinen eigenen Zielen bloß Verdopplung; das Logo als Weg nach Hause ist
die Konvention, die niemand erklärt bekommen muss.

**Was darauf steht:** oben das Buchen, darunter sechs Kacheln — Zeit
nachtragen, Organisation erfassen, Person ohne Organisation, Event anlegen,
Projekt & Pakete, Zahlen & Runway. Die vier Kacheln zum Anlegen sieht nur, wer
`darf.bearbeiten` hat; die Schwelle steht wie alle anderen serverseitig in
`socos/berechtigung.py`, die Kachel verbirgt nur einen Weg, den der Server
ohnehin ablehnt.

**Warum das Buchen echte Funktion trägt und die Kacheln nicht.** Die Uhr zu
starten ist der häufigste Griff des Tages, und dafür führte der Weg bisher
über die Projektseite und das Suchen des Pakets im Baum. Auf der Startseite
stehen die **vier zuletzt bebuchten Pakete** als Knöpfe (ein Klick) und eine
Auswahl über alle buchbaren Pakete daneben — ohne die Auswahl käme man an ein
Paket, auf das noch nie gebucht wurde, überhaupt nicht heran. Alles andere
sind Abkürzungen auf Seiten, die es schon gibt; dort noch einmal Formulare
nachzubauen wäre die zweite Stelle, die beim nächsten neuen Feld vergessen
wird.

- `BUCHBAR` lässt **fertig** und **verworfen** aus. Der Server ließe eine
  Buchung darauf zu; wer ein abgeschlossenes Paket in der Liste sieht, bucht
  früher oder später darauf, und dann steht die Zeit im Nachweis an einem
  Paket, das seit Monaten zu ist.
- „Zuletzt" heißt **die letzten dreißig Tage**, und der Zeitraum geht als
  ausdrücklicher `von`-Parameter an die Schnittstelle. Keine stille
  Zeitscheibe: Gerechnet wird hier nichts, und in der Überschrift steht, was
  gemeint ist.
- Gefiltert wird gegen den Projektbaum, nicht gegen die Buchung: Ein Paket,
  das inzwischen fertig oder weich gelöscht ist, verschwindet aus den
  Knöpfen, statt einen Griff anzubieten, den der Server gleich ablehnt.
- Die Rechnerei steht in `frontend/src/basis/start.ts` mit Tests daneben —
  dasselbe Muster wie `kontakte.ts` und `events.ts`.

**Kein Gegenstück im Entwurf.** `Sopharmis Internal v6 leer.dc.html` kennt
keine Startseite; Kacheln, Beschriftungen und Reihenfolge sind hier zum ersten
Mal gesetzt und nicht aus der Vorlage übernommen.

---

## 2026-09-09 — Sicherung auch aus der Oberfläche (Zahnrad rechts oben)

Bisher gab es den ganzen Bestand nur über die Kommandozeile am Server heraus und
wieder hinein. Damit war „lokal befüllen und hochschieben" ein SSH-Vorgang und
ein Wiederherstellen im Ernstfall an einen Rechner mit Schlüssel gebunden. Jetzt
steht beides hinter einem kleinen Zahnrad rechts oben in der Kopfleiste:
herunterladen und wiederherstellen.

**Der Mechanismus steht in `socos/sicherung.py`, nicht in den Befehlen.**
`archiv_schreiben` und `archiv_einspielen` haben zwei Aufrufer — die beiden
Management-Befehle und die beiden Endpunkte unter `/api/sicherung/`. Zwei Kopien
liefen auseinander, und die Sicherung ist genau die Stelle, an der man das erst
im Ernstfall merkt.

**Entscheidungen dabei:**

- **`darf_sichern` ist ein eigenes Recht** in `socos/berechtigung.py`, obwohl es
  heute dasselbe bedeutet wie `darf_nutzer_verwalten` (beides: Admin). Das
  Archiv enthält *alles* — Passwort-Hashes und fremde Stammdaten —, und das
  Einspielen ersetzt den Bestand samt Konten. Käme je eine Rolle dazu, die
  Nutzer anlegen darf, soll sie nicht nebenbei die Datenbank tauschen können.
- **Das Einspielen verlangt zwei Dinge**: die Datei *und* das Wort
  `bestand-ersetzen` als `bestaetigung`. Das ist das Gegenstück zu
  `--ja-bestand-ersetzen` auf der Kommandozeile: Ein Klick auf ein Zahnrad soll
  keine Datenbank tauschen können. In der Oberfläche steht davor eine zweite
  Seite, die den Dateinamen nennt, sagt was verschwindet, und den milderen Weg
  daneben stellt (erst das Heutige sichern).
- **Nach dem Einspielen wird abgemeldet** (`logout`). Der Ausweis in der Sitzung
  gehörte zu einem Bestand, den es nicht mehr gibt; im ungünstigen Fall zeigt er
  auf ein fremdes Konto mit derselben Nummer. Sitzungen sind bewusst nicht im
  Archiv (siehe die Liste in `sicherung.py`), sie überleben also den Tausch.
- **Der Vorgang steht im Server-Protokoll, nicht im Änderungsprotokoll.** Das
  eigene Protokoll liegt in der Datenbank, die dieser Vorgang gerade ersetzt hat
  — ein Eintrag darin wäre eine Sekunde später weg.
- **Das Leeren und das Einlesen stehen in *einer* Transaktion.** Sonst nähme eine
  falsch gewählte Datei den ganzen Bestand mit: erst gelöscht, dann am Archiv
  gescheitert. Ein Test schickt bewusst eine Datei durch, die kein Archiv ist.
- **Das Format bleibt `.tar.gz`, kein ZIP.** Es ist dasselbe Archiv, das
  `deploy.sh` vor jedem Deploy schreibt; ein zweites Format bedeutete zwei Wege
  ins selbe Ziel und eine Datei, die im falschen davon nicht zurückgeht.

**Beim ersten Einspielen am Server aufgefallen:** `MEDIA_ROOT` ist dort der
Einhängepunkt eines Docker-Volumes. Das bisherige `rmtree` darauf scheiterte mit
„Device or resource busy" — und zwar **nachdem** die Datenbank schon getauscht
war: Bestand neu, Vorgang abgebrochen, Meldung ein Stacktrace. Jetzt wird der
Ordner geleert statt weggeworfen. Ein Test hält das an der Inode fest; sie muss
dieselbe bleiben.

**Nicht gelöst und weiterhin offen:** Die Datei geht durch den Browser des
Nutzers. Sie enthält Konten und Personendaten — wo sie danach liegt, entscheidet
der Mensch davor. Die Rubrik sagt das ausdrücklich; die Kopie außer Haus samt
Verschlüsselung bleibt der offene Punkt unten. (Der Dialog von damals ist seit
2026-09-10 die Rubrik „Sicherung" unter `/einstellungen` — siehe oben.)

---

## 2026-09-09 — Events: Hitlist vorher, Verlauf nachher

Neuer Reiter zwischen Kontakten und Profil. Ein **Event** ist eine Tagung, ein
Kongress, ein Messetag — der Anlass, bei dem man Leute trifft. Es trägt zwei
Dinge: vorher die **Hitlist** (wen wollen wir dort ansprechen, und weshalb),
nachher den **Verlauf** (mit wem haben wir geredet, was kam dabei heraus).

Drei Änderungen am Schema: `Event`, `Eventziel` (eine Zeile der Hitlist) und
ein nullbares Feld `event` am `Verlaufseintrag`.

Entscheidungen, die man dem Code sonst nicht ansieht:

- **Ein Event ist kein Termin.** Keine Uhrzeit, keine Erinnerung, kein
  Kalender. *(Überholt 2026-09-29: freiwillige Uhrzeiten und Kalender-Abo —
  siehe oben. Erinnert wird weiterhin an nichts.)* Termine und Aufgaben bleiben zurückgestellt (siehe unten bei den
  offenen Punkten) — das hier beantwortet eine andere Frage, nämlich „was ist
  mit diesem Haus passiert".
- **Der Verlauf am Event ist derselbe Verlauf wie beim Kontakt**, nur mit
  einem Verweis auf das Event. Eine zweite Verlaufssorte („Eventnotiz") liefe
  beim Lesen auseinander, und die Frage „was war zuletzt mit der Förderstelle?"
  hätte wieder zwei Antworten. Auf der Kontakteseite steht deshalb jetzt
  „· auf MedTech Days 2026" unter dem Eintrag.
- **Eine Zeile der Hitlist zeigt auf genau eines** — eine Organisation *oder*
  eine Person. Dieselbe Regel wie beim Verlaufseintrag, und aus demselben
  Grund: „mit dem Institut reden, egal mit wem" und „mit Frau Berger reden"
  sind zwei Vorhaben, und beim Abhaken wüsste sonst niemand, was erledigt ist.
- **Die Hitlist zeigt nur auf Bestehendes**, nie auf einen frei getippten
  Namen. Ein Name, der nur am Event steht, ist nach der Tagung nirgends
  wiederzufinden. Wer jemanden erst vor Ort kennenlernt, legt ihn in der Karte
  „Vor Ort kennengelernt" an: ein Griff, zwei Aufrufe — die Person landet in
  den Kontakten **und** auf der Liste, gleich als „getroffen".
- **Dieselbe Zeile zweimal anzulegen ist ein Doppelklick, kein Vorhaben.** Der
  zweite Aufruf bekommt die vorhandene Zeile zurück statt einer Fehlermeldung;
  ein roter Kasten erklärte nichts, was die Liste nicht schon zeigt. Die
  Datenbank weist es über zwei Teilindizes trotzdem ab — sie ist die
  Absicherung, nicht die Fehlermeldung.
- **Der Stand hat drei Werte** (offen · getroffen · verpasst). Vor dem Event
  ist alles offen; danach ist die einzige Frage, ob man die Person erwischt
  hat. Alles Weitere steht im Verlauf.
- **Verglichen wird mit dem letzten Tag, nicht mit dem ersten.** Eine
  dreitägige Tagung ist an ihrem zweiten Tag nicht vergangen — genau der
  Fehler, den man erst im Oktober sieht. `bis` leer heißt eintägig; ein
  zweites Datum, das dann dasselbe enthielte, müsste man beim Verschieben
  doppelt pflegen.
- **`teilnehmer` ist eine m:n-Beziehung ohne `through`.** An der Zuordnung
  hängt nichts weiter — kein Datum, keine Rolle. Sie wandert über das
  Fixture des Events in die Sicherung; ein eigener Test prüft das, weil genau
  solche Beziehungen in einem Export fehlen, der vollständig aussieht.
- **`VERLAUFSARTEN` steht jetzt in `basis/kontakte.ts`**, nicht mehr in der
  Kontakteseite: Die Eventseite zeigt denselben Verlauf, und zwei Listen
  liefen beim nächsten neuen Wert auseinander.

Geprüft an 1280×800 und 375×812, hell und dunkel, mit Daten und ohne.

---

## 2026-09-08 — Kontakte: erst die Organisation, dann die Person

Die Kontakteseite war ein Board über drei Spuren (Erstkontakt · Antrag · Partner)
mit den Personen als Einträgen darin. Gesucht wird aber nach der **Organisation**
(„was läuft mit der Förderstelle?"), und die Antwort darauf stand vorher an zwei
Orten: das Telefonat mit der Programmleitung hing an der Person, die Mail an das
Haus an der Organisation — und niemand sah den Faden.

Jetzt: eine Liste aller Organisationen, ein Klick öffnet die Organisation als
eigene Seite mit Personenkacheln, einem Verlauf und der Nachbuchzeile darüber.

Entscheidungen, die man dem Code sonst nicht ansieht:

- **Der Verlauf wird beim Anzeigen zusammengeführt, nicht beim Speichern**
  (`basis/kontakte.ts`). Ein zweites Feld „gehört auch zur Organisation" wäre
  eine zweite Wahrheit, die beim Umhängen einer Person auseinanderläuft. Das
  Modell bleibt, wie es war: ein Eintrag hängt an genau einem von beiden.
- **Die gewählte Organisation steht im Weg (`/kontakte/12`), nicht im Zustand
  der Ansicht.** Grund ist das Handy: „zurück zur Liste" ist dort die häufigste
  Bewegung, und man nimmt dafür die Zurück-Geste des Geräts. Läge die Auswahl im
  Zustand, würfe diese Geste jemanden aus der Seite statt eine Ebene hoch.
- **Aus der Liste erlaubter Unterseiten im Router wurde eine Prüfung je Seite**
  (`UNTERSEITEN` → `UNTERWEG`). Die beiden Fälle sind verschieden gebaut:
  „projekt" hat einen festen Weg (`bearbeiten`), „kontakte" trägt dort eine
  Organisationsnummer, die man nicht aufzählen kann. Was die Prüfung nicht
  durchlässt, wird weiterhin verworfen — der Grund von damals gilt unverändert.
- **Ein Weg ins Leere zeigt die Liste**, statt beim Zeichnen umzuleiten. Eine
  gelöschte Organisation oder ein altes Lesezeichen ist kein Fehlerfall, und
  der nächste Klick rückt auch den Weg wieder gerade.
- **Der Ball hängt an Personen, nicht an Organisationen.** Eine Organisation
  passt zum Filter, wenn eine ihrer Personen passt; eine ohne Personen fällt
  bei gesetztem Filter heraus — sie schuldet niemandem etwas.
- **In der Spalte „Offener Punkt" steht vorne, was wir schulden**, dann der
  Rest. Nur die eigenen Schulden zu zeigen ließe Zeilen leer aussehen, in denen
  etwas läuft; alle zu zeigen sprengt die Zeile. Die übrigen stehen als Zahl.
- **„Gehört zu" liegt in der Organisation hinter einem Knopf**, bei den losen
  Kontakten steht es offen da. In einer Organisation stünde in jeder Kachel
  dieselbe Antwort — dreimal dasselbe Feld ist Rauschen, und umgehängt wird
  selten.
- **Die losen Kontakte sind kein Sonderfall, sondern dieselbe Seite** ohne Kopf
  und ohne das Ziel „an die Organisation". Ein zweiter Weg für dieselbe Sache
  wäre der teurere.

Die Falle beim Bauen: `.feld` bringt `width: 100%` mit. In einem umbrechenden
Flex-Elternteil rechnet der seine eigene Breite damit zu klein, und ein Knopf
fällt grundlos in die zweite Zeile — sichtbar nur im Bild, nicht im Stylesheet.

Geprüft an 1280×800 und 375×812, hell und dunkel, mit Daten und ohne.

---

## 2026-09-08 — Echte Daten drin, Probedaten raus

Die Probedaten sind entfernt (`probedaten --entfernen`), die echten Projektdaten
stehen in der Datenbank. Eingespielt hat sie der neue Befehl
`manage.py daten_einspielen`, der `daten/sopharmis-daten.json` liest.

**Warum ein Befehl und keine Fixture und keine Datenmigration:** Kunden- und
Personendaten dürfen nicht ins Repository. `daten/` steht in `.gitignore`; eine
Fixture oder eine Datenmigration stünde für immer in der Versionsgeschichte, und
kein `git rm` holt sie wieder heraus.

**Der Befehl prüft erst, dann schreibt er.** Ein unbekannter Status mitten im
Einspielen bräche zwar die Transaktion ab — aber erst, nachdem die Hälfte
durchgelaufen ist, und die Meldung nennt dann einen einzigen Titel statt aller
Stellen, die noch anstehen. Geprüft werden Phasenart, Paketstatus, E-Mail und
Rolle; die Meldung listet alle Verstöße auf einmal.

**Was die Datei repariert werden musste**, um zum Modell zu passen:

| in der Datei | eingespielt als | warum |
|---|---|---|
| `in arbeit` | `laeuft` | kein Wert des Modells |
| `pausiert` (2×) | `verworfen` | kein Wert des Modells; die Notiz sagte beide Male „verworfen" |
| `initials: C1/C2/C3` | `initialen: FD/BG/AW` | Platzhalter aus dem Entwurf |

Die Notizen „National · verworfen" und „Land · verworfen" sind auf „National"
und „Land" gekürzt — der Status sagt es jetzt, und ein Wert an zwei Stellen
läuft irgendwann auseinander.

**Zwei Felder der Datei werden bewusst nicht eingespielt**, festgehalten als
`NICHT_EINGESPIELT` im Befehl:

- **`gebucht`** (`"34:20"` je Projekt) — gebuchte Zeit wird aus den
  Zeitbuchungen gerechnet, nicht gespeichert. Eine Zahl aus dem Entwurf, die
  niemand nachrechnen kann, wäre genau die Art Wert, die plausibel aussieht und
  falsch ist.
- **`sonstiges`** (Standort, Side-Quests) — dafür gibt es kein Modell. In ein
  fremdes gepresst wäre es schlechter aufgehoben als gar nicht.

**Stand der Konten:** Bernd hat sein Passwort behalten. Florian
(`dorighi@sopharmis.com`, admin) und Anna (`weissenbacher@sopharmis.com`,
bearbeiter) sind angelegt, **ohne Passwort und damit nicht anmeldbar** — zu
setzen mit `manage.py nutzer_passwort <adresse>`. Der Befehl fasst ein
bestehendes Konto nie an; ein zweiter Lauf ändert an Bernds Konto nichts.

**Was jetzt leer ist:** keine Zeitbuchungen, keine Kontakte, keine
Organisationen, keine Finanzzahlen. Die Oberfläche zeigt dort Leerstellen, keine
Fehler — genau dafür sind sie gebaut.

---

## 2026-09-08 — Der Deploy-Stack: Abbild, zwei Stacks, deploy.sh

Alles unter `betrieb/`. **Gebaut, aber noch nie gelaufen** — es gibt keine
Maschine, und auf dieser hier ist kein Docker. Das Abbild ist nie gebaut
worden; geprüft ist nur, was sich ohne Docker prüfen lässt (`collectstatic`
mit Produktionswerten, die Skript-Syntax, `socos/tests/test_betrieb.py`).

### Entscheidungen, die man den Dateien nicht ansieht

**Der Projektname steht als `name: socos` in der Compose-Datei**, nicht als
`COMPOSE_PROJECT_NAME` in der Umgebung. Beides leistet dasselbe, aber das eine
kann man vergessen und das andere nicht. Ein gleicher Name bedeutete gemeinsame
Volumes — im schlimmsten Fall zwei Anwendungen auf einer Datenbank.

**`POSTGRES_HOST` und `DJANGO_DEBUG` stehen als `environment:`** und gewinnen
damit gegen `env_file`. Die `.env` ist eine Vorlage aus der lokalen Welt: Sie
zeigt auf `127.0.0.1` — im Container wäre das der Container selbst — und sie
trägt eine `DJANGO_DEBUG=1`. Als Notbremse kostet das zwei Zeilen; als
vergessene Zeile am Server kostet es den `SECRET_KEY`.

**`collectstatic` läuft im Bau, mit Attrappenwerten in derselben `RUN`-Zeile**
statt in einem `ENV`. `settings.py` liest die Werte beim Import, verbindet sich
aber mit nichts. In einem `ENV` wären sie im laufenden Container gesetzt und
gewönnen gegen die echte Umgebung.

**`proxy-netz` legt kein Stack an, sondern einmal die Hand.** Ein Stack, der es
anlegte, nähme es beim `down` wieder mit — und risse das nächste Projekt an
diesem Proxy vom Netz.

**Der Healthcheck holt die Domain aus `DJANGO_ALLOWED_HOSTS`**, statt sie ein
zweites Mal zu tragen. Er braucht sie, weil er von innen an `127.0.0.1` fragt
und Django ohne passenden `Host` mit 400 antwortet.

**`medien/` und `sicherungen/` sind Volumes und gehören im Abbild schon dem
Nutzer**, der sie beschreibt. Docker legt ein fehlendes Ziel sonst als root an,
und der unprivilegierte Prozess darf nicht hinein.

### Die Falle des Tages: ein Kommentar, der sein eigenes Verbot zitiert

`test_axes.py` sucht im Caddyfile nach der Zeichenfolge, die dort nicht stehen
darf. Der Kommentar, der *erklärt*, warum sie fehlt, enthielt sie — und warf den
Test um. Dasselbe dreimal: das `ports:` in `anwendung.yml`, das `/dev/null` in
`gesundheit.sh`, das `git pull` im Kopf von `deploy.sh`.

**Wer eine Regel über den Quelltext prüft, prüft die Kommentare mit.** Die
Kommentare nennen den Grund jetzt, ohne die verbotene Form zu zitieren. Der
umgekehrte Weg — den Test klüger machen, damit er Kommentare überspringt —
wäre ein Parser für vier Dateiformate gewesen.

---

## 2026-09-06 — Fachliche Festlegungen aus der Abstimmung mit Bernd

Erste Runde Fragen und Antworten. Grundlage für das Datenmodell.

### Leitplanke über allem

**Die Software wird nicht künstlich verkompliziert.** Drei Nutzer, ein internes
Werkzeug. Im Zweifel die kleinere Variante bauen. Keine Konfigurierbarkeit ohne
zweiten konkreten Fall, keine Abstraktion „für später". Gilt für alle Aufgaben,
nicht nur für einzelne Funktionen.

### Team

Anna Weissenbacher, Bernd Gutschi, Florian Dorighi. Mehr Nutzer sind absehbar nicht
geplant; die Leser-Rolle existiert für den Fall, dass Mitarbeiter dazukommen.

### Struktur

Vier Ebenen: **Projekt → Projektphase → Arbeitspaket → Unteraufgabe.** Unteraufgaben waren
im Entwurf schon angelegt (`item.subs`) und sind ausdrücklich gewünscht.

„Overhead" ist **kein Sonderfall im Code**, sondern ein ganz normales Projekt, das
angelegt wird. Sonst gäbe es zwei Wege, Zeit zu verbuchen, und jede Auswertung müsste
beide kennen. Das eine Paket darin, auf das die Uhr ohne Paketwahl läuft, trägt seit
`0013` das Merkmal `ist_auffang` — siehe den Eintrag vom 2026-09-14.

Phasenart bleibt die feste Aufzählung `dev` · `fin` · `ziel`. Sie wählte bis
2026-09-18 die Vorlage für die Stufenliste eines neuen Pakets; seitdem ist sie
nur noch eine Beschriftung.

**Die mittlere Ebene hieß bis 2026-09-18 „Bereich"** (Migration `0017`). Umbenannt,
weil sie in der Sache eine Phase ist: ein Abschnitt mit Anfang, Ende und Pensum, auf
den der nächste folgt. „Bereich" klang nach einem Fach im Regal und ließ offen, ob
zwei davon nebeneinander oder nacheinander laufen — bei einer Kette wie
Anforderungsmanagement → Laborprototypen → Pilotvalidierung ist genau das die Frage.
Die Umbenennung geht durch bis in die API (`/api/phasen/`) und in den Schlüssel
`phasen` in `daten/sopharmis-daten.json`; `daten_einspielen` weist eine Datei mit dem
alten Schlüssel ausdrücklich zurück, statt ein Projekt ohne jede Phase anzulegen.

### Der Arzneimittelspender läuft in Phasen (2026-09-18)

Die Entwicklung des AMS ist keine Sammlung nebeneinanderliegender Pakete mehr,
sondern eine **Kette**: Anforderungsmanagement (abgeschlossen) → Laborprototypen
entwickeln (2026-10-01 bis 2027-02-28) → Erste Pilotvalidierung → MVP-Entwicklung
→ Erprobung klein → Full Redesign → Erprobung groß → CE-MDR. Eine Phase dauert
etwa fünf bis sechs Monate; die Arbeitspakete hängen darunter, und auf sie wird
gebucht.

Gefüllt ist bislang nur „Laborprototypen entwickeln" (AP01–AP07 aus dem
Arbeitsplan, 752 h je Gründer, 1.504 h gesamt). Die übrigen Phasen stehen leer —
absichtlich: Ein erfundenes Paket wäre in jeder Auslastung mitgezählt worden.

**Die Sachkosten aus AP05 (1.000 Euro Material) stehen im Beschreibungstext**
und nicht in einem eigenen Feld. Ein Kostenfeld am Paket für genau einen Fall
wäre Konfigurierbarkeit ohne zweiten Fall — und es tauchte in keiner
Finanzübersicht auf, weil die aus Kontoständen und Fixkosten rechnet. Kommt der
zweite Fall, wird die Grenze hier neu gezogen.

### `daten_einspielen --abgleichen`

Der Befehl konnte bis 2026-09-18 nur auf eine **leere** Datenbank einspielen.
Damit war die Datei `daten/sopharmis-daten.json` für einen laufenden Bestand
wertlos: Man hätte alles wegwerfen müssen, samt gebuchter Zeit. `--abgleichen`
zieht einen bestehenden Bestand aus der Datei nach.

**Wiedererkannt wird am Titel**, nicht an der `id` aus der Datei: Die steht
nirgends in der Datenbank, und ein zweites Feld nur zum Wiederfinden wäre ein
Schlüssel, den niemand pflegt und der beim ersten Umbenennen in der Oberfläche
falsch ist. Die Folge ist bewusst in Kauf genommen: Wer eine Phase in der
Oberfläche umbenennt, bekommt beim nächsten Abgleich eine zweite daneben.

**Ein Paket mit gebuchter Zeit wird nicht gelöscht, sondern „verworfen".**
`on_delete=PROTECT` steht zwischen Buchung und Paket, und weiches Löschen prüft
das nach — ein gelöschtes Paket machte seine Buchungen zu Waisen: in keiner
Liste mehr sichtbar, aber weiter im Zeitnachweis. Als „verworfen" nimmt es keine
neue Zeit mehr an, die alte bleibt auffindbar und umbuchbar. Der Befehl sagt es
laut; still wegzuräumen wäre falsch, weil die Entscheidung — umbuchen oder
stehenlassen — eine fachliche ist. Dieselbe Regel für die Phase darüber: Sie
bleibt stehen und rückt auf `RESTPLATZ` (900) ans Ende, statt mitten in der
Kette eine Position zu behaupten, die sie nicht mehr hat.

Konkret betrifft das **„Finanzierung beantragen"** — ein Paket aus der alten
Gliederung mit einer Buchung daran. Es steht als „verworfen" in der Restphase
„Entwicklung" am Ende des Projekts, bis jemand die Buchung umbucht.

### Laufzeit, Abschluss und Pensum (2026-09-18, Migration `0018`)

**Die Projektphase trägt `von`, `bis` und `abgeschlossen`.** Beide Daten dürfen
leer bleiben — eine Phase, die erst in zwei Jahren ansteht, hat noch keines, und
ein erfundenes stünde in jeder Hochrechnung.

`abgeschlossen` ist **ein eigenes Merkmal und nicht „`bis` liegt in der
Vergangenheit"**: Eine Phase läuft regelmäßig über ihr geplantes Ende hinaus.
Wäre das Datum die Sperre, fiele die Uhr an einem willkürlichen Morgen aus, ohne
dass jemand etwas entschieden hätte.

**Das Pensum ist ein eigenes Modell** (`Pensum`: Paket + Person + Stunden), kein
Feld am Paket und keine JSON-Liste darin. Im Arbeitsplan steht „AP02 — BG 270 h,
FD 140 h"; eine Gesamtzahl am Paket beantwortete nicht die Frage, die jemand am
Morgen wirklich hat — wie viel davon *er selbst* noch offen hat. Durch die Zahl
der Beteiligten teilen ginge nicht: Der eine trägt 270 Stunden, der andere 140.
Höchstens ein Eintrag je Paket und Person (`UniqueConstraint` auf die nicht
gelöschten); zwei wären zwei Pensen für dieselbe Arbeit, und keine Anzeige
könnte entscheiden, welches gilt. Stunden sind `Decimal` und gehen als
Zeichenkette hinaus.

**`Arbeitspaket.notiz` heißt jetzt `beschreibung`** (`RenameField`, nicht
entfernen und neu anlegen — `makemigrations` schlägt hier von sich aus das
Falsche vor, und die zehn Notizen an den Förderanträgen wären still weg
gewesen).

### Wer keine Zeit mehr annimmt

`Arbeitspaket.grund_gegen_buchung()` ist die **eine** Stelle, an der das steht,
und sie liefert einen Satz statt eines Wahrheitswerts: Die Antwort wird dem
Nutzer gezeigt, und „nicht buchbar" sagt ihm nicht, was er stattdessen tun soll.
Drei Gründe: weich gelöscht, Phase abgeschlossen, Status außerhalb von
`BUCHBARE_STAENDE`.

**Die Liste stand bis 2026-09-18 nur im Frontend** (`basis/start.ts`). Dort
räumte sie das Auswahlfeld auf und hielt nichts auf — ein `POST /api/zeiten/`
mit der Paketnummer ging durch, und die Zeit stand danach an einem Paket, das
seit Monaten zu war. Jetzt prüfen `_paket` (Start und Umbuchen) und der
`ZeitbuchungSerializer` (Nachtragen und Ändern); das Frontend liest
`paket.buchbar` vom Server, statt die Regel ein zweites Mal zu bauen.

Geprüft wird nur ein **neu gewähltes** Ziel. Eine Buchung, deren Phase inzwischen
abgeschlossen ist, bleibt änderbar — sonst wäre ein Tippfehler in der Uhrzeit für
immer eingefroren, und der einzige Ausweg wäre das Löschen der Zeit. Und die
laufende Uhr lässt sich noch stoppen: Ein Clock-out ohne Zielwechsel wählt kein
Paket.

### Stufen (überholt — seit 2026-09-18 entfernt, siehe oben)

Ein **Arbeitspaket** trägt seine eigene Stufenliste (Name + Dauer in Monaten). Beim
Anlegen wird sie aus der Vorlage der Phasenart kopiert und ist danach frei
änderbar — Namen wie Dauern.

**Warum am Paket und nicht an der Phase** (seit Migration `0004`, davor lag sie
eine Ebene höher): Eine Phase enthält Pakete verschiedenen Zuschnitts. Ein Antrag,
ein Prototyp und eine Doku laufen weder über dieselben Stufen noch über dieselben
Dauern. Eine Leiste für alle Pakete einer Phase zeigt für die meisten einen
Fortschritt, der so nie gemessen wurde.

**Warum kopieren statt vererben:** „je Paket anpassbar" wäre auch über eine
Vererbungskette mit Überschreibungen zu haben. Die müsste man aber bei jeder Anzeige
auflösen, und man sieht einem Paket dann nicht an, welche Stufen für es gelten.
Eine kopierte Liste ist ein Wert, kein Verweis — sie ist beim Lesen fertig.

Die drei Vorlagen (Namen sind bestätigt, Dauern sind der Stand aus dem Entwurf):

| Schlüssel | Stufen (Monate) |
|---|---|
| `dev` | Konzept 1 · Umsetzung 3 · Test 2 · Abschluss 1 |
| `fin` | Vorbereitung 1 · Einreichung 1 · Entscheidung 2 · Abrechnung 1 |
| `ziel` | Definition 1 · Abstimmung 1 · Verankert 1 |

Drei Entscheidungen dazu, die man dem Code sonst nicht ansieht:

- **Der Aufruf schickt nur den Namen der Vorlage**, nie ihren Inhalt
  (`POST /pakete/<id>/vorlage/`). Sonst stünden die Stufen ein zweites Mal im
  Frontend, und beim nächsten Nachbessern gäbe es zwei Fassungen davon.
- **Eine Vorlage setzt den Stand auf null.** „Stufe 3" heißt in einer anderen
  Leiste etwas anderes — ihn zu übernehmen wäre eine Behauptung.
- **Wer die Leiste kürzt, meint nicht den Stand:** Der wird gekappt, nicht mit
  einer Fehlermeldung abgewiesen. Sonst stünde ein Paket auf Stufe 4 von 2 und
  zeigte 100 %. Ein **ausdrücklich** mitgeschickter Stand außerhalb der Leiste
  wird weiter abgewiesen.
- **Eine geleerte Leiste wird nicht wieder befüllt.** Sie ist eine Entscheidung
  („dieses Paket hat keine Stufen"), keine Lücke — `save` füllt nur beim Anlegen.
- **Die Dauern werden beim Schreiben geprüft** (Name da, `monate` ganze Zahl
  0–120), nicht erst beim Rechnen. `fortschritt` machte aus einem Text in
  `monate` still eine 1 und lieferte eine falsche Prozentzahl — die sieht man ihr
  nicht an.

### Paketstatus

**Sieben Werte**, nicht die fünf aus dem JSON-Entwurf:
`offen · laeuft · eingereicht · zugesagt · fertig · verworfen · offene_frage`

Die fünf im JSON waren eine Vereinfachung. Für Förderanträge sind „eingereicht" und
„zugesagt" die entscheidenden Zwischenzustände — genau die, die man wissen will.

### Zeit

- Buchung hängt **am Arbeitspaket** (Pflicht), nicht am Projekt. Projekt und Phase
  ergeben sich daraus. Unteraufgaben bekommen keine eigenen Buchungen — eine Ebene
  reicht, sonst zerfällt jede Auswertung in zwei Töpfe.
- **Rundung auf 5 Minuten erst in der Auswertung**, nie beim Speichern. Gespeichert
  werden Start und Ende sekundengenau. Wer beim Erfassen rundet, kann die Rundung
  nicht mehr zurücknehmen, wenn die Regel sich ändert.
- **Nacherfassen ist eine eigene Funktion** mit eigenem Untermenü, kein Sonderfall im
  Clock-in. Vergessene Zeiten sind der Normalfall, nicht die Ausnahme.
- **Vergessener Clock-out:** Eine Buchung, die über das Tagesende hinausläuft, wird
  am Tagesende beendet und als **Entwurf** markiert. Sie muss beim nächsten Öffnen
  bestätigt oder korrigiert werden und zählt bis dahin in keiner Auswertung mit.
  Ein Entwurf ist damit sichtbar unfertig — besser als eine 14-Stunden-Buchung, die
  echt aussieht.
- Notiz beim Clock-out bleibt überspringbar (mit Rückfrage), so wie im Entwurf.
- Fremde Buchungen ändern dürfen Admin **und** Bearbeiter; löschen nur Admin.

### Geld

**Keine Abrechnung.** Kein Stundensatz, keine Umsatzsteuer, kein Rechnungsnummernkreis,
keine Förderabrechnung. Sopharmis ist förderfinanziert und stellt niemandem eine
Rechnung. Damit entfällt auch die im Startprompt beschriebene „eingefrorene
Rechnungsposition" — **es gibt derzeit keinen Beleg im System.** Die Grenze zwischen
gerechnet und eingefroren liegt aktuell also so: **alles wird gerechnet.**

Was es gibt:

- **Kontostand** als Stichtagswert. Beliebig viele Stichtage, jeder wird über sein
  Datum einem Monat zugeordnet. Kein Zwang, genau einen pro Monat zu haben.
- **Fixkosten** — der wiederkehrende Monatsbetrag. Basis für Verlauf und Prognose.
- **Monatskosten** — was in einem konkreten Monat tatsächlich angefallen ist.
- **Runway** wird gerechnet: Kontostand ÷ erwartete Monatskosten. Erwartet =
  Durchschnitt der letzten drei erfassten Monatskosten, solange es drei gibt, sonst
  die Fixkosten. *(So verstanden aus „mach da einfach was schlaues" — wenn die
  Prognose anders gemeint war, steht sie an einer Stelle in `socos/services/` und ist
  in fünf Minuten geändert.)*

### Zeitnachweis

**PDF-Export der Stunden eines Monats als saubere Tabelle** — je Person einzeln
herunterladbar und einmal für alle zusammen. Das ist der einzige Berichtsbedarf.

### Rollen

Drei Django-Gruppen. Entschieden wird ausschließlich serverseitig, die Schwellen
stehen an genau einer Stelle in `socos/berechtigung.py`.

| | Admin (Bernd, Florian) | Bearbeiter (Anna) | Leser (später) |
|---|---|---|---|
| Alles sehen, inkl. Finanzen und fremder Stunden | ✓ | ✓ | ✓ |
| Eigene Zeiten buchen und ändern | ✓ | ✓ | — |
| Fremde Zeiten ändern | ✓ | ✓ | — |
| Projekte, Phasen, Pakete, Kontakte pflegen | ✓ | ✓ | — |
| Finanzen eintragen | ✓ | — | — |
| Löschen | ✓ | — | — |
| Nutzer und Rollen verwalten | ✓ | — | — |

Der Leser sieht **alles**, auch Kontostand, Runway und die Stunden der anderen — so
ausdrücklich entschieden. Profil-Stammdaten (Adresse, Geburtsdatum) sieht nur man
selbst und der Admin.

### Regulatorik

Die Zeitdokumentation **muss auditierbar sein**.

- **Es gibt kein hartes Löschen.** Alles wird weich gelöscht: verschwindet aus den
  Listen, bleibt im Protokoll, ist für den Admin wiederherstellbar. **Ein** Mechanismus
  — kein zweiter Storno-Weg daneben, den man beim nächsten Modell vergisst.
- **Änderungsprotokoll: wer, wann, was, alt → neu je Feld.** Keine Begründungspflicht
  bei nachträglichen Änderungen.

### Vorerst nicht gebaut

- **Termine und Tasks** — bewusst zurückgestellt. Bernd geht die Liste erst durch.
- **Datenimport** aus `daten/sopharmis-daten.json` — die Datei wird erst gekürzt.
  Der Import kommt danach.
- **Fremdsysteme** (Kalender, Buchhaltung) — Kalender seit 2026-09-29 als Abo in
  eine Richtung; Buchhaltung weiterhin keine.

### Betrieb

- Domain: **socos.test.sopharmis.com** (Subdomain von sopharmis.com).
- VPS bei **Hetzner**, läuft seit 9. September 2026 — Einzelheiten in SERVER.md.
  Es ist der **Testauftritt**; eine getrennte Maschine für den echten Betrieb
  gibt es noch nicht.
- **Der DNS-Eintrag steht bei Cloudflare grau (DNS only), und das ist kein
  Versehen:** Universal SSL deckt nur eine Subdomain-Ebene ab, `socos.test.…`
  ist zwei. Orange scheitert schon am Handshake, und Let's Encrypt käme nicht
  durch. Begründung in SERVER.md.
- **Kopie außer Haus und Restore-Test** stehen seit 2026-11-04 (SERVER.md).

---

## 2026-09-08 — Die Marke: Wortmarke, Signet, Zeichen der Oberfläche

### Was gewählt wurde

**Klein einfarbig, groß zweifarbig.** In der Kopfleiste steht „SoCoS" in
Figtree 700 über einer Mono-Zeile — die *Bauweise* des Sopharmis-Logos (fett
oben, Schreibmaschine unten, beide auf eine Breite gezogen), nicht dessen
Schrift. *(Nachtrag 2026-09-09: Die Mono-Zeile ist aus der Kopfleiste heraus —
sie kostete dort achtzig Pixel und machte die Leiste bei 1280 px zweizeilig.
Auf der Anmeldeseite steht die Marke unverändert.)* Auf der Anmeldeseite steht dieselbe Marke groß, und dort sind die
beiden kleinen **o** kupfern: das Kürzel entziffert sich selbst als
**So**pharmis **Co**ntrolling **S**oftware.

**Warum nicht die Schrift des Mutterlogos** (DejaVu Sans Bold bzw. Verdana
Bold, beide auf dem Bitstream-Vera-Skelett): Sie kommt in der Anwendung sonst
nirgends vor und stünde zwischen lauter Figtree wie eingeklebt. Dazu kommt die
Lizenz — Verdana-Konturen dürfen nicht weitergegeben werden; frei wären nur
DejaVu (Vera-Lizenz) oder Figtree (OFL). *(Nachtrag 2026-09-12: Die Schrift der
Oberfläche ist jetzt Archivo — siehe den Eintrag zur neuen visuellen Sprache.
Das Argument bleibt dasselbe, nur der Name der Umgebungsschrift ändert sich.)*

**Signet: vier abgestufte Balken** — Projekt · Projektphase · Arbeitspaket ·
Unteraufgabe; der kupferne ist das Arbeitspaket, die Ebene, an der die Uhr
hängt. Ein „S" im Quadrat wäre bei 16 px lesbarer gewesen, hätte neben
„SoCoS · Sopharmis" in der Kopfleiste aber dieselbe Auskunft ein drittes Mal
gegeben.

### Vier Fallen, die dabei aufgefallen sind

**Die Maße des Signets sind alle durch 4 teilbar.** Bei 16 px ist eine
Rastereinheit (von 64) genau ein Viertelpixel. Die erste Fassung — Balkenhöhe
7, Abstand 5, Rand 10 — lag auf 1,75 Pixeln je Balken; im Reiter wurde daraus
ein grauer Verlauf statt vier Balken. Mit Höhe 8, Abstand 8, Rand 4 fällt jede
Kante auf eine ganze Pixelgrenze. *(Abstand und Rand sind am 2026-09-13 wieder
gefallen — siehe den Eintrag „Das Zeichen bekommt einen Rand" oben. Die Regel
„durch 4 teilbar" hat dabei zum zweiten Mal einen Fehler gefangen.)*

**`/favicon.svg` an der Wurzel käme nie an.** Die letzte Route in
`konfiguration/urls.py` fängt alles ab, was nicht `api/`, `admin/`, `static/`
oder `medien/` ist — ein Favicon an der Wurzel bekäme die React-Seite
ausgeliefert. Die Symboldateien liegen deshalb in `statisch/` und werden über
`/static/` geholt. Der Ordner steht **vor** `frontend/dist` in
`STATICFILES_DIRS`.

**Feste Pfade statt `static`-Tag auf der Anmeldeseite.** Die Ablage arbeitet
mit einem Manifest (`CompressedManifestStaticFilesStorage`), und das kennt
eine Datei erst nach `collectstatic`. Der Tag hat den Test der Anmeldeseite
sofort umgeworfen. Genau diese Seite muss aber stehen, bevor irgendetwas
gebaut ist. `collectstatic` legt neben der Datei mit Prüfsumme auch die unter
ihrem echten Namen ab — `/static/favicon.svg` findet also beides.

**Die Geometrie des Signets steht an einer Stelle:** `socos/marke.py`. Von
dort erzeugt `python manage.py symbole` das SVG, das ICO und das
Apple-Touch-Icon, und derselbe Modul liefert dem Zeitnachweis die Balken für
den PDF-Kopf. Kopfleiste und Anmeldeseite zeichnen nichts nach, sondern binden
`favicon.svg` als Bild ein. Nachgezeichnet wäre das Zeichen beim ersten
Nachbessern an einer der vier Stellen falsch — und man sähe es im Reiter oder
auf einem Blatt, das schon verschickt ist.

### Zeichen der Oberfläche

Sechzehn Zeichen in `frontend/src/bausteine/Zeichen.tsx`, selbst gezeichnet:
ein Raster (24), eine Strichstärke, Farbe von `currentColor`; die Regeln
stehen in `bausteine.css`, nicht je Zeichen. Sie ersetzen unter anderem die
getippten Pfeile `↑ ↓ ✕ ▾ ▸` — Schriftzeichen, die auf jedem Gerät anders
aussehen und in keiner Größe zum Rest passen.

Das Zeichen für „Projekt" ist mit Absicht die Abstufung aus dem Signet. Der
Knopf „Paket wählen" hat seines wieder verloren: Damit stand dasselbe
Balkenbild dreimal in einer Leiste.

## 2026-09-07 — Betriebsfunktionen: sichtbare Fehler, Team, Protokoll

Drei Dinge, ohne die sich die Anwendung nicht sauber betreiben lässt:

**Ein fehlgeschlagenes Speichern war unsichtbar.** Der Knopf reagierte, die
Zeile änderte sich nicht, und niemand wusste, ob es geklappt hat. Bei einer
Zeiterfassung heißt das: jemand glaubt, seine Stunden seien gebucht, und sie
sind es nicht. `basis/meldungen.ts` zeigt jetzt jeden schreibenden Fehlschlag
als Banner — mit einem Satz, der sagt, was los ist (409 nennt, was im Weg
steht). **Nur schreibende Aufrufe**; lesende haben ihren Weg über `Zustand`,
sonst stünde bei jedem Netzwackler ein Banner im Bild. Ein Fehler verschwindet
nicht von selbst, eine Erfolgsmeldung nach vier Sekunden schon: Ein Fehler, den
man wegblinzeln kann, wird übersehen.

**Eine abgelaufene Sitzung führt jetzt von überall zur Anmeldung**, nicht nur
beim ersten Abruf. Sonst klickt jemand weiter und wundert sich, warum nichts
gespeichert wird.

**Nutzerverwaltung und Änderungsprotokoll** stehen auf der Profilseite. Rollen
vergeben und Konten stilllegen darf nur der Admin — und **nicht für sich
selbst**: Sonst nimmt sich der letzte Admin versehentlich die Rechte und kommt
an die Verwaltung nicht mehr heran. Konten werden nie gelöscht, nur stillgelegt;
an ihnen hängen Zeiten, die im Nachweis stehen bleiben müssen.

**Kein Anlegeformular für Konten im Browser.** Das bleibt bei `nutzer_anlegen`
und `nutzer_passwort` an der Kommandozeile. Ein Formular hieße, dass irgendwann
jemand ein Passwort in ein Feld tippt — und damit in den Browserverlauf und in
den Passwortspeicher.

---

## 2026-09-07 — UI/UX-Durchgang: fünf gemessene Befunde

Vollständiger Durchgang an 1280×800 und 375×812, hell und dunkel, mit
Probedaten. **Gemessen statt geschaut** — per Skript im Browser, weil Augenmaß
genau die Fehler übersieht, die knapp danebenliegen.

1. **Die Grautöne aus dem Entwurf fallen durch WCAG AA.** `#7C8A8C` erreicht
   auf Weiß 3,58:1, `#8B979A` sogar nur 3,00:1 — verlangt sind 4,5:1 für Text
   unter 18 px. Und genau in diesen Tönen stehen die 11-px-Beschriftungen über
   jeder Karte, also der kleinste Text der Anwendung. Ersetzt durch `#5A6668`
   und `#5E6A6C`; die halten 4,5:1 auf Weiß, Seitengrund und leiser Fläche und
   behalten den Farbton. **Das ist eine bewusste Abweichung vom verbindlichen
   Entwurf** — Bernd weiß davon.
   `socos/tests/test_kontrast.py` rechnet die ganze Palette nach, ohne Browser.

2. **Handy-Regeln standen mitten in der Datei.** `.feld-klein { min-height: 34px }`
   stand *nach* dem Media-Query und hat die 44 px darin stillschweigend
   gewonnen — der Knopf war zu klein, und im Stylesheet sah beides richtig aus.
   Alle Handy-Regeln stehen jetzt in **einem** Block am Ende von
   `bausteine.css`, mit dem Grund als Kommentar darüber.

3. **Die Stufenleiste lief am Handy über den Rand.** Vier Stufen nebeneinander
   passen nicht in 375 px. Sie wird dort zur Liste — waagrecht scrollen wäre
   schlechter, weil die letzte Stufe genau die ist, die man antippt, um ein
   Paket auf „fertig" zu setzen.

4. **Runway zeigte „10.8 Mon."** — Punkt statt Komma. Dasselbe hatte der
   Zeitnachweis mit „26.25 Stunden".

5. Logo-Knopf 35 px, Inline-Änderfelder 24–32 px, die drei PDF-Knöpfe schoben
   die Karte über den Rand. Alles auf 44 px bzw. umbrechend.

Die Prüfung selbst: kein waagrechtes Scrollen der Seite, jedes Fingerziel
≥ 44 px, Eingabefelder ≥ 16 px (darunter zoomt iOS), nichts läuft aus seinem
Kasten, und jedes Text-auf-Grund-Paar erreicht sein AA-Verhältnis.

---

## 2026-09-07 — Die Oberfläche steht

Dashboard, Projekt, Zeit, Kontakte und Profil, dazu die Kopfleiste mit der
laufenden Uhr. Kein CSS-Rahmenwerk, keine Icon-Bibliothek; alle Farben kommen
aus `farben.css`, und ein Test verbietet Hex-Werte in Komponenten.

Entscheidungen, die man dem Code sonst nicht ansieht:

- **Kein react-router.** Fünf Seiten und eine einzige Unterseite. Ein Rahmenwerk
  brächte mehr Begriffe mit, als die Anwendung Wege hat. Welche Unterseite es zu
  welcher Seite gibt, steht in `router.ts` in `UNTERSEITEN`; was dort nicht steht,
  wird beim Lesen des Pfades verworfen. Sonst hinge an einer erfundenen zweiten
  Stufe eine Ansicht in einem Zustand, den niemand vorgesehen hat.
- **Alles Ändern steht unter `/projekt/bearbeiten`, nichts in der Übersicht.**
  Anlegen, Umordnen und Entfernen standen als Knöpfe in jeder Zeile und haben die
  Ansicht zugestellt — beim Lesen sind sie Rauschen, und der Papierkorb neben einem
  Paket ist einer zu viel. Dasselbe galt für die Texte: Ein Klick auf eine
  Überschrift machte ein Eingabefeld auf, auch wenn man nur lesen wollte. Die
  Übersicht kann darum nur noch **arbeiten** — Status, Stufenstand, Haken,
  Clock-in —, alles Schreiben von Text und Struktur sitzt im Bearbeiten.
  **Beide Modi sind dieselben Komponenten mit einem Schalter (`bearbeiten`), keine
  zweite Ansicht** — die zweite wird beim nächsten neuen Feld vergessen, und dann
  steht in der Übersicht etwas, das im Bearbeiten fehlt.
- **Ein Knopf am rechten Rand, kein Reiterpaar.** Zwei Reiter behaupten zwei
  gleichrangige Ansichten; es gibt aber eine Ansicht und einen Sonderzustand, in
  den man selten geht. Den Knopf sieht nur, wer bearbeiten darf — die Schwelle
  selbst bleibt serverseitig.
- **Projektkarten stehen nebeneinander, sobald der Platz für zwei Spalten reicht**
  (`minmax(min(420px, 100%), 1fr)`). Das `min(…, 100%)` ist nicht Zierat: Mit
  nacktem `420px` wäre die Spur am Handy breiter als das Fenster und die Seite
  scrollte waagrecht.
- **Die Uhr zählt aus dem Startzeitpunkt hoch**, nicht aus einem eigenen
  Zähler. Ein Zähler, der bei 0 beginnt, zeigt nach einem Neuladen eine falsche
  Dauer — und genau dann schaut jemand hin.
- **Nach jeder Änderung werden alle betroffenen Abrufe verworfen**, statt
  einzelne Einträge im Zwischenspeicher nachzuziehen. Das Nachziehen wäre eine
  zweite Stelle, an der steht, was eine Buchung mit einer Projektsumme macht.
- **Ein zweiter Klick auf dieselbe Stufe nimmt sie zurück.** Sonst käme man von
  einem Fehlgriff nur über den Umweg der Nachbarstufe wieder weg.
- **Die Phasenart wird nur angezeigt, wenn sie etwas hinzufügt.**
  „Entwicklung Entwicklung" ist Rauschen, das man beim Lesen aussortiert.
- **Das Überspringen der Clock-out-Notiz fragt einmal nach.** Eine erzwungene
  Notiz führt dazu, dass „x" eingetragen wird — und dann steht überall „x".

Geprüft an 1280×800 und 375×812, hell und dunkel, mit Daten und ohne. Die
Probedaten für die Sichtprüfung wurden danach hart entfernt, samt ihrer
Protokolleinträge: Die Anwendung startet leer, Daten kommen aus `daten/`.

---

## 2026-09-07 — Weiches Löschen ging an `PROTECT` vorbei

Beim Bauen der Schnittstelle aufgefallen: Ein Projekt ließ sich löschen, obwohl
Zeitbuchungen daran hingen. `on_delete=PROTECT` greift nämlich nur beim echten
Löschen — weiches Löschen ist für die Datenbank ein `UPDATE`, und der Schutz
läuft dabei ins Leere. Die Buchungen wären Waisen geworden: in keiner Liste mehr
sichtbar, aber weiter in der Datenbank und in jedem Nachweis.

`Basismodell.geschuetzte_verweise()` prüft das jetzt von Hand und wirft
`ProtectedError`; die zentrale Fehlerübersetzung macht daraus die 409, die es
schon gab. Weich Gelöschtes hält dabei **nicht** dagegen — sonst ließe sich nach
dem ersten Löschen nie wieder etwas entfernen.

`queryset.delete()` läuft dafür Zeile für Zeile statt als ein `UPDATE`. Das ist
langsamer und bei drei Nutzern völlig gleichgültig; ein Sammel-Update risse
genau die Beziehungen auf, die der Schutz verhindern soll.

## 2026-09-07 — Decimal wurde in der API stillschweigend zu float

`COERCE_DECIMAL_TO_STRING` deckt nur Felder ab, die durch einen Serializer
laufen. Ein `Decimal` in einem gewöhnlichen dict — etwa im Dashboard — machte
DRF kommentarlos zu einem `float`. Der Fehler wäre unsichtbar geblieben:
`10000.0` sieht aus wie `"10000.00"`.

Dafür gibt es jetzt `socos/renderer.py`. **Beides wird gebraucht**, die
Einstellung und der Renderer.

---

## 2026-09-07 — Ohne Sitzung führte die Oberfläche in eine Sackgasse

Wer `/` ohne Anmeldung öffnete, bekam von `/api/ich/` eine 403 mit
`not_authenticated`. Das Frontend zeichnete daraus „Das hat nicht geklappt" —
eine Fehlerseite ohne Weg zur Anmeldung. Das Gerüst war damit fertig, aber
nicht benutzbar.

`frontend/src/basis/anmeldung.ts` schickt jetzt bei **`not_authenticated`** zur
Anmeldung und hängt den Weg als `?next=` an. Bei `permission_denied`
ausdrücklich **nicht**: Dort steht die Sitzung, und wer zur Anmeldung geschickt
wird, verliert sie für nichts und landet danach wieder auf derselben verwehrten
Seite. Genau dafür gibt es das `code`-Feld an der 403.

Nebenbei: Im Dunkelmodus stand weiße Schrift auf dem aufgehellten Türkis des
Knopfes — 2,3:1. Dafür gibt es jetzt `--auf-marke` in beiden Paletten.

**Falle, die dabei eine Stunde gekostet hätte:** `runserver --noreload` hält
Vorlagen im Zwischenspeicher fest. Eine geänderte `anmelden.html` wurde weiter
in der alten Fassung ausgeliefert. Steht in CLAUDE.md.

---

## 2026-09-06 — Python 3.12 statt 3.14

Lokal liegen 3.12 und 3.14. Genommen wird **3.12**: Django 5.2 nennt 3.10–3.13 als
unterstützt, und bei 3.14 hängt man an Wheels, die es für Randabhängigkeiten noch
nicht überall gibt. Es gibt keinen Grund, das Risiko für nichts einzugehen.

---

## Offene Punkte

- [x] **Kopie außer Haus** — seit 2026-11-04 wöchentlich auf die eigene
      Synology, unverschlüsselt (siehe Eintrag von dem Tag). Kommt je ein
      fremder Anbieter als Ziel dazu, muss verschlüsselt werden.
- [x] **Restore-Test mit Datum** in SERVER.md — 2026-11-04 bestanden. Ein Restore ohne Test ist kein Backup.
- [ ] **Zeitbuchung auf Unteraufgaben** — vorerst bewusst nicht (gebucht wird
      aufs Paket). Bernd hält sich offen, das später zu ändern. Der Umbau wäre
      ein nullbares Feld `unteraufgabe` an `Zeitbuchung` plus eine Entscheidung,
      wie eine Auswertung dann beide Ebenen zusammenfasst.
- [ ] Termine/Tasks: Modell festlegen, sobald Bernd die Liste gekürzt hat.
      **Events sind das nicht** — sie haben keine Uhrzeit und keine Erinnerung.
      Wer das später baut, soll sie nicht dafür umwidmen.
- [ ] **AMS-Monitor auf eine eigene Subdomain** (oder weg, wenn Patient 0
      durch ist). Solange er unter `/ams-monitor/` am SoCoS-Host hängt, läuft
      sein Skript im Ursprung von SoCoS (Eintrag 2026-12-12). Braucht DNS und
      Deploy — Bernd.
- [ ] Datenimport bauen, sobald `daten/sopharmis-daten.json` bereinigt ist.
