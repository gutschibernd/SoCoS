import { useState } from "react";

import { hole } from "../basis/api";
import { datumIn, fristText, prioritaetstext, verknuepfte, vorbelegung, vorname } from "../basis/aufgaben";
import { useNeuLaden, useTeam, useVerknuepfteAufgaben, type Aufgabe, type Ich, type Teammitglied } from "../basis/daten";
import { melden } from "../basis/meldungen";
import { Zustand } from "../basis/Zustand";
import { Zeichen } from "./Zeichen";

/**
 * Die Aufgaben an einem Meeting oder an einer Person — die Rückrichtung zur
 * Tafel. Ein Baustein für beide Seiten, damit Abhaken und Anlegen hier
 * genauso gehen wie dort und nicht an zwei Stellen verschieden.
 *
 * Abgehakt wird an Ort und Stelle; eine neue Zeile hängt gleich an diesem
 * Meeting oder dieser Person und gehört, solange niemand abwählt, den
 * Admins (`vorbelegung`, E-7). Bearbeitet wird nur auf der Tafel: Eine
 * zweite aufklappbare Zeile hier liefe beim nächsten neuen Feld auseinander.
 *
 * `zugeklappt` ist die Form für die Personenkachel: eine Zeile wie „Über die
 * Person", aufgeklappt die Liste. Offen stünde sie in jeder Kachel und
 * schöbe das Raster auseinander.
 */
export function VerknuepfteAufgaben({
  bezug,
  name,
  ich,
  zurTafel,
  zugeklappt = false,
}: {
  bezug: { meeting: number } | { kontakt: number };
  /** Titel des Meetings oder Name der Person — für den Satz, wenn nichts dran hängt. */
  name: string;
  ich: Ich;
  zurTafel: () => void;
  zugeklappt?: boolean;
}) {
  const abfrage = useVerknuepfteAufgaben(bezug);
  const neuLaden = useNeuLaden();

  // In der Kachel ist die Liste eine Beigabe: Solange die Daten fehlen, steht
  // sie einfach (noch) nicht da — ein „Wird geladen …" in jeder Kachel
  // flackerte über die ganze Seite.
  if (!abfrage.data) return zugeklappt ? null : <Zustand abfrage={abfrage} erneut={() => abfrage.refetch()} />;

  const darf = ich.darf.bearbeiten;
  const { offen, erledigt } = verknuepfte(abfrage.data);
  // Wer nicht schreiben darf und nichts zu lesen bekommt, sieht die Zeile in
  // der Kachel gar nicht — eine leere Schublade.
  if (zugeklappt && !darf && abfrage.data.length === 0) return null;

  async function abhaken(a: Aufgabe) {
    await hole(`/aufgaben/${a.id}/`, { method: "PATCH", body: JSON.stringify({ erledigt: !a.erledigt }) });
    neuLaden();
  }

  const zeile = (a: Aufgabe) => (
    <li key={a.id} className="aufgabe" data-prio={a.prioritaet} data-erledigt={a.erledigt ? "ja" : "nein"}>
      <button
        type="button"
        className="aufgabe-haken"
        disabled={!darf}
        aria-pressed={a.erledigt}
        aria-label={`${a.erledigt ? "Wieder offen" : "Erledigt"}: ${a.text}`}
        title={a.erledigt ? "Wieder offen" : "Erledigt"}
        onClick={() => abhaken(a)}
      >
        <i>
          <Zeichen name="haken" />
        </i>
      </button>
      <span className="aufgabe-text">
        <span className="aufgabe-wort">{a.text}</span>
        <span className="aufgabe-meta">
          {a.ist_idee && <span className="aufgabe-marke">Idee</span>}
          {a.prioritaet !== "mittel" && !a.erledigt && (
            <span className="aufgabe-marke" data-prio={a.prioritaet}>
              {prioritaetstext(a.prioritaet)}
            </span>
          )}
          {a.frist && !a.erledigt && !a.ist_idee && <Frist frist={a.frist} />}
        </span>
      </span>
    </li>
  );

  const inhalt = (
    <div className="verknuepft">
      {abfrage.data.length === 0 ? (
        <p className="leerzeile">
          Noch keine Aufgabe zu „{name}“{darf ? " — eine neue hier steht auch auf der Tafel." : "."}
        </p>
      ) : offen.length === 0 ? (
        <p className="leerzeile">Alles erledigt.</p>
      ) : (
        <ul className="aufgabenliste">{offen.map(zeile)}</ul>
      )}

      {darf && <Neue bezug={bezug} neuLaden={neuLaden} />}

      {erledigt.length > 0 && (
        <>
          <span className="beschriftung-klein verknuepft-trenner">Erledigt</span>
          <ul className="aufgabenliste">{erledigt.map(zeile)}</ul>
        </>
      )}

      <button type="button" className="knopf-still verknuepft-tafel" onClick={zurTafel}>
        Zur Tafel
        <Zeichen name="zeiger" />
      </button>
    </div>
  );

  if (!zugeklappt) return inhalt;

  return (
    <details className="person-mehr">
      <summary>
        <Zeichen name="zeiger" klasse="zeiger-klapp" />
        <span className="person-mehr-titel">Aufgaben</span>
        {offen.length > 0 && <span className="person-mehr-stand">{offen.length} offen</span>}
      </summary>
      {inhalt}
    </details>
  );
}

