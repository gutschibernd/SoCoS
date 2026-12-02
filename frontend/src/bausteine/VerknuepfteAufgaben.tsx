import { useState } from "react";

import { hole } from "../basis/api";
import { datumIn, fristText, prioritaetstext, verknuepfte } from "../basis/aufgaben";
import { useNeuLaden, useVerknuepfteAufgaben, type Aufgabe, type Ich } from "../basis/daten";
import { melden } from "../basis/meldungen";
import { Zustand } from "../basis/Zustand";
import { Zeichen } from "./Zeichen";

/**
 * Die Aufgaben an einem Meeting oder an einer Person — die Rückrichtung zur
 * Tafel. Ein Baustein für beide Seiten, damit Abhaken und Anlegen hier
 * genauso gehen wie dort und nicht an zwei Stellen verschieden.
 *
 * Abgehakt wird an Ort und Stelle; eine neue Zeile hängt gleich an diesem
 * Meeting oder dieser Person und steht auf der Tafel unter „Allgemein" — wem
 * sie gehört, entscheidet man dort. Bearbeitet wird nur auf der Tafel: Eine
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
 * Das Feld wird sofort geleert und nicht erst nach der Antwort — aus demselben
 * Grund wie auf der Tafel: Wer gleich die nächste Zeile tippt, schriebe sonst
 * in ein Feld, das ihm unter den Fingern geleert wird.
 */
function Neue({ bezug, neuLaden }: { bezug: { meeting: number } | { kontakt: number }; neuLaden: () => void }) {
  const [text, setText] = useState("");

  async function anlegen(e: React.FormEvent) {
    e.preventDefault();
    const sauber = text.trim();
    if (!sauber) return;
    setText("");
    const verknuepfung = "meeting" in bezug ? { meeting: bezug.meeting } : { kontakte: [bezug.kontakt] };
    try {
      await hole("/aufgaben/", {
        method: "POST",
        body: JSON.stringify({ text: sauber, personen: [], ...verknuepfung }),
      });
      neuLaden();
      melden("gut", `„${sauber}“ steht auf der Tafel unter „Allgemein“.`);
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
        <button type="submit" className="knopf" disabled={!text.trim()}>
          Anlegen
        </button>
      </div>
    </form>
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
