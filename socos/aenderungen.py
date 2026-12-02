"""
Was sich in SoCoS geändert hat — die **einzige** Stelle, an der das steht.

Von hier lebt beides: das Fenster, das nach der Anmeldung aufgeht, wenn jemand
etwas noch nicht gesehen hat, und die Rubrik „Änderungen" in der Doku. Zwei
Listen liefen auseinander, und die zweite fiele niemandem auf — gelesen wird
immer nur die, die gerade aufgeht.

**Nur größere Änderungen kommen hier hinein** — ein neues Modul, ein Ablauf,
der anders geht, etwas, das wegfällt oder umzieht. Dann im selben Commit.
Kleinigkeiten nicht: Ein Fenster, das wegen eines umbenannten Knopfs aufgeht,
wird bald ungelesen weggeklickt. Ein Eintrag ist kein Commit-Text: Er sagt einem Nutzer, was er
jetzt anders machen kann, nicht welche Datei angefasst wurde.

Die Version ist das Datum (`JJJJ-MM-TT`). Sie sortiert sich damit selbst und
beantwortet nebenbei die Frage „seit wann" — ein hochgezählter Zähler täte das
nicht und müsste gepflegt werden. Zwei Änderungen an einem Tag bekommen **einen**
Eintrag mit zwei Punkten, keine zweite Version.

Die Liste steht **neueste zuerst**.
"""

