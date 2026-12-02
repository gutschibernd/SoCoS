/**
 * Kontakte: erst die Liste aller Organisationen, dann eine Organisation ganz.
 *
 * Warum nicht mehr das Board über drei Spuren: In der Spurenansicht stand die
 * Person im Mittelpunkt und die Organisation war nur ihre Überschrift. Gesucht
 * wird aber nach der Organisation („was läuft mit der Förderstelle?"), und die
 * Antwort darauf ist ein Verlauf, der Gespräche mit allen Personen dort und
 * die Post an das Haus selbst in **einem** Faden zeigt. Das Zusammenführen
 * steht in basis/kontakte.ts.
 *
 * Die gewählte Organisation steht im Weg (`/kontakte/12`), nicht im Zustand
 * dieser Ansicht — sonst wirft die Zurück-Geste am Handy jemanden aus der
 * Seite, statt dorthin, woher er kam. Siehe basis/router.ts.
 */

import { useEffect, useRef, useState } from "react";

import { hole } from "../basis/api";
import {
  useEvents,
  useFoerdergeber,
  useFoerderungen,
  useKontakte,
  useNeuLaden,
  useOrganisationen,
  type Event,
  type Ich,
  type Kontakt,
  type Organisation,
} from "../basis/daten";
import { antwortErgaenzen, offeneFragenDerOrganisation, telefonatQuelle, telefonatText } from "../basis/foerderungen";
import { eventsDerPerson, eventsZumVerbinden, standBeimVerbinden, type Eventbezug } from "../basis/events";
import {
  ANREDEN,
  artText,
  ballText,
  mailentwurf,
  letzterKontakt,
  offenerPunkt,
  gesuchtePersonen,
  kontaktZiel,
  passtKontakt,
  passtOrganisation,
  sortiereOrganisationen,
  verlaufDerOrganisation,
  verlaufDerPersonen,
  prioritaetstext,
  stufenrang,
  stufentitel,
  wartenAufUns,
  zeigtLoseZeile,
  BAELLE,
  PRIORITAETEN,
  STUFEN,
  VERLAUFSARTEN,
  type Ballfilter,
  type Sortierung,
  type Verlaufszeile,
} from "../basis/kontakte";
import type { Seite } from "../basis/router";
import { melden } from "../basis/meldungen";
import { heuteAlsDatum } from "../basis/zeit";
import { Zustand } from "../basis/Zustand";
import { Anlegekarte, Beschriftet, Neuknopf } from "../bausteine/Anlegekarte";
import { Feldtext } from "../bausteine/Feldtext";
import { Fehlerzeile } from "../bausteine/Fehlerzeile";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Loeschdialog } from "../bausteine/Loeschdialog";
import { Notiztext } from "../bausteine/Notizfeld";
import { Suchfeld } from "../bausteine/Suchfeld";
import { Verlaufsdialog, type Verlaufswerte, type Zielgruppe } from "../bausteine/Verlaufsdialog";
import { VerknuepfteAufgaben } from "../bausteine/VerknuepfteAufgaben";
import { Zeichen } from "../bausteine/Zeichen";

/** Der Weg zu den Personen ohne Organisation. Kein Name kann so heißen. */
const LOSE = "lose";

const DATUM = new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });

const alsDatum = (iso: string | null) => (iso ? DATUM.format(new Date(`${iso}T00:00:00`)) : "—");

/**
 * Die Nähe als Leiter: so viele Marken gefüllt, wie die Stufe weit ist.
 *
 * Warum nicht mehr ein farbiger Chip je Kategorie: Drei Chips waren drei
 * Schubladen, und dass eine über der anderen steht, sah man ihnen nicht an.
 * Fünf Marken zeigen die Ordnung ohne ein Wort, und im Überfliegen einer
 * Liste sieht man, wo etwas erst anfängt und wo etwas trägt.
 *
 * Die Marken selbst sind für den Screenreader nichts — die Beschriftung
 * daneben sagt dasselbe in Worten, und „Punkt Punkt Punkt" sagt gar nichts.
 */
function Naehe({ stufe }: { stufe: Organisation["stufe"] }) {
  const rang = stufenrang(stufe);
  return (
    <span className="leiter">
      <span className="leiter-marken" aria-hidden="true">
        {STUFEN.map((s, i) => (
          <i key={s.wert} className={i < rang ? "voll" : ""} />
        ))}
      </span>
      <span className="leiter-text">{stufentitel(stufe)}</span>
    </span>
  );
}

/**
 * Ein Spaltenkopf, nach dem sich sortieren lässt.
 *
 * Ein Knopf im `<th>` und kein `onClick` auf dem `<th>` selbst: Ein Kopf mit
 * Klick erreicht niemand mit der Tastatur — derselbe Grund wie bei der
 * Zeilenüberschrift darunter. `aria-sort` sagt dem Screenreader, was gerade
 * gilt; das Zeichen daneben sagt es dem Auge.
 */
function Sortierkopf({
  titel,
  nach,
  sortierung,
  sortieren,
}: {
  titel: string;
  nach: Sortierung["nach"];
  sortierung: Sortierung;
  sortieren: (nach: Sortierung["nach"]) => void;
}) {
  const aktiv = sortierung.nach === nach;
  return (
    <th aria-sort={aktiv ? (sortierung.auf ? "ascending" : "descending") : "none"}>
      <button type="button" className="sortierkopf" onClick={() => sortieren(nach)}>
        {titel}
        <Zeichen
          name={aktiv && !sortierung.auf ? "hoch" : "runter"}
          klasse={aktiv ? "sortierpfeil" : "sortierpfeil still"}
        />
      </button>
    </th>
  );
}

/**
 * Das Verwertungspotential, in der Zeile änderbar.
 *
 * Ein Auswahlfeld und kein Weg über die Organisationsseite: Eine Liste
 * durchgehen und dabei einschätzen ist **ein** Vorgang — wer für jedes Haus
 * hinein- und wieder herausklicken muss, schätzt beim vierten nichts mehr ein.
 *
 * Gespeichert wird sofort, ohne Knopf daneben: Es ist ein Wert aus vier, und
 * ein falscher ist mit demselben Griff zurückgestellt.
 */
function Prio({
  organisation,
  ich,
  neuLaden,
}: {
  organisation: Organisation;
  ich: Ich;
  neuLaden: () => void;
}) {
  if (!ich.darf.bearbeiten)
    return <span className={`prio prio-${organisation.prioritaet}`}>{prioritaetstext(organisation.prioritaet)}</span>;

  return (
    <select
      className="prio-wahl"
      data-prio={organisation.prioritaet}
      value={organisation.prioritaet}
      aria-label={`Priorität von ${organisation.name}`}
      onChange={async (e) => {
        await aendern(`/organisationen/${organisation.id}/`, { prioritaet: e.target.value });
        neuLaden();
      }}
    >
      {PRIORITAETEN.map((p) => (
        <option key={p.wert} value={p.wert}>
          {p.text}
        </option>
      ))}
    </select>
  );
}

async function aendern(pfad: string, daten: Record<string, unknown>): Promise<void> {
  await hole(pfad, { method: "PATCH", body: JSON.stringify(daten) });
}

type Loeschauftrag = { pfad: string; name: string; was: string; danach?: () => void };

