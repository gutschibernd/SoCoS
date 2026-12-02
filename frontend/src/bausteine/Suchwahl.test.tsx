/**
 * Die Suchwahl trägt Personen am Meeting und Meetings wie Personen an
 * Aufgaben ein. Was hier kaputtgeht, trägt still das Falsche ein — Enter
 * nimmt ja ohne Nachfrage den ersten Treffer.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Suchwahl } from "./Suchwahl";

type Eintrag = { id: number; name: string; haus: string };

const LEUTE: Eintrag[] = [
  { id: 1, name: "Lieberwirth", haus: "Klinikum Süd" },
  { id: 2, name: "Berger", haus: "Förderstelle Nord" },
  { id: 3, name: "Anna Bergmann", haus: "" },
  { id: 4, name: "Zeller", haus: "" },
];

function zeichnen(nehmen = vi.fn(), eintraege = LEUTE) {
  render(
    <form onSubmit={(e) => e.preventDefault()} onKeyDown={(e) => e.key === "Escape" && fehlt()}>
      <Suchwahl
        eintraege={eintraege}
        schluessel={(e) => ({ name: e.name, nebenbei: e.haus })}
        zeile={(e) => ({ titel: e.name, zusatz: e.haus })}
        nehmen={nehmen}
        beschriftung="Person verknüpfen"
        platzhalter="Person …"
        alleDa="Alle sind schon da."
        nichts="Niemand passt zu"
      />
    </form>,
  );
  return { nehmen, feld: () => screen.getByRole("textbox", { name: "Person verknüpfen" }) };
}

// Escape soll nicht zum Formular darum durchgehen, solange gesucht wird.
const fehlt = vi.fn();

describe("Suchwahl", () => {
  it("zeigt nichts, solange nichts getippt ist", () => {
    zeichnen();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("zeigt beim Tippen höchstens drei Treffer, gereiht — Namensanfang zuerst", () => {
    const feld = zeichnen().feld();
    fireEvent.change(feld, { target: { value: "be" } });
    const knoepfe = screen.getAllByRole("button");
    expect(knoepfe.map((k) => k.textContent)).toEqual([
      "Berger· Förderstelle Nord",
      "Anna Bergmann",
      "Lieberwirth· Klinikum Süd",
    ]);
    expect(knoepfe[0]).toHaveClass("treffer-erster");
  });

  it("nimmt mit Enter den ersten Treffer und leert das Feld", () => {
    const { nehmen } = zeichnen();
    const feld = screen.getByRole("textbox");
    fireEvent.change(feld, { target: { value: "berg" } });
    fireEvent.keyDown(feld, { key: "Enter" });
    expect(nehmen).toHaveBeenCalledTimes(1);
    expect(nehmen).toHaveBeenCalledWith(LEUTE[1]);
    expect(feld).toHaveValue("");
  });

  it("nimmt per Klick auch einen anderen", () => {
    const { nehmen } = zeichnen();
    const feld = screen.getByRole("textbox");
    fireEvent.change(feld, { target: { value: "berg" } });
    fireEvent.click(screen.getByRole("button", { name: /Anna Bergmann/ }));
    expect(nehmen).toHaveBeenCalledWith(LEUTE[2]);
  });

  it("sagt, wenn nichts passt, und nimmt dann mit Enter nichts", () => {
    const { nehmen } = zeichnen();
    const feld = screen.getByRole("textbox");
    fireEvent.change(feld, { target: { value: "xyz" } });
    expect(screen.getByText("Niemand passt zu „xyz“.")).toBeInTheDocument();
    fireEvent.keyDown(feld, { key: "Enter" });
    expect(nehmen).not.toHaveBeenCalled();
  });

  it("leert sich mit Escape, ohne das Formular darum zu erreichen", () => {
    const feld = zeichnen().feld();
    fireEvent.change(feld, { target: { value: "berg" } });
    fireEvent.keyDown(feld, { key: "Escape" });
    expect(feld).toHaveValue("");
    expect(fehlt).not.toHaveBeenCalled();
  });

  it("sagt, wenn nichts mehr zur Wahl steht", () => {
    zeichnen(vi.fn(), []);
    expect(screen.getByText("Alle sind schon da.")).toBeInTheDocument();
  });
});
