/**
 * Eine Folge von Schreibvorgängen auf **ein** Feld, das kurz hintereinander
 * mehrmals geändert werden kann — die Personen, das Meeting, die Personen am
 * Bezug einer aufgeklappten Aufgabe. Ohne React, damit sie prüfbar ist; der
 * Hook drumherum steht in `ansichten/Aufgaben.tsx` (`useSchreibstand`).
 *
 * - **Jeder Schritt geht vom letzten örtlichen Stand aus**, nicht vom Stand
 *   des Servers: Eine zweite Wahl vor der ersten Antwort baute sonst auf dem
 *   alten Stand auf, und ihr PATCH nähme die erste zurück.
 * - **Geschrieben wird nacheinander**: Zwei gleichzeitige PATCHes könnten
 *   sich am Server überholen, und dann bliebe der ältere stehen.
 * - **`ende` läuft einmal, wenn nichts mehr offen ist** — nicht nach jedem
 *   Zwischenschritt. Erst dann wird neu geladen; lüde schon die erste
 *   Antwort die Liste, fiele eine Zeile womöglich aus ihrem Filter, während
 *   die nächste Wahl noch unterwegs ist.
 *
 * **Gelungen heißt: der letzte Schritt ist angekommen.** Ein früherer, der
 * scheiterte, ändert daran nichts: Jeder Schritt schickt den vollen Endstand
 * des Feldes (die ganze Liste, das eine Meeting), keinen Unterschied. Was der
 * letzte geschrieben hat, steht also genau so am Server — auch wenn ein
 * Zwischenstand nie ankam. Scheitert dagegen der letzte, steht am Server
 * irgendein früherer Stand, und nur Neuladen sagt, welcher.
 */
export function schreibfolge<T>(
  anfang: T,
  schreiben: (neu: T) => Promise<void>,
  ende: (ergebnis: { stand: T; gelungen: boolean }) => void,
) {
  let letzter = anfang;
  let offen = 0;
  let zuletztGescheitert = false;
  let kette: Promise<void> = Promise.resolve();

  return {
    /** Einen Schritt vom letzten Stand aus; gibt den neuen örtlichen Stand zurück. */
    setzen(aendern: (vorher: T) => T): T {
      const neu = aendern(letzter);
      letzter = neu;
      offen += 1;
      kette = kette
        .then(() => schreiben(neu))
        .then(
          () => {
            zuletztGescheitert = false;
          },
          () => {
            zuletztGescheitert = true;
          },
        )
        .finally(() => {
          offen -= 1;
          if (offen === 0) ende({ stand: letzter, gelungen: !zuletztGescheitert });
        });
      return neu;
    },
    /** Einen Stand vom Server übernehmen — nur, solange nichts unterwegs ist. */
    uebernehmen(server: T): boolean {
      if (offen > 0) return false;
      letzter = server;
      return true;
    },
    /** Wann alles Geschriebene beantwortet ist (für Tests). */
    erledigt: () => kette,
  };
}
