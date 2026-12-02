import { describe, expect, it } from "vitest";

import {
  archiv,
  bezugKurz,
  datumIn,
  fristText,
  gehoertZu,
  ideen,
  kurzdatum,
  leute,
  mitKontakt,
  ohneKontakt,
  passtAufgabe,
  sortiere,
  tafel,
  tageBis,
  umschalten,
  verknuepfte,
  vorbelegung,
} from "./aufgaben";
import type { Aufgabe, Kontaktverweis, Teammitglied } from "./daten";

function aufgabe(teil: Partial<Aufgabe> & { id: number }): Aufgabe {
  return {
    text: `Aufgabe ${teil.id}`,
    personen: [],
    prioritaet: "mittel",
    erledigt: false,
    frist: null,
    ist_idee: false,
    erstellt_am: "2026-09-01T08:00:00Z",
    geaendert_am: "2026-09-01T08:00:00Z",
    meeting: null,
    kontakte: [],
    meeting_zeile: null,
    kontakte_zeilen: [],
    ...teil,
  };
}

function mitglied(teil: Partial<Teammitglied> & { id: number; name: string }): Teammitglied {
  return {
    initialen: teil.name.slice(0, 2).toUpperCase(),
    // Kein Farbwert im Quelltext — auch nicht im Test. Die Farbe wird hier
    // ohnehin nur durchgereicht.
    farbe: "",
    funktion: "",
    email: `${teil.id}@example.invalid`,
    is_active: true,
    rolle: "bearbeiter",
    ...teil,
  };
}

describe("Sortierung", () => {
  it("stellt Hohes vor Mittleres vor Geringes", () => {
    const liste = [
      aufgabe({ id: 1, prioritaet: "gering" }),
      aufgabe({ id: 2, prioritaet: "hoch" }),
      aufgabe({ id: 3, prioritaet: "mittel" }),
    ];
    expect(sortiere(liste).map((a) => a.id)).toEqual([2, 3, 1]);
  });

  it("stellt bei gleicher Priorität das Neueste nach oben", () => {
    const liste = [
      aufgabe({ id: 1, erstellt_am: "2026-09-01T08:00:00Z" }),
      aufgabe({ id: 2, erstellt_am: "2026-09-03T08:00:00Z" }),
      aufgabe({ id: 3, erstellt_am: "2026-09-02T08:00:00Z" }),
    ];
    expect(sortiere(liste).map((a) => a.id)).toEqual([2, 3, 1]);
  });

  it("stellt bei gleicher Priorität die frühere Frist nach oben, ohne Frist nach hinten", () => {
    const liste = [
      aufgabe({ id: 1, erstellt_am: "2026-09-09T08:00:00Z" }),
      aufgabe({ id: 2, frist: "2026-11-19" }),
      aufgabe({ id: 3, frist: "2026-10-12" }),
      aufgabe({ id: 4, prioritaet: "hoch" }),
    ];
    // Die Frist schlägt die Priorität nicht: 4 ist hoch und steht oben.
    expect(sortiere(liste).map((a) => a.id)).toEqual([4, 3, 2, 1]);
  });

  it("sortiert nicht in der übergebenen Liste", () => {
    const liste = [aufgabe({ id: 1, prioritaet: "gering" }), aufgabe({ id: 2, prioritaet: "hoch" })];
    sortiere(liste);
    expect(liste.map((a) => a.id)).toEqual([1, 2]);
  });
});

describe("Filter", () => {
  it("zeigt eine Aufgabe mit zwei Personen bei beiden", () => {
    const gemeinsam = aufgabe({ id: 1, personen: [2, 3] });
    expect(gehoertZu(gemeinsam, 2, 1)).toBe(true);
    expect(gehoertZu(gemeinsam, 3, 1)).toBe(true);
    expect(gehoertZu(gemeinsam, "ich", 3)).toBe(true);
    expect(gehoertZu(gemeinsam, "ich", 1)).toBe(false);
    expect(gehoertZu(gemeinsam, "allgemein", 1)).toBe(false);
  });

  it("nimmt „Allgemein“ als: niemandem zugeordnet", () => {
    expect(gehoertZu(aufgabe({ id: 1 }), "allgemein", 1)).toBe(true);
    expect(gehoertZu(aufgabe({ id: 1 }), "ich", 1)).toBe(false);
    expect(gehoertZu(aufgabe({ id: 1 }), "alle", 1)).toBe(true);
  });
});

