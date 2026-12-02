/**
 * Der zugeklappte „Bezug". Was hier kaputtgeht, merkt man erst am Schreibtisch:
 * eine Reihe, die beim Tippen unter den Fingern zuklappt, oder eine, die sich
 * mit der Tastatur gar nicht öffnen lässt.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Klappreihe } from "./Klappreihe";

function zeichnen(stand: string | null = "Kick-off · 2 Personen") {
  render(
    <Klappreihe titel="Bezug" stand={stand}>
      <input aria-label="Person verknüpfen" />
    </Klappreihe>,
  );
  return {
    kopf: () => screen.getByRole("button", { name: /Bezug/ }),
    feld: () => screen.queryByRole("textbox", { name: "Person verknüpfen" }),
  };
}

// jsdom kennt kein PointerEvent; ohne es käme `pointerType` leer an, und die
// Reihe hielte jede Maus für einen Finger.
if (!("PointerEvent" in window)) {
  class Zeigerereignis extends MouseEvent {
    pointerType: string;
    constructor(art: string, init: PointerEventInit = {}) {
      super(art, init);
      this.pointerType = init.pointerType ?? "";
    }
  }
  Object.assign(window, { PointerEvent: Zeigerereignis });
}

/** Ein Gerät mit Maus — jsdom kennt `matchMedia` sonst gar nicht. */
function mitMaus(kann: boolean) {
  window.matchMedia = vi.fn().mockImplementation((frage: string) => ({
    matches: kann && frage === "(hover: hover)",
    media: frage,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  vi.useRealTimers();
  // @ts-expect-error — nach dem Test wieder wie jsdom: ohne matchMedia.
  delete window.matchMedia;
});

describe("Klappreihe", () => {
  it("ist zugeklappt und zeigt, was schon drin ist", () => {
    const { kopf, feld } = zeichnen();
    expect(kopf()).toHaveAttribute("aria-expanded", "false");
    expect(kopf()).toHaveTextContent("Kick-off · 2 Personen");
    expect(feld()).toBeNull();
  });

  it("zeigt zugeklappt nur den Titel, wenn nichts drin ist", () => {
    const { kopf } = zeichnen(null);
    expect(kopf()).toHaveTextContent(/^Bezug$/);
  });

  it("klappt per Klick auf und bleibt offen, bis man wieder klickt", () => {
    const { kopf, feld } = zeichnen();
    fireEvent.click(kopf());
    expect(kopf()).toHaveAttribute("aria-expanded", "true");
    expect(feld()).toBeInTheDocument();
    // Offen steht die Wahl selbst da, nicht noch einmal die Kurzform.
    expect(kopf()).not.toHaveTextContent("Kick-off");

    fireEvent.click(kopf());
    expect(kopf()).toHaveAttribute("aria-expanded", "false");
    expect(feld()).toBeNull();
  });

  it("lässt sich mit der Tastatur bedienen: ein echter Knopf, der aufklappt und den Inhalt nennt", () => {
    const { kopf, feld } = zeichnen();
    // Ein `<button type="button">` ohne tabIndex -1: Tab erreicht ihn, und
    // Enter wie Leertaste lösen beim Browser seinen Klick aus. jsdom spielt
    // diesen Schritt nicht nach — deshalb hier Fokus und Klick.
    expect(kopf().tagName).toBe("BUTTON");
    expect(kopf()).toHaveAttribute("type", "button");
    expect(kopf()).not.toHaveAttribute("tabindex", "-1");
    kopf().focus();
    expect(kopf()).toHaveFocus();

    fireEvent.click(kopf());
    expect(kopf()).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(kopf().getAttribute("aria-controls")!)).toContainElement(feld());

    fireEvent.click(kopf());
    expect(kopf()).toHaveAttribute("aria-expanded", "false");
    expect(kopf()).toHaveFocus();
  });

  it("klappt mit der Maus beim Überfahren auf und beim Verlassen wieder zu", () => {
    vi.useFakeTimers();
    mitMaus(true);
    const { kopf, feld } = zeichnen();
    const reihe = kopf().parentElement!;

    fireEvent.pointerEnter(reihe, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(200));
    expect(kopf()).toHaveAttribute("aria-expanded", "true");
    expect(feld()).toBeInTheDocument();

    fireEvent.pointerLeave(reihe, { pointerType: "mouse" });
    expect(kopf()).toHaveAttribute("aria-expanded", "false");
  });

  it("klappt nicht zu, solange darin getippt wird", () => {
    vi.useFakeTimers();
    mitMaus(true);
    const { kopf, feld } = zeichnen();
    const reihe = kopf().parentElement!;

    fireEvent.pointerEnter(reihe, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(200));
    fireEvent.change(feld()!, { target: { value: "Ber" } });
    fireEvent.pointerLeave(reihe, { pointerType: "mouse" });
    expect(kopf()).toHaveAttribute("aria-expanded", "true");
  });

  it("hält eine überfahrene Reihe auf Klick offen, statt sie zu schließen", () => {
    vi.useFakeTimers();
    mitMaus(true);
    const { kopf } = zeichnen();
    const reihe = kopf().parentElement!;

    fireEvent.pointerEnter(reihe, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(200));
    fireEvent.click(kopf());
    fireEvent.pointerLeave(reihe, { pointerType: "mouse" });
    expect(kopf()).toHaveAttribute("aria-expanded", "true");
  });

  it("klappt am Handy beim Antippen nicht über das nachgemachte Überfahren auf", () => {
    vi.useFakeTimers();
    mitMaus(false);
    const { kopf } = zeichnen();
    fireEvent.pointerEnter(kopf().parentElement!, { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(200));
    expect(kopf()).toHaveAttribute("aria-expanded", "false");
  });
});
