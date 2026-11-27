/**
 * Die zwei Balken der Kosten einer Phase. Gerechnet wird am Server
 * (`socos/services/kosten.py`); hier steht nur, wie voll ein Balken ist.
 */

import type { Phasenkosten } from "./daten";

/** Wie viel Prozent des Rahmens ein Betrag füllt — höchstens 100, ohne Rahmen null. */
export function anteil(betrag: string, rahmen: string | null): number | null {
  if (rahmen === null || Number(rahmen) <= 0) return null;
  return Math.min(100, Math.round((100 * Number(betrag)) / Number(rahmen)));
}

/** Was vom Rahmen noch frei ist — für anrechenbare Rechnungen. Nie unter null. */
export function offen(kosten: Phasenkosten): number | null {
  if (kosten.rahmen === null || kosten.im_rahmen === null) return null;
  return Math.max(0, Number(kosten.rahmen) - Number(kosten.im_rahmen));
}

/** Was anrechenbar wäre, aber über den Rahmen hinausgeht und deshalb nichts mehr bringt. */
export function ueberRahmen(kosten: Phasenkosten): number {
  if (kosten.im_rahmen === null) return 0;
  return Math.max(0, Number(kosten.anrechenbar) - Number(kosten.im_rahmen));
}
