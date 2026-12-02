import { useEffect, useId, useRef, useState } from "react";

import { Zeichen } from "./Zeichen";

/**
 * Eine Reihe, die zugeklappt nur ihre Kopfzeile zeigt — seit 2026-12-02 der
 * „Bezug" an einer Aufgabe (Bernd: „ein einklappbares Fenster … auf Default
 * eingeklappt … wenn man drüber hovert, dann soll es ausklappen oder wenn man
 * draufklickt").
 *
 * Zugeklappt steht in der Kopfzeile, was schon drin ist (`stand`) — wer nur
 * nachsehen will, muss nicht aufklappen.
 *
 * **Zwei Arten offen:**
 * - Ein **Klick** (Antippen, Enter, Leertaste) klappt auf, und es bleibt offen,
 *   bis man wieder klickt.
 * - **Überfahren mit der Maus** klappt auf und beim Verlassen wieder zu —
 *   außer, darin wird gerade gearbeitet: ein Feld hat den Fokus oder trägt
 *   Getipptes (dann steht seine Trefferliste offen). Sonst klappte es einem
 *   unter den Fingern weg. Ein Klick auf die über das Überfahren geöffnete
 *   Kopfzeile hält sie offen, statt sie zu schließen: Wer zum Klicken
 *   hinfährt, hat sie schon offen, bevor er drückt.
 *
 * Nur mit einer echten Maus (`pointerType`) auf einem Gerät, das Überfahren
 * kennt (`(hover: hover)`): Am Handy schickt der Browser beim Antippen ein
 * nachgemachtes Überfahren mit, und dann ginge sie auf und gleich wieder zu.
 *
 * Aufgeklappt wird erst nach einem kurzen Verweilen. Wer mit der Maus nur
 * darüber hinweg zu „Fertig" will, soll nicht die Reihe darunter verschieben.
 *
 * Ein Knopf mit `aria-expanded` und kein `<details>` wie bei „Über die
 * Person": Das `open` von `<details>` schaltet der Browser beim Klick selbst
 * um, und mit dem Überfahren daneben liefen zwei Zustände auseinander. Das
 * Aussehen ist dasselbe (`.zeiger-klapp`, leiser Stand neben dem Titel).
 */
export function Klappreihe({
  titel,
  stand,
  klasse,
  children,
}: {
  titel: string;
  /** Was zugeklappt neben dem Titel steht; `null` heißt: noch nichts drin. */
  stand: string | null;
  klasse?: string;
  children: React.ReactNode;
}) {
  const [fest, setFest] = useState(false);
  const [schwebt, setSchwebt] = useState(false);
  const drueber = useRef(false);
  const verweilen = useRef<number | undefined>(undefined);
  const inhalt = useRef<HTMLDivElement>(null);
  const id = useId();
  const offen = fest || schwebt;

  useEffect(() => () => window.clearTimeout(verweilen.current), []);

  /** Ob darin gerade gearbeitet wird. `fokus`: wohin der Fokus geht, falls er gerade wechselt. */
  function inArbeit(fokus: Element | null = document.activeElement): boolean {
    const k = inhalt.current;
    if (!k) return false;
    if (fokus && k.contains(fokus)) return true;
    return Array.from(k.querySelectorAll("input")).some((f) => f.value.trim() !== "");
  }

  const kannSchweben = () => window.matchMedia?.("(hover: hover)").matches ?? false;

  return (
    <div
      className={klasse ? `klappreihe ${klasse}` : "klappreihe"}
      data-offen={offen ? "ja" : "nein"}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse" || !kannSchweben()) return;
        drueber.current = true;
        if (offen) return;
        window.clearTimeout(verweilen.current);
        verweilen.current = window.setTimeout(() => setSchwebt(true), 150);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        drueber.current = false;
        window.clearTimeout(verweilen.current);
        if (!inArbeit()) setSchwebt(false);
      }}
      onBlur={(e) => {
        // Erst wenn der Fokus die Reihe ganz verlässt und die Maus nicht
        // mehr darüber steht — wie beim Verlassen mit der Maus.
        const wohin = e.relatedTarget as Element | null;
        if (drueber.current || (wohin && e.currentTarget.contains(wohin))) return;
        if (!inArbeit(wohin)) setSchwebt(false);
      }}
    >
      <button
        type="button"
        className="klappreihe-kopf"
        aria-expanded={offen}
        aria-controls={offen ? id : undefined}
        onClick={() => {
          window.clearTimeout(verweilen.current);
          if (fest) {
            setFest(false);
            setSchwebt(false);
          } else {
            setFest(true);
          }
        }}
      >
        <span className="beschriftung-klein klappreihe-titel">
          {titel}
          <Zeichen name="zeiger" klasse="zeiger-klapp" />
        </span>
        {!offen && stand && <span className="klappreihe-stand">{stand}</span>}
      </button>
      {offen && (
        <div id={id} ref={inhalt} className="klappreihe-inhalt">
          {children}
        </div>
      )}
    </div>
  );
}
