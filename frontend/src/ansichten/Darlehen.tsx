/**
 * Der zweite Reiter hinter dem Diamanten: Rückerstattung der
 * Gesellschafterdarlehen — eine Liste für Bernd, eine für Florian.
 *
 * Jede Liste ist eine Tabelle zum Hineinschreiben: Datum, Beschreibung,
 * Betrag, an Ort und Stelle geändert. „Rücküberwiesen" zieht einen Betrag vom
 * Guthaben ab und schließt **alle** offenen Posten ab; was übrig bleibt, steht
 * danach als Übertrag oben (Bernd, 2026-11-29). Gerechnet wird am Server
 * (`socos/bisher.py`), hier wird nur gezeichnet, was zurückkommt.
 *
 * Jeder Schreibaufruf trägt den PIN mit — `schreiben` kommt dafür von der
 * Seite, die ihn im Speicher hält (`Bisher.tsx`).
 */

import { useId, useRef, useState, type FormEvent } from "react";

import { inCent } from "../basis/foerderungen";
import { kurzdatum } from "../basis/gantt";
import { alsEuro, betragAusEingabe, betragZumBearbeiten } from "../basis/module";
import { heuteAlsDatum } from "../basis/zeit";
import { Datumsfeld } from "../bausteine/Datumsfeld";
import { Hinweis } from "../bausteine/Hinweis";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Loeschdialog } from "../bausteine/Loeschdialog";
import { Zeichen } from "../bausteine/Zeichen";

export type Darlehensposten = { id: number; datum: string; text: string; betrag: string };
export type Rueckueberweisung = {
  id: number;
  datum: string;
  betrag: string;
  vorher: string;
  rest: string;
  posten: Darlehensposten[];
};
export type Gesellschafterliste = {
  schluessel: string;
  name: string;
  offen: Darlehensposten[];
  uebertrag: string;
  guthaben: string;
  archiv: Rueckueberweisung[];
};
export type Darlehensstand = { darlehen: Gesellschafterliste[]; darf_schreiben: boolean };
export type Schreiben = (daten: Record<string, unknown>) => Promise<void>;

export function Darlehen({ stand, schreiben }: { stand: Darlehensstand; schreiben: Schreiben }) {
  return (
    <div className="darlehen-seite">
      {stand.darlehen.map((g) => (
        <Liste key={g.schluessel} g={g} darf={stand.darf_schreiben} schreiben={schreiben} />
      ))}
    </div>
  );
}

