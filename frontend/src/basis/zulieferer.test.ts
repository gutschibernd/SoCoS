import { describe, expect, it } from "vitest";

import type { Zulieferer } from "./daten";
import {
  HOECHSTENS_BYTES,
  KATEGORIEN,
  abgelegtWas,
  bestellText,
  betragText,
  dateienGehenMit,
  bestellungAusEingabe,
  bestellungsZahl,
  kategorieTitel,
  nachKategorie,
  nichtMehrVermerk,
  schnellBestellung,
  telefonVerweis,
  whatsappVerweis,
  zuGross,
  zuliefererSuchen,
} from "./zulieferer";

// Frei erfundene Beispiele — keine echten Firmen und Personen.
const zulieferer = (teil: Partial<Zulieferer>): Zulieferer => ({
  id: 1,
  name: "Muster Elektronik GmbH",
  kategorie: "elektronik",
  liefert: "",
  bezogen_ueber: "",
  ansprechperson: "",
  email: "",
  telefon: "",
  whatsapp: "",
  anschrift: "",
  link: "",
  notiz: "",
  letzte_bestellung: null,
  anzahl_bestellungen: 0,
  ...teil,
});

describe("die Kategorien der Zulieferer", () => {
  it("stehen in der Reihenfolge der Übersicht", () => {
    expect(KATEGORIEN.map((k) => k.wert)).toEqual(["elektronik", "mechanik", "fertigung", "verpackung", "sonstiges"]);
    expect(kategorieTitel("fertigung")).toBe("Fertigung");
  });

  it("ein unbekannter Schlüssel heißt „Sonstiges“", () => {
    expect(kategorieTitel("optik")).toBe("Sonstiges");
  });

  it("gruppiert in fester Reihenfolge, darin nach Name, ohne leere Kategorien", () => {
    const gruppen = nachKategorie([
      zulieferer({ id: 1, name: "Zett Gehäusebau", kategorie: "mechanik" }),
      zulieferer({ id: 2, name: "Beispiel Kartonage", kategorie: "verpackung" }),
      zulieferer({ id: 3, name: "Alpha Scanner AG", kategorie: "elektronik" }),
      zulieferer({ id: 4, name: "Ärmel Federn", kategorie: "mechanik" }),
    ]);
    expect(gruppen.map((g) => [g.kategorie.wert, g.zulieferer.map((z) => z.id)])).toEqual([
      ["elektronik", [3]],
      // „Ä" steht im Deutschen bei „A", nicht hinter „Z".
      ["mechanik", [4, 1]],
      ["verpackung", [2]],
    ]);
  });

  it("verliert keinen Zulieferer mit unbekannter Kategorie", () => {
    const fremd = zulieferer({ id: 9, kategorie: "optik" as Zulieferer["kategorie"] });
    expect(nachKategorie([fremd]).map((g) => [g.kategorie.wert, g.zulieferer.length])).toEqual([["sonstiges", 1]]);
  });

  it("leer bleibt leer", () => {
    expect(nachKategorie([])).toEqual([]);
  });
});

describe("die Suche", () => {
  const liste = [
    zulieferer({ id: 1, name: "Muster Elektronik GmbH", liefert: "Barcodescanner, USB-Kabel", bezogen_ueber: "Alibaba" }),
    zulieferer({ id: 2, name: "Beispiel Mechanik KG", liefert: "Gehäuse aus Aluminium", ansprechperson: "Erika Beispiel" }),
    zulieferer({ id: 3, name: "Probe Druck", liefert: "Etiketten", notiz: "Scanner-Etiketten bitte matt" }),
  ];
  const ids = (suche: string) => zuliefererSuchen(liste, suche).map((z) => z.id);

  it("findet die Barcodescanner — gleich in welcher Schreibung", () => {
    expect(ids("barcode")).toEqual([1]);
    expect(ids("SCANNER")).toEqual([1, 3]);
  });

  it("sucht in Name, Liefert, Bezogen über, Ansprechperson und Notiz", () => {
    expect(ids("probe")).toEqual([3]);
    expect(ids("alibaba")).toEqual([1]);
    expect(ids("erika")).toEqual([2]);
    expect(ids("matt")).toEqual([3]);
  });

  it("verlangt jedes Wort, auch über zwei Felder hinweg", () => {
    expect(ids("scanner alibaba")).toEqual([1]);
    expect(ids("scanner kupfer")).toEqual([]);
  });

  it("ohne Suche alle", () => {
    expect(ids("  ")).toEqual([1, 2, 3]);
  });
});

describe("die Verweise", () => {
  it("WhatsApp: nur Ziffern, ohne führende 00", () => {
    expect(whatsappVerweis("+43 660 123 45 67")).toBe("https://wa.me/436601234567");
    expect(whatsappVerweis("0086 138-0000-0000")).toBe("https://wa.me/8613800000000");
    expect(whatsappVerweis("(+1) 555 0100")).toBe("https://wa.me/15550100");
    expect(whatsappVerweis("")).toBe("");
    expect(whatsappVerweis("nur über Alibaba")).toBe("");
  });

  it("Telefon: Plus und Ziffern", () => {
    expect(telefonVerweis("+43 1 234-56 78")).toBe("tel:+4312345678");
    expect(telefonVerweis("")).toBe("");
  });
});

