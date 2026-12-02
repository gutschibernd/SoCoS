/**
 * Die Aufgaben: zwei Spalten nebeneinander, beide nach Fälligkeit gruppiert —
 * links, schmaler, **meine**, rechts das **Allgemeine** (niemandem
 * zugeordnet). Über der rechten lässt sich auf „Alle" oder eine Person
 * umschalten. Daneben zwei Reiter: Ideen und Archiv.
 *
 * **Warum beide zugleich** (seit 2026-10-01): Mit einem einzigen Filter, den
 * der Browser sich merkte, stand beim Öffnen mal „Meine", mal etwas anderes —
 * je nachdem, wer zuletzt wo geklickt hatte. Das Allgemeine fiel dabei
 * niemandem auf, weil jeder annahm, ein anderer sähe es. Wer auf „To-do"
 * tippt, soll ohne Nachsehen beides vor sich haben; die rechte Spalte steht
 * deshalb bei jedem Öffnen wieder auf „Allgemein".
 *
 * **Warum keine Spalten je Person mehr** (bis 2026-09-28): Überfälliges stand
 * irgendwo in einer fremden Spalte, wo es niemand sah, und eine Aufgabe, die
 * zwei gemeinsam machen, gab es nur zweimal abgetippt. Jetzt steht oben, was
 * drängt, und wem etwas gehört, beantwortet der Filter. Eine Aufgabe mit zwei
 * Personen steht bei beiden.
 *
 * **Das Erledigte hat einen eigenen Reiter.** Unten an der Liste wuchs es mit
 * jeder Woche, und wer das Letzte suchte, fand erst das Abgehakte.
 *
 * Anlegen bleibt eine Zeile und Enter. Wer ins Feld tippt, bekommt darunter
 * ein kleines Menü mit Frist und Personen — zugeklappt, solange niemand
 * schreibt, damit es die Liste nicht nach unten schiebt.
 *
 * Bearbeiten klappt **in der Zeile** auf, kein Fenster. Jeder Griff darin
 * gilt sofort; es gibt kein „Speichern", das man vergessen könnte.
 *
 * Eine Aufgabe kann an **einem Meeting** und an **Personen** hängen (seit
 * 2026-12-02). Gewählt wird im Menü unter dem Feld und in der aufgeklappten
 * Zeile unter „Bezug" (zugeklappt, bis man ihn öffnet), gezeigt als leise
 * Marken unter dem Text, die zum Meeting oder zur Kachel der Person springen. Unverknüpfte Zeilen sehen aus wie vorher. Die
 * Rückrichtung steht auf der Meetingseite und in der Personenkachel
 * (`bausteine/VerknuepfteAufgaben.tsx`).
 */

import { useEffect, useRef, useState } from "react";

import { hole } from "../basis/api";
import {
  archiv,
  bezugKurz,
  datumIn,
  gehoertZu,
  ideen,
  kurzdatum,
  leute,
  mitKontakt,
  ohneKontakt,
  passtAufgabe,
  PRIORITAETEN,
  umschalten,
  prioritaetstext,
  SCHNELLFRISTEN,
  tafel,
  vorname,
  type Filter,
} from "../basis/aufgaben";
import { kontaktWeg } from "../basis/kontakte";
import { kontaktSchluessel, meetingSchluessel } from "../basis/meetings";
import { melden } from "../basis/meldungen";
import type { Wechseln } from "../basis/router";
import {
  useAufgaben,
  useKontakte,
  useMeetings,
  useNeuLaden,
  useTeam,
  type Aufgabe,
  type Ich,
  type Kontaktverweis,
  type Meetingverweis,
  type Teammitglied,
} from "../basis/daten";
import { schreibfolge } from "../basis/schreibfolge";
import { Zustand } from "../basis/Zustand";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Suchfeld } from "../bausteine/Suchfeld";
import { Suchwahl } from "../bausteine/Suchwahl";
import { Klappreihe } from "../bausteine/Klappreihe";
import { Frist, Kuerzel } from "../bausteine/VerknuepfteAufgaben";
import { Zeichen } from "../bausteine/Zeichen";

/**
 * `laden: false` schreibt, ohne die Liste neu zu laden — für die Zwischenschritte
 * einer Schreibfolge (`useSchreibstand`), die erst nach der letzten Antwort
 * einmal lädt. Alle anderen Aufrufer laden nach jedem Schreiben.
 */
type Speichern = (aufgabe: Aufgabe, daten: Partial<Aufgabe>, laden?: boolean) => Promise<void>;
type Anlegen = (daten: Partial<Aufgabe>) => Promise<void>;