export function Kontakte({
  ich,
  unter,
  wechseln,
  zurueck,
}: {
  ich: Ich;
  unter: string | null;
  wechseln: (seite: Seite, unter?: string | null) => void;
  /** Nach dem Entfernen: dorthin, woher man kam — nicht zur Liste, wenn man von woanders kam. */
  zurueck: () => void;
}) {
  const organisationen = useOrganisationen();
  const kontakte = useKontakte();
  const events = useEvents();
  const neuLaden = useNeuLaden();

  const [loeschen, setLoeschen] = useState<Loeschauftrag | null>(null);
  const [fehler, setFehler] = useState("");
  // Ob die Listen beim Öffnen schon da waren. Nur dann steht die Seite, und
  // der Sprung zu einer Person darf sanft rollen; kommen die Kacheln erst mit
  // den Daten, wächst die Seite noch, während gerollt wird (siehe `useAnsprung`).
  const [stand] = useState(() => Boolean(organisationen.data && kontakte.data && events.data));

  if (!organisationen.data)
    return <Zustand abfrage={organisationen} erneut={() => organisationen.refetch()} />;
  if (!kontakte.data) return <Zustand abfrage={kontakte} erneut={() => kontakte.refetch()} />;
  if (!events.data) return <Zustand abfrage={events} erneut={() => events.refetch()} />;

  async function entfernen() {
    if (!loeschen) return;
    setFehler("");
    try {
      await hole(loeschen.pfad, { method: "DELETE" });
      loeschen.danach?.();
      setLoeschen(null);
      neuLaden();
    } catch (e) {
      setFehler(
        e instanceof Error &&
          "istInVerwendung" in e &&
          (e as { istInVerwendung: boolean }).istInVerwendung
          ? "Daran hängen noch Personen oder Verlaufseinträge. Die zuerst entfernen oder umhängen."
          : "Das hat nicht geklappt.",
      );
      setLoeschen(null);
    }
  }

  const oeffnen = (ziel: string) => wechseln("kontakte", ziel);
  const lose = kontakte.data.filter((k) => k.organisation === null);

  // Ein Weg ins Leere — eine Organisation, die inzwischen weg ist, oder ein
  // altes Lesezeichen — zeigt die Liste. Der nächste Klick rückt auch den Weg
  // wieder gerade; ein Umleiten beim Zeichnen wäre der teurere Weg dorthin.
  // Steht eine Person dahinter (`12/34`), rollt die Seite zu ihrer Kachel.
  const { haus, person } = kontaktZiel(unter);
  const ziel: Sprungziel = person === null ? null : { person, sanft: stand };
  const gewaehlt = organisationen.data.find((o) => String(o.id) === haus) ?? null;

  return (
    <div className="spalte">
      {fehler && (
        <div className="karte">
          <p className="rueckmeldung schlecht" style={{ margin: 0 }}>
            {fehler}
          </p>
        </div>
      )}

      {gewaehlt ? (
        <Organisationsseite
          org={gewaehlt}
          organisationen={organisationen.data}
          events={events.data}
          ich={ich}
          neuLaden={neuLaden}
          zurueck={zurueck}
          zumLoeschen={setLoeschen}
          zumMeeting={(id) => wechseln("meetings", String(id))}
          zumEvent={(id) => wechseln("events", String(id))}
          zurFoerderung={(weg) => wechseln("module", weg)}
          zurTafel={() => wechseln("aufgaben")}
          ziel={ziel}
        />
      ) : haus === LOSE ? (
        <LoseSeite
          kontakte={lose}
          organisationen={organisationen.data}
          events={events.data}
          ich={ich}
          neuLaden={neuLaden}
          zumLoeschen={setLoeschen}
          zumMeeting={(id) => wechseln("meetings", String(id))}
          zumEvent={(id) => wechseln("events", String(id))}
          zurTafel={() => wechseln("aufgaben")}
          ziel={ziel}
        />
      ) : (
        <Uebersicht
          organisationen={organisationen.data}
          lose={lose}
          ich={ich}
          neuLaden={neuLaden}
          oeffnen={oeffnen}
        />
      )}

      {loeschen && (
        <Loeschdialog
          name={loeschen.name}
          was={loeschen.was}
          abbrechen={() => setLoeschen(null)}
          loeschen={entfernen}
        />
      )}
    </div>
  );
}

/**
 * Die Namen, auf die eine Suche in dieser Zeile zeigt.
 *
 * Sie stehen unter dem Organisationsnamen und nicht in einer eigenen Spalte:
 * Eine Spalte wäre bei jeder Suche da und sonst leer — und am Handy, wo aus
 * der Zeile eine Karte wird, hinge sie als Feld ohne Inhalt darunter.
 *
 * Kein eigener Klick je Name: Der führte auf dieselbe Organisationsseite wie
 * die Zeile darüber. Zwei Wege zum selben Ort sind einer zu viel.
 */
function Gefundene({ personen }: { personen: Kontakt[] }) {
  if (personen.length === 0) return null;
  return (
    <div className="gefundene">
      {personen.map((k) => (
        <span key={k.id} className="gefunden">
          {k.name}
          {k.funktion && <span className="gefunden-rolle"> · {k.funktion}</span>}
        </span>
      ))}
    </div>
  );
}

/* --- Die Liste ------------------------------------------------------------ */

