/**
 * Die Kosten einer Phase — der vierte Reiter neben „Pakete & Stunden",
 * „Zeitplan" und „Antrag" (Bernd, 2026-11-27, für die KWF-Umsetzung).
 *
 * **Eine Zeile, eine Zahl.** Was eine Rechnung war und was sie gekostet hat;
 * ob sie anrechenbar ist, rechnet der Server aus dem Betrag
 * (`socos/services/kosten.py`). Darüber zwei Balken: was von den 7.000 €
 * schon ausgegeben ist, und was davon anrechenbar ist und in den Rahmen fällt.
 *
 * Bewusst ohne Verbindung zur Stückliste — die kommt später.
 */

import { useState } from "react";

import { ApiFehler, hole, lesbarerGrund } from "../basis/api";
import { useNeuLaden, type Ich, type Planung, type Projektkosten } from "../basis/daten";
import { anteil, offen, ueberRahmen } from "../basis/kosten";
import { alsEuro, betragAusEingabe } from "../basis/module";
import { Anlegekarte, Beschriftet } from "../bausteine/Anlegekarte";
import { Feldtext } from "../bausteine/Feldtext";
import { Fehlerzeile } from "../bausteine/Fehlerzeile";
import { Hinweis } from "../bausteine/Hinweis";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Loeschdialog } from "../bausteine/Loeschdialog";
import { Zeichen } from "../bausteine/Zeichen";

/**
 * Der Betrag im Feld so, wie er in den Balken steht — „1 450,50", mit
 * Trenner. `betragAusEingabe` liest ihn beim Speichern wieder zurück.
 */
const imFeld = (betrag: string | null) => (betrag === null ? "" : alsEuro(betrag).replace(/\s€$/, ""));

const fehlertext = (e: unknown) => (e instanceof ApiFehler ? lesbarerGrund(e) : "Das hat nicht geklappt.");