export function Aufgaben({
  ich,
  unter,
  wechseln,
}: {
  ich: Ich;
  unter: string | null;
  wechseln: Wechseln;
}) {
  const liste = useAufgaben();
  const team = useTeam();
  // Nur für den Sprung zu einer Person: Sie hat keine eigene Seite, sondern
  // steht bei ihrem Haus (siehe `kontaktWeg`). Keine Bedingung für die Tafel —
  // fehlt die Liste noch, führt der Sprung zu allen Kontakten.
  const kontakte = useKontakte();
  // Die Meetings braucht erst die Bezugswahl im Menü — geladen werden sie
  // aber schon hier. Sonst stünde beim ersten Aufklappen die Reihe „Bezug"
  // erst ohne Suchfelder da und spränge nach, sobald die Liste kommt.
  useMeetings();
  const neuLaden = useNeuLaden();
  const [filter, setFilter] = useState<Filter>("allgemein");
  // Eine Suche für alle drei Reiter, und sie bleibt beim Wechsel stehen: Wer
  // auf der Tafel „Berger" sucht und dann ins Archiv schaut, will dort
  // dasselbe wissen — was mit Berger schon erledigt ist.
  const [suche, setSuche] = useState("");
  // Welche Zeile aufgeklappt ist, samt Spalte: Eine Aufgabe steht oft links
  // **und** rechts, und aufklappen soll nur die, auf die getippt wurde.
  const [offen, setOffen] = useState<string | null>(null);

  // Ein anderer Reiter oder Filter schließt die aufgeklappte Zeile — sie
  // stünde dort sonst offen, wo man sie nicht mehr sieht.
  useEffect(() => setOffen(null), [unter, filter]);

  // Hinter der Prüfung auf die Daten selbst — nicht hinter isLoading oder
  // isError. Siehe basis/Zustand.tsx.
  if (!liste.data) return <Zustand abfrage={liste} erneut={() => liste.refetch()} />;
  if (!team.data) return <Zustand abfrage={team} erneut={() => team.refetch()} />;

  const aufgaben = liste.data;
  const personen = leute(aufgaben, team.data, ich.id);
  const darfSchreiben = ich.darf.bearbeiten;
  const ansicht = unter === "ideen" ? "ideen" : unter === "archiv" ? "archiv" : "tafel";
  // Ein Filter auf eine Person, die es nicht mehr gibt, fällt auf „Allgemein"
  // zurück — sonst stünde eine leere Liste da ohne gewählten Knopf. Ebenso
  // „Meine" aus dem Archiv: Auf der Tafel steht das schon links.
  const wirksam: Filter =
    (typeof filter === "number" && !personen.some((p) => p.id === filter)) || (ansicht === "tafel" && filter === "ich")
      ? "allgemein"
      : filter;

  /* Anlegen und Ändern laufen über dieselben zwei Funktionen, gleich in
     welchem Reiter. Der Unterschied steckt einzig in den Feldern, die
     mitgehen — nicht in einem zweiten Weg zum Server. */
  const anlegen: Anlegen = async (daten) => {
    await hole("/aufgaben/", { method: "POST", body: JSON.stringify(daten) });
    neuLaden();
  };
  const speichern: Speichern = async (aufgabe, daten, laden = true) => {
    await hole(`/aufgaben/${aufgabe.id}/`, { method: "PATCH", body: JSON.stringify(daten) });
    if (laden) neuLaden();
  };

  const zahl = (f: Filter) => aufgaben.filter((a) => !a.ist_idee && !a.erledigt && gehoertZu(a, f, ich.id)).length;
  const zahlIdeen = ideen(aufgaben).length;
  // Auf der Tafel ist eine neue Zeile zu sehen, wenn sie links **oder** rechts steht.
  const sichtbar = (a: Aufgabe) =>
    ansicht === "tafel" ? gehoertZu(a, "ich", ich.id) || gehoertZu(a, wirksam, ich.id) : gehoertZu(a, wirksam, ich.id);

  const gemeinsam = {
    ich,
    personen,
    darfSchreiben,
    speichern,
    offen,
    setOffen,
    ungefiltert: aufgaben,
    sucheLeeren: () => setSuche(""),
    zumMeeting: (id: number) => wechseln("meetings", String(id)),
    zumKontakt: (id: number) => wechseln("kontakte", kontaktWeg(kontakte.data?.find((k) => k.id === id))),
  };

  const gefunden = aufgaben.filter((a) => passtAufgabe(a, suche));
  const archivZahl = (liste: Aufgabe[]) =>
    archiv(liste, wirksam, ich.id).reduce((n, m) => n + m.aufgaben.length, 0);
  // „3 von 40" zählt, was der Reiter zeigt: auf der Tafel das Offene beider
  // Spalten, in den Ideen die Ideen, im Archiv das Abgehakte unter dem Filter.
  const sichtbarZahl = (liste: Aufgabe[]) =>
    ansicht === "tafel"
      ? liste.filter((a) => !a.ist_idee && !a.erledigt && sichtbar(a)).length
      : ansicht === "ideen"
        ? ideen(liste).length
        : archivZahl(liste);

  const filterleiste = (mitMeinen: boolean) => (
    <Filterleiste
      aufgaben={aufgaben}
      personen={personen}
      ich={ich.id}
      filter={wirksam}
      waehlen={setFilter}
      erledigte={ansicht === "archiv"}
      mitMeinen={mitMeinen}
    />
  );

  return (
    <div className="aufgabenseite">
      <div className="aufgaben-kopf">
        {/* Reiter und Suche in einer Reihe: Die Suche schiebt das Feld zum
            Anlegen nicht um eine Zeile nach unten — das ist der Griff, für
            den man die Seite meistens aufmacht. */}
        <div className="aufgaben-kopfzeile">
          {/* Ein Umschalter, kein Verweis: Er ersetzt den Eintrag in der
              Geschichte, damit „Zurück" auf die Seite davor führt und nicht
              durch jeden angetippten Reiter (siehe basis/router.ts). */}
          <div className="spannenwahl" role="group" aria-label="Ansicht">
            <button type="button" aria-pressed={ansicht === "tafel"} onClick={() => wechseln("aufgaben", null, { ersetzen: true })}>
              Tafel <span className="zahl">{zahl("alle")}</span>
            </button>
            <button type="button" aria-pressed={ansicht === "ideen"} onClick={() => wechseln("aufgaben", "ideen", { ersetzen: true })}>
              Ideen <span className="zahl">{zahlIdeen}</span>
            </button>
            <button type="button" aria-pressed={ansicht === "archiv"} onClick={() => wechseln("aufgaben", "archiv", { ersetzen: true })}>
              Archiv
            </button>
          </div>

          <Suchfeld
            wert={suche}
            setzen={setSuche}
            platzhalter="Text, Meeting, Person, Haus …"
            treffer={{ gezeigt: sichtbarZahl(gefunden), von: sichtbarZahl(aufgaben) }}
          />
        </div>

        {ansicht === "archiv" && filterleiste(true)}
      </div>

      {darfSchreiben && ansicht !== "archiv" && (
        <Neuzeile
          key={`${ansicht}-${String(wirksam)}`}
          idee={ansicht === "ideen"}
          vorgabe={vorgabePersonen(wirksam, ich.id)}
          personen={personen}
          ich={ich.id}
          sichtbar={sichtbar}
          anlegen={anlegen}
        />
      )}

      {ansicht === "tafel" && (
        <div className="aufgaben-spalten">
          <section className="aufgaben-spalte" aria-label="Meine Aufgaben">
            <div className="aufgaben-spaltenkopf">
              <h2 className="aufgaben-spaltentitel">
                Meine <span className="zahl">{zahl("ich")}</span>
              </h2>
            </div>
            <Tafelliste aufgaben={gefunden} spalte="meine" filter="ich" {...gemeinsam} />
          </section>
          <section className="aufgaben-spalte" aria-label="Allgemeine und andere Aufgaben">
            <div className="aufgaben-spaltenkopf">{filterleiste(false)}</div>
            <Tafelliste
              aufgaben={gefunden}
              spalte="alle"
              filter={wirksam}
              nebenanGesagt={tafel(gefunden, "ich", ich.id).length === 0 && tafel(aufgaben, "ich", ich.id).length > 0}
              {...gemeinsam}
            />
          </section>
        </div>
      )}
      {ansicht === "ideen" && <Ideenliste aufgaben={gefunden} spalte="ideen" filter="alle" {...gemeinsam} />}
      {ansicht === "archiv" && <Archivliste aufgaben={gefunden} spalte="archiv" filter={wirksam} {...gemeinsam} />}
    </div>
  );
}