describe("Tafel", () => {
  const heute = new Date(2026, 8, 28, 10, 0);

  it("gruppiert nach Fälligkeit und lässt leere Gruppen weg", () => {
    const liste = [
      aufgabe({ id: 1, frist: "2026-09-26" }),
      aufgabe({ id: 2, frist: "2026-09-28" }),
      aufgabe({ id: 3, frist: "2026-10-05" }),
      aufgabe({ id: 4, frist: "2026-10-06" }),
      aufgabe({ id: 5 }),
    ];
    const gruppen = tafel(liste, "alle", 1, heute);
    expect(gruppen.map((g) => [g.art, g.aufgaben.map((a) => a.id)])).toEqual([
      ["drueber", [1]],
      ["heute", [2]],
      ["bald", [3]],
      ["spaeter", [4]],
      ["ohne", [5]],
    ]);
    expect(tafel([aufgabe({ id: 1 })], "alle", 1, heute).map((g) => g.art)).toEqual(["ohne"]);
  });

  it("lässt Erledigtes und Ideen weg", () => {
    /* Tafel, Ideen und Archiv kommen aus **einer** Antwort. Fehlte der
       Filter an einer Stelle, sähe eine Idee auf der Tafel aus wie jede
       andere Zeile — und niemand fände den Grund. */
    const liste = [
      aufgabe({ id: 1 }),
      aufgabe({ id: 2, ist_idee: true }),
      aufgabe({ id: 3, erledigt: true }),
    ];
    expect(tafel(liste, "alle", 1, heute).flatMap((g) => g.aufgaben).map((a) => a.id)).toEqual([1]);
    expect(ideen(liste).map((a) => a.id)).toEqual([2]);
  });

  it("filtert nach Person", () => {
    const liste = [aufgabe({ id: 1, personen: [1] }), aufgabe({ id: 2, personen: [2] })];
    expect(tafel(liste, 2, 1, heute).flatMap((g) => g.aufgaben).map((a) => a.id)).toEqual([2]);
    expect(tafel(liste, "ich", 1, heute).flatMap((g) => g.aufgaben).map((a) => a.id)).toEqual([1]);
  });
});

describe("Ideenliste", () => {
  it("sortiert wie die Tafel: Hohes zuerst, Abgehaktes nicht dabei", () => {
    const liste = [
      aufgabe({ id: 1, ist_idee: true, prioritaet: "gering" }),
      aufgabe({ id: 2, ist_idee: true, prioritaet: "hoch" }),
      aufgabe({ id: 3, ist_idee: true, erledigt: true }),
    ];
    expect(ideen(liste).map((a) => a.id)).toEqual([2, 1]);
  });
});

describe("Archiv", () => {
  it("nimmt nur Abgehaktes, zuletzt Angefasstes oben, nach Monaten geteilt", () => {
    const liste = [
      aufgabe({ id: 1, erledigt: true, geaendert_am: "2026-08-30T08:00:00Z" }),
      aufgabe({ id: 2, erledigt: true, geaendert_am: "2026-09-05T08:00:00Z" }),
      aufgabe({ id: 3, erledigt: true, geaendert_am: "2026-09-12T08:00:00Z" }),
      aufgabe({ id: 4 }),
    ];
    const monate = archiv(liste, "alle", 1);
    expect(monate.map((m) => [m.monat, m.aufgaben.map((a) => a.id)])).toEqual([
      ["2026-09", [3, 2]],
      ["2026-08", [1]],
    ]);
  });

  it("gilt mit demselben Filter wie die Tafel", () => {
    const liste = [
      aufgabe({ id: 1, erledigt: true, personen: [1] }),
      aufgabe({ id: 2, erledigt: true, personen: [2] }),
    ];
    expect(archiv(liste, "ich", 1).flatMap((m) => m.aufgaben).map((a) => a.id)).toEqual([1]);
  });
});

describe("Leute", () => {
  const team = [
    mitglied({ id: 1, name: "Anna Beispiel" }),
    mitglied({ id: 2, name: "Bernd Beispiel" }),
    mitglied({ id: 3, name: "Florian Beispiel" }),
  ];

  it("stellt mich vorn, die anderen nach Namen", () => {
    expect(leute([], team, 3).map((m) => m.id)).toEqual([3, 1, 2]);
  });

  it("lässt stillgelegte Konten weg — außer sie haben noch Offenes", () => {
    const mit = [...team, mitglied({ id: 4, name: "Zita Ehemalig", is_active: false })];
    expect(leute([], mit, 2)).toHaveLength(3);
    expect(leute([aufgabe({ id: 9, personen: [2, 4] })], mit, 2).map((m) => m.id)).toContain(4);
  });
});