describe("Beträge", () => {
  it("liest die Zeichenkette, ohne sie in eine Gleitkommazahl zu verwandeln", () => {
    expect(betragText("1234.50", "EUR")).toBe("1 234,50 €");
    expect(betragText("980.00", "USD")).toBe("980 USD");
    expect(betragText("1234567.05", "CNY")).toBe("1 234 567,05 CNY");
    expect(betragText("0.1", "EUR")).toBe("0,10 €");
    expect(betragText("12", "EUR")).toBe("12 €");
  });

  it("zählt Bestellungen", () => {
    expect(bestellungsZahl(1)).toBe("1 Bestellung");
    expect(bestellungsZahl(3)).toBe("3 Bestellungen");
  });
});

describe("eine Bestellung eintragen", () => {
  const eingabe = { datum: "2026-11-23", was: " 20 × Barcodescanner ", betrag: "", waehrung: "USD" as const, notiz: "" };

  it("braucht nur Datum und Was — der Betrag darf fehlen", () => {
    expect(bestellungAusEingabe(eingabe)).toEqual({
      daten: { datum: "2026-11-23", was: "20 × Barcodescanner", betrag: null, waehrung: "USD", notiz: "" },
    });
  });

  it("liest den Betrag wie überall in SoCoS", () => {
    expect(bestellungAusEingabe({ ...eingabe, betrag: "1.249,90" })).toMatchObject({ daten: { betrag: "1249.90" } });
    expect(bestellungAusEingabe({ ...eingabe, betrag: "462.19" })).toMatchObject({ daten: { betrag: "462.19" } });
  });

  it("sagt, was fehlt", () => {
    expect(bestellungAusEingabe({ ...eingabe, was: "  " })).toEqual({ fehler: "Was wurde bestellt?" });
    expect(bestellungAusEingabe({ ...eingabe, datum: "" })).toEqual({ fehler: "Wann wurde bestellt?" });
    expect(bestellungAusEingabe({ ...eingabe, betrag: "viel" })).toEqual({
      fehler: "Der Betrag ist keine Zahl — etwa 249,90.",
    });
  });
});

describe("die Schnellzeile", () => {
  it("setzt die Menge vor den Text", () => {
    expect(bestellText("15", "Barcodescanner")).toBe("15 × Barcodescanner");
    expect(bestellText(" 15 ", " Barcodescanner ")).toBe("15 × Barcodescanner");
  });

  it("ohne Menge bleibt der Text, ohne Text gibt es nichts", () => {
    expect(bestellText("", "Barcodescanner")).toBe("Barcodescanner");
    expect(bestellText("15", "  ")).toBe("");
  });

  it("braucht nur Datum und Was", () => {
    expect(schnellBestellung({ menge: "15", was: "Barcodescanner", datum: "2026-11-23" })).toEqual({
      daten: { datum: "2026-11-23", was: "15 × Barcodescanner" },
    });
    expect(schnellBestellung({ menge: "", was: "Kabel", datum: "2026-11-23" })).toEqual({
      daten: { datum: "2026-11-23", was: "Kabel" },
    });
  });

  it("sagt, was fehlt oder nicht passt", () => {
    expect(schnellBestellung({ menge: "15", was: "", datum: "2026-11-23" })).toEqual({ fehler: "Was wurde bestellt?" });
    expect(schnellBestellung({ menge: "", was: "Kabel", datum: "" })).toEqual({ fehler: "Wann wurde bestellt?" });
    expect(schnellBestellung({ menge: "viele", was: "Kabel", datum: "2026-11-23" })).toEqual({
      fehler: "Die Menge ist eine ganze Zahl — etwa 15.",
    });
    expect(schnellBestellung({ menge: "", was: "x".repeat(301), datum: "2026-11-23" })).toEqual({
      fehler: "Höchstens 300 Zeichen.",
    });
  });

  it("eine hineingezogene Rechnung heißt, was der Zulieferer liefert", () => {
    expect(abgelegtWas(" Barcodescanner ")).toBe("Barcodescanner");
    expect(abgelegtWas("")).toBe("Bestellung");
  });

  it("findet die Datei, die über der Grenze liegt", () => {
    expect(zuGross([{ name: "rechnung.pdf", size: 400_000 }])).toBeNull();
    expect(zuGross([{ name: "a.pdf", size: 1 }, { name: "scan.pdf", size: HOECHSTENS_BYTES + 1 }])).toBe("scan.pdf");
  });
});

describe("die Nachfrage vor dem Entfernen einer Bestellung", () => {
  it("nennt die Dateien, die mitgehen", () => {
    expect(dateienGehenMit([])).toBe("");
    expect(dateienGehenMit(["rechnung.pdf"])).toBe("Ihre Datei „rechnung.pdf“ geht mit.");
    expect(dateienGehenMit(["a.pdf", "b.pdf", "c.pdf"])).toBe("Ihre Dateien „a.pdf“, „b.pdf“ und „c.pdf“ gehen mit.");
    expect(dateienGehenMit(["a", "b", "c", "d"])).toBe("Ihre 4 Dateien gehen mit.");
  });
});

describe("der mildere Weg statt Entfernen", () => {
  it("setzt den Vermerk über die Notiz", () => {
    expect(nichtMehrVermerk("Lieferzeit drei Wochen", "2026-11-23")).toBe(
      "Hier bestellen wir nicht mehr (Stand 23.11.2026).\n\nLieferzeit drei Wochen",
    );
    expect(nichtMehrVermerk("  ", "2026-11-23")).toBe("Hier bestellen wir nicht mehr (Stand 23.11.2026).");
  });
});