/** Wem eine neue Aufgabe gehört, solange niemand etwas anderes wählt: dem, was gerade gefiltert ist. */
function vorgabePersonen(filter: Filter, ich: number): number[] {
  if (filter === "allgemein") return [];
  if (typeof filter === "number") return [filter];
  return [ich];
}


function Filterleiste({
  aufgaben,
  personen,
  ich,
  filter,
  waehlen,
  erledigte,
  mitMeinen,
}: {
  aufgaben: Aufgabe[];
  personen: Teammitglied[];
  ich: number;
  filter: Filter;
  waehlen: (f: Filter) => void;
  erledigte: boolean;
  mitMeinen: boolean;
}) {
  /* Die Zahl neben jedem Knopf ist die Zahl dessen, was man dahinter
     findet — ohne sie wäre jeder Knopf einer, hinter dem man nachsehen muss,
     ob sich das Nachsehen lohnt. Im Archiv steht keine: „wie viel ist
     erledigt" fragt dort niemand. */
  const zahl = (f: Filter) =>
    aufgaben.filter((a) => !a.ist_idee && !a.erledigt && gehoertZu(a, f, ich)).length;
  const knopf = (f: Filter, inhalt: React.ReactNode) => (
    <button
      key={String(f)}
      type="button"
      className="aufgaben-chip"
      aria-pressed={filter === f}
      onClick={() => waehlen(f)}
    >
      {inhalt}
      {!erledigte && <span className="zahl">{zahl(f)}</span>}
    </button>
  );

  return (
    <div className="aufgaben-filter" role="group" aria-label="Wessen Aufgaben">
      {mitMeinen && knopf("ich", "Meine")}
      {knopf("allgemein", "Allgemein")}
      {knopf("alle", "Alle")}
      <span className="aufgaben-trenner" aria-hidden="true" />
      {personen
        .filter((p) => p.id !== ich)
        .map((p) =>
          knopf(
            p.id,
            <>
              <Kuerzel person={p} />
              {vorname(p)}
            </>,
          ),
        )}
    </div>
  );
}

/**
 * Personenwahl mit mehreren Treffern: jeder Knopf schaltet eine Person an
 * oder ab, „Allgemein" leert die Auswahl. Dieselbe Wahl im Menü unter dem
 * Eingabefeld und in der aufgeklappten Zeile — eine zweite liefe beim
 * nächsten neuen Knopf auseinander.
 *
 * `aendern` bekommt einen **Schritt vom jeweils letzten Stand** (`umschalten`),
 * keine fertige Liste — aus demselben Grund wie die Personen am Bezug: Zwei
 * schnelle Tipps in der aufgeklappten Zeile bauten sonst beide auf dem Stand
 * vor dem ersten auf, und der zweite PATCH nähme den ersten zurück.
 */
function Personenwahl({
  personen,
  ich,
  gewaehlt,
  aendern,
  gesperrt = false,
}: {
  personen: Teammitglied[];
  ich: number;
  gewaehlt: number[];
  aendern: (schritt: (vorher: number[]) => number[]) => void;
  gesperrt?: boolean;
}) {
  return (
    <div className="aufgaben-knoepfe" role="group" aria-label="Für">
      {personen.map((p) => {
        const an = gewaehlt.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            className="aufgaben-chip"
            aria-pressed={an}
            disabled={gesperrt}
            onClick={() => aendern((vorher) => umschalten(vorher, p.id))}
          >
            <Kuerzel person={p} />
            {p.id === ich ? "Ich" : vorname(p)}
          </button>
        );
      })}
      <button
        type="button"
        className="aufgaben-chip"
        aria-pressed={gewaehlt.length === 0}
        disabled={gesperrt}
        onClick={() => aendern(() => [])}
      >
        Allgemein
      </button>
    </div>
  );
}