function Uebersicht({
  organisationen,
  lose,
  ich,
  neuLaden,
  oeffnen,
}: {
  organisationen: Organisation[];
  lose: Kontakt[];
  ich: Ich;
  neuLaden: () => void;
  oeffnen: (ziel: string) => void;
}) {
  const [suche, setSuche] = useState("");
  const [ball, setBall] = useState<Ballfilter>("alle");
  const [neue, setNeue] = useState({ name: "", typ: "" });
  const [anlegenOffen, setAnlegenOffen] = useState(false);
  const [fehler, setFehler] = useState("");
  // Nach Namen, wie die Liste vom Server kommt. Die Sortierung steht im
  // Zustand der Ansicht und nicht im Weg: Sie ist eine Blickrichtung auf
  // dieselbe Liste, kein anderer Ort — genau wie Suche und Ballfilter.
  const [sortierung, setSortierung] = useState<Sortierung>({ nach: "name", auf: true });

  /* Erneut auf dieselbe Spalte dreht die Richtung um; eine andere Spalte
     fängt bei ihrer natürlichen Richtung an — Namen von A an, Priorität mit
     dem Wichtigsten oben. */
  const sortieren = (nach: Sortierung["nach"]) =>
    setSortierung((s) => (s.nach === nach ? { nach, auf: !s.auf } : { nach, auf: true }));

  async function anlegen() {
    if (!neue.name.trim()) return setFehler("Ohne Namen gibt es nichts anzulegen.");
    setFehler("");
    const angelegt = await hole<Organisation>("/organisationen/", {
      method: "POST",
      body: JSON.stringify({ name: neue.name.trim(), typ: neue.typ.trim() }),
    });
    setNeue({ name: "", typ: "" });
    setAnlegenOffen(false);
    neuLaden();
    // Gleich hinein: Wer eine Organisation anlegt, will als Nächstes die
    // Personen und den ersten Verlaufseintrag eintragen.
    oeffnen(String(angelegt.id));
  }

  const gefiltert = sortiereOrganisationen(
    organisationen.filter((o) => passtOrganisation(o, suche, ball)),
    sortierung,
  );
  const gefilterteLose = lose.filter((k) => passtKontakt(k, suche, ball));
  const nichts = organisationen.length === 0 && lose.length === 0;
  const loseZeigen = zeigtLoseZeile(lose, gefilterteLose, suche, ball);

  // Das Anlegen steht über dem Leerfall, nicht dahinter: Eine Seite, die im
  // leeren Zustand nur erklärt, wofür sie gut wäre, bleibt leer.
  if (nichts)
    return (
      <>
        {ich.darf.bearbeiten && (
          <NeueOrganisation
            neue={neue}
            setNeue={setNeue}
            anlegen={anlegen}
            fehler={fehler}
            organisationen={organisationen}
            oeffnen={oeffnen}
          />
        )}
        <div className="karte">
          <Leerstelle
            was="Noch keine Kontakte"
            satz={
              ich.darf.bearbeiten
                ? "Organisationen sind Förderstellen, Partner und Forschungseinrichtungen. Personen hängen daran — oder stehen als loser Kontakt für sich."
                : "Kontakte legt ein Bearbeiter oder Admin an."
            }
            aktion={
              ich.darf.bearbeiten
                ? { text: "Person ohne Organisation", tun: () => oeffnen(LOSE) }
                : undefined
            }
          />
        </div>
      </>
    );

  return (
    <>
      {/*
        Suchen und Anlegen sehen sich nicht ähnlich (Rückmeldung Bernd,
        2026-10-06): Vorher standen zwei gleiche Felder übereinander, und wer
        im oberen nach einem Namen suchte und Enter drückte, hatte eine neue
        Organisation angelegt. Die Suche steht in der Werkzeugleiste, das
        Anlegen liegt hinter dem Knopf daneben und geht als eigene Karte mit
        Kupferkante auf — man kommt nicht aus Versehen hinein.
      */}
      <div className="werkzeugleiste">
        <Suchfeld
          wert={suche}
          setzen={setSuche}
          platzhalter="Organisation, Person, offener Punkt …"
          treffer={{
            gezeigt: gefiltert.length + (loseZeigen ? 1 : 0),
            von: organisationen.length + (lose.length > 0 ? 1 : 0),
          }}
        />
        <select
          className="feld werkzeug-wahl"
          value={ball}
          onChange={(e) => setBall(e.target.value as Ballfilter)}
          aria-label="Wer ist am Zug"
          data-gesetzt={ball !== "alle" ? "ja" : undefined}
        >
          <option value="alle">Am Zug: alle</option>
          <option value="uns">Warten auf uns</option>
          <option value="ihnen">Wir warten</option>
          <option value="nichts">Nichts offen</option>
        </select>

        {/*
          Dasselbe wie ein Klick auf den Spaltenkopf, nur am Handy: Dort wird
          aus der Tabelle eine Karte, und der Kopf — mit ihm die Sortierung —
          ist ausgeblendet. Beide schreiben in denselben Zustand; ein zweiter
          Sortierbegriff daneben wäre eine zweite Wahrheit.
        */}
        <select
          className="feld werkzeug-wahl nur-handy"
          value={`${sortierung.nach}-${sortierung.auf ? "auf" : "ab"}`}
          onChange={(e) => {
            const [nach, richtung] = e.target.value.split("-");
            setSortierung({ nach: nach as Sortierung["nach"], auf: richtung === "auf" });
          }}
          aria-label="Sortierung"
        >
          <option value="name-auf">Name A–Z</option>
          <option value="name-ab">Name Z–A</option>
          <option value="prioritaet-auf">Prio — wichtig zuerst</option>
          <option value="prioritaet-ab">Prio — wichtig zuletzt</option>
        </select>

        {ich.darf.bearbeiten && !anlegenOffen && (
          <Neuknopf text="Neue Organisation" oeffnen={() => setAnlegenOffen(true)} />
        )}
      </div>

      {ich.darf.bearbeiten && anlegenOffen && (
        <NeueOrganisation
          neue={neue}
          setNeue={setNeue}
          anlegen={anlegen}
          fehler={fehler}
          organisationen={organisationen}
          oeffnen={oeffnen}
          abbrechen={() => {
            setAnlegenOffen(false);
            setNeue({ name: "", typ: "" });
            setFehler("");
          }}
        />
      )}

      <div className="karte">
        <h2>Organisationen</h2>
        {gefiltert.length === 0 && !loseZeigen ? (
          <Leerstelle
            was="Nichts gefunden"
            satz="Kein Eintrag passt zu Suche und Filter."
            aktion={{
              text: "Filter zurücksetzen",
              tun: () => {
                setSuche("");
                setBall("alle");
              },
            }}
          />
        ) : (
          <table className="tabelle">
            <thead>
              <tr>
                <Sortierkopf titel="Organisation" nach="name" sortierung={sortierung} sortieren={sortieren} />
                <th>Typ</th>
                <th>Stufe</th>
                <Sortierkopf titel="Prio" nach="prioritaet" sortierung={sortierung} sortieren={sortieren} />
                <th>Personen</th>
                <th>Am Zug</th>
                <th>Zuletzt</th>
                <th>Offener Punkt</th>
              </tr>
            </thead>
            <tbody>
              {gefiltert.map((o) => {
                const offen = offenerPunkt(o.kontakte);
                return (
                  <tr key={o.id}>
                    <td data-spalte="Organisation">
                      <button
                        type="button"
                        className="zeilen-titel"
                        onClick={() => oeffnen(String(o.id))}
                      >
                        <i className="kuerzel">{o.kurz}</i>
                        {o.name}
                      </button>
                      <Gefundene personen={gesuchtePersonen(o.kontakte, suche)} />
                    </td>
                    <td data-spalte="Typ">{o.typ || "—"}</td>
                    <td data-spalte="Stufe">
                      <Naehe stufe={o.stufe} />
                    </td>
                    <td data-spalte="Prio">
                      <Prio organisation={o} ich={ich} neuLaden={neuLaden} />
                    </td>
                    <td data-spalte="Personen" className="zahl">
                      {o.kontakte.length}
                    </td>
                    <td data-spalte="Am Zug">
                      <AmZug kontakte={o.kontakte} />
                    </td>
                    <td data-spalte="Zuletzt" className="zahl">
                      {alsDatum(letzterKontakt(o))}
                    </td>
                    <td data-spalte="Offener Punkt" data-breit="ja">
                      {offen.text || "—"}
                      {offen.weitere > 0 && <span className="weitere">+{offen.weitere}</span>}
                    </td>
                  </tr>
                );
              })}

              {loseZeigen && (
                <tr>
                  <td data-spalte="Organisation">
                    <button type="button" className="zeilen-titel" onClick={() => oeffnen(LOSE)}>
                      <i className="kuerzel kuerzel-leer">—</i>
                      Lose Kontakte
                    </button>
                    <Gefundene personen={gesuchtePersonen(gefilterteLose, suche)} />
                  </td>
                  <td data-spalte="Typ">Personen ohne Organisation</td>
                  <td data-spalte="Stufe">—</td>
                  {/* Lose Kontakte sind keine Organisation und haben keine
                      Priorität — hier stünde sonst ein Auswahlfeld, das
                      nirgends hinschreibt. */}
                  <td data-spalte="Prio">—</td>
                  <td data-spalte="Personen" className="zahl">
                    {gefilterteLose.length}
                  </td>
                  <td data-spalte="Am Zug">
                    <AmZug kontakte={gefilterteLose} />
                  </td>
                  <td data-spalte="Zuletzt" className="zahl">
                    {alsDatum(verlaufDerPersonen(gefilterteLose)[0]?.datum ?? null)}
                  </td>
                  <td data-spalte="Offener Punkt" data-breit="ja">{offenerPunkt(gefilterteLose).text || "—"}</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function NeueOrganisation({
  neue,
  setNeue,
  anlegen,
  fehler,
  organisationen,
  oeffnen,
  abbrechen,
}: {
  neue: { name: string; typ: string };
  setNeue: (n: { name: string; typ: string }) => void;
  anlegen: () => void;
  fehler: string;
  organisationen: Organisation[];
  oeffnen: (ziel: string) => void;
  /** Fehlt im leeren Fall: Dort ist Anlegen das Einzige, was es zu tun gibt. */
  abbrechen?: () => void;
}) {
  // Wer hier einen Namen tippt, den es schon gibt, wollte wahrscheinlich
  // suchen. Die Zeile darunter sagt es, bevor ein Doppel entsteht.
  const name = neue.name.trim().toLowerCase();
  const gibtEs =
    name.length >= 3 ? organisationen.filter((o) => o.name.toLowerCase().includes(name)).slice(0, 3) : [];

  return (
    <Anlegekarte
      titel="Neue Organisation"
      knopf="Organisation anlegen"
      anlegen={anlegen}
      abbrechen={abbrechen}
      fehler={fehler}
      unten={
        gibtEs.length > 0 && (
          <p className="ko-gibtes">
            Gibt es schon:{" "}
            {gibtEs.map((o, i) => (
              <span key={o.id}>
                {i > 0 && ", "}
                <a
                  href={`/kontakte/${o.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    oeffnen(String(o.id));
                  }}
                >
                  {o.name}
                </a>
              </span>
            ))}
          </p>
        )
      }
    >
      <Beschriftet text="Name" art="breit">
        <input
          className="feld"
          value={neue.name}
          autoFocus={Boolean(abbrechen)}
          onChange={(e) => setNeue({ ...neue, name: e.target.value })}
        />
      </Beschriftet>
      <Beschriftet text="Typ">
        <input
          className="feld"
          placeholder="Förderstelle, Partner …"
          value={neue.typ}
          onChange={(e) => setNeue({ ...neue, typ: e.target.value })}
        />
      </Beschriftet>
    </Anlegekarte>
  );
}

/**
 * Ein Ball für die ganze Organisation, obwohl er an den Personen hängt.
 *
 * Gezeigt wird der dringendste Stand: Eine Schuld von uns steht über einem
 * Warten, und beides steht über „nichts offen". Andersherum sähe eine Zeile
 * ruhig aus, in der eine Person seit Wochen auf uns wartet.
 */
function AmZug({ kontakte }: { kontakte: Kontakt[] }) {
  if (kontakte.length === 0) return <>—</>;
  const uns = wartenAufUns(kontakte);
  if (uns > 0) {
    return <span className="ball ball-uns">{uns === kontakte.length ? "bei uns" : `${uns} bei uns`}</span>;
  }
  const ball = kontakte.some((k) => k.ball === "ihnen") ? "ihnen" : "nichts";
  return <span className={`ball ball-${ball}`}>{ballText(ball)}</span>;
}

/* --- Eine Organisation ---------------------------------------------------- */

function Organisationsseite({
  org,
  organisationen,
  events,
  ich,
  neuLaden,
  zurueck,
  zumLoeschen,
  zumMeeting,
  zumEvent,
  zurFoerderung,
  zurTafel,
  ziel,
}: {
  org: Organisation;
  organisationen: Organisation[];
  events: Event[];
  ich: Ich;
  neuLaden: () => void;
  zurueck: () => void;
  zumLoeschen: (auftrag: Loeschauftrag) => void;
  zumMeeting: (id: number) => void;
  zumEvent: (id: number) => void;
  zurFoerderung: (weg: string) => void;
  zurTafel: () => void;
  /** Die Person, zu deren Kachel die Seite rollt — aus dem Weg (`12/34`). */
  ziel: Sprungziel;
}) {
  return (
    <>
      <Brotkrume name={org.name} />

      <div className="karte">
        <div className="projekt-kopf">
          <i className="kuerzel">{org.kurz}</i>
          <div style={{ minWidth: 200 }}>
            <h3>
              <Feldtext
                hoechstens={200}
                wert={org.name}
                aendern={ich.darf.bearbeiten}
                speichern={async (name) => {
                  await aendern(`/organisationen/${org.id}/`, { name });
                  neuLaden();
                }}
              />
            </h3>
            <div className="unter">
              <Feldtext
                hoechstens={80}
                wert={org.typ}
                platzhalter="Typ …"
                aendern={ich.darf.bearbeiten}
                speichern={async (typ) => {
                  await aendern(`/organisationen/${org.id}/`, { typ });
                  neuLaden();
                }}
              />
              {` · ${org.kontakte.length} ${org.kontakte.length === 1 ? "Person" : "Personen"}`}
              {` · zuletzt ${alsDatum(letzterKontakt(org))}`}
            </div>
          </div>

          <div className="kopf-aktionen">
            {/* Wer nicht bearbeiten darf, sah die Stufe hier bisher gar nicht —
                sie hing an der Auswahlliste. Die Leiter sagt dasselbe, ohne
                etwas anzubieten, das ohnehin nicht geht. */}
            {ich.darf.bearbeiten ? (
              <>
                <select
                  className="feld"
                  value={org.stufe}
                  onChange={async (e) => {
                    await aendern(`/organisationen/${org.id}/`, { stufe: e.target.value });
                    neuLaden();
                  }}
                  aria-label={`Stufe von ${org.name}`}
                >
                  {STUFEN.map((s) => (
                    <option key={s.wert} value={s.wert}>
                      {s.titel}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <Naehe stufe={org.stufe} />
            )}
            {/* Dieselbe Auswahl wie in der Übersicht: Wer hier einschätzt,
                sucht sie nicht erst eine Ebene höher. */}
            <Prio organisation={org} ich={ich} neuLaden={neuLaden} />
            {ich.darf.loeschen && (
              <button
                type="button"
                className="knopf-still"
                onClick={() =>
                  zumLoeschen({
                    pfad: `/organisationen/${org.id}/`,
                    name: org.name,
                    was: "Die Organisation",
                    danach: zurueck,
                  })
                }
              >
                <Zeichen name="korb" />
                Entfernen
              </button>
            )}
          </div>
        </div>

        <span className="beschriftung-klein">Was bringt uns dieser Kontakt?</span>
        <div className="org-nutzen">
          <Feldtext
            wert={org.nutzen}
            mehrzeilig
            platzhalter="Was bringt uns dieser Kontakt?"
            aendern={ich.darf.bearbeiten}
            speichern={async (nutzen) => {
              await aendern(`/organisationen/${org.id}/`, { nutzen });
              neuLaden();
            }}
          />
        </div>
      </div>

      <Personenkarte
        kontakte={org.kontakte}
        organisationen={organisationen}
        events={events}
        gehoertZu={org.id}
        ich={ich}
        neuLaden={neuLaden}
        zumLoeschen={zumLoeschen}
        zumEvent={zumEvent}
        zurTafel={zurTafel}
        ziel={ziel}
      />

      <Foerderfragenkarte org={org} ich={ich} neuLaden={neuLaden} zurFoerderung={zurFoerderung} />

      <Verlaufskarte
        zeilen={verlaufDerOrganisation(org)}
        kontakte={org.kontakte}
        andasHaus={org.id}
        ich={ich}
        neuLaden={neuLaden}
        zumMeeting={zumMeeting}
      />
    </>
  );
}

/* --- Das Telefonat mit der Förderstelle ---------------------------------- */

/**
 * Die offenen Fragen an die Förderstelle — dort, wo man beim Anruf ohnehin
 * steht: bei der Organisation, neben Telefonnummer und Verlauf.
 *
 * Während des Gesprächs tippt man die Antworten in die Felder; ein Knopf
 * danach erledigt beides auf einmal: Die Antworten gehen an die Fragen im
 * Modul Förderungen (abgehakt, Quelle „Telefonat …", angehängt an das, was
 * dort schon stand), und das Gespräch steht
 * mit Fragen und Antworten im Verlauf.
 *
 * **Warum ein Knopf und nicht zwei Wege:** Wer nach dem Telefonat erst die
 * Fragen abhakt und dann den Verlauf schreibt, schreibt dasselbe zweimal —
 * und beim zweiten Mal nur noch die Hälfte.
 *
 * Ohne verbundenen Fördergeber oder ohne offene Frage steht hier nichts.
 */
function Foerderfragenkarte({
  org,
  ich,
  neuLaden,
  zurFoerderung,
}: {
  org: Organisation;
  ich: Ich;
  neuLaden: () => void;
  zurFoerderung: (weg: string) => void;
}) {
  const geber = useFoerdergeber();
  const programme = useFoerderungen();
  const [antworten, setAntworten] = useState<Record<number, string>>({});
  const [mitWem, setMitWem] = useState(() => String(org.kontakte[0]?.id ?? "haus"));
  const [datum, setDatum] = useState(heuteAlsDatum);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState("");

  // Kein Zustand-Helfer: Die Karte ist eine Beigabe zur Seite. Fehlen die
  // Daten, steht sie einfach (noch) nicht da.
  if (!geber.data || !programme.data) return null;
  const gruppen = offeneFragenDerOrganisation(org.id, geber.data, programme.data);
  if (gruppen.length === 0) return null;
  const fragen = gruppen.flatMap((g) => g.fragen);
  const darf = ich.darf.bearbeiten;

  async function eintragen() {
    const beantwortet = fragen.filter((f) => antworten[f.id]?.trim());
    if (beantwortet.length === 0)
      return setFehler("Trag mindestens eine Antwort ein. Unbeantwortete Fragen bleiben offen.");
    setFehler("");
    setLaeuft(true);
    try {
      const person = org.kontakte.find((k) => String(k.id) === mitWem);
      const quelle = telefonatQuelle(datum, person?.name ?? "");
      for (const f of beantwortet) {
        await hole(`/foerderfragen/${f.id}/`, {
          method: "PATCH",
          body: JSON.stringify({
            antwort: antwortErgaenzen(f.antwort, antworten[f.id], quelle),
            beantwortet: true,
            quelle,
          }),
        });
      }
      await hole("/verlauf/", {
        method: "POST",
        body: JSON.stringify({
          organisation: person ? null : org.id,
          kontakt: person ? person.id : null,
          art: "call",
          datum,
          titel: "Fragen zur Förderung",
          text: telefonatText(fragen, antworten),
        }),
      });
      setAntworten({});
      melden("gut", `${beantwortet.length} ${beantwortet.length === 1 ? "Antwort" : "Antworten"} eingetragen`);
      neuLaden();
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="karte ff-karte">
      <div className="ff-kopf">
        <h2>Offene Fragen zur Förderung</h2>
        <span className="zahl ff-leise">{fragen.length} offen</span>
      </div>

      {gruppen.map(({ programm, fragen }) => (
        <section key={programm.id} className="ff-gruppe">
          <a
            className="ff-programm"
            href={`/module/foerderungen/${programm.geber}/${programm.id}`}
            onClick={(e) => {
              e.preventDefault();
              zurFoerderung(`foerderungen/${programm.geber}/${programm.id}`);
            }}
          >
            {programm.name}
            <Zeichen name="zeiger" />
          </a>
          <ol className="ff-liste">
            {fragen.map((f) => (
              <li key={f.id}>
                <label htmlFor={`ff-${f.id}`} className="ff-frage">
                  {f.frage}
                </label>
                {f.antwort && <p className="ff-bisher">Bisher: {f.antwort}</p>}
                {darf && (
                  <textarea
                    id={`ff-${f.id}`}
                    className="feld"
                    rows={2}
                    placeholder="Antwort — leer lassen, wenn es offen bleibt"
                    value={antworten[f.id] ?? ""}
                    onChange={(e) => setAntworten({ ...antworten, [f.id]: e.target.value })}
                  />
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}

      {darf && (
        <>
          <div className="feld-reihe ff-abschluss">
            <select
              className="feld"
              value={mitWem}
              onChange={(e) => setMitWem(e.target.value)}
              aria-label="Mit wem telefoniert"
            >
              {org.kontakte.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.name}
                </option>
              ))}
              <option value="haus">An die Organisation</option>
            </select>
            <input
              type="date"
              className="feld"
              value={datum}
              onChange={(e) => setDatum(e.target.value)}
              aria-label="Datum des Telefonats"
            />
            <button type="button" className="knopf" onClick={eintragen} disabled={laeuft}>
              <Zeichen name="plus" />
              Als Telefonat eintragen
            </button>
          </div>
          <Fehlerzeile text={fehler} />
        </>
      )}
    </div>
  );
}

/* --- Personen ohne Organisation ------------------------------------------- */

function LoseSeite({
  kontakte,
  organisationen,
  events,
  ich,
  neuLaden,
  zumLoeschen,
  zumMeeting,
  zumEvent,
  zurTafel,
  ziel,
}: {
  kontakte: Kontakt[];
  organisationen: Organisation[];
  events: Event[];
  ich: Ich;
  neuLaden: () => void;
  zumLoeschen: (auftrag: Loeschauftrag) => void;
  zumMeeting: (id: number) => void;
  zumEvent: (id: number) => void;
  zurTafel: () => void;
  ziel: Sprungziel;
}) {
  return (
    <>
      <Brotkrume name="Lose Kontakte" />

      <div className="karte">
        <div className="projekt-kopf">
          <i className="kuerzel kuerzel-leer">—</i>
          <div>
            <h3>Lose Kontakte</h3>
            <div className="unter">
              Personen ohne Organisation. Über „Gehört zu“ ordnet man eine einer Organisation zu.
            </div>
          </div>
        </div>
      </div>

      <Personenkarte
        kontakte={kontakte}
        organisationen={organisationen}
        events={events}
        gehoertZu={null}
        ich={ich}
        neuLaden={neuLaden}
        zumLoeschen={zumLoeschen}
        zumEvent={zumEvent}
        zurTafel={zurTafel}
        ziel={ziel}
      />

      <Verlaufskarte
        zeilen={verlaufDerPersonen(kontakte)}
        kontakte={kontakte}
        andasHaus={null}
        ich={ich}
        neuLaden={neuLaden}
        zumMeeting={zumMeeting}
      />
    </>
  );
}

/**
 * Nur noch die Ortsangabe. Der Knopf „Alle Organisationen", der hier stand,
 * ist der Zurück-Knopf in der Titelzeile geworden. Der führt seit 2026-10-19
 * dorthin, woher man kam (siehe basis/router.ts) — zur Liste also nur, wenn
 * man aus ihr kam; sonst steht sie einen Klick entfernt im Menü.
 */
function Brotkrume({ name }: { name: string }) {
  return (
    <div className="zurueckzeile">
      <span className="brotkrume">Kontakte · {name}</span>
    </div>
  );
}

/* --- Die Personenkacheln --------------------------------------------------- */

function Personenkarte({
  kontakte,
  organisationen,
  events,
  gehoertZu,
  ich,
  neuLaden,
  zumLoeschen,
  zumEvent,
  zurTafel,
  ziel,
}: {
  kontakte: Kontakt[];
  organisationen: Organisation[];
  events: Event[];
  /** Die Organisation, in der wir gerade stehen — `null` bei den losen. */
  gehoertZu: number | null;
  ich: Ich;
  neuLaden: () => void;
  zumLoeschen: (auftrag: Loeschauftrag) => void;
  zumEvent: (id: number) => void;
  zurTafel: () => void;
  ziel: Sprungziel;
}) {
  const [neue, setNeue] = useState({ name: "", funktion: "" });
  const [fehler, setFehler] = useState("");

  async function anlegen() {
    if (!neue.name.trim()) return setFehler("Ohne Namen lässt sich die Person später nicht zuordnen.");
    setFehler("");
    await hole("/kontakte/", {
      method: "POST",
      body: JSON.stringify({
        name: neue.name.trim(),
        funktion: neue.funktion.trim(),
        organisation: gehoertZu,
      }),
    });
    setNeue({ name: "", funktion: "" });
    neuLaden();
  }

  return (
    <div className="karte">
      <h2>Personen</h2>

      {kontakte.length === 0 ? (
        <Leerstelle
          was="Noch keine Person"
          satz={
            ich.darf.bearbeiten
              ? "Wer sitzt dort, mit wem redet man? Ohne Namen ist der Verlauf später nicht zuzuordnen."
              : "Personen legt ein Bearbeiter oder Admin an."
          }
        />
      ) : (
        <div className="raster raster-3">
          {kontakte.map((k) => (
            <Personenkachel
              key={k.id}
              kontakt={k}
              organisationen={organisationen}
              events={events}
              ich={ich}
              neuLaden={neuLaden}
              zumLoeschen={zumLoeschen}
              zumEvent={zumEvent}
              zurTafel={zurTafel}
              angesprungen={k.id === ziel?.person ? ziel : null}
            />
          ))}
        </div>
      )}

      {ich.darf.bearbeiten && (
        <div className="nachtrag">
          <Anlegekarte eingebettet titel="Neue Person" knopf="Person anlegen" anlegen={anlegen} fehler={fehler}>
            <Beschriftet text="Name" art="breit">
              <input
                className="feld"
                value={neue.name}
                onChange={(e) => setNeue({ ...neue, name: e.target.value })}
              />
            </Beschriftet>
            <Beschriftet text="Rolle">
              <input
                className="feld"
                placeholder="CEO, Einkauf …"
                value={neue.funktion}
                onChange={(e) => setNeue({ ...neue, funktion: e.target.value })}
              />
            </Beschriftet>
          </Anlegekarte>
        </div>
      )}
    </div>
  );
}

/** Die Person, zu deren Kachel die Seite rollt, und ob sanft gerollt werden darf. */
type Sprungziel = { person: number; sanft: boolean } | null;

/**
 * Zur Kachel rollen, auf die der Weg zeigt, und sie kurz anzeigen.
 *
 * Gerufen wird es **in der Kachel**, nicht in der Seite: Die Kachel gibt es
 * erst, wenn die Listen da sind — läuft der Effekt mit ihr an, rollt die
 * Seite auch dann richtig, wenn sie beim Sprung noch lud. Ein zweiter Klick
 * auf dieselbe Person kommt von einer anderen Seite und baut die Kachel neu.
 *
 * **Sanft nur, wenn die Seite schon stand** (`sanft`). Beim ersten Laden
 * wächst sie noch, während gerollt würde — die Aufgabenzeilen der Kacheln
 * kommen einzeln nach —, und das sanfte Rollen blieb am Handy zweimal vor
 * der Kachel stehen. Dann wird nach dem fertigen Layout (zwei Bilder später)
 * gesprungen. Steht die Kachel kurz darauf trotzdem nicht in der oberen
 * Bildhälfte, wird einmal nachgesprungen. Wer weniger Bewegung will, bekommt
 * immer den Sprung (`prefers-reduced-motion`).
 *
 * Mitte statt oben: Oben stünde sie unter der Titelleiste, und darüber sieht
 * man nicht mehr, zu welchem Haus sie gehört.
 */
function useAnsprung<T extends HTMLElement>(ziel: Sprungziel) {
  const ref = useRef<T>(null);
  const [leuchtet, setLeuchtet] = useState(false);
  const aktiv = ziel !== null;
  const sanft = ziel?.sanft ?? false;
  useEffect(() => {
    if (!aktiv) return;
    const ruhig = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const rollen = (behavior: ScrollBehavior) => ref.current?.scrollIntoView?.({ behavior, block: "center" });
    let bild = requestAnimationFrame(() => {
      bild = requestAnimationFrame(() => rollen(sanft && !ruhig ? "smooth" : "auto"));
    });
    const nachsehen = window.setTimeout(() => {
      const lage = ref.current?.getBoundingClientRect();
      if (lage && (lage.top < 0 || lage.top > window.innerHeight / 2)) rollen("auto");
    }, 900);
    setLeuchtet(true);
    const aus = window.setTimeout(() => setLeuchtet(false), 2400);
    return () => {
      cancelAnimationFrame(bild);
      window.clearTimeout(nachsehen);
      window.clearTimeout(aus);
    };
  }, [aktiv, sanft]);
  return [ref, leuchtet] as const;
}

async function telefonKopieren(telefon: string) {
  try {
    await navigator.clipboard.writeText(telefon);
    melden("gut", "Telefonnummer kopiert.");
  } catch {
    melden("fehler", "Kopieren ging nicht — der Browser hat die Zwischenablage nicht freigegeben.");
  }
}

function Personenkachel({
  kontakt,
  organisationen,
  events,
  ich,
  neuLaden,
  zumLoeschen,
  zumEvent,
  zurTafel,
  angesprungen,
}: {
  kontakt: Kontakt;
  organisationen: Organisation[];
  events: Event[];
  ich: Ich;
  neuLaden: () => void;
  zumLoeschen: (auftrag: Loeschauftrag) => void;
  zumEvent: (id: number) => void;
  zurTafel: () => void;
  /** Gesetzt, wenn der Weg auf diese Person zeigt (von einer Aufgabe, einem Meeting aus). */
  angesprungen: Sprungziel;
}) {
  const speichern = async (daten: Record<string, unknown>) => {
    await aendern(`/kontakte/${kontakt.id}/`, daten);
    neuLaden();
  };
  const [kachel, leuchtet] = useAnsprung<HTMLDivElement>(angesprungen);

  return (
    <div className="person" ref={kachel} data-angesprungen={leuchtet ? "ja" : undefined}>
      <div className="person-kopf">
        <div style={{ minWidth: 0 }}>
          <div className="person-name">
            <Feldtext
              hoechstens={160}
              wert={kontakt.name}
              aendern={ich.darf.bearbeiten}
              speichern={(name) => speichern({ name })}
            />
          </div>
          <div className="person-rolle">
            <Feldtext
              hoechstens={160}
              wert={kontakt.funktion}
              platzhalter="Rolle …"
              aendern={ich.darf.bearbeiten}
              speichern={(funktion) => speichern({ funktion })}
            />
          </div>
        </div>

        {ich.darf.bearbeiten ? (
          <select
            className="ball-wahl"
            data-ball={kontakt.ball}
            value={kontakt.ball}
            onChange={(e) => speichern({ ball: e.target.value })}
            aria-label={`Am Zug bei ${kontakt.name}`}
          >
            {BAELLE.map((b) => (
              <option key={b.wert} value={b.wert}>
                {b.text}
              </option>
            ))}
          </select>
        ) : (
          <span className={`ball ball-${kontakt.ball}`}>{ballText(kontakt.ball)}</span>
        )}
      </div>

      {/* Mail und Telefon als Zeilen mit eigenem Zeichen statt mit
          Beschriftung: „E-Mail: …" daneben wäre in einer Kachel aus fünf
          Angaben die Hälfte der Zeile Rauschen. Wer nichts eingetragen hat,
          sieht den Platzhalter — und weiß damit, dass hier etwas hingehört. */}
      <div className="person-draht">
        <span className="draht-zeile">
          <Zeichen name="brief" klasse="draht-zeichen" />
          {kontakt.email && !ich.darf.bearbeiten ? (
            <a className="draht-verweis" href={`mailto:${kontakt.email}`}>
              {kontakt.email}
            </a>
          ) : (
            <Feldtext
              hoechstens={254}
              wert={kontakt.email}
              platzhalter="E-Mail …"
              aendern={ich.darf.bearbeiten}
              speichern={(email) => speichern({ email })}
            />
          )}
        </span>
        <span className="draht-zeile">
          <Zeichen name="hoerer" klasse="draht-zeichen" />
          {kontakt.telefon && !ich.darf.bearbeiten ? (
            <a className="draht-verweis zahl" href={`tel:${kontakt.telefon.replace(/[^+\d]/g, "")}`}>
              {kontakt.telefon}
            </a>
          ) : (
            <Feldtext
              hoechstens={60}
              wert={kontakt.telefon}
              platzhalter="Telefon …"
              klasse="zahl"
              aendern={ich.darf.bearbeiten}
              speichern={(telefon) => speichern({ telefon })}
            />
          )}
          {/* Am Handy ist die Nummer sonst kaum zu greifen: Wer bearbeiten
              darf, öffnet mit dem Tippen das Feld, und `tel:` wählt gleich —
              markieren und kopieren geht in beiden Fällen nicht. */}
          {kontakt.telefon && (
            <button
              type="button"
              className="mini draht-kopie"
              aria-label={`Telefonnummer von ${kontakt.name} kopieren`}
              onClick={() => telefonKopieren(kontakt.telefon)}
            >
              <Zeichen name="kopie" />
            </button>
          )}
        </span>
      </div>

      <div className="person-punkt">
        <span className="beschriftung-klein">Offener Punkt</span>
        <Feldtext
          hoechstens={250}
          wert={kontakt.offener_punkt}
          platzhalter="Was steht als Nächstes an?"
          aendern={ich.darf.bearbeiten}
          speichern={(offener_punkt) => speichern({ offener_punkt })}
        />
      </div>

      <UeberDiePerson kontakt={kontakt} ich={ich} speichern={speichern} />

      <VerknuepfteAufgaben bezug={{ kontakt: kontakt.id }} name={kontakt.name} ich={ich} zurTafel={zurTafel} zugeklappt />

      <Personenevents
        kontakt={kontakt}
        events={events}
        ich={ich}
        neuLaden={neuLaden}
        zumEvent={zumEvent}
      />

      {/* „Gehört zu" steht offen da, auch innerhalb einer Organisation, wo in
          jeder Kachel dasselbe Haus steht. Hier stand ein Knopf „Umhängen",
          der das Feld erst aufklappte: ein Griff mehr für die Zuordnung, die
          das Auswählen ohnehin schon erledigt. Wer das Feld sieht, ordnet zu;
          wer erst raten muss, wo es steckt, tut es nicht.

          Die Anrede daneben ist kein Titel und keine Angabe über die Person,
          sondern das, was im Mailentwurf vor dem Namen steht — deshalb steht
          sie bei den Feldern und nicht beim Namen, und deshalb sieht sie nur,
          wer auch bearbeiten darf. */}
      {ich.darf.bearbeiten && (
        <div className="person-felder">
          <label className="person-anrede">
            <span className="beschriftung-klein">Anrede</span>
            <select
              className="feld feld-klein"
              value={kontakt.anrede}
              onChange={(e) => speichern({ anrede: e.target.value })}
            >
              {ANREDEN.map((a) => (
                <option key={a.wert} value={a.wert}>
                  {a.text}
                </option>
              ))}
            </select>
          </label>
          <label className="person-haus">
            <span className="beschriftung-klein">Gehört zu</span>
            <select
              className="feld feld-klein"
              value={kontakt.organisation ?? ""}
              onChange={(e) =>
                speichern({ organisation: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">Keine Organisation</option>
              {organisationen.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="person-fuss">
        <span>
          Zuletzt <span className="zahl">{alsDatum(kontakt.letzter_kontakt)}</span>
        </span>
        {/* Öffnet das Mailprogramm mit fertiger Anrede. Ein Verweis und kein
            Knopf: `mailto:` ist eine Adresse, und der Browser weiß selbst, was
            er damit tut — ein `onClick` mit `location.href` wäre dasselbe,
            nur ohne Kontextmenü und ohne Tastaturbedienung. Ohne hinterlegte
            Adresse steht er gar nicht da; ein abgeblendeter Knopf, der nichts
            tut, ist eine Frage ohne Antwort. */}
        {kontakt.email && (
          <a className="mini" href={mailentwurf(kontakt)} aria-label={`Mail an ${kontakt.name}`}>
            <Zeichen name="brief" />
            Mail
          </a>
        )}
        {ich.darf.loeschen && (
          <button
            type="button"
            className="mini"
            aria-label={`„${kontakt.name}“ entfernen`}
            onClick={() =>
              zumLoeschen({
                pfad: `/kontakte/${kontakt.id}/`,
                name: kontakt.name,
                was: "Die Person mit ihrem Verlauf",
              })
            }
          >
            <Zeichen name="korb" />
          </button>
        )}
      </div>
    </div>
  );
}

const UEBER_DIE_PERSON = [
  { feld: "hintergrund", titel: "Hintergrund", platzhalter: "Werdegang, Rolle im Haus, was sie antreibt …" },
  { feld: "anknuepfen", titel: "Gemeinsame Themen", platzhalter: "Worüber man ins Gespräch kommt …" },
  { feld: "meiden", titel: "Lieber nicht ansprechen", platzhalter: "Heikle Themen, alte Geschichten …" },
] as const;

/**
 * Was man über die Person wissen sollte, bevor man sie anspricht.
 *
 * Zugeklappt, weil drei Textfelder in jeder Kachel das Raster der Personen
 * sprengen. Die Zeile zum Aufklappen nennt, was schon drinsteht — wer vor
 * einem Gespräch nachsieht, weiß dann, ob es sich lohnt, ohne jede Kachel
 * aufzumachen.
 *
 * Wer nicht bearbeiten darf und nichts zu lesen bekommt, sieht die Zeile gar
 * nicht: Ein Aufklapper, unter dem drei Striche stehen, ist eine leere
 * Schublade.
 */
function UeberDiePerson({
  kontakt,
  ich,
  speichern,
}: {
  kontakt: Kontakt;
  ich: Ich;
  speichern: (daten: Record<string, unknown>) => Promise<void>;
}) {
  const gefuellt = UEBER_DIE_PERSON.filter((t) => kontakt[t.feld].trim());
  if (!ich.darf.bearbeiten && gefuellt.length === 0) return null;
  return (
    <details className="person-mehr">
      <summary>
        <Zeichen name="zeiger" klasse="zeiger-klapp" />
        <span className="person-mehr-titel">Über die Person</span>
        {gefuellt.length > 0 && (
          <span className="person-mehr-stand">{gefuellt.map((t) => t.titel).join(" · ")}</span>
        )}
      </summary>
      {UEBER_DIE_PERSON.map((t) => (
        <div key={t.feld} className={`person-mehr-feld person-mehr-${t.feld}`}>
          <span className="beschriftung-klein">{t.titel}</span>
          <Feldtext
            wert={kontakt[t.feld]}
            mehrzeilig
            platzhalter={t.platzhalter}
            aendern={ich.darf.bearbeiten}
            speichern={(wert) => speichern({ [t.feld]: wert })}
          />
        </div>
      ))}
    </details>
  );
}

const BEZUG: Record<Eventbezug["wie"], string> = {
  kennengelernt: "kennengelernt",
  getroffen: "getroffen",
  verpasst: "verpasst",
  vorgemerkt: "auf der Hitlist",
};

/**
 * Auf welchen Events die Person vorkommt — und der Griff, sie mit einem
 * weiteren zu verbinden, auch einem vergangenen (nachgetragen).
 *
 * Die Verbindung selbst ist die Hitlist-Zeile (`Eventziel`), kein eigenes
 * Feld am Kontakt: Wer hier ein Event wählt, steht danach auf dessen Hitlist,
 * und wer dort abgehakt wird, steht hier als „getroffen". Ein Weg, an beiden
 * Enden sichtbar.
 *
 * Ersetzt die Zeile „Kennengelernt auf …", die hier stand — sie ist jetzt
 * eine der Zeilen dieser Liste.
 */
function Personenevents({
  kontakt,
  events,
  ich,
  neuLaden,
  zumEvent,
}: {
  kontakt: Kontakt;
  events: Event[];
  ich: Ich;
  neuLaden: () => void;
  zumEvent: (id: number) => void;
}) {
  const bezuege = eventsDerPerson(kontakt, events);
  const heute = heuteAlsDatum();
  const wahl = ich.darf.bearbeiten
    ? eventsZumVerbinden(kontakt.id, events, heute)
    : { kommend: [], vergangen: [] };
  const waehlbar = wahl.kommend.length + wahl.vergangen.length > 0;
  if (bezuege.length === 0 && !waehlbar) return null;

  async function verbinden(id: number) {
    const event = events.find((e) => e.id === id);
    if (!event) return;
    await hole("/eventziele/", {
      method: "POST",
      body: JSON.stringify({
        event: id,
        kontakt: kontakt.id,
        organisation: null,
        stand: standBeimVerbinden(event, heute),
      }),
    });
    neuLaden();
  }

  return (
    <div className="person-events">
      {bezuege.map((b) => (
        <button
          key={b.id}
          type="button"
          className="person-event"
          title="Zum Event"
          onClick={() => zumEvent(b.id)}
        >
          <Zeichen name="fahne" klasse="draht-zeichen" />
          <span className="person-event-titel">{b.titel}</span>
          <span className="person-event-wie">{BEZUG[b.wie]}</span>
        </button>
      ))}
      {waehlbar && (
        <select
          className="feld feld-klein"
          value=""
          onChange={(e) => e.target.value && verbinden(Number(e.target.value))}
          aria-label={`${kontakt.name} mit einem Event verbinden`}
        >
          <option value="">Mit Event verbinden …</option>
          {[
            { titel: "Kommend", liste: wahl.kommend },
            { titel: "Vergangen — als getroffen", liste: wahl.vergangen },
          ]
            .filter((g) => g.liste.length > 0)
            .map((g) => (
              <optgroup key={g.titel} label={g.titel}>
                {g.liste.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.titel} · {alsDatum(e.von)}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      )}
    </div>
  );
}

/* --- Der Verlauf ---------------------------------------------------------- */

function Verlaufskarte({
  zeilen,
  kontakte,
  andasHaus,
  ich,
  neuLaden,
  zumMeeting,
}: {
  zeilen: Verlaufszeile[];
  kontakte: Kontakt[];
  /** Die Organisation, an die ein Eintrag ohne Person geht — `null` bei den losen. */
  andasHaus: number | null;
  ich: Ich;
  neuLaden: () => void;
  /** Der Weg zur Meetingseite — die Zeile wird dort bearbeitet, nicht hier. */
  zumMeeting: (id: number) => void;
}) {
  // Offen ist entweder ein neuer Eintrag (mit seiner Art) oder ein bestehender.
  const [offen, setOffen] = useState<{ neu: string } | { zeile: Verlaufszeile } | null>(null);

  const ziele: Zielgruppe[] = [
    {
      auswahl: [
        ...(andasHaus !== null ? [{ wert: "haus", name: "An die Organisation" }] : []),
        ...kontakte.map((k) => ({ wert: String(k.id), name: k.name })),
      ],
    },
  ];
  // Ein Telefonat führt man mit einer Person. Gibt es nur eine, ist sie
  // gemeint; bei mehreren bleibt das Haus vorbelegt — dort war es vorher auch.
  const vorbelegt =
    kontakte.length === 1 || andasHaus === null ? String(kontakte[0]?.id ?? "") : "haus";

  async function speichern(w: Verlaufswerte) {
    const felder = {
      // Genau eines von beiden — das prüft auch der Serializer.
      organisation: w.ziel === "haus" ? andasHaus : null,
      kontakt: w.ziel === "haus" ? null : Number(w.ziel),
      art: w.art,
      datum: w.datum,
      titel: w.titel,
      text: w.text,
    };
    if (offen && "zeile" in offen)
      await hole(`/verlauf/${offen.zeile.id}/`, { method: "PATCH", body: JSON.stringify(felder) });
    else await hole("/verlauf/", { method: "POST", body: JSON.stringify(felder) });
    neuLaden();
  }

  const neu = (art: string) => setOffen({ neu: art });
  const darf = ich.darf.bearbeiten;

  return (
    <div className="karte">
      <div className="kartenkopf verlauf-kopf">
        <h2>Verlauf</h2>
        {darf && (
          <div className="verlauf-neu">
            <button type="button" className="knopf-still" onClick={() => neu("call")}>
              <Zeichen name="hoerer" />
              Call
            </button>
            <button type="button" className="knopf-still" onClick={() => neu("mail")}>
              <Zeichen name="brief" />
              Mail
            </button>
          </div>
        )}
      </div>

      {zeilen.length === 0 ? (
        <Leerstelle
          was="Noch kein Verlauf"
          satz="Halte hier fest, was besprochen wurde — in einem halben Jahr weiß es sonst niemand mehr."
          aktion={darf ? { text: "Ersten Call eintragen", tun: () => neu("call") } : undefined}
        />
      ) : (
        <ul className="verlauf">
          {/* Der Schlüssel trägt die Quelle mit: Eintrag 3 und Meeting 3 sind
              zwei verschiedene Zeilen. */}
          {zeilen.map((z) => (
            <li key={`${z.quelle}${z.id}`}>
              <span className="zahl datum">{alsDatum(z.datum)}</span>
              <div className="verlauf-inhalt">
                {/* Der Titel ist der Griff zum Bearbeiten — die größte
                    Fläche der Zeile, nicht nur der Stift rechts außen. */}
                {darf && z.quelle === "verlauf" ? (
                  <button type="button" className="verlauf-titel" onClick={() => setOffen({ zeile: z })}>
                    {z.titel}
                  </button>
                ) : (
                  <b>{z.titel}</b>
                )}
                {z.text && <Notiztext text={z.text} />}
                <span className="verlauf-fuss">
                  {artText(z.art)} · {z.wem || "an die Organisation"}
                  {/* Woher der Eintrag kommt. Ohne das steht auf der
                      Kontaktseite ein Gespräch ohne Anlass. */}
                  {z.event_titel && ` · auf ${z.event_titel}`}
                  {z.wer_name && ` · notiert von ${z.wer_name}`}
                </span>
              </div>
              {/* Ein Meeting wird auf seiner eigenen Seite geändert und
                  entfernt. Hier stünde sonst ein Kreuz, das ein Protokoll
                  wegwirft, ohne es je gezeigt zu haben. */}
              {z.quelle === "meeting" ? (
                <button
                  type="button"
                  className="mini"
                  aria-label={`Meeting „${z.titel}“ öffnen`}
                  title="Zum Meeting"
                  onClick={() => zumMeeting(z.id)}
                >
                  <Zeichen name="zeiger" />
                </button>
              ) : (
                darf && (
                  <button
                    type="button"
                    className="mini"
                    aria-label={`Eintrag „${z.titel}“ bearbeiten`}
                    title="Bearbeiten"
                    onClick={() => setOffen({ zeile: z })}
                  >
                    <Zeichen name="stift" />
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      {offen && (
        <Verlaufsdialog
          ueberschrift={"zeile" in offen ? "Eintrag bearbeiten" : `${artText(offen.neu)} eintragen`}
          anfang={
            "zeile" in offen
              ? { art: offen.zeile.art, ziel: offen.zeile.ziel, datum: offen.zeile.datum, titel: offen.zeile.titel, text: offen.zeile.text }
              : { art: offen.neu, ziel: vorbelegt, datum: heuteAlsDatum(), titel: "", text: "" }
          }
          arten={VERLAUFSARTEN}
          ziele={ziele}
          knopf={"zeile" in offen ? "Speichern" : "Eintragen"}
          speichern={speichern}
          entfernen={
            "zeile" in offen && ich.darf.loeschen
              ? async () => {
                  await hole(`/verlauf/${offen.zeile.id}/`, { method: "DELETE" });
                  neuLaden();
                }
              : undefined
          }
          schliessen={() => setOffen(null)}
        />
      )}
    </div>
  );
}
