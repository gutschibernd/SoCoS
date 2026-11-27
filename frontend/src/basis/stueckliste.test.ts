import { describe, expect, it } from "vitest";

import type { Bauteil, Bauteilbestellung } from "./daten";
import { anzahlAusEingabe, fehlendeTeile, nachBaugruppe, nachMonat, passt } from "./stueckliste";

const teil = (teil: Partial<Bauteil>): Bauteil => ({
  id: 1, stueckliste: 1, schluessel: "", baugruppe: "Lift", name: "Teil", art: "kauf", menge: 1, im_cad: true,
  notiz: "", verfolgt: false, hersteller: "", link: "", lager: 0, bedarf: 1, unterwegs: null, fehlt: null,
  letzte_bestellung: null, ...teil,
});

describe("die Stückliste", () => {
  it("filtert nach verfolgt, fehlt und Suchwort", () => {
    const schranke = teil({ name: "Lichtschranke", verfolgt: true, fehlt: 2, hersteller: "Omron" });
    const arm = teil({ name: "Heber-Arm", art: "druck" });
    expect(passt(arm, "verfolgt", "")).toBe(false);
    expect(passt(schranke, "fehlt", "")).toBe(true);
    expect(passt(teil({ verfolgt: true, fehlt: 0 }), "fehlt", "")).toBe(false);
    expect(passt(schranke, "alle", "omron")).toBe(true);
    expect(passt(arm, "alle", "omron")).toBe(false);
    expect(fehlendeTeile([schranke, arm])).toBe(1);
  });

  it("gruppiert nach Baugruppe, Sonstiges zuletzt", () => {
    const gruppen = nachBaugruppe([teil({ baugruppe: "" }), teil({ baugruppe: "Lift" }), teil({ baugruppe: "Pumpe" })]);
    expect(gruppen.map((g) => g.baugruppe)).toEqual(["Lift", "Pumpe", "Sonstiges"]);
  });

  it("legt den Verlauf in Monate", () => {
    const b = (bestellt_am: string) => ({ bestellt_am } as Bauteilbestellung);
    const monate = nachMonat([b("2026-11-20"), b("2026-11-02"), b("2026-10-30")]);
    expect(monate.map((m) => m.bestellungen.length)).toEqual([2, 1]);
    expect(monate[0].monat).toContain("2026");
  });

  it("liest eine Anzahl", () => {
    expect(anzahlAusEingabe(" 12 ")).toBe(12);
    expect(anzahlAusEingabe("0")).toBe(0);
    expect(anzahlAusEingabe("1,5")).toBeNull();
    expect(anzahlAusEingabe("-2")).toBeNull();
  });
});