function Liste({ g, darf, schreiben }: { g: Gesellschafterliste; darf: boolean; schreiben: Schreiben }) {
  const [entfernen, setEntfernen] = useState<Darlehensposten | null>(null);
  const [zuruecknehmen, setZuruecknehmen] = useState<Rueckueberweisung | null>(null);
  const uebertrag = inCent(g.uebertrag) !== 0;
  const leer = g.offen.length === 0 && !uebertrag;

  return (
    <section className="karte darlehen" aria-label={`Gesellschafterdarlehen ${g.name}`}>
      <div className="kartenkopf darlehen-kopf">
        <h2>{g.name}</h2>
        <span className="darlehen-guthaben">
          Guthaben <b className="zahl">{alsEuro(g.guthaben)}</b>
        </span>
      </div>

      {leer && !darf && <Leerstelle was="Nichts offen" satz={`${g.name} hat derzeit kein Guthaben.`} />}
      {leer && darf && (
        <Leerstelle was="Nichts offen" satz={`Was ${g.name} für Sopharmis ausgelegt hat, kommt in die Zeile darunter.`} />
      )}

      <ul className="darlehen-liste">
        {uebertrag && (
          <li className="darlehen-zeile darlehen-uebertrag">
            <span className="darlehen-datum">{g.archiv[0] ? kurzdatum(g.archiv[0].datum, true) : ""}</span>
            <span className="darlehen-text">Übertrag nach der letzten Rücküberweisung</span>
            <span className="zahl darlehen-betrag">{alsEuro(g.uebertrag)}</span>
          </li>
        )}
        {g.offen.map((p) => (
          <Postenzeile key={p.id} p={p} darf={darf} schreiben={schreiben} entfernen={() => setEntfernen(p)} />
        ))}
        {darf && <Neuzeile gesellschafter={g.schluessel} name={g.name} schreiben={schreiben} />}
      </ul>

      {darf && inCent(g.guthaben) > 0 && <Rueckueberweisen g={g} schreiben={schreiben} />}

      {g.archiv.length > 0 && (
        <details className="darlehen-archiv">
          <summary className="klapptitel">
            Archiv · {g.archiv.length} {g.archiv.length === 1 ? "Rücküberweisung" : "Rücküberweisungen"}
          </summary>
          <ol>
            {g.archiv.map((rz, i) => (
              <li key={rz.id} className="darlehen-rz">
                <div className="darlehen-rz-kopf">
                  <span>
                    <b>{kurzdatum(rz.datum, true)}</b> · <b className="zahl">{alsEuro(rz.betrag)}</b> zurücküberwiesen
                    <span className="darlehen-leise">
                      {" "}
                      von <span className="zahl">{alsEuro(rz.vorher)}</span>, Rest{" "}
                      <span className="zahl">{alsEuro(rz.rest)}</span>
                    </span>
                  </span>
                  {/* Nur die jüngste: Eine ältere zurückzunehmen hieße, jeden
                      Übertrag danach neu zu rechnen — und das sähe niemand. */}
                  {darf && i === 0 && (
                    <button type="button" className="mini" onClick={() => setZuruecknehmen(rz)}>
                      Zurücknehmen
                    </button>
                  )}
                </div>
                {rz.posten.length > 0 && (
                  <ul className="darlehen-liste darlehen-liste-alt">
                    {rz.posten.map((p) => (
                      <li key={p.id} className="darlehen-zeile">
                        <span className="darlehen-datum">{kurzdatum(p.datum, true)}</span>
                        <span className="darlehen-text">{p.text}</span>
                        <span className="zahl darlehen-betrag">{alsEuro(p.betrag)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}

      {entfernen && (
        <Loeschdialog
          name={entfernen.text}
          was="Der Posten"
          folgen="Er zählt dann nicht mehr zum Guthaben; im Änderungsprotokoll bleibt er stehen."
          abbrechen={() => setEntfernen(null)}
          loeschen={() => void schreiben({ aktion: "entfernen", id: entfernen.id }).finally(() => setEntfernen(null))}
        />
      )}
      {zuruecknehmen && (
        <Loeschdialog
          name={`Rücküberweisung vom ${kurzdatum(zuruecknehmen.datum, true)} über ${alsEuro(zuruecknehmen.betrag)}`}
          was="Die Rücküberweisung"
          folgen="Ihre Posten stehen danach wieder offen in der Liste, und das Guthaben steigt um den Betrag."
          abbrechen={() => setZuruecknehmen(null)}
          loeschen={() =>
            void schreiben({ aktion: "zuruecknehmen", id: zuruecknehmen.id }).finally(() => setZuruecknehmen(null))
          }
        />
      )}
    </section>
  );
}

/**
 * Ein offener Posten, an Ort und Stelle zu ändern. Gespeichert wird beim
 * Verlassen eines Feldes; scheitert es, springt das Feld auf den
 * gespeicherten Wert zurück, statt etwas zu zeigen, das nicht gilt.
 */
function Postenzeile({
  p,
  darf,
  schreiben,
  entfernen,
}: {
  p: Darlehensposten;
  darf: boolean;
  schreiben: Schreiben;
  entfernen: () => void;
}) {
  if (!darf) {
    return (
      <li className="darlehen-zeile">
        <span className="darlehen-datum">{kurzdatum(p.datum, true)}</span>
        <span className="darlehen-text">{p.text}</span>
        <span className="zahl darlehen-betrag">{alsEuro(p.betrag)}</span>
      </li>
    );
  }

  async function feld(el: HTMLInputElement, alt: string, neu: string | null | undefined, name: "text" | "betrag") {
    if (neu === undefined || neu === null || neu === "") {
      el.value = alt;
      return;
    }
    try {
      await schreiben({ aktion: "aendern", id: p.id, [name]: neu });
    } catch {
      el.value = alt;
    }
  }

  return (
    <li className="darlehen-zeile darlehen-zeile-feld">
      <span className="darlehen-datum">
        <Datumsfeld
          wert={p.datum}
          beschriftung={`Datum von „${p.text}“`}
          darf
          // Den Grund eines Fehlschlags meldet `hole` oben rechts.
          speichern={(neu) => (neu ? schreiben({ aktion: "aendern", id: p.id, datum: neu }).catch(() => {}) : undefined)}
        />
      </span>
      <input
        key={`t${p.text}`}
        className="feld darlehen-text"
        aria-label="Beschreibung"
        defaultValue={p.text}
        maxLength={200}
        onBlur={(e) => e.target.value.trim() !== p.text && void feld(e.target, p.text, e.target.value.trim(), "text")}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <input
        key={`b${p.betrag}`}
        className="feld zahl darlehen-betrag"
        aria-label={`Betrag von „${p.text}“`}
        inputMode="decimal"
        defaultValue={betragZumBearbeiten(p.betrag)}
        onBlur={(e) => {
          const neu = betragAusEingabe(e.target.value);
          if (neu === p.betrag) return void (e.target.value = betragZumBearbeiten(p.betrag));
          void feld(e.target, betragZumBearbeiten(p.betrag), neu, "betrag");
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <button type="button" className="mini darlehen-weg" aria-label={`„${p.text}“ entfernen`} title="Entfernen" onClick={entfernen}>
        <Zeichen name="kreuz" />
      </button>
    </li>
  );
}

/** Die leere Zeile am Ende: Enter trägt ein, das Datum bleibt für die nächste. */
function Neuzeile({ gesellschafter, name, schreiben }: { gesellschafter: string; name: string; schreiben: Schreiben }) {
  const [datum, setDatum] = useState(heuteAlsDatum());
  const [text, setText] = useState("");
  const [betrag, setBetrag] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const textfeld = useRef<HTMLInputElement>(null);
  const zahl = betragAusEingabe(betrag);
  const falsch = betrag.trim() !== "" && (zahl === undefined || zahl === null || inCent(zahl) <= 0);
  const bereit = text.trim() !== "" && !!zahl && !falsch && !!datum;

  async function eintragen(e: FormEvent) {
    e.preventDefault();
    if (!bereit) return;
    setLaeuft(true);
    try {
      await schreiben({ aktion: "anlegen", gesellschafter, datum, text: text.trim(), betrag: zahl });
      setText("");
      setBetrag("");
      textfeld.current?.focus();
    } catch {
      // Den Grund meldet `hole` oben rechts; die Eingabe bleibt stehen.
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <li className="darlehen-zeile darlehen-zeile-feld darlehen-neu">
      <form className="darlehen-neu-form" onSubmit={eintragen}>
        <span className="darlehen-datum">
          <input
            type="date"
            className="feld"
            aria-label={`Datum der neuen Auslage von ${name}`}
            value={datum}
            onChange={(e) => setDatum(e.target.value)}
          />
        </span>
        <input
          ref={textfeld}
          className="feld darlehen-text"
          aria-label={`Neue Auslage von ${name}`}
          placeholder="Wofür"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <input
          className="feld zahl darlehen-betrag"
          aria-label={`Betrag der neuen Auslage von ${name}`}
          aria-invalid={falsch || undefined}
          placeholder="€"
          inputMode="decimal"
          value={betrag}
          onChange={(e) => setBetrag(e.target.value)}
        />
        <button
          type="submit"
          className="mini darlehen-weg"
          aria-label={`Auslage für ${name} eintragen`}
          title="Eintragen"
          disabled={!bereit || laeuft}
        >
          <Zeichen name="plus" />
        </button>
      </form>
    </li>
  );
}

function Rueckueberweisen({ g, schreiben }: { g: Gesellschafterliste; schreiben: Schreiben }) {
  const [offen, setOffen] = useState(false);
  const [betrag, setBetrag] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const feldId = useId();
  const zahl = betragAusEingabe(betrag);
  const gueltig = !!zahl && inCent(zahl) > 0 && inCent(zahl) <= inCent(g.guthaben);

  if (!offen) {
    return (
      <div className="darlehen-rueck">
        <button
          type="button"
          className="knopf-still"
          onClick={() => {
            setBetrag(betragZumBearbeiten(g.guthaben));
            setOffen(true);
          }}
        >
          Rücküberwiesen …
        </button>
      </div>
    );
  }

  async function abziehen(e: FormEvent) {
    e.preventDefault();
    if (!gueltig) return;
    setLaeuft(true);
    try {
      await schreiben({ aktion: "zurueckzahlen", gesellschafter: g.schluessel, betrag: zahl });
      setOffen(false);
    } catch {
      // Grund steht oben rechts; das Feld bleibt offen.
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <form className="darlehen-rueck darlehen-rueck-offen" onSubmit={abziehen}>
      {/* Kein <label> um alles: Das ⓘ ist ein Knopf, und in einem Label
          lenkte sein Antippen den Fokus ins Feld. */}
      <div className="darlehen-rueck-feld">
        <span>
          <label htmlFor={feldId}>Zurücküberwiesen an {g.name}</label>{" "}
          <Hinweis
            worum="Rücküberweisung"
            text="Der Betrag wird vom Guthaben abgezogen, und alle offenen Posten wandern ins Archiv. Was übrig bleibt, steht danach als Übertrag oben in der Liste."
          />
        </span>
        <input
          id={feldId}
          className="feld zahl"
          inputMode="decimal"
          autoFocus
          // Vorbelegt mit dem ganzen Guthaben, aber markiert: Wer weniger
          // zurücküberwiesen hat, tippt einfach darüber.
          onFocus={(e) => e.target.select()}
          aria-invalid={(betrag.trim() !== "" && !gueltig) || undefined}
          value={betrag}
          onChange={(e) => setBetrag(e.target.value)}
        />
      </div>
      <button type="submit" className="knopf" disabled={!gueltig || laeuft}>
        Abziehen
      </button>
      <button type="button" className="knopf-still" onClick={() => setOffen(false)}>
        Abbrechen
      </button>
    </form>
  );
}