export function Kostenansicht({ planung, ich }: { planung: Planung; ich: Ich }) {
  const { kosten, phase } = planung;
  const neuLaden = useNeuLaden();
  const [fehler, setFehler] = useState("");
  const [neu, setNeu] = useState({ text: "", betrag: "" });
  const [loeschen, setLoeschen] = useState<Projektkosten | null>(null);
  const darf = ich.darf.bearbeiten;

  const speichern = async (pfad: string, methode: "POST" | "PATCH" | "DELETE", daten?: Record<string, unknown>) => {
    setFehler("");
    try {
      await hole(pfad, { method: methode, body: daten ? JSON.stringify(daten) : undefined });
      neuLaden();
      return true;
    } catch (e) {
      setFehler(fehlertext(e));
      return false;
    }
  };

  const anlegen = async () => {
    const betrag = betragAusEingabe(neu.betrag);
    if (!neu.text.trim()) return setFehler("Was war es? Eine Zeile genügt.");
    if (!betrag) return setFehler("Der Betrag fehlt — etwa „1.450,50“.");
    if (await speichern("/projektkosten/", "POST", { phase: phase.id, text: neu.text.trim(), betrag })) {
      setNeu({ text: "", betrag: "" });
    }
  };

  const grenze = alsEuro(kosten.anrechenbar_ueber);

  return (
    <div className="kosten">
      <section className="kosten-balken" aria-label="Stand der Kosten">
        <div className="kosten-rahmen">
          <span className="beschriftung-klein">
            Rahmen
            <Hinweis
              worum="Rahmen"
              text={`Wie viel Geld die Phase für Sachkosten hat — beim KWF die zugesagte Summe. Anrechenbar ist jede Rechnung über ${grenze}.`}
            />
          </span>
          <span className="zahl">
            <Feldtext
              wert={imFeld(kosten.rahmen)}
              aendern={darf}
              platzhalter="kein Rahmen"
              speichern={(eingabe) => {
                const betrag = betragAusEingabe(eingabe);
                if (betrag === undefined) {
                  setFehler(`„${eingabe}“ ist kein Betrag.`);
                  return false;
                }
                return speichern(`/phasen/${phase.id}/`, "PATCH", { kostenrahmen: betrag });
              }}
            />
            {kosten.rahmen !== null && " €"}
          </span>
        </div>

        {kosten.rahmen === null ? (
          <p className="kosten-summen">
            <b className="zahl">{alsEuro(kosten.ausgegeben)}</b> ausgegeben, davon{" "}
            <b className="zahl">{alsEuro(kosten.anrechenbar)}</b> anrechenbar.
          </p>
        ) : (
          <>
            <Balken
              titel="Ausgegeben"
              betrag={kosten.ausgegeben}
              rahmen={kosten.rahmen}
              rechts={`von ${alsEuro(kosten.rahmen)}`}
              ueber={Number(kosten.ausgegeben) > Number(kosten.rahmen)}
            />
            <Balken
              titel="Anrechenbar im Rahmen"
              betrag={kosten.im_rahmen ?? "0"}
              rahmen={kosten.rahmen}
              ton="gut"
              rechts={
                ueberRahmen(kosten) > 0
                  ? `Rahmen voll · ${alsEuro(String(ueberRahmen(kosten)))} darüber`
                  : `${alsEuro(String(offen(kosten) ?? 0))} offen`
              }
            />
          </>
        )}
      </section>

      {darf && (
        <Anlegekarte eingebettet knopf="Eintragen" anlegen={anlegen}>
          <Beschriftet text="Was" art="breit">
            <input
              className="feld"
              placeholder="Barcodescanner, 15 Stk"
              value={neu.text}
              maxLength={250}
              onChange={(e) => setNeu({ ...neu, text: e.target.value })}
            />
          </Beschriftet>
          <Beschriftet text="Betrag in €">
            <input
              className="feld kosten-betrag-feld"
              inputMode="decimal"
              placeholder="0,00"
              value={neu.betrag}
              onChange={(e) => setNeu({ ...neu, betrag: e.target.value })}
            />
          </Beschriftet>
        </Anlegekarte>
      )}
      <Fehlerzeile text={fehler} />

      {kosten.posten.length === 0 ? (
        <Leerstelle
          was="Noch keine Rechnung eingetragen"
          satz={
            darf
              ? "Oben eintragen, was es war und was es gekostet hat — Enter genügt."
              : "Rechnungen trägt ein Bearbeiter oder Admin ein."
          }
        />
      ) : (
        <ul className="kosten-liste">
          {kosten.posten.map((k) => (
            <li key={k.id} data-anrechenbar={k.anrechenbar ? "ja" : "nein"}>
              <span className="kosten-text">
                <Feldtext
                  wert={k.text}
                  aendern={darf}
                  hoechstens={250}
                  speichern={(text) => (text ? speichern(`/projektkosten/${k.id}/`, "PATCH", { text }) : false)}
                />
              </span>
              <span className="kosten-marke">{k.anrechenbar ? "anrechenbar" : "nicht anrechenbar"}</span>
              <span className="kosten-betrag zahl">
                <Feldtext
                  wert={imFeld(k.betrag)}
                  aendern={darf}
                  speichern={(eingabe) => {
                    const betrag = betragAusEingabe(eingabe);
                    if (!betrag) {
                      setFehler(`„${eingabe}“ ist kein Betrag.`);
                      return false;
                    }
                    return speichern(`/projektkosten/${k.id}/`, "PATCH", { betrag });
                  }}
                />{" "}
                €
              </span>
              {ich.darf.loeschen && (
                <button
                  type="button"
                  className="mini kosten-weg"
                  aria-label={`„${k.text}“ entfernen`}
                  title="Entfernen"
                  onClick={() => setLoeschen(k)}
                >
                  <Zeichen name="kreuz" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {loeschen && (
        <Loeschdialog
          name={loeschen.text}
          was="Die Rechnung"
          folgen="Sie fällt aus beiden Summen heraus. Ist nur der Betrag falsch, ändere ihn lieber an Ort und Stelle."
          abbrechen={() => setLoeschen(null)}
          loeschen={() => {
            const k = loeschen;
            setLoeschen(null);
            speichern(`/projektkosten/${k.id}/`, "DELETE");
          }}
        />
      )}
    </div>
  );
}

function Balken({
  titel,
  betrag,
  rahmen,
  rechts,
  ton,
  ueber,
}: {
  titel: string;
  betrag: string;
  rahmen: string;
  rechts: string;
  ton?: "gut";
  ueber?: boolean;
}) {
  const prozent = anteil(betrag, rahmen) ?? 0;
  return (
    <div className="kosten-zeile">
      <div className="kosten-zeile-kopf">
        <span>{titel}</span>
        <span>
          <b className="zahl">{alsEuro(betrag)}</b> {rechts} · <span className="zahl">{prozent} %</span>
        </span>
      </div>
      <div
        className="balken kosten-balken-leiste"
        data-ton={ton}
        data-ueber={ueber ? "ja" : undefined}
        role="meter"
        aria-label={titel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={prozent}
      >
        <i style={{ width: `${prozent}%` }} />
      </div>
    </div>
  );
}
