import { describe, expect, it } from "vitest";

import type { Bauteil, Bauteilbestellung } from "./daten";
import { anzahlAusEingabe, balkenAbschnitte, geltendeStaffel, fehlendeTeile, nachBaugruppe, nachMonat, passt } from "./stueckliste";

const teil = (teil: Partial<Bauteil>): Bauteil => ({
  id: 1, stueckliste: 1, schluessel: "", baugruppe: "Lift", name: "Teil", art: "kauf", menge: 1, im_cad: true,
  notiz: "", bestandteile: [], verfolgt: false, lager: 0, bedarf: 1, unterwegs: null, fehlt: null,
  letzte_bestellung: null, produkt: null, preis_je_geraet: null, ...teil,
});

describe("die Stückliste", () => {
  it("filtert nach verfolgt, fehlt und Suchwort", () => {
    const schranke = teil({ name: "Lichtschranke", verfolgt: true, fehlt: 2, produkt: { id: 1, name: "Omron EE-SX", preis: "2" } });
    const arm = teil({ name: "Heber-Arm", art: "druck" });
    expect(passt(arm, "verfolgt", "")).toBe(false);
    expect(passt(schranke, "fehlt", "")).toBe(true);
    expect(passt(teil({ verfolgt: true, fehlt: 0 }), "fehlt", "")).toBe(false);
    expect(passt(schranke, "alle", "omron")).toBe(true);
    expect(passt(arm, "alle", "omron")).toBe(false);
    expect(fehlendeTeile([schranke, arm])).toBe(1);
  });

  it("findet Bestandteile und was ohne Preis ist", () => {
    const druck = teil({ name: "3D-Druckteile", art: "druck", bestandteile: [{ name: "Haube", baugruppe: "Gehäuse", menge: 1 }] });
    expect(passt(druck, "alle", "haube")).toBe(true);
    expect(passt(druck, "ohnepreis", "")).toBe(true);
    expect(passt(teil({ preis_je_geraet: "4.00" }), "ohnepreis", "")).toBe(false);
    // Nicht mehr im CAD: fehlt den Gerätekosten nicht.
    expect(passt(teil({ schluessel: "alt", im_cad: false }), "ohnepreis", "")).toBe(false);
  });

  it("legt den Kostenbalken an: die teuersten einzeln, der Rest zusammen", () => {
    const posten = ["60", "20", "10", "6", "4"].map((betrag, i) => ({ bauteil: i, name: `T${i}`, betrag }));
    const abschnitte = balkenAbschnitte(posten, 3);
    expect(abschnitte.map((a) => [a.name, a.breite])).toEqual([["T0", 60], ["T1", 20], ["T2", 10], ["2 weitere", 10]]);
    expect(balkenAbschnitte(posten, 4).map((a) => a.name)).toEqual(["T0", "T1", "T2", "T3", "T4"]);
    expect(balkenAbschnitte([])).toEqual([]);
  });

  it("findet die Staffel, die beim Bedarf gilt", () => {
    const staffeln = [{ ab: 20, preis: "80.00" }, { ab: 100, preis: "57.00" }];
    expect([5, 20, 99, 100, 500].map((b) => geltendeStaffel(staffeln, b))).toEqual([null, 20, 20, 100, 100]);
    expect(geltendeStaffel([], 1000)).toBeNull();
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