/**
 * Eine Zeile zum Anlegen, wie über der Tafel: Text, Enter. Sie hängt die
 * Aufgabe gleich an das Meeting oder die Person, bei der sie steht.
 *
 * Wem sie gehört, steht als Kürzel in derselben Zeile — vorbelegt mit den
 * Admins (`vorbelegung`, Bernd 2026-12-02), ein Tipp wählt jemanden ab oder
 * wieder an. Kein „Für"-Menü wie auf der Tafel: Hier geht es nur darum, die
 * Vorgabe zu sehen und notfalls abzuwählen; eine zweite Personenwahl liefe
 * neben der der Tafel auseinander. Gemerkt wird, wer **abgewählt** ist, nicht
 * wer gewählt ist — so stimmt die Vorgabe auch, wenn das Team erst nach der
 * Zeile geladen ist.
 *
 * Das Feld wird sofort geleert und nicht erst nach der Antwort — aus demselben
 * Grund wie auf der Tafel: Wer gleich die nächste Zeile tippt, schriebe sonst
 * in ein Feld, das ihm unter den Fingern geleert wird.
 */
function Neue({ bezug, neuLaden }: { bezug: { meeting: number } | { kontakt: number }; neuLaden: () => void }) {
  const [text, setText] = useState("");
  const team = useTeam();
  const [abgewaehlt, setAbgewaehlt] = useState<number[]>([]);
  const vorgabe = vorbelegung(team.data ?? [])
    .map((id) => team.data?.find((m) => m.id === id))
    .filter(Boolean) as Teammitglied[];
  const fuer = vorgabe.filter((m) => !abgewaehlt.includes(m.id));

  async function anlegen(e: React.FormEvent) {
    e.preventDefault();
    const sauber = text.trim();
    if (!sauber) return;
    setText("");
    const verknuepfung = "meeting" in bezug ? { meeting: bezug.meeting } : { kontakte: [bezug.kontakt] };
    try {
      await hole("/aufgaben/", {
        method: "POST",
        body: JSON.stringify({ text: sauber, personen: fuer.map((m) => m.id), ...verknuepfung }),
      });
      neuLaden();
      // Die Abwahl galt dieser einen Aufgabe; die nächste beginnt wieder bei
      // der Vorgabe. Bei einem Fehlschlag bleibt sie stehen wie das Getippte.
      setAbgewaehlt([]);
      melden(
        "gut",
        fuer.length
          ? `„${sauber}“ steht auf der Tafel bei ${fuer.map(vorname).join(" und ")}.`
          : `„${sauber}“ steht auf der Tafel unter „Allgemein“.`,
      );
    } catch {
      // `hole` hat den Grund schon gemeldet; das Getippte kommt zurück.
      setText((jetzt) => jetzt || sauber);
    }
  }

  return (
    <form className="aufgaben-neu verknuepft-neu" onSubmit={anlegen}>
      <div className="aufgaben-neu-zeile">
        <Zeichen name="plus" />
        <input
          className="aufgaben-neu-feld"
          value={text}
          maxLength={250}
          placeholder="Neue Aufgabe …"
          aria-label="Neue Aufgabe"
          onChange={(e) => setText(e.target.value)}
        />
        {/* Kürzel und „Anlegen" als eine Gruppe: Ist die Karte zu schmal,
            bricht die Gruppe unter das Feld, statt es auf ein paar Buchstaben
            zusammenzudrücken (siehe `.verknuepft-neu-fuss`). */}
        <span className="verknuepft-neu-fuss">
          {vorgabe.map((m) => {
            const an = !abgewaehlt.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                className="verknuepft-fuer"
                aria-pressed={an}
                aria-label={`Zuständig: ${m.name}`}
                title={an ? `Für ${m.name} — antippen zum Abwählen` : `Nicht für ${m.name} — antippen zum Wählen`}
                onClick={() => setAbgewaehlt((v) => (an ? [...v, m.id] : v.filter((id) => id !== m.id)))}
              >
                {/* Ohne eigenes `title`: Es verdeckte den Hinweis des Knopfs. */}
                {an ? <Kuerzel person={m} ohneTitel /> : <i className="kuerzel kuerzel-leer">{m.initialen}</i>}
              </button>
            );
          })}
          <button type="submit" className="knopf" disabled={!text.trim()}>
            Anlegen
          </button>
        </span>
      </div>
    </form>
  );
}

/**
 * Das Kürzel einer Person in ihrer Farbe — hier und auf der Tafel dasselbe.
 * Die Farbe ist ein Wert der Person aus der Datenbank, kein Ton der Palette;
 * deshalb steht sie am Element und nicht in `farben.css`.
 */
export function Kuerzel({ person, ohneTitel = false }: { person: Teammitglied | undefined; ohneTitel?: boolean }) {
  if (!person) return null;
  return (
    <i className="kuerzel" style={{ background: person.farbe }} title={ohneTitel ? undefined : person.name}>
      {person.initialen}
    </i>
  );
}

/** Die Frist, wie sie an einer Aufgabe steht — hier und auf der Tafel dieselbe. */
export function Frist({ frist }: { frist: string }) {
  const { text, drueber } = fristText(frist);
  const heute = frist === datumIn(0);
  return (
    <span className="aufgabe-frist" data-lage={drueber ? "drueber" : heute ? "heute" : "spaeter"}>
      {text}
    </span>
  );
}