VERSIONEN = [
    {
        "version": "2026-12-02",
        "titel": "Aufgaben mit Meeting und Personen",
        "punkte": [
            {
                "titel": "Woran eine Aufgabe hängt",
                "text": (
                    "Unter „Bezug“ hängst du eine Aufgabe an ein Meeting und an Personen — tippen, Enter nimmt "
                    "den ersten Treffer. Über der Tafel gibt es eine Suche, die auch Meetingtitel, Namen und "
                    "Häuser findet."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "Aufgaben am Meeting und bei der Person",
                "text": (
                    "Die Meetingseite und jede Personenkachel zeigen ihre Aufgaben; abhaken geht gleich dort. "
                    "Was du dort neu anlegst, hängt schon am Meeting oder an der Person und steht auf der Tafel "
                    "bei den Admins — ein Tipp auf ein Kürzel in der Zeile wählt jemanden vorher ab."
                ),
                "wo": "meetings",
            },
        ],
    },
    {
        "version": "2026-11-28",
        "titel": "Was ein Gerät kostet",
        "punkte": [
            {
                "titel": "Stückliste: Produkte und Gerätekosten",
                "text": (
                    "Je Bauteil trägst du zwei, drei Produkte mit Preis ein und wählst eines; oben steht, was ein "
                    "Gerät damit kostet. Druckteile, Schrauben und Kleinteile sind je eine Zeile, die aufklappt — "
                    "die Liste zeigt vor allem, was zugekauft wird."
                ),
                "wo": "module/stueckliste",
            },
        ],
    },
    {
        "version": "2026-11-27",
        "titel": "Stückliste und Kosten statt Bestellungen",
        "punkte": [
            {
                "titel": "Bestellungen und Zulieferer sind weg",
                "text": (
                    "Körbe, Sortiment, Archiv und die Zulieferer waren zu unübersichtlich und sind samt Inhalt "
                    "aus der Leiste verschwunden. Was darin stand, liegt in den Sicherungen von vor diesem Tag."
                ),
            },
            {
                "titel": "Kosten einer Phase",
                "text": (
                    "In der Projektphase gibt es neben „Antrag“ den Reiter „Kosten“: je Rechnung eine Zeile und ein "
                    "Betrag. Alles über 200 € ist grün und anrechenbar; zwei Balken zeigen, wie viel vom Rahmen — "
                    "bei der KWF-Umsetzung 7.000 € — ausgegeben und wie viel davon anrechenbar ist."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Die Stückliste",
                "text": (
                    "Unter Arbeit · Stückliste stehen alle Bauteile aus dem CAD nach Baugruppe. Bei Kaufteilen "
                    "siehst du Lager, was unterwegs ist und was fehlt; je Teil eine Zeitleiste der Bestellungen. "
                    "Druckteile und Schrauben haben nur eine Notiz."
                ),
                "wo": "module/stueckliste",
            },
        ],
    },
    {
        "version": "2026-11-19",
        "titel": "Praktikanten: Meine Aufgaben",
        "punkte": [
            {
                "titel": "Hauptstrang, Nebenstränge, To-Dos",
                "text": (
                    "Unter Praktikanten steht jetzt zuerst „Meine Aufgaben“: je Praktikant ein Hauptstrang "
                    "und Nebenstränge, jeder mit Ziel, Stunden und To-Dos, oben als Linien gezeichnet. "
                    "Wer selbst Stränge hat, landet auf seiner Seite; alle anderen wählen, wessen sie sehen wollen."
                ),
                "wo": "module/praktikum-aufgaben",
            },
            {
                "titel": "Stunden direkt auf den Strang",
                "text": (
                    "Ein Strang ist ein gewöhnliches Arbeitspaket — „Start“ auf der eigenen Seite oder im "
                    "neuen Baustein „Mein Praktikum“ der Übersicht lässt die Uhr darauf laufen. Wer einen "
                    "Strang hat, bekommt den Baustein von selbst als ersten."
                ),
                "wo": "start",
            },
            {
                "titel": "Die Sonstigen Ideen sind To-Dos",
                "text": (
                    "Die Kachel „Sonstige Ideen“ ist weg. Was dort stand, steht jetzt unter To-Dos, mit dem "
                    "Umfang „Größer“ — bitte bei Gelegenheit nachschätzen. Die Haupt-Aufgabenstellungen stehen "
                    "jetzt hinten, davor kommt Platz für die Einschulung."
                ),
                "wo": "module/praktikum-todos",
            },
        ],
    },
    {
        "version": "2026-11-18",
        "titel": "Zeit: Kalender neben der Liste",
        "punkte": [
            {
                "titel": "Wo noch Stunden fehlen",
                "text": (
                    "Neben deinen Buchungen steht der Monat als Kalender: grün ab 8 Stunden, orange darunter, "
                    "rot, wenn an einem Werktag nichts gebucht ist. Ein Klick auf einen roten Tag öffnet das "
                    "Nachtragen gleich für diesen Tag."
                ),
                "wo": "zeit",
            },
        ],
    },
    {
        "version": "2026-11-16",
        "titel": "Runway-Planung: Ausgaben und Kontostand",
        "punkte": [
            {
                "titel": "Fixkosten und Ausgaben getrennt",
                "text": (
                    "Fixkosten und Ausgaben haben je ein eigenes Register. Bei den Ausgaben zeigen Jahr und "
                    "Quartal oben, was darin fällig ist, mit Summen. Die Kategorie wählst du aus sechs, "
                    "jede mit ihrer Farbe; am Griff links ziehst du eine Position nach oben oder unten."
                ),
                "wo": "module/runway",
            },
            {
                "titel": "Auswählen, was mitrechnet",
                "text": (
                    "„Auswahl“ öffnet neben der Linie alle Fixkosten und Ausgaben. Was du dort abwählst, "
                    "bleibt im Plan, rechnet aber nicht mit — die Linie zeigt sofort, was es ausmacht. "
                    "Die Überbrückung steht jetzt unter den Registern."
                ),
                "wo": "module/runway",
            },
            {
                "titel": "Kontostand von heute",
                "text": (
                    "„Kontostand“ ganz oben trägt den Bankstand von heute ein; ab diesem Tag rechnet der Plan "
                    "weiter. Was davor lag, verschwindet aus Fixkosten und Ausgaben — „Vergangene zeigen“ "
                    "holt es zurück."
                ),
                "wo": "module/runway",
            },
        ],
    },
    {
        "version": "2026-11-12",
        "titel": "Bestellungen",
        "punkte": [
            {
                "titel": "Sammelbestellungen je Lieferant",
                "text": (
                    "Unter Extern · Bestellungen hat jeder Lieferant einen Korb, in den alle über die Wochen "
                    "hineinlegen: Link einfügen, SoCoS schlägt den Namen vor, Menge dazu. Was einmal drin war, "
                    "bleibt im Sortiment und ist beim nächsten Mal ein Klick. Mails mit dem Hersteller hängen "
                    "als .eml am Lieferanten."
                ),
            },
            {
                "titel": "Zusammenfassung für Claude, dann ins Archiv",
                "text": (
                    "„Zusammenfassung kopieren“ liefert den Text, mit dem Claude in Chrome den Warenkorb füllt — "
                    "beim Händler die Anfrage um ein Angebot. Nach dem Bestellen „Als bestellt markieren“: Der "
                    "Korb wandert ins Archiv und ist leer für die nächste Runde."
                ),
            },
        ],
    },
    {
        "version": "2026-11-09",
        "titel": "Praktikanten: drei Kacheln und To-Dos",
        "punkte": [
            {
                "titel": "Aus den Praktikantenstellen werden die Praktikanten",
                "text": (
                    "Unter Ablage heißt der Eintrag jetzt „Praktikanten“ und öffnet drei Kacheln: "
                    "Haupt-Aufgabenstellungen, Sonstige Ideen und neu To-Dos. Die Aufgabenstellungen "
                    "und Ideen sind dieselben wie bisher."
                ),
                "wo": "module/praktikanten",
            },
            {
                "titel": "To-Dos für zwischendurch",
                "text": (
                    "Kleine Arbeitspakete, die uns einfallen — eine LinkedIn-Seite anlegen, ein Thema "
                    "wieder aufnehmen. Jedes bekommt einen Umfang vom Vormittag bis „größer“, und die "
                    "Liste steht danach geordnet, damit Praktikanten finden, was in ihre freie Zeit passt."
                ),
                "wo": "module/praktikum-todos",
            },
        ],
    },
    {
        "version": "2026-11-06",
        "titel": "Förderplanung",
        "punkte": [
            {
                "titel": "Alle Förderungen auf einer Zeitachse",
                "text": (
                    "Unter Förderungen steht neben „Auslastung“ jetzt „Planung“: je Antrag, wann wir "
                    "schreiben, einreichen, wann entschieden wird und wann das Projekt liefe — oben der "
                    "Fokus nach Priorität, darunter die weiteren Möglichkeiten. Ein Klick auf den Namen "
                    "öffnet die Daten zum Eintragen, die Balken lassen sich ziehen."
                ),
                "wo": "module/foerderungen/planung",
            },
        ],
    },
    {
        "version": "2026-10-21",
        "titel": "Notizen im Verlauf, Förderanträge mit Beginn und Ende",
        "punkte": [
            {
                "titel": "Calls und Mails in einem Fenster",
                "text": (
                    "Über dem Verlauf eines Kontakts stehen jetzt „Call“ und „Mail“, auf einem Event "
                    "„Gespräch eintragen“. Das Fenster hat ein großes Feld für Notizen, und mit "
                    "„Aufzählung“ oder „Nummeriert“ werden daraus Punkte — Enter setzt sie fort."
                ),
                "wo": "kontakte",
            },
            {
                "titel": "Einträge lassen sich ändern",
                "text": (
                    "Ein Klick auf den Titel eines Eintrags oder auf den Stift daneben öffnet ihn wieder. "
                    "Wer was geändert hat, steht im Änderungsprotokoll."
                ),
                "wo": "kontakte",
            },
            {
                "titel": "Der Förderzeitraum steht oben im Antrag",
                "text": (
                    "Unter dem Titel stehen jetzt geplanter Beginn und geplantes Ende. Der Zeitplan reicht genau "
                    "von einem zum anderen, jeder Monat fängt am Tag des Beginns an — bei Beginn 19.10. läuft M1 "
                    "bis 18.11. Der Regler für die Monate im Zeitplan fällt weg; die Länge ergibt sich aus dem Ende."
                ),
                "wo": "module/foerderungen",
            },
        ],
    },
    {
        # Der 20. und nicht der 19.: Der Eintrag vom 19. ist schon ausgeliefert
        # und von beiden gesehen — Punkte, die dort dazukämen, gingen nie auf.
        "version": "2026-10-20",
        "titel": "Die Übersicht, ein neues Menü, eine neue Optik",
        "punkte": [
            {
                "titel": "Start und Dashboard sind jetzt die Übersicht",
                "text": (
                    "Die erste Seite zeigt Bausteine: deine Aufgaben, wer auf uns wartet, die nächsten Termine, "
                    "Thoughts, Anträge und mehr — vorgeschlagen aus dem, woran du in den letzten 30 Tagen "
                    "gearbeitet hast. Über „Anpassen“ ganz unten ziehst du sie zurecht, nimmst dazu oder weg."
                ),
                "wo": "start",
            },
            {
                "titel": "Das Menü ordnet nach dem, was du tun willst",
                "text": (
                    "Links stehen jetzt Arbeit, Extern und Geld. Thoughts, Förderungen und Runway-Planung "
                    "haben eigene Einträge — „Module“ gibt es nicht mehr. Designentscheidungen "
                    "und Praktikantenstellen liegen unter Ablage, die aufklappt, wenn der Zeiger darüber steht."
                ),
                "wo": "doku/ueberblick",
            },
            {
                "titel": "Die Uhr erscheint, wenn sie läuft",
                "text": (
                    "Unten links und am Handy über der Fußleiste steht die Uhr nur noch während einer Buchung. "
                    "Am Handy führt die Fußleiste jetzt zu Übersicht, Aufgaben, Kontakten und Thoughts."
                ),
            },
            {
                "titel": "Projektplanung ist jetzt Teil der Projektseite",
                "text": (
                    "Unter dem Gantt geht die gewählte Phase auf: je Paket eine Zeile mit Antragsmonaten, "
                    "Stunden je Person, Status und ▶, aufgeklappt die Aufgaben. Zeitplan und Antrag sind "
                    "Reiter daneben. Im Gantt stehen nur noch Phasen mit Zeitraum."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Zeit buchen in einer Zeile",
                "text": (
                    "Oben auf der Zeitseite: Paket wählen, Start — oder auf „Nachtragen“ umschalten. Die zuletzt "
                    "bebuchten Pakete stehen mit ▶ darunter. Die Liste zeigt deine Zeit eines Monats nach Tagen, "
                    "jede Buchung mit ▶ zum Weitermachen."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Runway-Planung mit weniger Text",
                "text": (
                    "Die Erklärungen stehen hinter dem ⓘ neben Kennzahl, Register und Feld — antippen oder mit "
                    "der Maus darüberfahren. Die Rechenannahmen stehen in der Doku."
                ),
                "wo": "module/runway",
            },
            {
                "titel": "Weichere Ecken, neue Schrift",
                "text": (
                    "Die Farben bleiben, Ecken und Schrift sind neu, und die Leiste ist hell. Text steht etwas "
                    "größer, Zahlen bleiben untereinander bündig."
                ),
            },
        ],
    },
    {
        "version": "2026-10-19",
        "titel": "Suchen und Anlegen überall gleich",
        "punkte": [
            {
                "titel": "Neues anlegen über den Knopf rechts",
                "text": (
                    "Auf Events, Meetings und Kontakten steht das Formular zum Anlegen nicht mehr "
                    "dauerhaft über der Liste. „Neues Event“, „Neues Meeting“ oder „Neue Organisation“ "
                    "rechts neben der Suche öffnet es; Enter legt an, Esc bricht ab."
                ),
                "wo": "events",
            },
            {
                "titel": "Eine Suche für alle Listen",
                "text": (
                    "Jede Suche zeigt jetzt, wie viel sie findet, und leert sich mit dem Kreuz oder Esc. "
                    "Die Taste „/“ springt von überall auf der Seite hinein. Neu: Das Archiv der Aufgaben "
                    "lässt sich durchsuchen."
                ),
                "wo": "aufgaben/archiv",
            },
        ],
    },
    {
        "version": "2026-10-15",
        "titel": "Neues Modul: Designentscheidungen",
        "punkte": [
            {
                "titel": "Designentscheidungen festhalten",
                "text": (
                    "Unter Module · Designentscheidungen hältst du fest, was am Produkt wie entschieden "
                    "wurde, warum, welche Wege es noch gab und was das für die Sicherheit heißt. Jede "
                    "Entscheidung bekommt eine feste Nummer wie DE-007. „PDF für die Akte“ lädt alle "
                    "entschiedenen als ein Dokument für die technische Dokumentation."
                ),
                "wo": "module/design",
            },
        ],
    },
    {
        "version": "2026-10-13",
        "titel": "Projekte als Gantt, Projektplanung",
        "punkte": [
            {
                "titel": "Die Projektseite ist ein Gantt",
                "text": (
                    "Jedes Projekt zeigt seine Phasen jetzt auf einer Zeitachse, mit einem Strich für "
                    "heute. Balken ziehen verschiebt eine Phase, ein Klick auf sie öffnet ihre Planung, "
                    "und „Zurück“ führt wieder ins Projekt. Die Pakete einer Phase zeigt ein Klick rechts "
                    "auf ihre Zahl — statt der langen Liste."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Neues Modul: Projektplanung",
                "text": (
                    "Unter Module · Projektplanung — oder mit einem Klick auf eine Phase — planst du die "
                    "Aufgaben jedes Pakets im Gantt und siehst, was als Nächstes dran ist. Hängt ein "
                    "Förderantrag an der Phase, stehen seine Stunden, Ziele und Ergebnisse als Maßstab daneben."
                ),
                "wo": "module/planung",
            },
            {
                "titel": "Der Projekt-Gantt auf dem Dashboard",
                "text": (
                    "Wo bisher die Verteilung auf Projekte stand, zeigt das Dashboard jetzt die Phasen "
                    "aller Projekte mit dem Strich für heute. Ein Klick auf eine Phase öffnet ihre Planung."
                ),
                "wo": "dashboard",
            },
        ],
    },
    {
        "version": "2026-10-09",
        "titel": "Thoughts übersichtlicher, SPG Academy entfernt",
        "punkte": [
            {
                "titel": "Erledigtes klappt ein",
                "text": (
                    "Was am Anfang eines Themas schon erledigt ist, liegt jetzt als eine Kachel "
                    "„… erledigt“ da — auf der Sternkarte und in den Strängen. Ein Klick klappt "
                    "es auf, und über dem ersten Schritt steht dann „einklappen“."
                ),
                "wo": "module/thoughts",
            },
            {
                "titel": "Fertige Themen abschließen",
                "text": (
                    "Ist in einem Thema alles erledigt, nimmt „Abschließen“ im Blatt des Themas "
                    "es von der Karte. Es steht dann in der Seitenspalte unter „Abgeschlossen“ "
                    "und lässt sich von dort wieder aufnehmen."
                ),
                "wo": "module/thoughts",
            },
            {
                "titel": "Die SPG Academy ist weg",
                "text": (
                    "Lean Model Canvas, Business Plan Lite und Vision Statement wurden nicht "
                    "genutzt und sind aus den Modulen verschwunden, samt ihrem Inhalt. Die drei "
                    "Abgaben auf der Tafel bleiben stehen, bis du sie abhakst oder entfernst."
                ),
                "wo": "module",
            },
        ],
    },
    {
        "version": "2026-10-07",
        "titel": "Förderauslastung",
        "punkte": [
            {
                "titel": "Alle Anträge übereinander",
                "text": (
                    "Unter Förderungen führt der Knopf „Auslastung“ auf eine Seite, die "
                    "bewilligte und eingereichte Anträge auf einer Zeitachse übereinanderlegt: "
                    "wann welches Paket läuft und wer in welchem Monat wie viele Stunden hat. "
                    "Ein Klick auf einen Monat schlüsselt ihn auf."
                ),
                "wo": "module/foerderungen/auslastung",
            },
            {
                "titel": "Entwürfe rundherum planen",
                "text": (
                    "Schalte oben „Entwurf“ dazu, und der Antrag, an dem du schreibst, liegt "
                    "mit drin. Mit ‹ › schiebst du seinen Beginn um einen Monat und siehst "
                    "sofort, wo noch Luft ist. Hinter dem Zahnrad trägst du ein, wie viele "
                    "Stunden jemand im Monat für Förderprojekte hat."
                ),
                "wo": "module/foerderungen/auslastung",
            },
            {
                "titel": "Drittleister und Personen aus dem Team",
                "text": (
                    "Im Antrag steht jetzt, ob wir Förderwerber oder Drittleister sind. Beim "
                    "Drittleister sind die Stunden unser geschätzter Aufwand und kein Geld. "
                    "Die Person bei den Stunden wählst du aus dem Team, damit die Auslastung "
                    "sie aus allen Anträgen zusammenzählt."
                ),
                "wo": "module/foerderungen",
            },
        ],
    },
    {
        "version": "2026-10-05",
        "titel": "Förderungen, ein neues Modul",
        "punkte": [
            {
                "titel": "Förderanträge an einem Ort",
                "text": (
                    "Unter Module · Förderungen steht das Pflegeinnovationsprogramm NÖ "
                    "mit seiner Richtlinie in Kürze, den Fragen an die Förderstelle "
                    "und unseren zwei Anträgen. Je Antrag siehst du auf einen Blick, "
                    "wie viel Geld er belegt und was noch fehlt."
                ),
                "wo": "module/foerderungen",
            },
            {
                "titel": "Arbeitspakete auf einer Zeitleiste",
                "text": (
                    "Im Antrag stehen die Arbeitspakete als Balken. Ziehen verschiebt "
                    "sie, ein Klick auf den Betrag ändert ihn. Die Summe läuft gegen "
                    "die 50.000 € des Programms mit."
                ),
                "wo": "module/foerderungen",
            },
            {
                "titel": "FFG, aws und KWF",
                "text": (
                    "Die Förderungen sind jetzt nach Fördergeber geordnet. Neben dem "
                    "Land Niederösterreich stehen FFG, aws und KWF mit den Programmen, "
                    "die für uns in Frage kommen — je mit Höchstbetrag und den "
                    "Bedingungen von der Seite des Fördergebers."
                ),
                "wo": "module/foerderungen",
            },
        ],
    },
    {
        "version": "2026-09-29",
        "titel": "SoCoS im eigenen Kalender",
        "punkte": [
            {
                "titel": "Events und Meetings im Kalender",
                "text": (
                    "Unter Software · Integrationen steht ein Link, den du in "
                    "deinem Kalender abonnierst — etwa in Proton Calendar. Dann "
                    "stehen dort alle Events und Meetings mit Zeit und Ort. Die "
                    "Anleitung steht gleich daneben."
                ),
                "wo": "integrationen",
            },
            {
                "titel": "Uhrzeiten an Events, Pflicht bei Meetings",
                "text": (
                    "Ein Event kann jetzt Beginn und Ende haben — ohne steht es "
                    "als ganzer Tag im Kalender. Ein neues Meeting braucht eine "
                    "Uhrzeit, damit es im Kalender an der richtigen Stelle steht."
                ),
                "wo": "events",
            },
        ],
    },
    {
        "version": "2026-09-28",
        "titel": "Aufgaben als eine Liste, und Thoughts",
        "punkte": [
            {
                "titel": "Was drängt, steht oben",
                "text": (
                    "Die Aufgaben stehen jetzt in einer Liste, nach Fälligkeit "
                    "geordnet — Überfälliges ganz oben. Oben wählst du, wessen "
                    "Aufgaben du siehst: Meine, Alle, eine Person oder Allgemein."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "Eine Aufgabe für mehrere",
                "text": (
                    "Eine Aufgabe kann jetzt mehreren gehören und steht dann bei "
                    "jedem. Wenn du ins Feld „Neue Aufgabe“ tippst, wählst du "
                    "darunter, für wen — und eine Frist: morgen, in 3, 7 oder 14 Tagen."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "Bearbeiten direkt in der Zeile",
                "text": (
                    "Ein Tipp auf eine Aufgabe klappt sie auf: Text, Priorität, "
                    "Personen und Frist. Jede Änderung gilt sofort. Erledigtes "
                    "steht nicht mehr unter der Liste, sondern im Reiter „Archiv“."
                ),
                "wo": "aufgaben/archiv",
            },
            {
                "titel": "Neu: Thoughts",
                "text": (
                    "Unter Module · Thoughts stehen unsere Themenfelder als Karte: "
                    "was darin ansteht und wer an wem hängt. Rechts steht immer, "
                    "was gerade wartet und was als Nächstes frei ist."
                ),
                "wo": "module/thoughts",
            },
            {
                "titel": "Gedanken festhalten und verbinden",
                "text": (
                    "Oben tippst du einen Gedanken ein — mit „Gründung:“ davor landet "
                    "er gleich in diesem Thema. Tab hängt den nächsten Schritt an; den "
                    "Kreis am Rand einer Kachel ziehst du auf eine andere, um sie zu verbinden."
                ),
                "wo": "doku/module",
            },
        ],
    },
    {
        "version": "2026-09-26",
        "titel": "Neues Modul: Praktikantenstellen",
        "punkte": [
            {
                "titel": "Themen für Praktika",
                "text": (
                    "Unter Module · Praktikantenstellen sammelst du die "
                    "Haupt-Aufgabenstellungen: „+ Thema“, Titel, Kurzbeschreibung "
                    "und Punkte, ein Punkt je Zeile."
                ),
                "wo": "module/praktikum",
            },
            {
                "titel": "Vom Thema zum Aushang",
                "text": (
                    "„Für ein LLM kopieren“ gibt dir den Auftrag samt Thema. Die "
                    "Antwort fügst du unter „Ausschreibung“ ein — „PDF“ macht daraus "
                    "einen Aushang auf einer Seite mit Briefkopf und Kontakt "
                    "info@sopharmis.com."
                ),
                "wo": "doku/module",
            },
            {
                "titel": "Themen als Kacheln",
                "text": (
                    "Die Haupt-Aufgabenstellungen stehen als Kacheln, zwei je Zeile, "
                    "mit „Für ein LLM kopieren“, „PDF“ und „Bearbeiten“ gleich darauf. "
                    "Ein Klick auf die Kachel öffnet die eigene Seite des Themas."
                ),
                "wo": "module/praktikum",
            },
            {
                "titel": "Sonstige Ideen",
                "text": (
                    "Neben den Haupt-Aufgaben gibt es eine Liste für Ideen, die es "
                    "noch nicht sind. „Zur Haupt-Aufgabe“ macht aus einer Idee eine "
                    "Kachel, mit allem, was schon an ihr steht."
                ),
                "wo": "module/praktikum-todos",
            },
            {
                "titel": "Ein neuer Aushang",
                "text": (
                    "Das PDF einer Ausschreibung ist neu gesetzt: Überschriften in "
                    "der Firmenschrift, jeder Abschnitt mit dem Titel links und den "
                    "Punkten rechts, die Aufgaben nummeriert, der Kontakt in einem "
                    "dunklen Kasten unten."
                ),
                "wo": "module/praktikum",
            },
        ],
    },
    {
        "version": "2026-09-25",
        "titel": "SPG Academy: Vision Statement",
        "punkte": [
            {
                "titel": "Das Vision Statement",
                "text": (
                    "Die SPG Academy hat einen dritten Teil: den einen Satz "
                    "„Our Vision is …“, schon eingetragen. Unter „Bearbeiten“ "
                    "markierst du die drei Kernstellen fett, indem du sie in "
                    "**zwei Sternchen** fasst."
                ),
            },
        ],
    },
    {
        "version": "2026-09-23",
        "titel": "Anhänge am Meeting, besseres Protokoll aus dem LLM",
        "punkte": [
            {
                "titel": "Anhänge bis 12 MB",
                "text": (
                    "Eine Datei am Meeting darf jetzt höchstens 12 MB groß sein. "
                    "Ist eine Mail größer, lass beim Hochladen ihre Anhänge weg — "
                    "dann wird nur die Mail selbst abgelegt."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Alle fünf Tage neu anmelden",
                "text": (
                    "Eine Anmeldung hält jetzt fünf Tage statt zwei Wochen. Danach "
                    "fragt SoCoS wieder nach dem Passwort — damit ein verlorenes "
                    "oder offen liegendes Gerät nicht lange Zugang hat."
                ),
            },
            {
                "titel": "Dateien und E-Mails am Meeting",
                "text": (
                    "Unter „Anhänge“ hängst du Dateien an ein Meeting — per Knopf "
                    "oder indem du sie auf die Karte ziehst. Eine E-Mail als .eml "
                    "(aus Apple Mail oder Outlook einfach herausziehen) zeigt Absender, "
                    "Datum und ihren Text gleich an."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Mails öffnen sich im Fenster",
                "text": (
                    "Ein Klick auf eine angehängte Mail zeigt sie in einem Fenster — "
                    "Absender, Empfänger, Datum und Text, daneben der Knopf zum "
                    "Herunterladen."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Anhänge einer Mail: mit oder ohne",
                "text": (
                    "Hat eine Mail selbst Anhänge, fragt SoCoS beim Hochladen, ob sie "
                    "mit sollen. Ohne sie wird nur die Mail abgelegt — welche Anhänge "
                    "es gab, steht dann in ihrem Text."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Der LLM-Auftrag ist neu",
                "text": (
                    "Das Protokoll kommt jetzt mit Kurzfassung, einem Abschnitt je "
                    "Thema und Aufgaben mit Wer und bis wann. Namen schreibt das "
                    "Modell nach den eingetragenen Personen und ihren Rollen, und der "
                    "Text angehängter Mails geht als Hintergrund mit — was darin "
                    "erbeten wurde und im Termin nicht vorkam, steht am Ende."
                ),
                "wo": "meetings",
            },
        ],
    },
    {
        "version": "2026-09-22",
        "titel": "Personas, Mittellinie, Business Plan als Überblick",
        "punkte": [
            {
                "titel": "Personas bei Customer Segments",
                "text": (
                    "Im Fenster zu Customer Segments legst du jetzt Personas an — "
                    "Steckbriefe erfundener Personen mit Alter, Geschlecht, "
                    "Einkommen, Beruf, Wohnort, Bedürfnissen und Problemen, und "
                    "ob sie Nutzer oder Kunde sind. Auf der Leinwand stehen sie "
                    "unter den Punkten, im PDF auf einer eigenen Seite."
                ),
            },
            {
                "titel": "Product links, Market rechts",
                "text": (
                    "Eine gestrichelte Linie teilt die Leinwand in der Mitte, und "
                    "darunter sagt eine Zeile, was sie trennt: links das Produkt, "
                    "rechts der Markt."
                ),
            },
            {
                "titel": "Größeres Fenster zum Bearbeiten",
                "text": "Das Fenster zu einem Feld ist deutlich breiter — lange Punkte stehen in einer Zeile.",
            },
            {
                "titel": "Business Plan Lite: Überblick statt Schreibfläche",
                "text": (
                    "Geschrieben wird der Plan im Dokument, das abgegeben wird. In "
                    "SoCoS stehen jetzt die drei Abgaben — 12.10., 27.10. und final "
                    "am 19.11. — und je Abschnitt, was hineingehört und ob er offen, "
                    "im Entwurf oder fertig ist. Ein Tipp auf den Stand dreht ihn weiter."
                ),
            },
            {
                "titel": "Aufgaben mit Frist",
                "text": (
                    "Ein Tipp auf eine Aufgabe öffnet ein kleines Fenster: Dort änderst "
                    "du den Text und setzt eine Frist. Die Frist steht unter der Aufgabe, "
                    "mit Datum und wie viele Tage bleiben — in der letzten Woche dunkel, "
                    "danach rot. Die drei Abgaben des Business Plan Lite stehen schon "
                    "mit Frist unter Allgemein."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "Business Plan Lite: was hinein muss",
                "text": (
                    "Je Abschnitt stehen jetzt Stichworte aus der Vorlage der SPG — "
                    "was er abdecken muss — und wie viele Seiten er haben soll."
                ),
            },
        ],
    },
    {
        "version": "2026-09-21",
        "titel": "Module — und die SPG Academy als erstes",
        "punkte": [
            {
                "titel": "Neu unter Intern: Module",
                "text": (
                    "Zusätzliche Werkzeuge stehen jetzt unter Intern · Module. "
                    "Ein Klick darauf zeigt alle Module auf einen Blick und klappt "
                    "sie in der Leiste auf. Fehlt eines, meldet es unter "
                    "Wünsche & Fehler."
                ),
                "wo": "module",
            },
            {
                "titel": "SPG Academy: das Lean Model Canvas",
                "text": (
                    "Die Ergebnisse aus dem Workshop kommen jetzt auf eine Leinwand "
                    "mit den neun Feldern, nummeriert wie in der SPG Academy. Ein "
                    "Klick auf ein Feld öffnet es: Enter beginnt den nächsten "
                    "Punkt, und mit den Pfeilen unten gehst du Feld für Feld weiter. "
                    "Die Leinwand gehört dem Vorhaben Sopharmis Arzneimittelspender "
                    "und steht immer da — auch leer, mit allen Fragen. Als PDF gibt "
                    "es sie auch."
                ),
            },
            {
                "titel": "Zweiter Workshop: Business Plan Lite",
                "text": (
                    "In der SPG Academy schaltest du oben zwischen Lean Model "
                    "Canvas und Business Plan Lite um. Der Plan hat acht "
                    "Abschnitte — von Executive Summary bis Tips & Tricks —, "
                    "bearbeitet wird er wie die Leinwand, und als PDF kommt er "
                    "als Dokument heraus."
                ),
            },
            {
                "titel": "Jedes Feld sagt, was verlangt ist",
                "text": (
                    "Im Fenster zu The Problem, Customer Segments, Unique Value "
                    "Propositions, The Solution, Unfair Advantage und Channels steht "
                    "über den Fragen jetzt die "
                    "Aufgabe aus den Vorbereitungsvideos — etwa „höchstens drei "
                    "Probleme“ oder „eine Persona anlegen“."
                ),
            },
        ],
    },
    {
        "version": "2026-09-18",
        "titel": "Projektphasen statt Bereiche — und das Protokoll am Stück",
        "punkte": [
            {
                "titel": "Der Balken zeigt gebuchte Zeit gegen das Pensum",
                "text": (
                    "Die Stufenleiste (Konzept · Umsetzung · Test · Abschluss) "
                    "ist weg — sie hat nichts gemessen. Jedes Arbeitspaket "
                    "zeigt jetzt, wie viel seines Pensums schon gebucht ist: "
                    "in der Zeile die Summe, aufgeklappt je Person. Ohne "
                    "Pensum steht nur die gebuchte Zeit da."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Phasen haben einen Stand und lassen sich zuklappen",
                "text": (
                    "Eine Phase ist offen, läuft oder ist abgeschlossen — "
                    "umgestellt wird das unter „Bearbeiten“. Aufgeklappt ist, "
                    "was läuft; die anderen sagen in der Zeile, was drin ist. "
                    "Auch Pakete klappen von selbst nur auf, wenn Zeit darauf "
                    "gebucht ist oder sie laufen. Das Overhead-Projekt steht "
                    "quer über den anderen — ein Knopf, kein Baum. Dort landen "
                    "Networking, Meetings und alles, was zu keinem Paket gehört."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Das Protokoll wird hinter dem Stift bearbeitet",
                "text": (
                    "Über dem Protokoll steht jetzt „Bearbeiten“. Der Stift "
                    "öffnet ein Fenster mit allen Abschnitten auf einmal — "
                    "Speichern und Abbrechen bleiben beim Scrollen oben "
                    "stehen. Wer daneben klickt, ohne gespeichert zu haben, "
                    "wird gefragt, statt den Text zu verlieren. Die Abschnitte "
                    "auf der Seite selbst sind jetzt nur noch zum Lesen da."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Auf eine abgeschlossene Phase läuft keine Uhr mehr",
                "text": (
                    "Eine Projektphase lässt sich abschließen. Danach nimmt "
                    "keines ihrer Arbeitspakete mehr Zeit an — weder über die "
                    "Uhr noch über das Nachtragen. Was schon gebucht ist, "
                    "bleibt änderbar, und eine laufende Uhr lässt sich noch "
                    "stoppen."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Stunden je Arbeitspaket und Person",
                "text": (
                    "Ein Arbeitspaket kann festhalten, wie viele Stunden für "
                    "wen darin vorgesehen sind — im Arbeitsplan steht das als "
                    "„AP02: BG 270 h, FD 140 h“. Die Phase bekommt dazu "
                    "Beginn und Ende."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Aus dem „Bereich“ wird die „Projektphase“",
                "text": (
                    "Die Ebene zwischen Projekt und Arbeitspaket heißt jetzt "
                    "Projektphase. Sie ist das auch: ein Abschnitt mit Anfang, "
                    "Ende und Pensum, auf den der nächste folgt. An den Daten "
                    "ändert sich nichts — alle Pakete und Buchungen hängen "
                    "dort, wo sie vorher hingen."
                ),
                "wo": "projekt",
            },
            {
                "titel": "Eine Kachel statt zwei breiter Felder",
                "text": (
                    "„Organisation“ und „Lose Person“ stehen jetzt geteilt in "
                    "einer Kachel, die so breit ist wie „Zeit nachtragen“ — "
                    "links die Organisation, rechts die Person ohne "
                    "Organisation. Vorher nahm dieses Paar die doppelte "
                    "Breite ein."
                ),
            },
        ],
    },
    {
        "version": "2026-09-17",
        "titel": "Meetings: die Vorbereitung geht mit, das Protokoll lässt sich verwerfen",
        "punkte": [
            {
                "titel": "Die Vorbereitung geht mit zum LLM",
                "text": (
                    "„Für ein LLM kopieren“ nimmt jetzt auch die Vorbereitung "
                    "mit — in einem eigenen Block, als Plan gekennzeichnet. "
                    "Das Modell darf daraus nichts „besprochen“ machen; was "
                    "geplant war und nicht zur Sprache kam, landet in einem "
                    "letzten Abschnitt „Nicht zur Sprache gekommen“."
                ),
                "wo": "doku/meetings",
            },
            {
                "titel": "Die Vorbereitung klappt unter das Protokoll",
                "text": (
                    "Sobald ein Protokoll steht, rückt es ganz nach oben; "
                    "Vorbereitung und Mitschrift stehen zugeklappt darunter, "
                    "so wie sie entstanden sind."
                ),
                "wo": "meetings",
            },
            {
                "titel": "„Verwerfen“ macht das Übernehmen rückgängig",
                "text": (
                    "Oben am Protokoll steht ein Knopf „Verwerfen“. Er nimmt "
                    "alle Abschnitte weg, Mitschrift und Vorbereitung stehen "
                    "wieder oben, und du kannst neu aufbereiten. Vorher wird "
                    "gefragt."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Personen zum Meeting: tippen statt aufklappen",
                "text": (
                    "Unter „Mit wem“ steht statt des Aufklappmenüs ein "
                    "Suchfeld. Zwei, drei Buchstaben reichen — darunter "
                    "erscheinen die drei besten Treffer, nach Name, Haus oder "
                    "Funktion. Enter nimmt den ersten, und das Feld bleibt "
                    "für die nächste Person offen."
                ),
                "wo": "meetings",
            },
        ],
    },
    {
        "version": "2026-09-15",
        "titel": "Meetings, Ideen — und das Nachtragen von Zeit",
        "punkte": [
            {
                "titel": "Neu: Extern · Meetings",
                "text": (
                    "Eine Seite je Besprechung: oben, was wir aus dem Termin "
                    "holen wollen, darunter das Feld zum Mitschreiben, danach "
                    "das Protokoll. Ein Meeting lässt sich anlegen, bevor "
                    "feststeht, wer kommt — Personen und Häuser trägst du "
                    "später nach."
                ),
                "wo": "meetings",
            },
            {
                "titel": "Die Mitschrift speichert sich selbst",
                "text": (
                    "Während des Meetings gibt es keinen Speichern-Knopf: Das "
                    "Feld sichert nach einer kurzen Schreibpause, beim "
                    "Wegklicken und wenn du die App wechselst. Darunter "
                    "steht, wann zuletzt gespeichert wurde. Schließt du den "
                    "Tab, während etwas offen ist, fragt der Browser nach."
                ),
                "wo": "doku/meetings",
            },
            {
                "titel": "Aus der Mitschrift ein lesbares Protokoll",
                "text": (
                    "„Für ein LLM kopieren“ legt die Mitschrift samt Auftrag "
                    "in die Zwischenablage — die Regeln darin sagen dem "
                    "Modell, dass es nichts erfinden und nichts weglassen "
                    "darf. Das Ergebnis fügst du zurück ein; SoCoS zerlegt es "
                    "an den Überschriften in Abschnitte, die danach einzeln "
                    "änderbar und verschiebbar sind."
                ),
                "wo": "doku/meetings",
            },
            {
                "titel": "Meetings stehen im Verlauf beim Kontakt",
                "text": (
                    "Bei einer Person und bei ihrem Haus steht ein Meeting in "
                    "derselben Liste wie Mails und Telefonate, mit einem Pfeil "
                    "dorthin. Das gilt nur für die Personen, die am Meeting "
                    "eingetragen sind — ein Grund mehr, sie nachzutragen."
                ),
                "wo": "kontakte",
            },
            {
                "titel": "Neu: die Ideenliste",
                "text": (
                    "Rechts über der Aufgabentafel steht jetzt „Ideenliste“ "
                    "mit der Zahl der offenen Ideen. Dort schreibst du auf, "
                    "was möglich wäre und noch nicht entschieden ist — die "
                    "Tafel bleibt damit das, was jetzt zu tun ist."
                ),
                "wo": "aufgaben/ideen",
            },
            {
                "titel": "Aus einer Idee wird eine Aufgabe",
                "text": (
                    "„Auf die Tafel“ verschiebt die Idee unverändert nach "
                    "„Allgemein“ — kein Abtippen, und im Protokoll steht, wer "
                    "das entschieden hat. Der Haken daneben legt sie unter "
                    "„Vom Tisch“, von wo du sie jederzeit zurückholst."
                ),
                "wo": "doku/aufgaben",
            },
            {
                "titel": "Start liegt jetzt auf dem Logo",
                "text": (
                    "Der eigene Menüeintrag „Start“ ist weg; zur Startseite "
                    "kommst du über das SoCoS-Zeichen ganz oben in der "
                    "Leiste. Das schafft Platz für die Rubriken darunter. Am "
                    "Handy steht „Start“ weiter in der Fußleiste."
                ),
                "wo": "start",
            },
            {
                "titel": "Zeit nachtragen geht wieder",
                "text": (
                    "Der Knopf „Nachtragen“ hat mit „Fehler 400 — dieses Feld "
                    "ist zwingend erforderlich“ geantwortet, und zwar jedes "
                    "Mal: Der Server wollte eine Person genannt bekommen, das "
                    "Formular schickte keine mit. Ohne Angabe buchst du jetzt "
                    "für dich selbst."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Ein Tag, zwei Uhrzeiten — und die Dauer daneben",
                "text": (
                    "Statt zweimal Datum und Uhrzeit trägst du den Tag einmal "
                    "ein und danach nur noch „von“ und „bis“. Die Knöpfe "
                    "daneben (15 min, 30 min, 1 h, 2 h, 8 h) setzen das Ende "
                    "vom Beginn aus; darunter steht, wie lang die Buchung "
                    "wird. Eine Uhrzeit vor dem Beginn zählt als Folgetag — "
                    "und der steht dann dabei."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Dieselbe Zeit für mehrere Personen",
                "text": (
                    "Unter „Für wen“ hakst du an, wer dabei war. Aus einem "
                    "Meeting zu dritt wird ein Eintrag statt drei, und jede "
                    "Person bekommt ihre eigene Buchung. Vorgewählt bist du "
                    "selbst."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Das Arbeitspaket suchst du jetzt",
                "text": (
                    "Das Auswahlmenü ist weg. Im Feld stehen die zuletzt "
                    "bebuchten Pakete oben, jedes mit seinem Projekt darunter; "
                    "tippen filtert, und die Wörter dürfen in beliebiger "
                    "Reihenfolge kommen. Das gilt auch beim Clock-out und beim "
                    "Ändern einer Buchung."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Weniger Kacheln auf der Startseite",
                "text": (
                    "„Event anlegen“ und „Zahlen & Runway“ stehen dort nicht "
                    "mehr — beides erreichst du über die Leiste links. "
                    "„Organisation erfassen“ und „Person ohne Organisation“ "
                    "liegen jetzt zu zweit in einer Kachel nebeneinander: Es "
                    "ist derselbe Griff, nur mit und ohne Haus dahinter. Neu "
                    "dazugekommen ist „Aufgaben“."
                ),
                "wo": "start",
            },
        ],
    },
    {
        "version": "2026-09-14",
        "titel": "Die Aufgabentafel — und Zeit ohne Paketsuche",
        "punkte": [
            {
                "titel": "Neu: Intern · Aufgaben",
                "text": (
                    "Eine gemeinsame Tafel mit einer Spalte „Allgemein“ und "
                    "einer je Person. Hineinschreiben und Enter drücken, auf "
                    "die Priorität tippen zum Weiterdrehen, Haken zum "
                    "Abhaken — sortiert wird nach Priorität. Jeder sieht und "
                    "ändert alles."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "Am Handy ist das Ende einer Seite wieder erreichbar",
                "text": (
                    "Die letzte Zeile jeder langen Liste lag bisher hinter "
                    "der Uhr und der Fußleiste und ließ sich nicht antippen. "
                    "Unter jeder Seite steht jetzt genug Platz."
                ),
            },
            {
                "titel": "Spalten, die du selten brauchst, kannst du zuklappen",
                "text": (
                    "Der Pfeil rechts in der Spaltenüberschrift legt sie als "
                    "schmalen Streifen an den Rand. Das gilt nur für deinen "
                    "Browser — die anderen sehen die Tafel weiter so, wie sie "
                    "sie eingerichtet haben."
                ),
                "wo": "aufgaben",
            },
            {
                "titel": "„Ohne Paket starten“",
                "text": (
                    "Neben „Paket wählen“ steht jetzt ein zweiter Knopf — in "
                    "der Leiste unten, auf der Startseite und über der "
                    "Buchungsliste. Er startet die Uhr sofort; die Zeit läuft "
                    "so lange auf das Projekt „Overhead“."
                ),
                "wo": "zeit",
            },
            {
                "titel": "Umbuchen beim Clock-out",
                "text": (
                    "Im Fenster, das nach der Notiz fragt, steht jetzt auch "
                    "das Arbeitspaket. Wer dort eines wählt, bucht die Zeit "
                    "dorthin um — wer nichts ändert, lässt sie stehen."
                ),
            },
            {
                "titel": "Das Paket einer Buchung lässt sich ändern",
                "text": (
                    "„Ändern“ in der Buchungsliste öffnet jetzt auch das "
                    "Arbeitspaket, und zwar für jede Buchung. Ein Fehlgriff "
                    "beim Start war bisher nur über Entfernen und Nachtragen "
                    "zu beheben."
                ),
                "wo": "zeit",
            },
        ],
    },
    {
        "version": "2026-09-13",
        "titel": "Doku, Neuigkeiten, Wünsche & Fehler",
        "punkte": [
            {
                "titel": "Das Zeichen von SoCoS ist neu",
                "text": (
                    "Die vier Balken stehen jetzt auf dunklem Grund mit "
                    "gestreuten Farbsplittern und haben ringsum Luft — am "
                    "iPhone hat der Homescreen dem obersten Balken bisher die "
                    "Enden abgeschnitten. Wer SoCoS schon auf dem Homescreen "
                    "liegen hat, muss die Kachel einmal löschen und neu "
                    "ablegen; das alte Bild bleibt sonst liegen."
                ),
            },
            {
                "titel": "Die Fragezeichen sind weg",
                "text": (
                    "Die kleinen ?-Zeichen neben den Beschriftungen gibt es nicht "
                    "mehr. Was dort stand, steht jetzt vollständig und an einem "
                    "Ort unter „Software · Doku“ — nachlesbar, statt nur dort, wo "
                    "man gerade steht."
                ),
                "wo": "doku",
            },
            {
                "titel": "Dieses Fenster",
                "text": (
                    "Nach jeder Änderung an SoCoS geht beim nächsten Anmelden "
                    "einmal dieses Fenster auf — und danach nie wieder für "
                    "dieselbe Änderung. Alles Ältere steht in der Doku unter "
                    "„Änderungen“."
                ),
                "wo": "doku/aenderungen",
            },
            {
                "titel": "Wünsche und Fehler melden",
                "text": (
                    "Unter „Software · Wünsche & Fehler“ kann jeder etwas "
                    "eintragen — ein Fehler, der aufgefallen ist, oder ein Wunsch. "
                    "Den Stand (angenommen, in Arbeit, erledigt) setzt ein Admin; "
                    "erledigt wird mit der Version vermerkt, in der es drin ist."
                ),
                "wo": "rueckmeldungen",
            },
        ],
    },
]

#: Die neueste Version. Steht an einem Ort, weil drei Stellen sie brauchen:
#: das Konto, das als „gesehen" markiert wird, die neue Rückmeldung, die noch
#: keine Erledigung hat, und der Fuß der Doku.
NEUESTE = VERSIONEN[0]["version"] if VERSIONEN else ""


def seit(gesehen_bis):
    """
    Die Versionen, die nach `gesehen_bis` gekommen sind — neueste zuerst.

    Ein leeres `gesehen_bis` heißt „hat noch nie etwas gesehen": Dann kommt
    alles. Neue Konten starten deshalb auf `NEUESTE` (siehe
    `NutzerVerwaltung.create_user`) — wer heute dazukommt, braucht keine
    Führung durch die Änderungen der Monate davor, sondern die Doku.
    """
    return [v for v in VERSIONEN if v["version"] > (gesehen_bis or "")]


def punkte_seit(gesehen_bis):
    """
    Dasselbe, aber flach: eine Seite je Punkt, in der Reihenfolge, in der das
    Fenster sie zeigt — **älteste zuerst**.

    Wer zwei Versionen verpasst hat, soll sie in der Reihenfolge lesen, in der
    sie entstanden sind; sonst steht die Korrektur vor dem, was sie korrigiert.
    """
    flach = []
    for fassung in reversed(seit(gesehen_bis)):
        for punkt in fassung["punkte"]:
            flach.append({**punkt, "version": fassung["version"]})
    return flach
