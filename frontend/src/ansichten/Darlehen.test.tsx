import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Darlehen, type Darlehensstand } from "./Darlehen";

function stand(darf = true): Darlehensstand {
  return {
    darf_schreiben: darf,
    darlehen: [
      {
        schluessel: "bernd",
        name: "Bernd",
        offen: [{ id: 1, datum: "2026-11-02", text: "Domain", betrag: "12.50" }],
        uebertrag: "70.00",
        guthaben: "82.50",
        archiv: [
          {
            id: 9,
            datum: "2026-11-01",
            betrag: "50.00",
            vorher: "120.00",
            rest: "70.00",
            posten: [{ id: 2, datum: "2026-10-01", text: "Messe", betrag: "120.00" }],
          },
        ],
      },
      { schluessel: "florian", name: "Florian", offen: [], uebertrag: "0.00", guthaben: "0.00", archiv: [] },
    ],
  };
}

describe("Darlehen", () => {
  it("zeigt Guthaben, Übertrag und eine Leerstelle", () => {
    render(<Darlehen stand={stand()} schreiben={vi.fn()} />);
    const bernd = within(screen.getByRole("region", { name: "Gesellschafterdarlehen Bernd" }));
    expect(bernd.getByText("82,50 €")).toBeInTheDocument();
    expect(bernd.getByText("Übertrag nach der letzten Rücküberweisung")).toBeInTheDocument();
    const florian = within(screen.getByRole("region", { name: "Gesellschafterdarlehen Florian" }));
    expect(florian.getByText("Nichts offen")).toBeInTheDocument();
    // Kein Guthaben, also nichts zurückzuüberweisen.
    expect(florian.queryByRole("button", { name: /Rücküberwiesen/ })).toBeNull();
  });

  it("trägt eine Auslage mit Komma-Betrag als Zeichenkette ein", async () => {
    const schreiben = vi.fn(async () => {});
    render(<Darlehen stand={stand()} schreiben={schreiben} />);
    fireEvent.change(screen.getByLabelText("Neue Auslage von Florian"), { target: { value: "Bahn" } });
    fireEvent.change(screen.getByLabelText("Betrag der neuen Auslage von Florian"), { target: { value: "19,90" } });
    fireEvent.click(screen.getByRole("button", { name: "Auslage für Florian eintragen" }));
    await waitFor(() =>
      expect(schreiben).toHaveBeenCalledWith(
        expect.objectContaining({ aktion: "anlegen", gesellschafter: "florian", text: "Bahn", betrag: "19.90" }),
      ),
    );
  });

  it("zieht bei der Rücküberweisung höchstens das Guthaben ab", async () => {
    const schreiben = vi.fn(async () => {});
    render(<Darlehen stand={stand()} schreiben={schreiben} />);
    fireEvent.click(screen.getByRole("button", { name: "Rücküberwiesen …" }));
    const feld = screen.getByRole("textbox", { name: /Zurücküberwiesen an Bernd/ });
    // Vorbelegt mit dem ganzen Guthaben.
    expect(feld).toHaveValue("82,50");
    fireEvent.change(feld, { target: { value: "90" } });
    expect(screen.getByRole("button", { name: "Abziehen" })).toBeDisabled();
    fireEvent.change(feld, { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Abziehen" }));
    await waitFor(() =>
      expect(schreiben).toHaveBeenCalledWith({ aktion: "zurueckzahlen", gesellschafter: "bernd", betrag: "50.00" }),
    );
  });

  it("ohne Schreibrecht keine Felder und keine Knöpfe", () => {
    render(<Darlehen stand={stand(false)} schreiben={vi.fn()} />);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Zurücknehmen" })).toBeNull();
    expect(screen.getByText("Domain")).toBeInTheDocument();
  });
});
