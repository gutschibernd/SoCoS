/**
 * Die Doku — was die Anwendung kann und wie sie gemeint ist.
 *
 * **Warum es diese Seite gibt:** Bis hierher hingen die Erklärungen als
 * Fragezeichen neben einzelnen Beschriftungen. Das ist die richtige Form für
 * „was heißt dieses Feld", aber die falsche für „wie arbeite ich damit": Wer
 * die Frage stellt, bevor er auf der Seite steht, findet die Antwort nicht,
 * und wer sie zweimal gelesen hat, überfährt sie nie wieder.
 *
 * Eine Seite mit einem Untermenü links, jede Rubrik mit eigenem Weg und
 * eigenem Lesezeichen. Die Einstellungen trugen dieselbe Bauart bis
 * 2026-11-19; dort sind es drei kurze Rubriken mit breiten Tabellen, hier elf
 * zum Nachschlagen — für elf passt die Leiste, für drei war sie Platz für nichts.
 *
 * **Der Text steht hier und nicht in einer Datendatei.** Er ist Markup — Listen,
 * Zeichen, Statusfarben, der Baum —, und als Zeichenkette in einer Tabelle
 * verlöre er genau das, was ihn lesbar macht. Die einzige Ausnahme ist die
 * Rubrik „Änderungen": Die kommt aus `socos/aenderungen.py`, weil sie dieselbe
 * Liste ist, aus der das Fenster nach der Anmeldung lebt.
 */

import { useAenderungen } from "../basis/daten";
import { DOKUTEILE, type Dokuteil, type Seite } from "../basis/router";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Zeichen, type ZeichenName } from "../bausteine/Zeichen";
import { Zustand } from "../basis/Zustand";

const TEILE: { teil: Dokuteil; titel: string }[] = [
  { teil: "ueberblick", titel: "Überblick" },
  { teil: "zeit", titel: "Zeit buchen" },
  { teil: "aufgaben", titel: "Aufgaben" },
  { teil: "projekt", titel: "Projekt & Fortschritt" },
  { teil: "kontakte", titel: "Kontakte" },
  { teil: "events", titel: "Events" },
  { teil: "meetings", titel: "Meetings" },
  { teil: "module", titel: "Module" },
  { teil: "geld", titel: "Geld & Runway" },
  { teil: "rechte", titel: "Rollen & Sicherung" },
  { teil: "aenderungen", titel: "Änderungen" },
];

export function Doku({
  unter,
  wechseln,
}: {
  unter: string | null;
  wechseln: (seite: Seite, unter?: string | null) => void;
}) {
  const gewaehlt = (DOKUTEILE as readonly string[]).includes(unter ?? "")
    ? (unter as Dokuteil)
    : "ueberblick";

  return (
    <div className="einstellungen">
      <nav className="untermenue" aria-label="Doku">
        {TEILE.map((t) => (
          <a
            key={t.teil}
            href={`/doku/${t.teil}`}
            aria-current={t.teil === gewaehlt ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              wechseln("doku", t.teil);
            }}
          >
            {t.titel}
          </a>
        ))}
      </nav>

      <div className="spalte">
        {gewaehlt === "ueberblick" && <Ueberblick wechseln={wechseln} />}
        {gewaehlt === "zeit" && <ZeitDoku />}
        {gewaehlt === "aufgaben" && <AufgabenDoku />}
        {gewaehlt === "projekt" && <ProjektDoku />}
        {gewaehlt === "kontakte" && <KontakteDoku />}
        {gewaehlt === "events" && <EventsDoku />}
        {gewaehlt === "meetings" && <MeetingsDoku />}
        {gewaehlt === "module" && <ModuleDoku />}
        {gewaehlt === "geld" && <GeldDoku />}
        {gewaehlt === "rechte" && <RechteDoku />}
        {gewaehlt === "aenderungen" && <AenderungenDoku />}
      </div>
    </div>
  );
}

/* --- Die Bausteine der Doku ---------------------------------------------- */
/*
 * Fünf Formen, mehr nicht: Karte mit Vorspann, Begriffskacheln, nummerierte
 * Schritte, Baum, Merksatz. Jede weitere Form wäre eine Gestaltungsfrage mehr
 * beim nächsten Absatz — und die Doku würde davon nicht klarer.
 */