describe("Frist", () => {
  const heute = new Date(2026, 8, 22, 15, 30);

  it("zählt Kalendertage, nicht Stunden", () => {
    expect(tageBis("2026-09-22", heute)).toBe(0);
    expect(tageBis("2026-09-23", heute)).toBe(1);
    expect(tageBis("2026-10-12", heute)).toBe(20);
    expect(tageBis("2026-09-20", heute)).toBe(-2);
  });

  // Am 25. Oktober hat der Tag 25 Stunden. Über die Umstellung hinweg darf
  // kein Tag verloren gehen.
  it("verliert über die Zeitumstellung keinen Tag", () => {
    expect(tageBis("2026-10-27", new Date(2026, 9, 24, 23, 0))).toBe(3);
  });

  it("rechnet die Schnellfristen in Ortszeit, über Monatsenden hinweg", () => {
    expect(datumIn(1, heute)).toBe("2026-09-23");
    expect(datumIn(14, new Date(2026, 8, 28, 23, 30))).toBe("2026-10-12");
  });

  it("schreibt das Datum immer dazu", () => {
    expect(fristText("2026-10-12", heute)).toEqual({ text: "12.10. · in 20 Tagen", drueber: false, bald: false });
    expect(fristText("2026-09-23", heute).text).toBe("23.09. · morgen");
    expect(fristText("2026-09-22", heute)).toMatchObject({ text: "22.09. · heute", bald: true });
    expect(fristText("2026-09-19", heute)).toMatchObject({ text: "19.09. · 3 Tage drüber", drueber: true });
  });
});

describe("Suche auf der Tafel", () => {
  const liste = [
    aufgabe({ id: 1, text: "Angebot schicken" }),
    aufgabe({
      id: 2,
      text: "Unterlagen nachreichen",
      meeting: 7,
      meeting_zeile: { id: 7, titel: "Abstimmung Förderstelle", datum: "2026-10-14" },
    }),
    aufgabe({
      id: 3,
      text: "Rückruf",
      kontakte: [4],
      kontakte_zeilen: [{ id: 4, name: "Anna Berger", organisation: "Klinikum Süd" }],
    }),
  ];
  const gefunden = (suche: string) => liste.filter((a) => passtAufgabe(a, suche)).map((a) => a.id);

  it("lässt ohne Eingabe alles stehen", () => {
    expect(gefunden("  ")).toEqual([1, 2, 3]);
  });

  it("findet über den Text", () => {
    expect(gefunden("angebot")).toEqual([1]);
  });

  /* Wer „Förderstelle" sucht, will auch das, was im Meeting dort entstand —
     auch wenn das Wort in der Aufgabe selbst nicht vorkommt. */
  it("findet über den Titel des verknüpften Meetings", () => {
    expect(gefunden("förderstelle")).toEqual([2]);
  });

  it("findet über Name und Haus der verknüpften Person", () => {
    expect(gefunden("berger")).toEqual([3]);
    expect(gefunden("klinikum")).toEqual([3]);
  });

  it("verlangt bei mehreren Wörtern jedes", () => {
    expect(gefunden("rückruf berger")).toEqual([3]);
    expect(gefunden("angebot berger")).toEqual([]);
  });
});

describe("verknüpfte Aufgaben", () => {
  it("stellt das Offene nach Priorität voran und setzt das Erledigte ab, zuletzt Abgehaktes zuerst", () => {
    const { offen, erledigt } = verknuepfte([
      aufgabe({ id: 1, erledigt: true, geaendert_am: "2026-10-01T08:00:00Z" }),
      aufgabe({ id: 2 }),
      aufgabe({ id: 3, prioritaet: "hoch" }),
      aufgabe({ id: 4, erledigt: true, geaendert_am: "2026-10-05T08:00:00Z" }),
    ]);
    expect(offen.map((a) => a.id)).toEqual([3, 2]);
    expect(erledigt.map((a) => a.id)).toEqual([4, 1]);
  });
});