/** Die Schnellfristen als Knöpfe. Ein zweiter Tipp auf die gewählte nimmt sie wieder weg. */
function Fristwahl({
  frist,
  aendern,
  mitDatum,
  gesperrt = false,
}: {
  frist: string | null;
  aendern: (neu: string | null) => void;
  mitDatum: boolean;
  gesperrt?: boolean;
}) {
  return (
    <div className="aufgaben-knoepfe" role="group" aria-label="Frist">
      {SCHNELLFRISTEN.map(({ tage, text }) => {
        const datum = datumIn(tage);
        return (
          <button
            key={tage}
            type="button"
            className="aufgaben-chip"
            aria-pressed={frist === datum}
            disabled={gesperrt}
            onClick={() => aendern(frist === datum ? null : datum)}
          >
            {text}
          </button>
        );
      })}
      {mitDatum && (
        <>
          <input
            type="date"
            className="feld aufgaben-datum"
            value={frist ?? ""}
            aria-label="Anderes Datum"
            disabled={gesperrt}
            onChange={(e) => aendern(e.target.value || null)}
          />
          {/* Am iPhone hat das Datumsfeld kein Kreuz zum Leeren. */}
          <button
            type="button"
            className="aufgaben-chip"
            aria-pressed={frist === null}
            disabled={gesperrt}
            onClick={() => aendern(null)}
          >
            Ohne
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Das Feld zum Schreiben — oben, immer offen, ohne „Neu"-Knopf davor.
 *
 * Darunter das Menü mit Frist und Personen. Es geht auf, sobald jemand ins
 * Feld tippt, und wieder zu, wenn er es leer verlässt. Die Knöpfe darin
 * nehmen dem Feld den Griff nicht weg (`preventDefault` beim Drücken) — sonst
 * klappte das Menü zu, während man gerade darauf tippt, und am iPhone ginge
 * die Tastatur bei jedem Knopf zu und wieder auf.
 *
 * Nach dem Enter bleibt der Griff im Feld: Wer eine Sache aufschreibt, hat
 * meistens gleich die zweite im Kopf. Die Personen bleiben stehen, die Frist
 * nicht — die gehört fast immer nur zu der einen Zeile.
 */
function Neuzeile({
  idee,
  vorgabe,
  personen,
  ich,
  sichtbar,
  anlegen,
}: {
  idee: boolean;
  vorgabe: number[];
  personen: Teammitglied[];
  ich: number;
  sichtbar: (a: Aufgabe) => boolean;
  anlegen: Anlegen;
}) {
  const [text, setText] = useState("");
  const [frist, setFrist] = useState<string | null>(null);
  const [fuer, setFuer] = useState<number[]>(vorgabe);
  // Meeting und Personen bleiben nach dem Enter stehen wie das „Für": Nach
  // einem Termin schreibt man meist mehrere Aufgaben aus demselben auf.
  const [meeting, setMeeting] = useState<Meetingverweis | null>(null);
  const [kontakte, setKontakte] = useState<Kontaktverweis[]>([]);
  const [menue, setMenue] = useState(false);
  const feld = useRef<HTMLInputElement>(null);

  // `N` springt ins Feld, solange nicht schon in einem anderen geschrieben wird.
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== "n") return;
      if (/INPUT|TEXTAREA|SELECT/.test(ziel.tagName) || ziel.isContentEditable) return;
      e.preventDefault();
      feld.current?.focus();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  async function abschicken(e: React.FormEvent) {
    e.preventDefault();
    const sauber = text.trim();
    if (!sauber) return;
    // Sofort leeren und nicht erst nach der Antwort: Wer gleich die nächste
    // Zeile tippt, schriebe sonst in ein Feld, das ihm gleich darauf unter
    // den Fingern geleert wird. Ein doppeltes Enter legt damit auch nichts
    // doppelt an — beim zweiten ist das Feld schon leer.
    setText("");
    setFrist(null);
    try {
      await anlegen(
        idee
          ? { text: sauber, ist_idee: true }
          : { text: sauber, personen: fuer, frist, meeting: meeting?.id ?? null, kontakte: kontakte.map((k) => k.id) },
      );
      // Wer für jemand anderen anlegt, als gerade gefiltert ist, sähe die
      // Zeile sonst einfach nicht erscheinen — und tippte sie ein zweites Mal.
      if (!idee && !sichtbar({ personen: fuer } as Aufgabe)) {
        const namen = fuer.map((id) => personen.find((p) => p.id === id)).filter(Boolean) as Teammitglied[];
        melden("gut", `Angelegt für ${namen.length ? namen.map(vorname).join(" und ") : "Allgemein"}.`);
      }
    } catch {
      // `hole` hat den Grund schon gemeldet. Das Getippte kommt zurück,
      // sofern nicht schon Neues im Feld steht.
      setText((jetzt) => jetzt || sauber);
      setFrist((jetzt) => jetzt ?? frist);
    }
  }

  return (
    <form
      className="aufgaben-neu"
      data-offen={menue && !idee ? "ja" : "nein"}
      onSubmit={abschicken}
      onFocus={() => setMenue(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null) && !text.trim()) setMenue(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setText("");
          setMenue(false);
          feld.current?.blur();
        }
      }}
    >
      <div className="aufgaben-neu-zeile">
        <Zeichen name="plus" />
        <input
          ref={feld}
          className="aufgaben-neu-feld"
          value={text}
          maxLength={250}
          placeholder={idee ? "Neue Idee …" : "Neue Aufgabe …"}
          aria-label={idee ? "Neue Idee" : "Neue Aufgabe"}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="knopf" disabled={!text.trim()}>
          Anlegen
        </button>
      </div>

      {menue && !idee && (
        <div
          className="aufgaben-neu-menue"
          // Die Suchfelder für Meeting und Person brauchen den Fokus selbst —
          // nur ihnen wird der Griff gelassen.
          onPointerDown={(e) => behalteFokus(e)}
          onMouseDown={(e) => behalteFokus(e)}
        >
          <div className="aufgaben-reihe">
            <span className="beschriftung-klein">Frist</span>
            <Fristwahl frist={frist} aendern={setFrist} mitDatum={false} />
          </div>
          <div className="aufgaben-reihe">
            <span className="beschriftung-klein">Für</span>
            <Personenwahl personen={personen} ich={ich} gewaehlt={fuer} aendern={setFuer} />
          </div>
          {/* Nach dem Meeting zurück ins Textfeld: Sein Suchfeld verschwindet
              mit der Wahl, und der Fokus fiele sonst ins Leere. */}
          <Bezugwahl
            meeting={meeting}
            kontakte={kontakte}
            meetingSetzen={(m) => {
              setMeeting(m);
              feld.current?.focus();
            }}
            kontakteSetzen={setKontakte}
          />
        </div>
      )}
    </form>
  );
}

/** Ein Knopf im Menü nimmt dem Feld den Fokus nicht — ein Eingabefeld darin schon. */
function behalteFokus(e: React.SyntheticEvent) {
  if (!(e.target as HTMLElement).closest("input")) e.preventDefault();
}

type Listenteile = {
  aufgaben: Aufgabe[];
  ich: Ich;
  personen: Teammitglied[];
  darfSchreiben: boolean;
  speichern: Speichern;
  offen: string | null;
  setOffen: React.Dispatch<React.SetStateAction<string | null>>;
  /** Welche Liste das ist — damit eine Aufgabe, die links und rechts steht, nur einmal aufklappt. */
  spalte: string;
  filter: Filter;
  /**
   * Dieselbe Liste vor der Suche. Ist eine Liste erst durch die Suche leer,
   * heißt das „nichts gefunden"; war sie es vorher schon, bleibt ihre gewohnte
   * Leerstelle — „nichts gefunden" über einer Spalte, in der ohnehin nichts
   * stand, schickte einen auf die Suche nach dem Tippfehler.
   */
  ungefiltert: Aufgabe[];
  sucheLeeren: () => void;
  zumMeeting: (id: number) => void;
  zumKontakt: (id: number) => void;
};

/** Die eine Leerstelle für „die Suche findet hier nichts" — in jedem Reiter dieselbe. */
function NichtsGefunden({ sucheLeeren }: { sucheLeeren: () => void }) {
  return (
    <Leerstelle
      was="Nichts gefunden"
      satz="Keine Aufgabe passt zur Suche — weder im Text noch am Meeting oder an der Person."
      aktion={{ text: "Suche zurücksetzen", tun: sucheLeeren }}
    />
  );
}

/**
 * `nebenanGesagt`: Die Spalte „Meine" daneben steht schon mit „nichts
 * gefunden" da. Derselbe Satz samt Knopf zweimal nebeneinander liest sich wie
 * ein Fehler der Seite; die zweite Spalte sagt deshalb nur, dass die Suche
 * auch für sie gilt.
 */
function Tafelliste({ aufgaben, nebenanGesagt = false, ...rest }: Listenteile & { nebenanGesagt?: boolean }) {
  const gruppen = tafel(aufgaben, rest.filter, rest.ich.id);
  const weggesucht = gruppen.length === 0 && tafel(rest.ungefiltert, rest.filter, rest.ich.id).length > 0;

  if (weggesucht && nebenanGesagt)
    return <Leerstelle was="Auch hier nichts" satz="Die Suche gilt für beide Listen." />;
  if (weggesucht) return <NichtsGefunden sucheLeeren={rest.sucheLeeren} />;
  if (gruppen.length === 0)
    return (
      <Leerstelle
        was="Nichts offen"
        satz={
          rest.spalte === "meine"
            ? "Für dich steht nichts an. Rechts steht das Allgemeine."
            : rest.darfSchreiben
              ? "Oben hineinschreiben und Enter drücken."
              : "Hier steht nichts an."
        }
      />
    );

  return (
    <>
      {gruppen.map((g) => (
        <section key={g.art} className="aufgaben-gruppe">
          <h2 className="aufgaben-gruppenkopf" data-art={g.art}>
            {g.titel}
            <span className="zahl">{g.aufgaben.length}</span>
          </h2>
          <ul className="aufgabenliste">
            {g.aufgaben.map((a) => (
              <Zeile key={a.id} aufgabe={a} {...rest} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/**
 * Die Ideen: **eine** Liste, ohne Filter. Eine Idee gehört niemandem — wer
 * sie macht, ist ja gerade die Frage, die noch offen ist.
 */
function Ideenliste({ aufgaben, ...rest }: Listenteile) {
  const liste = ideen(aufgaben);
  if (liste.length === 0 && ideen(rest.ungefiltert).length > 0) return <NichtsGefunden sucheLeeren={rest.sucheLeeren} />;
  if (liste.length === 0)
    return (
      <Leerstelle
        was="Keine offene Idee"
        satz="Hier steht, was uns eingefallen ist und noch nicht entschieden. Oben hineinschreiben und Enter drücken."
      />
    );
  return (
    <ul className="aufgabenliste">
      {liste.map((a) => (
        <Zeile key={a.id} aufgabe={a} {...rest} />
      ))}
    </ul>
  );
}

/** Das Abgehakte, nach Monaten. Ein Tipp auf den Haken holt eine Zeile zurück. */
function Archivliste({ aufgaben, ...rest }: Listenteile) {
  const monate = archiv(aufgaben, rest.filter, rest.ich.id);
  if (monate.length === 0 && archiv(rest.ungefiltert, rest.filter, rest.ich.id).length > 0)
    return <NichtsGefunden sucheLeeren={rest.sucheLeeren} />;
  if (monate.length === 0)
    return <Leerstelle was="Noch nichts abgehakt" satz="Was auf der Tafel oder den Ideen abgehakt wird, steht hier." />;
  return (
    <>
      {monate.map((m) => (
        <section key={m.monat} className="aufgaben-gruppe">
          <h2 className="aufgaben-gruppenkopf">
            {m.titel}
            <span className="zahl">{m.aufgaben.length}</span>
          </h2>
          <ul className="aufgabenliste">
            {m.aufgaben.map((a) => (
              <Zeile key={a.id} aufgabe={a} {...rest} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/**
 * Eine Zeile für alle drei Reiter — sie liest an `ist_idee` und `erledigt`
 * ab, wo sie steht. Eine zweite Zeilenkomponente daneben ginge beim nächsten
 * neuen Feld auseinander.
 */
function Zeile({
  aufgabe,
  ich,
  personen,
  darfSchreiben,
  speichern,
  offen,
  setOffen,
  spalte,
  filter,
  zumMeeting,
  zumKontakt,
}: Omit<Listenteile, "aufgaben"> & { aufgabe: Aufgabe }) {
  const schluessel = `${spalte}:${aufgabe.id}`;
  const auf = offen === schluessel;
  const haken = aufgabe.ist_idee
    ? { zurueck: "Wieder auf die Ideenliste", weg: "Vom Tisch" }
    : { zurueck: "Wieder offen", weg: "Erledigt" };

  /* Die Kürzel stehen nur dort, wo sie etwas sagen: bei „Alle" jede Person,
     sonst die, die **außer** der gefilterten noch dabei sind. Unter „Meine"
     stünde sonst an jeder Zeile das eigene Kürzel. */
  const gefiltert = filter === "ich" ? ich.id : typeof filter === "number" ? filter : null;
  const zeigen = aufgabe.personen
    .filter((id) => id !== gefiltert)
    .map((id) => personen.find((p) => p.id === id));

  async function abhaken() {
    await speichern(aufgabe, { erledigt: !aufgabe.erledigt });
    if (!aufgabe.erledigt) melden("gut", `„${aufgabe.text}“ steht jetzt im Archiv.`);
  }

  return (
    <>
      <li
        className="aufgabe"
        data-prio={aufgabe.prioritaet}
        data-erledigt={aufgabe.erledigt ? "ja" : "nein"}
        data-auf={auf ? "ja" : "nein"}
      >
        <button
          type="button"
          className="aufgabe-haken"
          disabled={!darfSchreiben}
          aria-pressed={aufgabe.erledigt}
          aria-label={`${aufgabe.erledigt ? haken.zurueck : haken.weg}: ${aufgabe.text}`}
          title={aufgabe.erledigt ? haken.zurueck : haken.weg}
          onClick={abhaken}
        >
          <i>
            <Zeichen name="haken" />
          </i>
        </button>

        {/* Die ganze Zeile ist der Griff zum Aufklappen, nicht nur der Text —
            am Daumen trifft man eine Zeile, kein Wort. Erledigtes klappt
            nicht auf: Wer daran etwas ändern will, holt es erst zurück. */}
        <button
          type="button"
          className="aufgabe-text"
          disabled={!darfSchreiben || aufgabe.erledigt}
          aria-expanded={auf}
          onClick={() => setOffen(auf ? null : schluessel)}
        >
          <span className="aufgabe-wort">{aufgabe.text}</span>
          <span className="aufgabe-meta">
            {aufgabe.ist_idee && aufgabe.erledigt && <span className="aufgabe-marke">Idee</span>}
            {aufgabe.prioritaet !== "mittel" && (
              <span className="aufgabe-marke" data-prio={aufgabe.prioritaet}>
                {prioritaetstext(aufgabe.prioritaet)}
              </span>
            )}
            {/* Die Frist nur, solange die Aufgabe offen ist: „3 Tage drüber"
                an etwas Erledigtem wäre ein Alarm, der nichts mehr bedeutet. */}
            {aufgabe.frist && !aufgabe.erledigt && !aufgabe.ist_idee && <Frist frist={aufgabe.frist} />}
            {zeigen.map((p, i) => (
              <Kuerzel key={p?.id ?? i} person={p} />
            ))}
          </span>
        </button>

        {/* „Auf die Tafel": derselbe Datensatz zieht um. Kein Abtippen, keine
            neue Kennung — und im Änderungsprotokoll bleibt stehen, wer das
            entschieden hat. Er landet bei „Allgemein"; wer ihn übernimmt,
            trägt sich ein. */}
        {aufgabe.ist_idee && !aufgabe.erledigt && (
          <button
            type="button"
            className="mini idee-uebernehmen"
            disabled={!darfSchreiben}
            onClick={async () => {
              await speichern(aufgabe, { ist_idee: false, personen: [] });
              melden("gut", `„${aufgabe.text}“ steht jetzt auf der Tafel unter „Allgemein“.`);
            }}
          >
            Auf die Tafel
            <Zeichen name="zeiger" />
          </button>
        )}

        {/* Woran die Aufgabe hängt, als eigene Zeile unter dem Text und
            außerhalb des Knopfs, der aufklappt — ein Knopf im Knopf ginge
            nicht. Aufgeklappt steht dasselbe im Menü darunter, änderbar. */}
        {!auf && <Bezugsmarken aufgabe={aufgabe} zumMeeting={zumMeeting} zumKontakt={zumKontakt} />}
      </li>

      {auf && (
        <Zeilenmenue
          aufgabe={aufgabe}
          ich={ich.id}
          personen={personen}
          filter={filter}
          speichern={speichern}
          // Nur diese Zeile: Kommt die Antwort auf eine Wahl erst, nachdem
          // schon eine andere aufgeklappt ist, bleibt die andere offen.
          schliessen={() => setOffen((jetzt) => (jetzt === schluessel ? null : jetzt))}
        />
      )}
    </>
  );
}

/**
 * Meeting und Personen an einer Zeile: leise Marken in der Farbe der
 * Verweise, jede ein Sprung. Ohne Verknüpfung steht hier nichts — die Zeile
 * sieht dann aus wie vorher.
 */
function Bezugsmarken({
  aufgabe,
  zumMeeting,
  zumKontakt,
}: {
  aufgabe: Aufgabe;
  zumMeeting: (id: number) => void;
  zumKontakt: (id: number) => void;
}) {
  const m = aufgabe.meeting_zeile;
  if (!m && aufgabe.kontakte_zeilen.length === 0) return null;
  return (
    <span className="aufgabe-bezug">
      {m && (
        <button type="button" className="bezug-marke" title={`Zum Meeting „${m.titel}“`} onClick={() => zumMeeting(m.id)}>
          <Zeichen name="meeting" />
          <span className="bezug-name">{m.titel}</span>
          <em className="zahl">{kurzdatum(m.datum)}</em>
        </button>
      )}
      {aufgabe.kontakte_zeilen.map((k) => (
        <button
          key={k.id}
          type="button"
          className="bezug-marke"
          title={k.organisation ? `${k.name} · ${k.organisation}` : k.name}
          onClick={() => zumKontakt(k.id)}
        >
          <Zeichen name="kontakte" />
          <span className="bezug-name">{k.name}</span>
        </button>
      ))}
    </span>
  );
}

/**
 * Woran eine Aufgabe hängt: höchstens ein Meeting, beliebig viele Personen.
 * Dieselbe Wahl im Menü unter dem Feld und in der aufgeklappten Zeile — wie
 * die Personenwahl.
 *
 * Zugeklappt, bis man darauf klickt oder mit der Maus darüberfährt
 * (`Klappreihe`, Bernd, 2026-12-02). Was schon verknüpft ist, steht
 * zugeklappt in einer Zeile daneben — nachsehen geht ohne Aufklappen.
 *
 * Gesucht wird in den Listen, die der Browser ohnehin hat (Meetings,
 * Kontakte), mit derselben Reihung wie am Meeting (`besteTreffer`). Die
 * Listen sind hier eine Beigabe: Solange sie fehlen, stehen die gewählten
 * Marken schon da, die Suchfelder noch nicht.
 */
function Bezugwahl({
  meeting,
  kontakte,
  meetingSetzen,
  kontakteSetzen,
}: {
  meeting: Meetingverweis | null;
  kontakte: Kontaktverweis[];
  meetingSetzen: (neu: Meetingverweis | null) => Promise<void> | void;
  /** Bekommt einen Schritt vom jeweils letzten Stand aus, keine fertige Liste — siehe `mitKontakt`. */
  kontakteSetzen: (aendern: (vorher: Kontaktverweis[]) => Kontaktverweis[]) => void;
}) {
  const meetings = useMeetings();
  const alle = useKontakte();
  const gewaehlt = new Set(kontakte.map((k) => k.id));

  return (
    <Klappreihe titel="Bezug" stand={bezugKurz(meeting, kontakte)} klasse="aufgaben-reihe">
      <div className="bezugwahl">
        {(meeting || kontakte.length > 0) && (
          <div className="beteiligte">
            {meeting && (
              <span className="beteiligt">
                <span className="beteiligt-name beteiligt-fest">
                  <span>{meeting.titel}</span>
                  <em>· {kurzdatum(meeting.datum)}</em>
                </span>
                <button
                  type="button"
                  className="mini"
                  aria-label={`Verknüpfung mit „${meeting.titel}“ lösen`}
                  onClick={() => meetingSetzen(null)}
                >
                  <Zeichen name="kreuz" />
                </button>
              </span>
            )}
            {kontakte.map((k) => (
              <span key={k.id} className="beteiligt">
                <span className="beteiligt-name beteiligt-fest">
                  <span>{k.name}</span>
                  {k.organisation && <em>· {k.organisation}</em>}
                </span>
                <button
                  type="button"
                  className="mini"
                  aria-label={`${k.name} entfernen`}
                  onClick={() => kontakteSetzen((vorher) => ohneKontakt(vorher, k.id))}
                >
                  <Zeichen name="kreuz" />
                </button>
              </span>
            ))}
          </div>
        )}

        {meetings.data && alle.data && (
          <div className="bezugwahl-felder">
            {/* Höchstens ein Meeting: Ist eines gewählt, verschwindet das Feld,
                statt beim nächsten Treffer das erste still zu ersetzen. */}
            {!meeting && (
              <Suchwahl
                eintraege={meetings.data}
                schluessel={meetingSchluessel}
                zeile={(m) => ({ titel: m.titel, zusatz: kurzdatum(m.datum) })}
                nehmen={(m) => meetingSetzen({ id: m.id, titel: m.titel, datum: m.datum })}
                beschriftung="Meeting verknüpfen"
                platzhalter="Meeting — Titel, Person, Tag …"
                alleDa="Es gibt noch kein Meeting."
                nichts="Kein Meeting passt zu"
              />
            )}
            <Suchwahl
              eintraege={alle.data.filter((k) => !gewaehlt.has(k.id))}
              schluessel={kontaktSchluessel}
              zeile={(k) => ({ titel: k.name, zusatz: k.organisation_name })}
              nehmen={(k) =>
                kontakteSetzen((vorher) => mitKontakt(vorher, { id: k.id, name: k.name, organisation: k.organisation_name }))
              }
              beschriftung="Person verknüpfen"
              platzhalter="Person — Name, Haus, Funktion …"
              alleDa="Alle Personen sind verknüpft."
              nichts="Niemand passt zu"
            />
          </div>
        )}
      </div>
    </Klappreihe>
  );
}

/**
 * Die aufgeklappte Zeile: Text, Priorität, Personen, Frist. Jeder Knopf
 * speichert sofort. Der Text erst beim Verlassen des Feldes oder mit Enter —
 * jeder Buchstabe ein eigener Protokolleintrag wäre keiner mehr, den man liest.
 */
function Zeilenmenue({
  aufgabe,
  ich,
  personen,
  filter,
  speichern,
  schliessen,
}: {
  aufgabe: Aufgabe;
  ich: number;
  personen: Teammitglied[];
  filter: Filter;
  speichern: Speichern;
  schliessen: () => void;
}) {
  const [text, setText] = useState(aufgabe.text);
  // Alles, was in kurzer Folge mehrmals geschrieben werden kann, läuft über
  // den örtlichen Schreibstand: die Personen, das Meeting und die Personen am
  // Bezug. Text, Frist und Priorität sind ein einzelner Wert, dessen letzter
  // Klick ohnehin gewinnt.
  const neuLaden = useNeuLaden();
  const [kontakte, kontakteSetzen] = useSchreibstand(
    aufgabe.kontakte_zeilen,
    (neu) => speichern(aufgabe, { kontakte: neu.map((k) => k.id) }, false),
    neuLaden,
  );
  // Das Meeting auch: Ohne ihn stünde bis zum Neuladen noch das Suchfeld da
  // und die Marke fehlte — oder bliebe nach dem Lösen stehen.
  const [meeting, meetingSchritt] = useSchreibstand(
    aufgabe.meeting_zeile,
    (neu) => speichern(aufgabe, { meeting: neu?.id ?? null }, false),
    neuLaden,
  );
  const [fuer, fuerSetzen] = useSchreibstand(
    aufgabe.personen,
    (neu) => speichern(aufgabe, { personen: neu }, false),
    neuLaden,
    personenGeschrieben,
  );

  useEffect(() => {
    const taste = (e: KeyboardEvent) => e.key === "Escape" && schliessen();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [schliessen]);

  function textSichern() {
    const sauber = text.trim();
    if (sauber && sauber !== aufgabe.text) void speichern(aufgabe, { text: sauber });
    if (!sauber) setText(aufgabe.text);
  }

  /** Erst wenn die letzte Wahl angekommen ist — nach einem Zwischenstand zu schließen, nähme den nächsten Tipp weg. */
  function personenGeschrieben(neu: number[]) {
    // Fällt die Zeile damit aus dem Filter, verschwindet sie aus der Liste.
    // Ohne Satz dazu sähe das aus wie verloren.
    if (!gehoertZu({ ...aufgabe, personen: neu }, filter, ich)) {
      schliessen();
      const namen = neu.map((id) => personen.find((p) => p.id === id)).filter(Boolean) as Teammitglied[];
      melden("gut", `„${aufgabe.text}“ steht jetzt bei ${namen.length ? namen.map(vorname).join(" und ") : "Allgemein"}.`);
    }
  }

  return (
    <li className="aufgabe-menue">
      <input
        className="feld aufgabe-menue-text"
        value={text}
        maxLength={250}
        aria-label={aufgabe.ist_idee ? "Idee" : "Aufgabe"}
        onChange={(e) => setText(e.target.value)}
        onBlur={textSichern}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            textSichern();
            schliessen();
          }
        }}
      />

      <div className="aufgaben-reihe">
        <span className="beschriftung-klein">Priorität</span>
        <div className="spannenwahl" role="group" aria-label="Priorität">
          {PRIORITAETEN.map((p) => (
            <button
              key={p.wert}
              type="button"
              aria-pressed={aufgabe.prioritaet === p.wert}
              onClick={() => speichern(aufgabe, { prioritaet: p.wert })}
            >
              {p.text}
            </button>
          ))}
        </div>
      </div>

      {/* Personen und Frist nur auf der Tafel. Eine Idee gehört niemandem,
          und eine Idee, die bis zu einem Tag entschieden sein muss, ist schon
          eine Aufgabe. */}
      {!aufgabe.ist_idee && (
        <>
          <div className="aufgaben-reihe">
            <span className="beschriftung-klein">Für</span>
            <Personenwahl personen={personen} ich={ich} gewaehlt={fuer} aendern={fuerSetzen} />
          </div>
          <div className="aufgaben-reihe">
            <span className="beschriftung-klein">Frist</span>
            <Fristwahl frist={aufgabe.frist} aendern={(frist) => speichern(aufgabe, { frist })} mitDatum />
          </div>
        </>
      )}

      {/* Auch an einer Idee: „kam im Termin mit Berger auf" ist dort die
          halbe Erinnerung daran, warum sie auf der Liste steht. */}
      <Bezugwahl
        meeting={meeting}
        kontakte={kontakte}
        meetingSetzen={(m) => meetingSchritt(() => m)}
        kontakteSetzen={kontakteSetzen}
      />

      <div className="aufgabe-menue-fuss">
        {!aufgabe.ist_idee && (
          <button
            type="button"
            className="knopf-still"
            onClick={async () => {
              schliessen();
              await speichern(aufgabe, { ist_idee: true });
              melden("gut", `„${aufgabe.text}“ steht wieder auf der Ideenliste.`);
            }}
          >
            Zurück auf die Ideenliste
          </button>
        )}
        <button type="button" className="knopf" onClick={schliessen}>
          Fertig
        </button>
      </div>
    </li>
  );
}

/**
 * Ein Feld der aufgeklappten Zeile, das kurz hintereinander mehrmals
 * geschrieben werden kann — die Personen („Für"), das Meeting und die
 * Personen am Bezug. Ein Mechanismus für alle drei; die Regeln stehen in
 * `basis/schreibfolge.ts`.
 *
 * **Der örtliche Stand gilt, bis die letzte Antwort da ist.** Neu geladen
 * wird erst dann, einmal (`laden`). Danach, wenn alles angekommen ist,
 * `fertig` mit dem letzten Stand; scheiterte der letzte Schritt, gilt wieder
 * der Stand vom Server, bis die neu geladene Liste sagt, was dort wirklich
 * steht — `hole` hat den Grund dann schon gemeldet.
 */
function useSchreibstand<T>(
  server: T,
  schreiben: (neu: T) => Promise<void>,
  laden: () => void,
  fertig?: (stand: T) => void,
): [T, (aendern: (vorher: T) => T) => void] {
  const [stand, setStand] = useState(server);
  const vomServer = useRef(server);
  vomServer.current = server;
  // Die Rückrufe aus dem jüngsten Zeichnen — die Folge lebt länger als eines.
  const rueck = useRef({ schreiben, laden, fertig });
  rueck.current = { schreiben, laden, fertig };
  const [folge] = useState(() => {
    const f = schreibfolge<T>(
      server,
      (neu) => rueck.current.schreiben(neu),
      ({ stand: zuletzt, gelungen }) => {
        rueck.current.laden();
        if (gelungen) {
          rueck.current.fertig?.(zuletzt);
          return;
        }
        f.uebernehmen(vomServer.current);
        setStand(vomServer.current);
      },
    );
    return f;
  });

  // Neu Geladenes übernehmen, aber nur, solange nichts unterwegs ist. Nach
  // der letzten Antwort kommt die neu geladene Liste ohnehin noch.
  useEffect(() => {
    if (folge.uebernehmen(server)) setStand(server);
  }, [folge, server]);

  return [stand, (aendern) => setStand(folge.setzen(aendern))];
}
