import { describe, expect, it, vi } from "vitest";

import { schreibfolge } from "./schreibfolge";

/** Ein Server, der der Reihe nach antwortet; `scheitert` nennt die Schritte (ab 1), die fehlschlagen. */
function server(scheitert: number[] = []) {
  const geschrieben: number[][] = [];
  let n = 0;
  const schreiben = vi.fn(async (neu: number[]) => {
    n += 1;
    if (scheitert.includes(n)) throw new Error("abgelehnt");
    geschrieben.push(neu);
  });
  return { schreiben, geschrieben };
}

const dazu = (id: number) => (l: number[]) => [...l, id];

describe("Schreibfolge", () => {
  it("baut jeden Schritt auf dem letzten auf und schreibt nacheinander", async () => {
    const s = server();
    const ende = vi.fn();
    const folge = schreibfolge<number[]>([1], s.schreiben, ende);
    expect(folge.setzen(dazu(2))).toEqual([1, 2]);
    expect(folge.setzen(dazu(3))).toEqual([1, 2, 3]);
    await folge.erledigt();
    expect(s.geschrieben).toEqual([
      [1, 2],
      [1, 2, 3],
    ]);
  });

  it("meldet das Ende einmal, nach der letzten Antwort", async () => {
    const ende = vi.fn();
    const folge = schreibfolge<number[]>([], server().schreiben, ende);
    folge.setzen(dazu(1));
    folge.setzen(dazu(2));
    folge.setzen(dazu(3));
    await folge.erledigt();
    expect(ende).toHaveBeenCalledTimes(1);
    expect(ende).toHaveBeenCalledWith({ stand: [1, 2, 3], gelungen: true });
  });

  it("gilt als gelungen, wenn nur ein früher Schritt scheiterte — der letzte trägt den ganzen Stand", async () => {
    const s = server([2]);
    const ende = vi.fn();
    const folge = schreibfolge<number[]>([], s.schreiben, ende);
    folge.setzen(dazu(1));
    folge.setzen(dazu(2));
    folge.setzen(dazu(3));
    await folge.erledigt();
    expect(ende).toHaveBeenCalledWith({ stand: [1, 2, 3], gelungen: true });
    // Am Server steht zuletzt der volle Endstand, auch ohne den Zwischenschritt.
    expect(s.geschrieben.at(-1)).toEqual([1, 2, 3]);
  });

  it("gilt als gescheitert, wenn der letzte Schritt scheitert", async () => {
    const ende = vi.fn();
    const folge = schreibfolge<number[]>([], server([2]).schreiben, ende);
    folge.setzen(dazu(1));
    folge.setzen(dazu(2));
    await folge.erledigt();
    expect(ende).toHaveBeenCalledWith({ stand: [1, 2], gelungen: false });
  });

  it("übernimmt den Stand vom Server nur, solange nichts unterwegs ist", async () => {
    const folge = schreibfolge<number[]>([], server().schreiben, vi.fn());
    folge.setzen(dazu(1));
    expect(folge.uebernehmen([9])).toBe(false);
    expect(folge.setzen(dazu(2))).toEqual([1, 2]);
    await folge.erledigt();
    expect(folge.uebernehmen([9])).toBe(true);
    expect(folge.setzen(dazu(3))).toEqual([9, 3]);
  });
});