function Abschnitt({
  zeichen,
  titel,
  vorspann,
  children,
}: {
  zeichen: ZeichenName;
  titel: string;
  vorspann: string;
  children: React.ReactNode;
}) {
  return (
    <div className="karte doku-karte">
      <div className="doku-kopf">
        <i className="doku-siegel">
          <Zeichen name={zeichen} />
        </i>
        <div>
          <h2>{titel}</h2>
          <p className="doku-vorspann">{vorspann}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Begriffe({ paare }: { paare: { begriff: string; text: string }[] }) {
  return (
    <dl className="doku-begriffe">
      {paare.map((p) => (
        <div key={p.begriff} className="doku-begriff">
          <dt>{p.begriff}</dt>
          <dd>{p.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function Schritte({ schritte }: { schritte: string[] }) {
  return (
    <ol className="doku-schritte">
      {schritte.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  );
}

/** Ein Merksatz — das, was man beim dritten Mal noch wissen muss. */
function Merke({ children }: { children: React.ReactNode }) {
  return <p className="doku-merke">{children}</p>;
}

/* --- Die Rubriken --------------------------------------------------------- */

function Ueberblick({ wechseln }: { wechseln: (seite: Seite, unter?: string | null) => void }) {
  return (
    <>
      <Abschnitt
        zeichen="buch"
        titel="Was SoCoS ist"
        vorspann="Ein Werkzeug für drei Leute: wo die Zeit hingeht, wie weit die Projekte sind, mit wem wir reden und wie lange das Geld reicht."
      >
        <Begriffe
          paare={[
            {
              begriff: "Zeit",
              text: "Eine Uhr, die auf einem Arbeitspaket läuft. Was fehlt, wird nachgetragen.",
            },
            {
              begriff: "Projekt",
              text: "Vier Ebenen. Der Fortschritt ist gebuchte Zeit gegen das Pensum — gerechnet, nicht geschätzt.",
            },
            {
              begriff: "Kontakte & Events",
              text: "Wer wir kennen, wer am Zug ist, und wen wir auf welcher Tagung ansprechen wollen.",
            },
            {
              begriff: "Geld",
              text: "Kontostand, Kosten, und wie viele Monate das noch trägt.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="achtung"
        titel="Drei Dinge, die immer gelten"
        vorspann="Sie erklären das meiste von dem, was sonst überrascht."
      >
        <ol className="doku-schritte">
          <li>
            <b>Nichts verschwindet wirklich.</b> Entfernen heißt: aus den Listen genommen.
            Gebuchte Zeiten und der Verlauf bleiben, ein Admin kann es zurückholen.
          </li>
          <li>
            <b>Jede Änderung steht im Protokoll</b> — wer, wann, was, alt → neu. Auch
            das Entfernen. Nachzulesen unter Einstellungen · Änderungsprotokoll.
          </li>
          <li>
            <b>Es gibt keinen stillen Zeitfilter.</b> Ohne Zeitraum kommt alles. Was eine
            Zahl meint, steht über ihr — nie im Hintergrund.
          </li>
        </ol>
        <Merke>
          Zahlen, die plausibel aussehen und einen anderen Zeitraum meinen, sind die
          schlimmere Sorte Fehler. Deshalb steht der Zeitraum immer sichtbar da.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="zuhause"
        titel="Die Übersicht stellst du dir selbst zusammen"
        vorspann="Sie ist die erste Seite nach der Anmeldung. Jeder Baustein zeigt ein paar Zeilen, „Alle“ führt auf die Seite, wo alles steht."
      >
        <Schritte
          schritte={[
            "Solange du nichts umgestellt hast, schlägt SoCoS die Bausteine aus deiner Arbeit der letzten 30 Tage vor: Woran du am meisten schreibst, steht oben. Meine Aufgaben steht immer zuerst, Zuletzt passiert zuletzt.",
            "„Anpassen“ ganz unten: Bausteine mit der Maus ziehen oder mit den Pfeilen ordnen. „Breit“ legt einen über beide Spalten, das Kreuz nimmt ihn weg, darunter steht, was sich dazunehmen lässt.",
            "Gespeichert wird bei jedem Griff. „Vorschlag wiederherstellen“ wirft die eigene Anordnung weg und nimmt wieder den Vorschlag.",
          ]}
        />
        <Merke>
          Buchungen, bei denen der Clock-out fehlte, stehen immer ganz oben und lassen sich nicht
          wegnehmen: Bis sie bestätigt sind, zählen sie in keiner Summe.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="mehr"
        titel="Wo was steht"
        vorspann="Die Seitenleiste ordnet nach dem, was du tun willst: Arbeit, Extern und Geld. Ablage und Software klappen auf, wenn der Zeiger darüber steht."
      >
        <div className="doku-wege">
          {[
            { seite: "aufgaben" as const, zeichen: "aufgaben" as const, titel: "Aufgaben", text: "Die gemeinsame Tafel: was ansteht, nach Fälligkeit." },
            { seite: "module" as const, unter: "thoughts", zeichen: "thoughts" as const, titel: "Thoughts", text: "Was in welchem Thema ansteht und worauf gewartet wird." },
            { seite: "projekt" as const, zeichen: "projekt" as const, titel: "Projekt", text: "Phasen im Gantt; darunter die gewählte mit Paketen, Stunden und Aufgaben." },
            { seite: "zeit" as const, zeichen: "zeit" as const, titel: "Zeit", text: "Buchungen, Nachträge, Zeitnachweis." },
            { seite: "kontakte" as const, zeichen: "kontakte" as const, titel: "Kontakte", text: "Organisationen, Personen, Verlauf." },
            { seite: "meetings" as const, zeichen: "meeting" as const, titel: "Meetings", text: "Vorbereiten, mitschreiben, Protokoll." },
            { seite: "events" as const, zeichen: "event" as const, titel: "Events", text: "Hitlist vorher, Verlauf nachher." },
            { seite: "module" as const, unter: "foerderungen", zeichen: "foerderung" as const, titel: "Förderungen", text: "Fördergeber, Programme, Anträge." },
            { seite: "module" as const, unter: "runway", zeichen: "kurve" as const, titel: "Runway-Planung", text: "Was herein- und hinausgeht, wie lange das Geld reicht." },
            { seite: "module" as const, unter: "bestellungen", zeichen: "wagen" as const, titel: "Bestellungen", text: "Unter Extern: Sammelbestellungen je Lieferant, Mails mit Herstellern." },
            { seite: "module" as const, unter: "design", zeichen: "schild" as const, titel: "Designentscheidungen", text: "Unter Ablage: begründen, belegen, als PDF in die Akte." },
            { seite: "module" as const, unter: "praktikanten", zeichen: "mappe" as const, titel: "Praktikanten", text: "Unter Ablage: wer woran arbeitet, To-Dos zum Aussuchen, Aufgabenstellungen ausschreiben." },
          ].map((w) => (
            <button
              key={`${w.seite}/${"unter" in w ? w.unter : ""}`}
              type="button"
              className="doku-weg"
              onClick={() => wechseln(w.seite, "unter" in w ? w.unter : null)}
            >
              <Zeichen name={w.zeichen} />
              <span>
                <b>{w.titel}</b>
                <em>{w.text}</em>
              </span>
            </button>
          ))}
        </div>
      </Abschnitt>
    </>
  );
}

function ZeitDoku() {
  return (
    <>
      <Abschnitt
        zeichen="zeit"
        titel="Die Uhr läuft auf einem Paket"
        vorspann="Nicht auf einem Projekt und nicht auf einer Unteraufgabe — auf genau einer Ebene, damit jede Stunde eindeutig hängt."
      >
        <Schritte
          schritte={[
            "Oben auf der Zeitseite (oder im Baustein „Zeit buchen“ der Übersicht) das Paket wählen und „Start“ drücken. Die zuletzt bebuchten stehen darunter mit ▶ — ein Klick, und die Uhr läuft dort.",
            "Solange die Uhr läuft, steht sie oben auf der Zeitseite mit ihrem Clock-out, unten links in der Leiste und am Handy über der Fußleiste.",
            "In der Liste trägt jede eigene Buchung ein ▶: Es startet die Uhr noch einmal auf demselben Paket.",
            "Beim Clock-out fragt SoCoS nach einer Notiz. Sie ist freiwillig und in einem halben Jahr das, was die Zeile erklärt.",
            "Läuft schon etwas, heißt der Knopf „Wechseln“: Die laufende Buchung endet — ohne Notiz —, und die Uhr läuft auf dem neuen Paket. Wer eine Notiz mitgeben will, macht vorher den Clock-out.",
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="start"
        titel="„Ohne Paket“ — erst aufzeichnen, dann einsortieren"
        vorspann="Ist kein Paket gewählt, heißt der Knopf „Ohne Paket starten“. Er startet die Uhr, ohne vorher nach dem Paket zu fragen."
      >
        <Schritte
          schritte={[
            "„Ohne Paket starten“ drücken. Die Zeit läuft auf das Projekt „Overhead“ — ein ganz normales Projekt im Baum, kein Sonderfall.",
            "Beim Clock-out steht das Arbeitspaket im selben Fenster wie die Notiz. Wer dort ein anderes wählt, bucht die Zeit dorthin um.",
            "Wer nichts ändert, lässt sie auf Overhead stehen. Das ist kein Versehen, sondern die richtige Antwort für alles, was zu keinem Paket gehört.",
          ]}
        />
        <Merke>
          Eine Buchung ohne Paket gibt es nicht. Sonst gäbe es zwei Arten von Zeit, und
          jede Summe und jeder Nachweis müsste beide kennen.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="achtung"
        titel="Entwürfe: die vergessenen Clock-outs"
        vorspann="Eine Buchung, die über das Tagesende hinauslief, wird dort abgeschnitten und als Entwurf geführt."
      >
        <p className="doku-text">
          Ein Entwurf zählt <b>in keiner Summe und in keinem Zeitnachweis</b> mit, bis
          das Ende bestätigt ist. Er steht oben auf der Zeitseite, bis das erledigt ist.
        </p>
        <Merke>
          Lieber eine Zeile, die sichtbar fehlt, als eine Achtstundenbuchung, die still
          in eine Monatssumme läuft.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="plus"
        titel="Zeit nachtragen"
        vorspann="Was ohne Uhr gearbeitet wurde, wird eingetragen: ein Paket, ein Tag, zwei Uhrzeiten."
      >
        <Schritte
          schritte={[
            "Oben auf der Zeitseite von „Uhr“ auf „Nachtragen“ umschalten. Vorgewählt ist das Paket, auf das du zuletzt gebucht hast.",
            "Ins Paketfeld tippen filtert die Liste — Projekt und Paket, die Wörter in beliebiger Reihenfolge. Return nimmt den ersten Treffer.",
            "Tag eintragen, „von“ eintragen, dann entweder „bis“ tippen oder einen der Dauerknöpfe drücken. Darunter steht, wie lang die Buchung wird.",
            "Unter „Für wen“ anhaken, wer dabei war. Jede angehakte Person bekommt ihre eigene Buchung über dieselbe Zeit.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Über Mitternacht",
              text: "Liegt „bis“ vor „von“, ist der Folgetag gemeint — 22:00 bis 01:00 sind drei Stunden. Welcher Tag das Ende trägt, steht im Satz unter den Feldern.",
            },
            {
              begriff: "Für andere buchen",
              text: "Admin und Bearbeiter dürfen das. Es steht mit Zeitpunkt und Person im Änderungsprotokoll — die Person sieht die Buchung in ihrer eigenen Liste.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="pdf"
        titel="Filtern und nachweisen"
        vorspann="Welche Zeiten angezeigt werden — und was davon ins PDF geht."
      >
        <Begriffe
          paare={[
            {
              begriff: "Monat und Person",
              text: "Die Liste zeigt einen Monat, nach Tagen mit der Tagessumme; ‹ und › blättern. Vorgewählt ist deine eigene Zeit, daneben lassen sich das ganze Team oder eine Person wählen.",
            },
            {
              begriff: "Kalender",
              text: "Neben der Liste steht derselbe Monat als Kalender: grün ab 8 Stunden, orange darunter, rot ohne Buchung; Wochenende und Zukunft bleiben leer. Ein Klick auf einen Tag mit Buchungen springt in der Liste dorthin, auf einen leeren öffnet oben das Nachtragen für genau diesen Tag. Die Farben gibt es nur bei einer Person, nicht beim ganzen Team.",
            },
            {
              begriff: "Arbeitspaket ändern",
              text: "Der Stift an einer Buchung öffnet auch das Arbeitspaket — für jede Buchung, nicht nur für die von Overhead. Ein Fehlgriff beim Start ist damit eine Auswahl und kein Löschen.",
            },
            {
              begriff: "Fremde Buchungen",
              text: "Admin und Bearbeiter dürfen sie ändern. Entfernen darf nur ein Admin, und es steht im Protokoll.",
            },
            {
              begriff: "Zeitnachweis",
              text: "„Mein Nachweis“ und „Team“ laden den Monat, der über der Liste steht, als PDF. Entwürfe bleiben draußen; das PDF sagt, wenn welche fehlen.",
            },
          ]}
        />
      </Abschnitt>
    </>
  );
}

function AufgabenDoku() {
  return (
    <>
      <Abschnitt
        zeichen="aufgaben"
        titel="Meine und Allgemeines, nach Fälligkeit"
        vorspann="Zwei Spalten nebeneinander: links deine Aufgaben, rechts die allgemeinen, die niemandem zugeordnet sind. In beiden steht oben, was drängt — Überfällig, Heute, Nächste 7 Tage, Später, Ohne Frist. Über der rechten Spalte lässt sich auf „Alle“ oder eine Person umschalten. Alle sehen alles, und jeder darf jedem etwas aufschreiben."
      >
        <Schritte
          schritte={[
            "Ins Feld „Neue Aufgabe“ tippen. Darunter geht ein kleines Menü auf: eine Frist (morgen, in 3, 7 oder 14 Tagen) und für wen. Enter legt an — es gibt keinen „Speichern“-Knopf.",
            "Ein Tipp auf eine Aufgabe klappt sie auf: Text, Priorität, Personen, Frist. Jede Änderung gilt sofort, „Fertig“ klappt wieder zu.",
            "Das Kästchen links hakt ab. Die Aufgabe wandert ins Archiv.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Mehrere Personen",
              text: "Eine Aufgabe kann mehreren gehören und steht dann bei jedem von ihnen — einmal, nicht abgetippt. Keine Person heißt „Allgemein“.",
            },
            {
              begriff: "Priorität",
              text: "Hoch steht mit einem Strich am Rand und dem Wort „Hoch“ da, gering etwas leiser. Mittel ist die Vorgabe und trägt kein Wort. Innerhalb einer Gruppe steht Hohes oben.",
            },
            {
              begriff: "Frist",
              text: "Heute im Kupferton, überfällig in Rot. „Ohne“ nimmt sie wieder weg. Ein anderes Datum als die vier Knöpfe setzt du in der aufgeklappten Zeile.",
            },
          ]}
        />
        <p className="doku-text">
          Beim Öffnen steht die rechte Spalte immer auf <b>„Allgemein“</b> — es merkt sich nichts,
          was dir eine Hälfte verstecken könnte. Die Taste <b>N</b> springt ins Feld für eine
          neue Aufgabe.
        </p>
      </Abschnitt>

      <Abschnitt
        zeichen="idee"
        titel="Ideen"
        vorspann="Der zweite Reiter. Dort steht, was möglich wäre und noch nicht entschieden ist — damit es die Liste nicht zuwächst."
      >
        <Schritte
          schritte={[
            "Hineinschreiben und Enter, genau wie bei den Aufgaben. Die Priorität sagt hier, wie gut die Idee ist, nicht wie dringend.",
            "„Auf die Tafel“ macht aus der Idee eine Aufgabe unter „Allgemein“ — dieselbe Zeile, derselbe Text. Wer sie übernimmt, trägt sich ein.",
            "Das Kästchen legt sie „vom Tisch“ ins Archiv.",
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="haken"
        titel="Archiv"
        vorspann="Der dritte Reiter: alles Abgehakte, nach Monaten, zuletzt Abgehaktes oben. Der Filter gilt hier wie auf der Tafel."
      >
        <p className="doku-text">
          Ein Tipp auf das Kästchen holt eine Aufgabe zurück auf die Tafel. Wer wann etwas
          abgehakt, umverteilt oder geändert hat, steht im Änderungsprotokoll.
        </p>
      </Abschnitt>

      <Abschnitt
        zeichen="achtung"
        titel="Was die Aufgaben bewusst nicht können"
        vorspann="Sie sind ein Zettel am Bildschirmrand, keine zweite Projektansicht."
      >
        <Begriffe
          paare={[
            {
              begriff: "Kein Arbeitspaket",
              text: "Eine Aufgabe hängt an keinem Paket. Projektarbeit steht unter Projekt — sonst stünde sie an zwei Orten verschieden.",
            },
            {
              begriff: "Keine Beschreibung",
              text: "Eine Zeile Text. Was mehr braucht, gehört in ein Meeting oder ins Projekt.",
            },
            {
              begriff: "Kein Wer-war-das",
              text: "Es gibt kein Feld dafür. Wer eine Zeile angelegt oder geändert hat, steht im Änderungsprotokoll.",
            },
          ]}
        />
      </Abschnitt>
    </>
  );
}

function ProjektDoku() {
  return (
    <>
      <Abschnitt
        zeichen="projekt"
        titel="Vier Ebenen, mehr nicht"
        vorspann="Gebucht wird auf dem Arbeitspaket. Die Unteraufgabe ist eine Liste zum Abhaken, keine fünfte Buchungsebene."
      >
        <ul className="doku-baum">
          <li>
            <b>Projekt</b>
            <em>Die Sache selbst — „Arzneimittelspender“.</em>
            <ul>
              <li>
                <b>Projektphase</b>
                <em>Ein Abschnitt mit Anfang, Ende und Pensum — auf ihn folgt der nächste.</em>
                <ul>
                  <li>
                    <b>Arbeitspaket</b>
                    <em>Hierauf läuft die Uhr. Hat Status und ein Pensum je Person.</em>
                    <ul>
                      <li>
                        <b>Unteraufgabe</b>
                        <em>Abhaken — in der Planung mit Zeitraum und geplanten Stunden. Gebucht wird darauf nicht.</em>
                      </li>
                    </ul>
                  </li>
                </ul>
              </li>
            </ul>
          </li>
        </ul>
      </Abschnitt>

      <Abschnitt
        zeichen="haken"
        titel="Pensum und Fortschritt"
        vorspann="Ein Arbeitspaket weiß, wie viele Stunden für wen vorgesehen sind. Der Balken zeigt, wie viel davon schon gebucht ist."
      >
        <p className="doku-text">
          Der Fortschritt ist <b>gebuchte Zeit gegen das Pensum</b>, sonst nichts.
          Läuft ein Paket über sein Pensum hinaus, bleibt der Balken nicht bei 100 %
          stehen, sondern wechselt die Farbe. Ein Paket ohne Pensum — ein
          Förderantrag, ein Ziel — hat keinen Balken, nur die gebuchte Zeit.
        </p>
        <Schritte
          schritte={[
            "Rechts in der Paketzeile steht die Summe: gebucht / Soll, mit einem Balken und einem Strich, wo man laut Antrag heute stehen sollte.",
            "Unter dem Titel des Pakets steht es je Person, als Kürzel: „BG 12/40 h“ — wie viel du selbst hier noch offen hast.",
            "Das Pensum selbst kommt aus dem Arbeitsplan und wird mit den Projektdaten eingespielt.",
          ]}
        />
        <Merke>
          Bis September 2026 hatte jedes Paket eine Stufenleiste (Konzept · Umsetzung ·
          Test · Abschluss). Sie ist weg: Ein Stand per Klick hat nichts gemessen.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="gantt"
        titel="Die Phasen als Gantt"
        vorspann="Jedes Projekt zeigt oben seine Phasen auf einer Zeitachse, mit einem Strich für heute. Darunter steht die eine Phase, die du gewählt hast, mit ihren Paketen, Stunden und Aufgaben."
      >
        <Schritte
          schritte={[
            "Ein Klick auf den Namen, den Balken oder „Gebucht · Pakete“ einer Phase öffnet sie darunter. Beim Öffnen steht dort die laufende Phase, in der heute liegt.",
            "Im Gantt stehen nur Phasen mit Zeitraum. Phasen ohne siehst du unter „Bearbeiten“.",
            "Einen Balken ziehen verschiebt die Phase, an einem Rand ziehen verlängert oder kürzt sie. Gespeichert wird beim Loslassen. Mit der Tastatur: Balken anwählen, ← → verschiebt um eine Woche, mit Umschalt nur das Ende.",
            "Eine Phase ohne Zeitraum bekommt unter „Bearbeiten“ einen, wenn du in ihre leere Zeile klickst: drei Monate ab dem Tag, auf den du geklickt hast.",
          ]}
        />
        <p className="doku-text">
          Den Stand (offen, läuft, abgeschlossen) stellst du direkt an der gewählten
          Phase um. Eine abgeschlossene Phase nimmt keine Zeit mehr an.
        </p>
        <p className="doku-text">
          Das Overhead-Projekt steht <b>quer über den anderen</b>. Dort landet alles,
          was zu keinem Paket gehört: Networking, Meetings, Gespräche mit Personen. Es
          ist ein gewöhnliches Projekt — nur eines, das zu allen gehört.
        </p>
      </Abschnitt>

      <Abschnitt
        zeichen="gantt"
        titel="Die gewählte Phase: Pakete, Stunden, Aufgaben"
        vorspann="Unter dem Gantt steht die gewählte Phase: oben ihre Zahlen, darunter je Paket eine Zeile. Wird die Phase aus einem Förderantrag bezahlt, steht der Antrag als Maßstab daneben. Der Plan darf sich ändern."
      >
        <Schritte
          schritte={[
            "Die Reiter wählen die Ansicht: „Pakete & Stunden“ ist die Arbeitsliste, „Zeitplan“ der Gantt der Aufgaben, „Antrag“ alles zum Nachschlagen. Die Seite merkt sich die Wahl.",
            "Jedes Paket ist eine Zeile: Nummer, Titel, darunter die Antragsmonate (M1–M6) und die Stunden je Person, rechts Status, Aufgaben erledigt, Stunden gegen Soll und ▶ für die Uhr.",
            "Ein Klick auf den Pfeil klappt das Paket auf: seine Beschreibung und seine Aufgaben. In die letzte Zeile tippen und Enter legt eine Aufgabe an. Wer, Beginn, Ende und Stunden änderst du direkt in der Zeile; über „…“ schiebst du eine Aufgabe in ein anderes Paket.",
            "Den Status eines Pakets setzt du gleich in der Zeile. Pakete anlegen, umbenennen, umordnen, in eine andere Phase ziehen und entfernen geht unter „Bearbeiten“.",
            "„Offen“, „Jetzt dran“ und die Wahl einer Person filtern Liste und Zeitplan. Ist eine Person gewählt, gehört ihr eine neu angelegte Aufgabe gleich. Ein Klick auf „jetzt dran“ oben zeigt, was läuft und was überfällig ist.",
            "Im Zeitplan in die leere Zeile einer Aufgabe klicken gibt ihr eine Woche ab diesem Tag; den Balken ziehen verschiebt, an einem Rand ziehen verlängert.",
            "Unter „Antrag“ wählst du den Förderantrag, aus dem die Phase bezahlt wird, und je Paket das Antragspaket, in das seine Stunden gehören.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Laut Antrag",
              text: "Die Stunden aus dem Antrag, über alle Pakete. So viele müssen auf die Pakete gebucht werden. Ohne Antrag steht dort das Pensum der Pakete.",
            },
            {
              begriff: "Soll bis heute",
              text: "Was laut Antrag bis heute gearbeitet sein sollte — die Stunden jedes Pakets gleichmäßig über die Tage seiner Monate verteilt. Das ist eine Annahme, der Antrag sagt nicht, wann im Paket gearbeitet wird. Darunter steht, wie viel über oder unter diesem Plan gebucht ist; am Stundenbalken jedes Pakets ist es der kleine Strich.",
            },
            {
              begriff: "Die zwei Balken eines Pakets",
              text: "Oben gestrichelt der Zeitraum laut Antrag, darunter hell, welchen Zeitraum seine Aufgaben belegen. Liegen sie auseinander, weicht die Arbeit vom Antrag ab — das darf sie.",
            },
            {
              begriff: "Aufgaben dürfen abweichen, Stunden nicht",
              text: "Die Aufgaben sind der echte Plan und dürfen anders aussehen als im Antrag. Gebucht wird aber aufs Arbeitspaket, und dessen Stunden gehören bei der Abrechnung in das zugeordnete Antragspaket. Wer in einem Paket gebucht hat, ohne im Antrag zu stehen, steht dort mit „nicht im Soll“.",
            },
            {
              begriff: "Geplante Stunden",
              text: "Die Stunden an einer Aufgabe sind ein Plan, gegen den nichts gebucht wird. Unter den Stunden des Pakets steht, wie viel die Aufgaben zusammen planen — gegen das Soll.",
            },
            {
              begriff: "Ziele und Ergebnisse",
              text: "Unter „Antrag“ stehen die Ergebnisse der Antragspakete mit ihrem Termin. „Erreicht“ heißt: Das zugeordnete Arbeitspaket steht auf „fertig“. Die Texte des Antrags sind darunter zum Nachlesen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Pakete und Aufgaben anlegen, ändern, verschieben und abhaken dürfen Admin und Bearbeiter; eine Aufgabe entfernen nur der Admin — milder ist, sie abzuhaken. Ein Paket entfernt ein Admin unter „Bearbeiten“; milder ist „verworfen“.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="stift"
        titel="Umbauen"
        vorspann="Gliedern, umordnen, entfernen steht hinter dem Schalter „bearbeiten“ — nicht im Weg der täglichen Arbeit."
      >
        <Begriffe
          paare={[
            {
              begriff: "Zeitraum genau",
              text: "Unter Bearbeiten stehen an der gewählten Phase Beginn und Ende zum Eintippen — für den Tag genau, wo das Ziehen zu grob ist.",
            },
            {
              begriff: "Umziehen",
              text: "Eine Phase zieht über das Feld „Projekt“ in ein anderes Projekt, ein Paket über das Auswahlfeld im aufgeklappten Paket in eine andere Phase — auch eines anderen Projekts. Gebuchte Zeit zieht mit, sie hängt am Paket.",
            },
            {
              begriff: "Reihenfolge",
              text: "↑ ↓ an der Phase ordnet die Zeilen im Gantt.",
            },
          ]}
        />
        <Merke>
          Ein Paket, an dem Zeiten hängen, lässt sich nicht entfernen, und eine Phase
          nicht, solange Pakete darin stehen. SoCoS sagt dann, was im Weg steht — die
          Stunden wären sonst Waisen. Der mildere Weg ist „verworfen“ oder „abgeschlossen“.
        </Merke>
      </Abschnitt>
    </>
  );
}

function KontakteDoku() {
  return (
    <>
      <Abschnitt
        zeichen="kontakte"
        titel="Erst das Haus, dann die Person"
        vorspann="Organisationen führen die Liste; die Personen hängen darin. Wer zu keinem Haus gehört, steht unter „lose Kontakte“."
      >
        <Begriffe
          paare={[
            {
              begriff: "Ball",
              text: "„Bei uns“ heißt: wir schulden etwas. „Bei ihnen“: wir warten. „Nichts offen“: läuft, aber gerade steht nichts an.",
            },
            {
              begriff: "Stufe",
              text: "Wie weit die Beziehung ist: Erstkontakt · kennengelernt · im Austausch · angebahnt · Partner.",
            },
            {
              begriff: "Priorität",
              text: "Was für uns drinsteckt. Nicht dasselbe wie die Stufe — eine Förderstelle ohne ein einziges Gespräch kann das Wichtigste auf der Liste sein.",
            },
            {
              begriff: "Verlauf",
              text: "Gespräche mit Personen und Post ans Haus stehen in einem Faden. Sonst sieht man den Verlauf nur halb.",
            },
            {
              begriff: "Eintragen und ändern",
              text: "„Call“ oder „Mail“ über dem Verlauf öffnet ein Fenster mit einem großen Feld für Notizen. „Aufzählung“ und „Nummeriert“ machen aus Zeilen Punkte, Enter beginnt den nächsten, Enter in einem leeren Punkt beendet die Liste. Ein Klick auf den Titel eines Eintrags öffnet ihn wieder zum Ändern; entfernen kann ihn dort nur ein Admin.",
            },
            {
              begriff: "Über die Person",
              text: "In jeder Personenkachel zum Aufklappen: Hintergrund, gemeinsame Themen und was man lieber nicht anspricht. Zugeklappt steht daneben, was schon ausgefüllt ist — ein Blick vor dem Gespräch genügt.",
            },
            {
              begriff: "Events der Person",
              text: "Unter der Kachel stehen die Events, auf denen die Person vorkommt: kennengelernt, getroffen, verpasst oder auf der Hitlist. Über „Mit Event verbinden …“ setzt man sie auf die Hitlist eines Events — es ist dieselbe Zeile wie auf der Eventseite. Ein vergangenes Event lässt sich nachtragen; die Person steht dann gleich als „getroffen“ darauf.",
            },
          ]}
        />
        <Merke>
          Der Ball hängt an den Personen. Eine Organisation passt zum Filter, wenn eine
          ihrer Personen passt.
        </Merke>
      </Abschnitt>
    </>
  );
}

function EventsDoku() {
  return (
    <>
      <Abschnitt
        zeichen="event"
        titel="Vorher die Hitlist, nachher der Verlauf"
        vorspann="Ein Event ist kein Termin — keine Uhrzeit, keine Erinnerung. Es ist die Vorbereitung und das Ergebnis."
      >
        <Begriffe
          paare={[
            {
              begriff: "Hitlist",
              text: "Wen wollen wir dort ansprechen? Jede Zeile zeigt auf eine Organisation oder eine Person aus den Kontakten — nie auf einen frei getippten Namen.",
            },
            {
              begriff: "Verlauf",
              text: "Wen haben wir tatsächlich getroffen. Der Eintrag steht auch beim Kontakt — es ist derselbe.",
            },
            {
              begriff: "Angeboten wird jeder Kontakt",
              text: "Nicht nur die Hitlist: Wen man trifft, entscheidet der Gang über den Flur. Wer noch gar nicht in den Kontakten steht, wird dabei gleich angelegt.",
            },
            {
              begriff: "Suche",
              text: "Sie geht über die Hitlist mit: Wer den Namen einer Förderstelle eingibt, findet das Event, auf dem er sie treffen wollte.",
            },
            {
              begriff: "Aus einer Einladung",
              text: "Unter „Neues Event“ eine Kalendereinladung (.ics) auf die gestrichelte Fläche ziehen oder sie dort wählen: Titel, Ort, Tage, Uhrzeiten und der Text der Einladung stehen dann im Formular. Angelegt wird erst mit „Event anlegen“ — vorher lässt sich alles ändern. Die Datei selbst wird nicht gespeichert.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="pdf"
        titel="Anhänge am Event"
        vorspann="Ganz unten auf der Seite: Programm, Hallenplan, Fotos, die Mail mit der Einladung."
      >
        <Begriffe
          paare={[
            {
              begriff: "Anhängen",
              text: "„Datei oder E-Mail“ drücken oder die Datei auf die Karte ziehen. PDF, Bilder und jede andere Datei bis 12 MB. Am Handy öffnet der Knopf auch die Kamera.",
            },
            {
              begriff: "E-Mails",
              text: "Wie am Meeting: als .eml hochgeladen, liest SoCoS Absender, Betreff und Text und zeigt sie in einem Fenster. Hat die Mail selbst Anhänge, wird gefragt, ob sie mit sollen.",
            },
            {
              begriff: "Öffnen und entfernen",
              text: "Ein Klick auf den Namen lädt die Datei herunter. Entfernen darf ein Admin; die Datei bleibt auf dem Server und steht in der Sicherung.",
            },
          ]}
        />
      </Abschnitt>
    </>
  );
}

function MeetingsDoku() {
  return (
    <>
      <Abschnitt
        zeichen="meeting"
        titel="Eine Seite je Besprechung — vorher, währenddessen, danach"
        vorspann="Vorbereitung, Mitschrift und Protokoll stehen untereinander auf derselben Seite, in der Reihenfolge, in der sie entstehen."
      >
        <Schritte
          schritte={[
            "Meeting anlegen, sobald der Termin steht — Titel, Tag, Uhrzeit. Personen und Häuser kannst du später nachtragen.",
            "Kam der Termin als Einladung, die .ics auf die gestrichelte Fläche unter „Neues Meeting“ ziehen oder dort wählen: Titel, Tag, Uhrzeit und Ort stehen dann im Formular, der Text der Einladung (Agenda, Teams-Link) in „Vorbereitung“. Die Datei selbst wird nicht gespeichert.",
            "In „Vorbereitung“ eintragen, was wir aus dem Termin holen wollen. Das bleibt danach stehen: Daran misst sich, ob wir es bekommen haben.",
            "Während des Meetings in „Mitschrift“ tippen. Stichworte reichen — das Feld speichert sich von selbst, es gibt keinen Knopf dafür.",
            "Die Mail oder Unterlagen zum Termin unter „Anhänge“ anhängen — eine E-Mail am besten als .eml.",
            "Danach „Für ein LLM kopieren“ drücken, den Text bei einem Sprachmodell einfügen, das Ergebnis zurück in das Feld darunter und „Als Protokoll übernehmen“.",
            "Das Protokoll steht dann oben, in Abschnitten; Vorbereitung und Mitschrift klappen darunter zu. Jede Überschrift und jeder Text ist einzeln änderbar, Abschnitte lassen sich verschieben und ergänzen.",
            "„Verwerfen“ am Protokoll macht das Übernehmen rückgängig: Die Abschnitte gehen weg, Mitschrift und Vorbereitung stehen wieder oben, und du kannst neu aufbereiten.",
          ]}
        />
        <Merke>
          Das Feld speichert nach einer kurzen Schreibpause, beim Wegklicken und wenn du die App
          wechselst. Unter dem Feld steht, wann zuletzt gespeichert wurde. Schließt du den Tab,
          während etwas offen ist, fragt der Browser nach.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="buch"
        titel="Der Weg über ein Sprachmodell"
        vorspann="SoCoS schickt nichts irgendwohin. Kopiert wird in die Zwischenablage — wohin du es einfügst, entscheidest du."
      >
        <Begriffe
          paare={[
            {
              begriff: "Was mitkopiert wird",
              text: "Die Mitschrift, die Vorbereitung, der Text angehängter E-Mails, der Rahmen (Titel, Tag, wer dabei war — mit Rolle und Haus) und der Auftrag samt Regeln: nichts erfinden, inhaltlich nichts weglassen, Unklares unklar lassen. Mit „Auftrag ansehen“ kannst du nachlesen, was da steht.",
            },
            {
              begriff: "Was zurückkommt",
              text: "Eine Kurzfassung, dann ein Abschnitt je Thema in der Reihenfolge des Gesprächs, Entschiedenes darin mit „Entschieden:“ markiert. Danach offene Fragen und die Aufgaben, je Zeile „Wer: Was — bis wann“. Was nicht gesagt wurde, steht dort als „offen“.",
            },
            {
              begriff: "Transkripte statt Stichworte",
              text: "Geht auch: Ein automatisches Transkript darf in die Mitschrift. Das Modell lässt Begrüßung und Füllwörter weg, aber keine Zahl, Frist oder Zusage. Namen schreibt es so, wie sie bei den Personen eingetragen sind — trag die Beteiligten also vorher nach, sonst bleibt aus „Sopharmis“ ein „Sofarmis“.",
            },
            {
              begriff: "Die Vorbereitung ist als Plan gekennzeichnet",
              text: "Sie steht in einem eigenen Block, und der Auftrag sagt dem Modell: Das ist der Plan, nicht das Gespräch. Daraus wird nichts „besprochen“ oder „zugesagt“, was nicht in der Mitschrift steht. Was geplant war und nicht zur Sprache kam, landet als Stichwort in einem letzten Abschnitt „Nicht zur Sprache gekommen“ — daran siehst du, ob ihr bekommen habt, wofür ihr hingegangen seid. Für angehängte Mails gilt dasselbe: Hintergrund, kein Gesprächsinhalt.",
            },
            {
              begriff: "Wie zerlegt wird",
              text: "An den Überschriften: Jede Zeile, die mit ## beginnt, fängt einen neuen Abschnitt an. Was vor der ersten Überschrift steht, wird ein Abschnitt ohne Titel — verloren geht nichts.",
            },
            {
              begriff: "Ein zweiter Durchlauf",
              text: "Übernimmst du noch einmal, ersetzt das neue Protokoll das alte vollständig. Vorher wird gefragt. Die Mitschrift bleibt in jedem Fall stehen — sie ist die Quelle, in der man nachsieht, wenn ein Satz zu glatt klingt.",
            },
            {
              begriff: "Verwerfen",
              text: "Der Knopf oben am Protokoll nimmt alle Abschnitte weg — auch was daran von Hand geändert wurde — und stellt die Seite so hin wie vor dem Übernehmen. Für einen einzelnen falschen Satz ist das der falsche Weg: Den änderst du im Abschnitt selbst.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="brief"
        titel="Anhänge: Dateien und E-Mails"
        vorspann="Zwischen Vorbereitung und Mitschrift hängt, was zum Termin gehört — meist die Mail, die dazu geführt hat."
      >
        <Begriffe
          paare={[
            {
              begriff: "Anhängen",
              text: "„Datei oder E-Mail“ drücken oder die Datei auf die Karte ziehen. Mehrere auf einmal gehen auch. Bis 12 MB je Datei; bei einer größeren Mail die Anhänge weglassen.",
            },
            {
              begriff: "E-Mails als .eml",
              text: "Zieh die Mail aus Apple Mail oder Outlook auf die Karte (oder „Sichern als …“ → .eml). Dann liest SoCoS Absender, Datum, Betreff und Text; ein Klick auf die Mail zeigt sie in einem Fenster, und beim Aufbereiten geht ihr Text als Hintergrund mit. Eine Mail als PDF ist nur eine Datei.",
            },
            {
              begriff: "Was in der Mail hängt",
              text: "Hat die Mail selbst Anhänge, fragt SoCoS beim Hochladen: mit oder ohne. Ohne wird nur die Mail abgelegt, und im Text steht, welche Anhänge es gab — richtig für Ausweiskopien und alles, was nicht auf den Server soll. Mit bleiben sie in der .eml und kommen beim Herunterladen mit. In den Auftrag an das LLM gehen in keinem Fall mehr als ihre Namen.",
            },
            {
              begriff: "Herunterladen und entfernen",
              text: "Eine Datei lädt ein Klick auf ihren Namen herunter, eine Mail der Knopf in ihrem Fenster. Entfernen darf ein Admin; die Datei bleibt dabei auf dem Server und steht in der Sicherung.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="kontakte"
        titel="Personen nachtragen"
        vorspann="Ein Meeting hängt an nichts — es lässt sich anlegen, bevor feststeht, wer kommt."
      >
        <Begriffe
          paare={[
            {
              begriff: "Warum trotzdem eintragen",
              text: "Nur über die eingetragenen Personen und Häuser taucht das Meeting im Verlauf eines Kontakts auf. Wer es nicht nachträgt, findet das Protokoll später nur über die Meetingliste.",
            },
            {
              begriff: "Wie eintragen",
              text: "Unter „Mit wem“ in das Feld tippen — Name, Haus oder Funktion. Darunter stehen die drei besten Treffer; wer mit dem Namen anfängt, steht vor dem, der ihn nur enthält. Enter nimmt den ersten, ein Klick jeden anderen. Häuser wählst du weiter aus der Liste daneben.",
            },
            {
              begriff: "Im Verlauf",
              text: "Bei der Person und bei ihrem Haus steht das Meeting in derselben Liste wie Mails und Telefonate — mit einem Pfeil daneben, der hierher zurückführt. Geändert wird es nur hier.",
            },
            {
              begriff: "Kurze Notiz statt Meeting",
              text: "Für ein Telefonat von drei Sätzen ist ein Meeting zu viel. Das bleibt ein Verlaufseintrag beim Kontakt.",
            },
          ]}
        />
      </Abschnitt>
    </>
  );
}

function ModuleDoku() {
  return (
    <>
      <Abschnitt
        zeichen="module"
        titel="Werkzeuge neben Projekt und Zeit"
        vorspann="Thoughts, Bestellungen, Förderungen, Runway-Planung, Designentscheidungen und Praktikanten stehen in der Leiste dort, wozu sie dienen — unter Arbeit, Extern, Geld oder Ablage. Die Projektplanung ist seit Oktober 2026 Teil der Projektseite."
      >
        <Begriffe
          paare={[
            {
              begriff: "Ein Werkzeug fehlt",
              text: "Module entstehen im Code, nicht in der Oberfläche. Wer eines braucht, meldet es unter Wünsche & Fehler.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="aufgaben"
        titel="Praktikanten: Meine Aufgaben"
        vorspann="Unter Ablage · Praktikanten stehen vier Kacheln: Meine Aufgaben, To-Dos, Einschulung (kommt noch) und Haupt-Aufgabenstellungen. Unter Meine Aufgaben hat jeder Praktikant einen Hauptstrang — damit beschäftigt er sich — und Nebenstränge daneben, jeder mit Ziel, Stunden und To-Dos."
      >
        <Schritte
          schritte={[
            "Wer selbst Stränge hat, landet gleich auf seiner Seite. Alle anderen sehen zuerst, wen es gibt, mit seinen Strängen als Linien, und wählen. Oben stehen die Namen als Reiter — sehen darf jeder jeden.",
            "„+ Strang“ legt einen an: für wen, Haupt- oder Nebenstrang, ein Arbeitspaket — neu in einer Phase, die du wählst, oder eines, das es schon gibt —, das Ziel und die Stunden dafür.",
            "In jedem Strang die To-Dos abhaken oder unten ein neues dazuschreiben und Enter. Die Linie oben füllt sich mit.",
            "„Start“ auf der eigenen Seite lässt die Uhr auf diesem Strang laufen. Dasselbe steht im Baustein „Mein Praktikum“ der Übersicht — wer einen Strang hat, bekommt ihn als ersten.",
          ]}
        />
        <Merke>
          Ein Strang ist ein ganz gewöhnliches Arbeitspaket. Die Stunden darauf stehen auch auf der
          Projektseite und im Zeitnachweis; umbenannt, geplant und entfernt werden seine To-Dos dort.
        </Merke>
        <Begriffe
          paare={[
            {
              begriff: "Das Bild",
              text: "Jeder Strang eine Linie, jedes To-Do ein Punkt darauf, am Ende die Fahne. Gefüllt ist, was erledigt ist. Der Hauptstrang ist breiter, die Nebenstränge zweigen von ihm ab.",
            },
            {
              begriff: "Gemeinsame Pakete",
              text: "Arbeiten zwei an einem Paket, hat jeder seinen eigenen Strang darauf. Jeder sieht seine To-Dos und die, die niemandem gehören — nicht die des anderen.",
            },
            {
              begriff: "Kein Strang mehr",
              text: "Unter „Bearbeiten“: Das Paket und die gebuchten Stunden bleiben, nur steht es nicht mehr unter Meine Aufgaben. Das ist der mildere Weg statt Entfernen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Stränge anlegen, ändern, To-Dos abhaken und buchen dürfen Admin und Bearbeiter — ein Praktikant braucht also die Rolle Bearbeiter.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="mappe"
        titel="Praktikanten: vom Thema zum Aushang"
        vorspann="Unter Haupt-Aufgabenstellungen sammeln wir, was wir als Praktikum vergeben wollen. Aus jedem Thema wird über ein LLM eine Ausschreibung und daraus ein Aushang auf einer Seite A4."
      >
        <Schritte
          schritte={[
            "„+ Thema“ legt ein Thema an: Titel, Kurzbeschreibung und Punkte — ein Punkt je Zeile. Geschrieben wird so, wie wir es intern notieren; für Außenstehende formuliert es später das LLM.",
            "Jedes Thema steht als Kachel. „Für ein LLM kopieren“ legt den Auftrag samt Thema in die Zwischenablage — gleich auf der Kachel oder auf der Seite des Themas. In ein LLM deiner Wahl einfügen.",
            "Ein Klick auf die Kachel öffnet die Seite des Themas. Dort unter „Ausschreibung“ aufklappen, die Antwort des LLM einfügen, bei Bedarf nachbessern, „Speichern“.",
            "„PDF“ lädt den Aushang: Briefkopf von Sopharmis Medical Solutions, die Ausschreibung, unten der Kontakt info@sopharmis.com mit einem Betreff.",
            "„Alle PDFs“ oben in der Liste lädt alle Aushänge auf einmal, als ZIP — jedes Thema mit gespeicherter Ausschreibung, außer den archivierten.",
          ]}
        />
        <Merke>
          Der Aushang hat genau eine Seite. Ist der Text zu lang, wird er kleiner gesetzt; passt er
          auch dann nicht, lehnt „Speichern“ ihn ab. Dann kürzen — oder das LLM darum bitten.
        </Merke>
        <Begriffe
          paare={[
            {
              begriff: "Was das LLM darf",
              text: "Der Auftrag verbietet, etwas zu erfinden: keine Vergütung, Dauer, Beginn, Ort oder Voraussetzung, die nicht im Thema steht. Wer so etwas auf dem Aushang haben will, schreibt es als Punkt ins Thema.",
            },
            {
              begriff: "Das Format",
              text: "Eine Zeile mit # ist der Titel, jede Zeile mit ## beginnt einen Abschnitt, Zeilen mit - sind Punkte, **zwei Sternchen** machen fett. Was davor ohne Überschrift steht, wird die Einleitung.",
            },
            {
              begriff: "Auftrag ansehen",
              text: "Zeigt, was kopiert wird. Lässt der Browser das Kopieren nicht zu, steht der Auftrag dort zum Markieren.",
            },
            {
              begriff: "Der Stand",
              text: "Auf Kachel und Seite steht „Ausschreibung da“, sobald eine gespeichert ist. Das PDF gibt es nur für den gespeicherten Stand; solange nichts gespeichert oder etwas geändert ist, bleibt der Knopf grau.",
            },
            {
              begriff: "Archiv",
              text: "Eine besetzte oder abgelaufene Stelle kommt mit „Archivieren“ auf der Seite des Themas aus der Liste und aus „Alle PDFs“ — samt Ausschreibung, nichts geht verloren. „Archiv“ oben in der Liste zeigt sie, „Aus dem Archiv holen“ stellt sie zurück. Das ist auch der mildere Weg statt Entfernen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen und das PDF laden dürfen alle. Themen anlegen, ändern und die Ausschreibung speichern dürfen Admin und Bearbeiter; ein Thema entfernen nur der Admin.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="haken"
        titel="Praktikanten: To-Dos zum Aussuchen"
        vorspann="Ideen, die noch niemandem gehören — eine Instagram-Seite anlegen, ein liegengebliebenes Thema wieder aufnehmen. Haben Praktikanten neben ihren Strängen Luft, suchen sie sich hier eines heraus. Die To-Dos hängen an keinem Strang und an keiner Aufgabenstellung. Die früheren „Sonstigen Ideen“ stehen seit 19. November 2026 hier, mit dem Umfang „Größer“."
      >
        <Schritte
          schritte={[
            "„+ To-Do“ öffnet das Fenster: ein Titel, der Umfang und bei Bedarf ein paar Sätze, was dazugehört.",
            "Die Liste steht nach Umfang gruppiert, das Kleinste zuerst — wer einen Vormittag frei hat, findet oben, was in einen Vormittag passt.",
            "Ein Klick auf ein To-Do öffnet es zum Bearbeiten. Der Haken rechts hakt es ab.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Der Umfang",
              text: "Vier Stufen: ein Vormittag, ein Tag, eine Woche, größer. Die Balken davor zeigen die Stufe — je mehr gefüllt, desto größer, und von Grün nach Rot. Eine grobe Schätzung genügt; der Umfang hat absichtlich keine Vorgabe.",
            },
            {
              begriff: "Erledigt",
              text: "Ein abgehaktes To-Do verschwindet aus der Liste, bleibt aber unter „Erledigt“ oben stehen, mit dem Tag. „Wieder offen“ holt es zurück. Das ist auch der mildere Weg statt Entfernen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Anlegen, ändern und abhaken dürfen Admin und Bearbeiter; entfernen nur der Admin.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="wagen"
        titel="Bestellungen: sammeln, dann einmal bestellen"
        vorspann="Je Lieferant ein Korb, in den über die Wochen alle hineinlegen, was gebraucht wird — Filament bei Bambu Lab, Kleinteile bei Amazon, Stecker über Alibaba, eine Pumpe beim Hersteller. Bestellt wird dann einmal für alle."
      >
        <Schritte
          schritte={[
            "Unter Extern · Bestellungen „+ Lieferant“: Name, Bestellweg und bei Bedarf eine Notiz — Ansprechpartner, Versand, Mindestmenge.",
            "Auf der Seite des Lieferanten einen Produktlink ins Feld oben im Korb einfügen. SoCoS schlägt den Namen vor; dazu Farbe oder Variante und die Menge, dann „In den Korb“. Ohne Link — bei der Pumpe vom Händler — tippst du einfach den Namen.",
            "Was einmal im Korb lag, bleibt im Sortiment. Beim nächsten Mal legt das + daneben ein Stück mehr hinein.",
            "Ist der Korb voll genug: „Zusammenfassung kopieren“ und den Text Claude im Chat geben. Claude legt damit in Chrome alles in den Warenkorb; zur Kasse gehst du selbst. Beim Direkthändler heißt der Knopf „Anfrage kopieren“ und liefert die Mail mit der Bitte um ein Angebot.",
            "Nach dem Bestellen „Als bestellt markieren“, mit Datum und Bestellnummer. Der Korb wandert ins Archiv und ist leer für die nächste Sammelbestellung.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Der Bestellweg",
              text: "Onlineshop (alles in den Warenkorb), Plattform mit Anfragen (manches kaufen, manches erst anfragen — Alibaba) oder Direkthändler mit Angebot. Er entscheidet, was der Knopf unter dem Korb kopiert.",
            },
            {
              begriff: "Mails und Angebote",
              text: "Mails mit dem Hersteller als .eml auf die Karte ziehen — Anfrage, Angebot, Auftragsbestätigung. Ein Klick öffnet sie zum Lesen; so steht der Stand der Dinge beim Lieferanten.",
            },
            {
              begriff: "Preis und Mengenrabatt",
              text: "Am Artikel steht der Listenpreis, am Lieferanten bei Bedarf eine Staffel — bei Bambu Lab etwa ab 14 Spulen 47 % weniger, gezählt über alle Filamente zusammen. Unter dem Korb steht dann, welche Stufe erreicht ist, was es ungefähr kostet und wie viel bis zur nächsten fehlt. Ein Richtwert: Was gilt, zeigt die Kasse des Shops.",
            },
            {
              begriff: "Das Kürzel im Korb",
              text: "Wer etwas hineingelegt hat. Legen zwei Leute denselben Artikel hinein, stehen zwei Zeilen da; die Zusammenfassung zählt sie zusammen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Hineinlegen, Lieferanten anlegen und als bestellt markieren dürfen Admin und Bearbeiter; herausnehmen und entfernen nur der Admin. Was im Archiv steht, ändert sich nicht mehr.",
            },
          ]}
        />
        <p className="doku-text">
          <b>Der Reiter „Zulieferer“</b> beantwortet eine andere Frage: Woher haben wir welches Bauteil der Prototypen —
          den Barcodescanner, das Gehäuse, die Platine —, und wen fragen wir dort? Je Zulieferer stehen Kategorie, was er
          liefert und worüber er bezogen wurde, dazu Ansprechperson, Mail, Telefon und WhatsApp (in der Übersicht gleich
          antippbar), seine Bestellungen mit der Rechnung daran und weitere Unterlagen wie Angebote und Datenblätter. Er
          ist bewusst nicht mit Korb und Lieferanten verknüpft: Dieselbe Firma darf in beiden stehen, und was man dort
          einträgt, ändert nichts am Korb.
        </p>
        <Schritte
          schritte={[
            "Eine Bestellung eintragen: oben in der Karte „Bestellungen“ die Menge tippen und Enter. „Was“ steht schon da — das, was der Zulieferer liefert —, das Datum ist heute; beides lässt sich überschreiben. Daraus wird etwa „15 × Barcodescanner“.",
            "Die Rechnung gleich mit: vor „Eintragen“ auf „Rechnung“ drücken und die Datei wählen. Oder die Datei einfach auf die Karte ziehen — dann entsteht eine Bestellung von heute mit der Rechnung daran, ganz ohne Tippen.",
            "Später nachreichen: die Datei auf die Bestellung ziehen oder dort „Rechnung anhängen“ drücken. Betrag, Währung und Notiz trägst du über den Stift an der Bestellung nach.",
            "Was zu keiner Bestellung gehört — Angebot, Datenblatt, die Mail mit den Konditionen — kommt unter „Weitere Unterlagen“.",
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="thoughts"
        titel="Thoughts: was frei ist und worauf gewartet wird"
        vorspann="Eine Karte der Themenfelder — Gründung, Praktikantinnen, Pilotpatient … — mit den Schritten darin und wer an wem hängt. Die Seitenspalte sagt jederzeit, was wartet und was als Nächstes frei ist."
      >
        <Schritte
          schritte={[
            "Oben „Gedanke festhalten“: Was du tippst, landet mit Enter als loser Gedanke um die Mitte. Beginnt es mit einem Thema und Doppelpunkt — „Gründung: Notar anrufen“ —, landet es gleich dort; der Anfang des Namens genügt.",
            "Einen losen Gedanken ziehst du auf ein Thema, um ihn zuzuordnen. Oder du wählst ihn und tippst rechts auf das Thema.",
            "Tab legt den nächsten Schritt an — hinter dem gewählten, schon mit Pfeil. Titel tippen, Enter. Leer lassen und Escape verwirft ihn wieder.",
            "Der Punkt links an einer Kachel hakt ab und öffnet wieder. Sobald alles vor einem Schritt erledigt ist, steht er unter „Als Nächstes frei“.",
          ]}
        />
        <Merke>
          Die Fläche einer Kachel sagt, zu welchem Thema sie gehört, die Kante, wie sie steht:
          grün erledigt, gestrichelt wartend. „Wartet“ und „als Nächstes frei“ rechnet SoCoS aus
          den Pfeilen — gesetzt wird nur offen oder erledigt.
        </Merke>
        <Begriffe
          paare={[
            {
              begriff: "Sternkarte und Stränge",
              text: "Oben links umzuschalten. Auf der Sternkarte legst du die Kacheln selbst hin, wo sie hingehören; sie bleiben dort. „Neu anordnen“ oben räumt sie einmal auf: die Themen links und rechts der Mitte untereinander, ihre Schritte nach außen in Zeilen, sodass eine Kette als gerade Linie läuft. Danach kannst du wieder von Hand schieben. In den Strängen ordnet SoCoS: eine Zeile je Thema, von links nach rechts in der Reihenfolge, in der die Schritte aneinander hängen — auch über Themen hinweg. Eine Lücke in einem Strang heißt: Hier wird auf ein anderes Thema gewartet.",
            },
            {
              begriff: "Erledigtes eingeklappt",
              text: "Was am Anfang eines Themas schon erledigt ist (ab drei Schritten), liegt in beiden Ansichten zusammengeklappt als eine Kachel „… erledigt“. Ein Klick klappt es auf; darüber steht dann „einklappen“. In den Strängen rückt das Offene dabei nach vorn, auf der Sternkarte bleibt alles, wo du es hingelegt hast. Ein erledigter Schritt hinter einem offenen bleibt immer stehen.",
            },
            {
              begriff: "Thema abschließen",
              text: "Ist in einem Thema alles erledigt, steht im Blatt des Themas „Abschließen“. Es verschwindet dann samt Schritten von der Karte und steht in der Seitenspalte unter „Abgeschlossen“, mit dem Tag. Von dort holt „Wieder aufnehmen“ es zurück, an seinen alten Platz. Gelöscht wird dabei nichts.",
            },
            {
              begriff: "Lage, Karte, Details",
              text: "Drei Tiefen, unten links oder mit den Tasten 1, 2 und 3; Zoomen wechselt ebenso. Die Lage zeigt nur die Themen mit dem, was darin wartet und frei ist, und welches Thema welches aufhält. Die Karte zeigt die Schritte, die Details dazu ihre Notizen.",
            },
            {
              begriff: "Verbinden",
              text: "Am rechten Rand jeder Kachel sitzt ein Kreis. Ziehst du ihn auf eine andere Kachel, hängt diese an der ersten: Sie ist erst frei, wenn die erste erledigt ist. Danach kannst du den Pfeil gleich beschriften — „Zusage“, „wenn geliefert“ — oder mit Enter leer lassen.",
            },
            {
              begriff: "Einen Pfeil ändern",
              text: "Ein Klick auf den Pfeil öffnet die Beschriftung. Ziehst du ihn, hängst du das nähere Ende auf eine andere Kachel um. Rechts in der Spalte lässt er sich umdrehen und lösen.",
            },
            {
              begriff: "Kein Kreis",
              text: "Einen Pfeil, der einen Kreis schlösse, nimmt SoCoS nicht an — dann wartete alles aufeinander, und nichts würde je frei.",
            },
            {
              begriff: "Die Art eines Schritts",
              text: "Schritt, Warten auf, Entscheidung oder Termin. „Warten auf“ ist für das, was von außen kommt — eine Lieferung, eine Rückmeldung. So ein Schritt steht nie unter „Als Nächstes frei“, weil du ihn nicht selbst erledigen kannst.",
            },
            {
              begriff: "Weitere Griffe",
              text: "Doppelklick auf die freie Fläche legt dort einen Gedanken an, Doppelklick in den Titel einer Kachel ändert ihn — die Schreibmarke steht dort, wo du geklickt hast. Leertaste hakt die gewählte Kachel ab, Escape hebt die Auswahl auf, + und − zoomen. Das Mausrad zoomt; geschwenkt wird durch Ziehen auf der freien Fläche. Am Laptop klappt der Griff an der Kante der Seitenspalte sie weg und wieder her.",
            },
            {
              begriff: "Mehrere auf einmal",
              text: "Shift- oder ⌘-Klick nimmt eine Kachel zur Auswahl dazu oder wieder heraus. Shift gedrückt halten und auf der freien Fläche ziehen spannt einen Rahmen auf — alles, was er berührt, ist gewählt. Ziehst du eine der gewählten Kacheln, wandern alle mit. Entf oder „Alle löschen …“ rechts fragt einmal für alle nach; milder ist „Alle abhaken“.",
            },
            {
              begriff: "Ein Thema auflösen",
              text: "Rechts im Thema unter „Auflösen …“. Seine Schritte bleiben dabei als lose Gedanken um die Mitte liegen. Einen Schritt zu löschen schlägt SoCoS den milderen Weg vor: ihn als erledigt zu führen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Anlegen, verschieben, verbinden und abhaken dürfen Admin und Bearbeiter. Entfernen — einen Schritt, ein Thema oder einen Pfeil — darf nur der Admin.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="foerderung"
        titel="Förderungen: vom Fördergeber zum Antrag"
        vorspann="Oben die Fördergeber — FFG, aws, KWF, Land Niederösterreich —, darunter ihre Programme mit der Richtlinie in Kürze und den Fragen an die Förderstelle, darin die Anträge. Jeder Antrag hat seine Arbeitspakete auf einer Zeitleiste, die Texte, die sein Programm verlangt, und rechts, was noch fehlt."
      >
        <Schritte
          schritte={[
            "Unter Förderungen steht je Fördergeber eine Kachel mit seinen Programmen und dem Höchstbetrag. Ein Klick öffnet ihn, ein Klick auf ein Programm das Programm. „Fördergeber dazu“ und „Programm dazu“ legen Neues an.",
            "Auf der Seite des Programms steht je Antrag eine Kachel: wie viel Geld er belegt, wie seine Pakete in der Zeit liegen und wie viele Punkte der Antragsreife erfüllt sind. Ein Klick öffnet den Antrag.",
            "Oben im Antrag stehen die Arbeitspakete als Zeitleiste. Einen Balken ziehst du in der Mitte, um ihn zu verschieben, an einem Rand, um ihn zu verlängern. Mit der Tastatur geht es mit ← und →, mit Umschalt verschiebst du nur das Ende.",
            "Ein Klick auf den Titel eines Pakets klappt es auf: Ziel und Inhalt, Ergebnis, Monate, Reihenfolge. Ein Klick auf den Betrag ändert ihn. Ein neues Paket legst du unter der Leiste an, im Feld „Neues Arbeitspaket“: tippen, Enter.",
            "Darunter stehen die Texte: zuerst die Beschreibung für das Online-Formular, dann die Abschnitte, die der Antrag selbst führt. Welche das sind, legst du je Antrag an — ganz unten unter „Neuer Abschnitt“ die Überschrift tippen, Enter. Ein Klick auf die Überschrift ändert sie, die Pfeile daneben schieben den Abschnitt nach oben oder unten. Die Texte speichern sich beim Tippen.",
            "Rechts steht, was noch fehlt. Ein Klick auf einen Punkt springt an die Stelle, an der du ihn erledigst.",
          ]}
        />
        <Merke>
          Die Fördersumme ist die Summe der Pakete — oder, wenn unter Kalkulation eine Förderquote
          steht, dieser Anteil der Gesamtkosten. Liegt sie über der Grenze des Programms oder
          läuft ein Paket länger als erlaubt, wird es rot, und die Antragsreife sagt, um wie viel.
        </Merke>
        <Begriffe
          paare={[
            {
              begriff: "Projektmonate",
              text: "Die Zeitleiste zählt M1, M2 … ab dem Projektbeginn, denn der hängt an der Förderzusage. Steht oben ein geplanter Beginn, fängt jeder Monat an dessen Tag an: Bei Beginn 19.10. läuft M1 vom 19.10. bis 18.11., und über der Leiste steht der Tag, mit dem ein Monat anfängt. Beginnt der Antrag am Ersten, stehen dort die Kalendermonate.",
            },
            {
              begriff: "Förderzeitraum",
              text: "Ganz oben im Antrag stehen geplanter Beginn und geplantes Ende. Sie sind der Rahmen: Die Zeitleiste reicht genau vom Beginn bis zum Ende, und die Pakete liegen darin. Liegt das Ende mitten in einem Monat, hört der letzte Monat dort auf. Reicht ein Paket über das Ende hinaus, wächst die Leiste mit, der Überhang wird rot, und die Antragsreife sagt es. Ohne Ende zeigt die Leiste die Höchstlaufzeit des Programms.",
            },
            {
              begriff: "Stunden und Kalkulation",
              text: "Programme mit Kostenleitfaden (KWF, FFG) wollen Stunden je Person und Paket statt eines Betrags. Im aufgeklappten Paket wählst du unter „Stunden“ die Person aus dem Team und trägst ihre Stunden ein — wer noch kein Konto hat, steht als „ohne Konto“ mit einem Namen da, etwa „N. N.“. Unter Kalkulation den Stundensatz, die Gemeinkostenpauschale und die Förderquote, dazu die Sach- und Materialposten — mit oder ohne Paket. Die Rechnung darunter geht wie im Kostenplan: Personal plus Sachkosten sind die direkten Kosten, darauf die Pauschale, davon die Quote ist der Zuschuss. Ohne Quote bleibt es wie beim Land NÖ: Die Beträge der Pakete sind schon die Fördersumme.",
            },
            {
              begriff: "Förderwerber oder Drittleister",
              text: "Oben im Antrag steht, was wir sind. Förderwerber heißt: Wir reichen ein. Drittleister heißt: Ein anderer reicht ein — beim Land NÖ das Pflegeheim —, und wir liefern zu. Dann sind die Stunden in den Paketen unser geschätzter Aufwand: Sie zählen für die Planung, aber nicht als Geld, und einen Stundensatz braucht es nicht. Die Pakete behalten ihre Pauschalbeträge.",
            },
            {
              begriff: "Planung",
              text: "Der Knopf „Planung“ über den Fördergebern legt alle Förderungen auf eine Zeitachse, eine Zeile je Antrag: kupfern, wann wir ihn schreiben, das „!“ die Einreichung (vorher die Frist), lila die Prüfung bis zur Entscheidung, die Raute die Entscheidung selbst (grün bewilligt, rot abgelehnt), petrol die Laufzeit. Oben steht der Fokus — die Förderungen, auf die wir setzen, nach Priorität —, darunter die weiteren Möglichkeiten nach Termin, eingeklappt was abgelehnt oder nie eingereicht wurde, und ganz unten die Programme, unter denen noch kein Antrag steht.",
            },
            {
              begriff: "In der Planung arbeiten",
              text: "Ein Klick auf den Namen öffnet unter der Achse alle Daten zum Eintragen, den Stand, einen Vermerk und den Platz im Fokus mit ↑ ↓. Ein Balken lässt sich ziehen: als Ganzes wandert die ganze Zeile — schreiben, einreichen, entscheiden, Laufzeit —, an einem Rand nur dieses eine Datum. „Einplanen“ bei einem Programm ohne Antrag legt einen Antrag im Entwurf an; Arbeitspakete und Texte kommen später auf seiner Seite dazu. „Nicht eingereicht“ ist der Stand für einen Antrag, dessen Ausschreibung vorher schloss.",
            },
            {
              begriff: "Quote und Gesamtkosten in der Planung",
              text: "Rechts in jeder Zeile steht unter der Förderung klein die Quote und, was insgesamt ausgegeben und abgerechnet werden muss: „45 % von 666 667 €“. Hat der Antrag schon Pakete mit Beträgen, kommen beide Zahlen aus seiner Kalkulation. Ohne Kalkulation steht die Grenze des Programms da, und die Gesamtkosten sind Grenze ÷ Quote, auf ganze Euro. Ohne Quote rechnet SoCoS die ganze Summe als Förderung, dort steht 100 % — so wie beim Land NÖ. Die Quote trägst du in der Karte unter der Achse ein.",
            },
            {
              begriff: "Planung als PDF",
              text: "Der Knopf „PDF“ legt die ganze Planung auf eine A4-Seite quer: Fokus, weitere Möglichkeiten und was vorbei ist, mit Quote und Gesamtkosten. Je mehr Anträge, desto enger rücken die Zeilen, damit es immer genau eine Seite bleibt.",
            },
            {
              begriff: "Auslastung",
              text: "Der Knopf „Auslastung“ über den Fördergebern legt alle Anträge der gewählten Stände auf eine Zeitachse: oben die Stunden je Monat als Säulen, darunter jeder Antrag mit seinen Paketen, unten je Person die Stunden je Monat. Bewilligt ist voll gezeichnet, eingereicht hell mit Rand, ein Entwurf nur gestrichelt umrandet — so sieht man, welcher Teil der Last feststeht. Ein Klick auf einen Monat schlüsselt ihn auf: wer woran wie viel, und welche Pakete in ihm enden. Die Achse reicht immer bis zum laufenden Monat, er ist kupfern unterstrichen.",
            },
            {
              begriff: "Mit Entwürfen planen",
              text: "Schalte oben „Entwurf“ dazu, dann liegt auch der Antrag mit drin, an dem du gerade schreibst. Mit ‹ › neben seinem Namen wandert sein Förderzeitraum um einen Monat, Beginn und Ende zusammen; Säulen und Personen rechnen sofort mit. Gespeichert wird das am Antrag — dieselben Werte wie oben im Antrag. Fängt ein Monat mitten im Kalendermonat an, teilt er seine Stunden nach Tagen auf die beiden Kalendermonate. Bewilligte Anträge haben keine Pfeile, ihr Beginn steht fest. Ein Antrag ohne Beginn steht unten unter „Ohne Termin“; trag dort einen vermuteten ein, und er rückt auf die Achse.",
            },
            {
              begriff: "Kapazität",
              text: "Hinter dem Zahnrad steht je Person, wie viele Stunden sie im Monat für Förderprojekte hat. Daran misst die Auslastung: Bis zur Hälfte bleibt ein Feld hell, darüber wird es grün, ab 85 % kräftiger, über 100 % kupfern. Ohne Kapazität steht nur die Zahl da. Eine Kapazität leeren heißt sie entfernen, das darf nur, wer löschen darf.",
            },
            {
              begriff: "Wie die Stunden auf die Monate kommen",
              text: "Ein Antrag sagt, wie viele Stunden ein Paket hat, nicht wann darin gearbeitet wird. Die Auslastung verteilt sie deshalb gleichmäßig auf die Monate des Pakets, auf die Viertelstunde, und legt den Rest in den letzten Monat — 100 Stunden auf drei Monate sind 33,25 · 33,25 · 33,50. Das ist eine Annahme für die Planung, kein Nachweis.",
            },
            {
              begriff: "Antragsreife",
              text: "Kurzbezeichnung, Beschreibung, Pakete mit Beträgen, Summe und Laufzeit in der Grenze — und dazu jeder Abschnitt des Antrags, bis etwas darin steht. Ein Antrag fürs Land NÖ hat so Nutzen, Mehrwert, Wirkungsziele und Kostenprognose als Punkte, einer fürs KWF nur, was du dort anlegst. Sie wird gerechnet, abhaken muss man nichts.",
            },
            {
              begriff: "Abschnitte",
              text: "Jedes Programm verlangt andere Texte: das Land NÖ eine Projektbeschreibung in drei Teilen und eine Kostenprognose für den Regelbetrieb, das KWF nichts davon. Deshalb hat ein Antrag keine festen Textfelder außer der Beschreibung, sondern so viele Abschnitte, wie du anlegst. „Projektinhalt kopieren“ nimmt sie mit ihren Überschriften mit.",
            },
            {
              begriff: "Zeichen zählen",
              text: "Das Online-Formular nimmt für die Kurzbezeichnung 200 und für die Beschreibung 500 Zeichen. Die Zahl steht unter dem Feld und wird rot, sobald es zu viel ist. Gespeichert wird trotzdem, gekürzt wird dann beim Feinschliff.",
            },
            {
              begriff: "Fragen an die Förderstelle",
              text: "Offene Fragen stehen oben. Das Kästchen davor hakt eine Frage ab, dann rutscht sie nach unten; ein zweiter Tipp öffnet sie wieder. Ein Tipp auf den Text klappt sie auf, dort trägst du Antwort und Quelle ein — auch schon, solange sie noch offen ist.",
            },
            {
              begriff: "Telefonat mit der Förderstelle",
              text: "Auf der Seite eines Fördergebers wählst du oben, welche Organisation unter Kontakte dazugehört. Deren Seite zeigt dann alle offenen Fragen an diesen Fördergeber. Während des Gesprächs tippst du die Antworten in die Felder, danach „Als Telefonat eintragen“: Die beantworteten Fragen werden abgehakt, mit Datum und Person als Quelle; stand dort schon etwas, kommt die neue Antwort darunter, und das Gespräch steht mit allen Fragen und Antworten im Verlauf. Was leer bleibt, bleibt offen.",
            },
            {
              begriff: "Was wir noch brauchen",
              text: "Die Liste rechts im Antrag: Daten und Unterlagen, die von anderen kommen. Abhaken, sobald sie da sind.",
            },
            {
              begriff: "Projektinhalt kopieren",
              text: "Der Knopf oben im Antrag legt den ganzen Antrag als gegliederten Text in die Zwischenablage: Eckdaten, Richtlinie in Kürze, alle Texte, die Kalkulation, die Arbeitspakete mit Monaten, Stunden und Kosten, den Zeitplan als Raster, Antragsreife, Bedarf und Fragen. Den fügst du in ein Sprachmodell ein, um daran weiterzuschreiben. Leere Felder stehen dort als „noch leer“, damit das Modell nachfragt, statt etwas zu erfinden.",
            },
            {
              begriff: "Übersicht als PDF",
              text: "Der Knopf daneben lädt eine kurze Übersicht zum Mitnehmen: Eckdaten mit Fördersumme, Kosten und Laufzeit, die Beschreibung, den Zeitplan mit einer Linie für heute, die Arbeitspakete mit Zeitraum, Stunden und Kosten, die Kalkulation und was noch offen ist. Die Textabschnitte fehlen darin mit Absicht, und lange Ziele eines Pakets sind gekürzt — die ganzen Texte liefert „Projektinhalt kopieren“. Zum Einreichen ist sie nicht gedacht.",
            },
            {
              begriff: "Kein SoCoS-Projekt",
              text: "Die Arbeitspakete eines Antrags sind keine Projektpakete, auf sie wird keine Zeit gebucht. Wird ein Antrag bewilligt, legst du das Projekt unter Projekt an.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Anlegen und ändern dürfen Admin und Bearbeiter. Einen Antrag, ein Paket oder eine Frage entfernen darf nur der Admin. Der mildere Weg für einen Antrag ist, ihn als abgelehnt zu führen.",
            },
          ]}
        />
      </Abschnitt>


      <Abschnitt
        zeichen="schild"
        titel="Designentscheidungen: begründen, warum das Produkt sicher ist"
        vorspann="Hier halten wir fest, wie das Produkt gestaltet wird und warum — und was jede Entscheidung für die Sicherheit bedeutet. Daraus entsteht ein PDF für die technische Dokumentation nach ISO 13485."
      >
        <Schritte
          schritte={[
            "In der letzten Zeile der Liste den Titel eintippen und Enter: Die Entscheidung steht als Entwurf da, bekommt ihre Nummer, etwa DE-007, und ihre Seite geht auf.",
            "Auf der Seite schreibst du direkt hinein: ein Klick auf einen Abschnitt, schreiben, daneben klicken — gespeichert ist es. Escape nimmt zurück. Das leere Feld sagt, was hineingehört.",
            "Rechtschreibung und Formulierung von einer KI glätten lassen: „Mit KI überarbeiten“ kopiert alle ausgefüllten Felder samt Arbeitsauftrag. In ChatGPT, Claude o. Ä. einfügen, die Antwort komplett kopieren und in das Feld einfügen, das sich auf der Seite geöffnet hat. Darunter steht, welche Felder sich ändern; „Übernehmen“ verteilt sie zurück. Die Zeilen mit === müssen in der Antwort bleiben, daran wird getrennt.",
            "Rechts (am Handy oben) steht der Stand. Solange sie Entwurf ist, steht dort, was zum Entscheiden noch fehlt; ein Klick darauf springt zum Abschnitt.",
            "Ist alles da, „Entschieden“ wählen. Das Datum wird auf heute gesetzt, wenn noch keines dasteht.",
            "„PDF“ auf der Seite lädt die Entscheidung allein, auch als Entwurf (dann deutlich so gekennzeichnet). „PDF für die Akte“ über der Liste lädt alle entschiedenen und ersetzten auf einmal, mit Übersicht vorn.",
            "Über der Liste filterst du nach Stand und suchst — auch in Texten und Verweisen. Wer „R-12“ sucht, findet jede Entscheidung, die auf dieses Risiko verweist.",
          ]}
        />
        <Merke>
          Eine Entscheidung, die nicht mehr gilt, wird nicht umgeschrieben, sondern ersetzt: Leg eine neue an,
          stell die alte auf „Ersetzt“ und schreib unter ihre Verweise, wodurch. So bleibt nachvollziehbar, wie
          es zum heutigen Stand kam — genau das fragt ein Audit.
        </Merke>
        <Begriffe
          paare={[
            {
              begriff: "Die Nummer",
              text: "DE-001, DE-002 … vergibt SoCoS beim Anlegen. Eine Nummer wird nie zweimal vergeben, auch nicht nach dem Entfernen — ein Dokument, das auf DE-007 verweist, zeigt immer auf dieselbe Entscheidung.",
            },
            {
              begriff: "Auswirkung auf die Sicherheit",
              text: "Welches Risiko die Entscheidung senkt oder neu schafft, am besten mit der Nummer aus der Risikoanalyse (ISO 14971). Hat sie keine Auswirkung, schreib das mit einem Satz Begründung hin — ein leeres Feld lässt offen, ob jemand darüber nachgedacht hat.",
            },
            {
              begriff: "Betrachtete Alternativen",
              text: "Die Wege, die zur Wahl standen und nicht genommen wurden. Zeilen mit einem - davor werden im PDF zu Punkten.",
            },
            {
              begriff: "Verweise",
              text: "Einer je Zeile: Anforderungen, Risiken, Normen, Prüfberichte, und bei einer ersetzten Entscheidung die, die sie ablöst.",
            },
            {
              begriff: "Änderungsverlauf",
              text: "Jedes PDF zeigt unter jeder Entscheidung, wer sie wann angelegt und welche Felder er geändert hat. Das kommt aus dem Änderungsprotokoll, du musst nichts nachtragen.",
            },
            {
              begriff: "Was in die Akte kommt",
              text: "Das Gesamt-PDF enthält keine Entwürfe — es sagt auf dem Deckblatt, wie viele fehlen. Ersetzte stehen drin, gekennzeichnet, weil sie zur Begründungskette gehören.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen und PDFs laden dürfen alle. Anlegen und ändern dürfen Admin und Bearbeiter. Entfernen darf nur der Admin, unten im Stand der Entscheidung; milder ist, sie als ersetzt zu führen.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="kurve"
        titel="Runway-Planung: wie lange das Geld reicht"
        vorspann="Der Runway-Planer als Modul: Förderungen, Investments, Umsätze, Team, Kosten und Darlehen über die nächsten Monate eintragen und sehen, ab wann das Konto unter den Puffer oder ins Minus fällt — und wie viel dann nachgeschossen werden muss."
      >
        <Schritte
          schritte={[
            "Oben das Szenario wählen. Darunter steht die Lage in einem Satz und sechs Kennzahlen. Was eine Kennzahl meint, steht hinter ihrem ⓘ — ebenso bei jedem Register und bei den Einstellungen.",
            "Unter „Kontostand und Zeitachse“ zeigt die Linie den Stand am Monatsende, darunter steht Zeile für Zeile, was wann fließt. Mit der Maus darüberfahren oder antippen zeigt den Monat im Detail.",
            "In den Registern eintragen. Jedes Feld lässt sich gleich beschreiben, gespeichert wird von selbst — oben rechts steht „Gespeichert“. Ein gelöschter Eintrag lässt sich sieben Sekunden lang rückgängig machen.",
            "Fixkosten und Ausgaben stehen in eigenen Registern. Fixkosten laufen monatlich, quartalsweise oder jährlich; eine Ausgabe bekommt ihr Zahlungsdatum. Oben Jahr und Quartal anklicken zeigt nur die Ausgaben darin, mit Summen auf den Knöpfen. Am Griff links in der Zeile lässt sich jede Position nach oben oder unten ziehen — oder mit den Pfeiltasten.",
            "„Auswahl“ in einem der beiden Register öffnet neben der Linie eine Liste aller Positionen. Was du dort abwählst, bleibt im Plan, rechnet aber nicht mit — Linie, Kennzahlen und Überbrückung zeigen sofort, was es ausmacht.",
            "Fehlt Geld, schlägt „Überbrückung“ unter den Registern Abrufe vor; „Als Gesellschafterdarlehen übernehmen“ trägt sie als Darlehen ein.",
            "„Kontostand“ ganz oben trägt den Bankstand von heute ein. Ab diesem Tag rechnet der Plan weiter; Fixkosten und Ausgaben, die davor lagen, stecken im Stand und verschwinden aus den Registern. „Vergangene zeigen“ holt sie zurück.",
            "In der Monatsübersicht den echten Bankstand eines Monats in die Ist-Zeile tippen. Er steht dann auch als Kontostand im Baustein „Geld“ der Übersicht.",
            "„Export“ lädt den Plan als Datei, „Import“ (oder die Datei auf die Seite ziehen) ersetzt ihn — dasselbe Format wie der Runway-Planer.",
          ]}
        />
        <Begriffe
          paare={[
            {
              begriff: "Szenarien",
              text: "Optimistisch rechnet jeden Umsatz voll. Basis gewichtet jeden Umsatz mit seiner Wahrscheinlichkeit. Konservativ zählt nur, was fix ist: Umsätze mit 100 % Wahrscheinlichkeit, Förderungen und Investments, die zugesagt oder erhalten sind. Alles Offene geht mit 0 € in die Rechnung.",
            },
            {
              begriff: "Ist-Kontostand",
              text: "Steht für einen Tag im Plan ein Kontostand, gilt ab diesem Tag der echte Stand: Was im selben Monat danach noch fällig ist, kommt dazu, und ab dem nächsten Monat wird von dort aus weitergerechnet. Unter Einstellungen lässt sich das abschalten.",
            },
            {
              begriff: "Überbrückung",
              text: "Wann wie viel nachgeschossen werden muss, damit der Stand nie unter den Mindestpuffer fällt. Ein Abruf deckt den tiefsten Stand der nächsten Monate ab (1, 3, 6 oder 12) und ist auf 5.000 € gerundet.",
            },
            {
              begriff: "Vergleichsstand",
              text: "„Aktuellen Stand als Vergleich merken“ behält den heutigen Verlauf als gepunktete Linie — damit sieht man nach einer Änderung, was sie bewirkt hat.",
            },
            {
              begriff: "Was der Plan vereinfacht",
              text: "Beträge in Euro. Förderungen, Investments und Darlehen sind umsatzsteuerfrei; Umsätze und Kosten werden netto erfasst, die Umsatzsteuer läuft über eigene Zeilen und die UVA (fällig am 15. des zweitfolgenden Monats). Zahlungen zählen im Monat ihres Datums; was vor dem Planungsstart liegt, steckt im Kontostand zum Start. Personalkosten sind Brutto × (1 + Lohnnebenkosten) abzüglich NeuFöG. NeuFöG, Forschungsprämie und Umsatzsteuer sind vereinfacht — Sätze und Anspruch mit der Steuerberatung abstimmen.",
            },
            {
              begriff: "Wer was darf",
              text: "Sehen dürfen alle. Eintragen darf — wie bei Kontostand und Fixkosten — nur der Admin; alle anderen sehen die Felder ausgegraut. Jede Änderung steht Feld für Feld im Änderungsprotokoll, die Notizen ausgenommen.",
            },
          ]}
        />
      </Abschnitt>
    </>
  );
}

function GeldDoku() {
  return (
    <>
      <Abschnitt
        zeichen="dashboard"
        titel="Drei Zahlen, und was sie meinen"
        vorspann="Eingetragen werden sie unter Einstellungen; sehen darf sie jeder, eintragen nur ein Admin."
      >
        <Begriffe
          paare={[
            {
              begriff: "Kontostand",
              text: "Ein Stichtagswert. Beliebig viele — die Linie im Baustein „Geld“ ist ihre Reihe.",
            },
            {
              begriff: "Fixkosten",
              text: "Der wiederkehrende Monatsbetrag. Gilt ab einem Datum bis zum nächsten Eintrag.",
            },
            {
              begriff: "Monatskosten",
              text: "Was in einem Monat tatsächlich angefallen ist, inklusive Einmaligem.",
            },
          ]}
        />
      </Abschnitt>

      <Abschnitt
        zeichen="achtung"
        titel="Erwartete Kosten und Runway"
        vorspann="Beides wird gerechnet und nirgends gespeichert — eine nachgetragene Zahl ändert die Prognose sofort."
      >
        <Schritte
          schritte={[
            "Solange weniger als drei Monate erfasst sind, gilt der Fixkostenbetrag als erwartete Monatskosten.",
            "Ab drei erfassten Monaten deren Durchschnitt — die Grundlage steht im Baustein „Geld“ dabei.",
            "Der Runway ist der letzte Kontostand geteilt durch die erwarteten Monatskosten. Die gestrichelte Linie ist die Prognose, die durchgezogene das Erfasste.",
          ]}
        />
      </Abschnitt>
    </>
  );
}

function RechteDoku() {
  return (
    <>
      <Abschnitt
        zeichen="zahnrad"
        titel="Drei Rollen"
        vorspann="Wer was darf, entscheidet der Server bei jedem Aufruf. Eine versteckte Seite wäre nur eine ungenannte Adresse."
      >
        <table className="tabelle doku-tabelle">
            <thead>
              <tr>
                <th>Rolle</th>
                <th>Sehen</th>
                <th>Bearbeiten</th>
                <th>Entfernen</th>
                <th>Geld & Konten</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Admin", "alles", "ja", "ja", "ja"],
                ["Bearbeiter", "alles", "ja", "nein", "nein"],
                ["Leser", "alles", "nein", "nein", "nein"],
              ].map((zeile) => (
                <tr key={zeile[0]}>
                  <td data-spalte="Rolle">
                    <b>{zeile[0]}</b>
                  </td>
                  <td data-spalte="Sehen">{zeile[1]}</td>
                  <td data-spalte="Bearbeiten">{zeile[2]}</td>
                  <td data-spalte="Entfernen">{zeile[3]}</td>
                  <td data-spalte="Geld & Konten">{zeile[4]}</td>
                </tr>
              ))}
            </tbody>
        </table>
        <Merke>
          Auch ein Leser sieht Kontostand, Runway und fremde Stunden. Er ändert nur
          nichts — außer einem Wunsch oder einer Fehlermeldung.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="abmelden"
        titel="Konten"
        vorspann="Ein Konto legt ein Administrator an der Kommandozeile an; im Browser gibt es kein Anlegeformular."
      >
        <p className="doku-text">
          <code>nutzer_anlegen</code> legt das Konto an, <code>nutzer_passwort</code>{" "}
          setzt das Passwort — beides interaktiv. Sonst landete irgendwann ein Passwort
          im Browserverlauf oder in der Prozessliste des Servers.
        </p>
        <p className="doku-text">
          Unter Einstellungen · Konten kopiert <b>Passwort-Befehl</b> an jeder Zeile den
          fertigen Befehl für die Konsole des Servers, samt Pfad und Adresse. Dort
          einfügen, das Passwort fragt die Konsole ab. <b>Befehl: Konto anlegen</b>{" "}
          kopiert den zum Anlegen — Adresse, Name und Rolle an der Konsole ersetzen.
        </p>
        <Merke>
          Konten werden nicht gelöscht, sondern stillgelegt. Das eigene Konto kann man
          nicht stilllegen.
        </Merke>
      </Abschnitt>

      <Abschnitt
        zeichen="pdf"
        titel="Sicherung"
        vorspann="Ein Archiv enthält alles: Datenbank samt Konten und die hochgeladenen Dateien."
      >
        <p className="doku-text">
          Herunterladen und Einspielen stehen unter Einstellungen · Sicherung und sind
          einem Admin vorbehalten. <b>Das Einspielen ersetzt den gesamten Bestand</b> —
          danach meldet sich jeder neu an.
        </p>
      </Abschnitt>
    </>
  );
}

function AenderungenDoku() {
  const aenderungen = useAenderungen();

  // Hinter der Prüfung auf die Daten selbst — nicht hinter isLoading oder
  // isError. Siehe basis/Zustand.tsx.
  if (!aenderungen.data) {
    return <Zustand abfrage={aenderungen} erneut={() => aenderungen.refetch()} />;
  }

  const versionen = aenderungen.data.versionen;

  return (
    <div className="karte doku-karte">
      <div className="doku-kopf">
        <i className="doku-siegel">
          <Zeichen name="fahne" />
        </i>
        <div>
          <h2>Was sich geändert hat</h2>
          <p className="doku-vorspann">
            Dieselbe Liste, die nach einer Änderung einmal als Fenster aufgeht. Hier
            steht sie vollständig — auch das, was man damals weggeklickt hat.
          </p>
        </div>
      </div>

      {!versionen.length && (
        <Leerstelle
          was="Noch nichts eingetragen"
          satz="Sobald sich etwas an SoCoS ändert, steht es hier."
        />
      )}

      {versionen.map((fassung) => (
        <section key={fassung.version} className="doku-version">
          <div className="doku-version-kopf">
            <span className="zahl">{fassung.version}</span>
            <h3>{fassung.titel}</h3>
          </div>
          <ul className="doku-punkte">
            {fassung.punkte.map((punkt) => (
              <li key={punkt.titel}>
                <b>{punkt.titel}</b>
                <span>{punkt.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
