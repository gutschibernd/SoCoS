import { describe, expect, it } from "vitest";

import type { Phasenkosten } from "./daten";
import { anteil, offen, ueberRahmen } from "./kosten";

const kosten = (teil: Partial<Phasenkosten>): Phasenkosten => ({
  rahmen: "7000.00",
  anrechenbar_ueber: "200",
  posten: [],
  ausgegeben: "0.00",
  anrechenbar: "0.00",
  im_rahmen: "0.00",
  ...teil,
});

describe("die Balken der Kosten", () => {
  it("füllt nach Anteil am Rahmen, höchstens ganz", () => {
    expect(anteil("2100.50", "7000.00")).toBe(30);
    expect(anteil("9000.00", "7000.00")).toBe(100);
    expect(anteil("100.00", null)).toBeNull();
    expect(anteil("100.00", "0.00")).toBeNull();
  });

  it("rechnet, was im Rahmen noch frei ist", () => {
    expect(offen(kosten({ im_rahmen: "2062.10" }))).toBeCloseTo(4937.9);
    expect(offen(kosten({ rahmen: null, im_rahmen: null }))).toBeNull();
  });

  it("zeigt, was über den Rahmen hinaus anrechenbar wäre", () => {
    expect(ueberRahmen(kosten({ anrechenbar: "7500.00", im_rahmen: "7000.00" }))).toBe(500);
    expect(ueberRahmen(kosten({ anrechenbar: "300.00", im_rahmen: "300.00" }))).toBe(0);
  });
});