describe("kurzdatum", () => {
  const heute = new Date(2026, 9, 20);
  it("lässt im laufenden Jahr das Jahr weg", () => {
    expect(kurzdatum("2026-10-14", heute)).toBe("14.10.");
  });
  it("nennt es in jedem anderen", () => {
    expect(kurzdatum("2025-10-14", heute)).toBe("14.10.2025");
  });
});

describe("Bezugspersonen", () => {
  const berger: Kontaktverweis = { id: 1, name: "Berger", organisation: "Klinikum Süd" };
  const zeller: Kontaktverweis = { id: 2, name: "Zeller", organisation: "" };

  it("verliert bei zwei schnellen Wahlen die erste nicht", () => {
    // Beide Schritte gehen vom selben alten Stand aus abgeschickt los —
    // angewandt werden sie nacheinander, jeder auf das Ergebnis des vorigen.
    const schritte = [(l: Kontaktverweis[]) => mitKontakt(l, berger), (l: Kontaktverweis[]) => mitKontakt(l, zeller)];
    expect(schritte.reduce((l, s) => s(l), [] as Kontaktverweis[])).toEqual([berger, zeller]);
  });
  it("nimmt dieselbe Person nicht doppelt", () => {
    expect(mitKontakt([berger], berger)).toEqual([berger]);
  });
  it("holt beim zweiten Entfernen die erste nicht zurück", () => {
    const schritte = [(l: Kontaktverweis[]) => ohneKontakt(l, 1), (l: Kontaktverweis[]) => ohneKontakt(l, 2)];
    expect(schritte.reduce((l, s) => s(l), [berger, zeller])).toEqual([]);
  });
});

describe("Bezug in einer Zeile", () => {
  const kickoff = { id: 7, titel: "Kick-off", datum: "2026-12-01" };
  const berger: Kontaktverweis = { id: 1, name: "Berger", organisation: "Klinikum Süd" };
  const zeller: Kontaktverweis = { id: 2, name: "Zeller", organisation: "" };

  it("sagt nichts, wenn nichts dranhängt", () => {
    expect(bezugKurz(null, [])).toBeNull();
  });
  it("nennt das Meeting und eine Person beim Namen", () => {
    expect(bezugKurz(kickoff, [])).toBe("Kick-off");
    expect(bezugKurz(null, [berger])).toBe("Berger");
    expect(bezugKurz(kickoff, [berger])).toBe("Kick-off · Berger");
  });
  it("zählt mehrere Personen, statt Namen abzuschneiden", () => {
    expect(bezugKurz(kickoff, [berger, zeller])).toBe("Kick-off · 2 Personen");
    expect(bezugKurz(null, [berger, zeller])).toBe("2 Personen");
  });
});

describe("Vorbelegung aus Meeting und Kachel", () => {
  it("nimmt jeden aktiven Admin", () => {
    const team = [
      mitglied({ id: 1, name: "Eins", rolle: "admin" }),
      mitglied({ id: 2, name: "Zwei", rolle: "admin" }),
      mitglied({ id: 3, name: "Drei" }),
    ];
    expect(vorbelegung(team)).toEqual([1, 2]);
  });
  it("lässt stillgelegte Admins, Bearbeiter und Leser weg", () => {
    const team = [
      mitglied({ id: 1, name: "Eins", rolle: "admin", is_active: false }),
      mitglied({ id: 2, name: "Zwei", rolle: "bearbeiter" }),
      mitglied({ id: 3, name: "Drei", rolle: "leser" }),
      mitglied({ id: 4, name: "Vier", rolle: null }),
    ];
    expect(vorbelegung(team)).toEqual([]);
  });
  it("gibt ohne Team nichts vor — das heißt „Allgemein“", () => {
    expect(vorbelegung([])).toEqual([]);
  });
});

describe("Personen umschalten", () => {
  it("schaltet an und wieder ab", () => {
    expect(umschalten([1], 2)).toEqual([1, 2]);
    expect(umschalten([1, 2], 1)).toEqual([2]);
  });
  it("verliert bei zwei schnellen Tipps den ersten nicht", () => {
    // Beide Tipps gehen vom selben alten Stand aus los — angewandt werden
    // sie nacheinander, jeder auf das Ergebnis des vorigen.
    const schritte = [(l: number[]) => umschalten(l, 2), (l: number[]) => umschalten(l, 3)];
    expect(schritte.reduce((l, s) => s(l), [1])).toEqual([1, 2, 3]);
  });
});
