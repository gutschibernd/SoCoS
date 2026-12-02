import { useRef, useState } from "react";

import { besteTreffer, type Suchschluessel } from "../basis/meetings";
import { Zeichen } from "./Zeichen";

/**
 * Etwas finden statt es aus einer Liste zu ziehen — eine Person am Meeting,
 * ein Meeting oder eine Person an einer Aufgabe. Ein Baustein für alle, damit
 * Reihung, Enter und Escape überall gleich gehen.
 *
 * **Kein `<select>` und keine Überlagerung**: Die Treffer stehen als Knöpfe
 * unter dem Feld, höchstens drei — das ist eine Antwort auf das Getippte,
 * kein Verzeichnis. Bei dreißig Kontakten ist ein Aufklappmenü noch zu
 * überblicken, bei dreihundert nicht mehr, und die Reihung (siehe
 * `besteTreffer`) sagt schon nach zwei Buchstaben, wer gemeint ist.
 *
 * Enter nimmt den ersten Treffer; der ist deshalb auch so gezeichnet. Nach dem
 * Eintragen bleibt der Fokus im Feld: Meist kommt gleich der nächste.
 *
 * Enter und Escape gehen nicht weiter an ein Formular darum herum, solange
 * etwas im Feld steht — im Feld „Neue Aufgabe" legte Enter sonst die Aufgabe
 * an, und Escape leerte mit der Suche auch den Text der Aufgabe.
 */
export function Suchwahl<T extends { id: number }>({
  eintraege,
  schluessel,
  zeile,
  nehmen,
  beschriftung,
  platzhalter,
  alleDa,
  nichts,
}: {
  /** Was zur Wahl steht — ohne das schon Gewählte. */
  eintraege: T[];
  schluessel: (eintrag: T) => Suchschluessel;
  /** Wie ein Treffer dasteht: der Name und, leiser, ein Zusatz (Haus, Tag). */
  zeile: (eintrag: T) => { titel: string; zusatz?: string };
  nehmen: (eintrag: T) => Promise<void> | void;
  beschriftung: string;
  platzhalter: string;
  /** Der Satz, wenn nichts mehr zur Wahl steht. */
  alleDa: string;
  /** „Niemand passt zu" — dahinter kommt das Getippte. */
  nichts: string;
}) {
  const [suche, setSuche] = useState("");
  const feld = useRef<HTMLInputElement>(null);
  const treffer = besteTreffer(eintraege, schluessel, suche);

  async function waehlen(e: T) {
    setSuche("");
    await nehmen(e);
    feld.current?.focus();
  }

  if (eintraege.length === 0) return <p className="tabellen-hinweis suchwahl">{alleDa}</p>;

  return (
    <div className="suchwahl">
      <input
        ref={feld}
        type="text"
        className="feld"
        aria-label={beschriftung}
        placeholder={platzhalter}
        autoComplete="off"
        value={suche}
        onChange={(e) => setSuche(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && suche.trim()) {
            e.preventDefault();
            e.stopPropagation();
            if (treffer[0]) void waehlen(treffer[0]);
          }
          if (e.key === "Escape" && suche) {
            e.preventDefault();
            e.stopPropagation();
            setSuche("");
          }
        }}
      />
      {suche.trim() && (
        <div className="treffer" aria-live="polite">
          {treffer.length === 0 ? (
            <span className="tabellen-hinweis">
              {nichts} „{suche.trim()}“.
            </span>
          ) : (
            treffer.map((t, i) => {
              const { titel, zusatz } = zeile(t);
              return (
                <button
                  type="button"
                  key={t.id}
                  className={i === 0 ? "treffer-knopf treffer-erster" : "treffer-knopf"}
                  onClick={() => waehlen(t)}
                >
                  <Zeichen name="plus" />
                  <span>{titel}</span>
                  {zusatz && <em>· {zusatz}</em>}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
