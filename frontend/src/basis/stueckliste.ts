/**
 * Was die Stückliste zum Zeichnen braucht. Bedarf, Unterwegs und Fehlt
 * rechnet der Server (`socos/services/stueckliste.py`); hier wird nur
 * gefiltert und gruppiert.
 */

import type { Bauteil, Bauteilart, Bauteilbestellung } from "./daten";

export const ARTEN: { wert: Bauteilart; text: string }[] = [
  { wert: "kauf", text: "Kaufteil" },
  { wert: "druck", text: "Druckteil" },
  { wert: "norm", text: "Normteil" },
  { wert: "platine", text: "Platine" },
  { wert: "kabel", text: "Kabel" },
];

export const artText = (art: Bauteilart) => ARTEN.find((a) => a.wert === art)?.text ?? art;

/** Welche Teile die Liste zeigt: alle, nur die verfolgten, nur was fehlt. */
export type Teilfilter = "alle" | "verfolgt" | "fehlt";

export function passt(teil: Bauteil, filter: Teilfilter, suche: string): boolean {
  if (filter === "verfolgt" && !teil.verfolgt) return false;
  if (filter === "fehlt" && !(teil.fehlt && teil.fehlt > 0)) return false;
  const s = suche.trim().toLowerCase();
  if (!s) return true;
  return [teil.name, teil.baugruppe, teil.hersteller, teil.notiz].some((t) => t.toLowerCase().includes(s));
}

/**
 * Nach Baugruppe, in der Reihenfolge, in der der Server sie liefert (nach
 * Name sortiert). Teile ohne Baugruppe stehen am Ende unter „Sonstiges".
 */
export function nachBaugruppe(teile: Bauteil[]): { baugruppe: string; teile: Bauteil[] }[] {
  const gruppen = new Map<string, Bauteil[]>();
  for (const t of teile) {
    const name = t.baugruppe || "Sonstiges";
    gruppen.set(name, [...(gruppen.get(name) ?? []), t]);
  }
  const liste = [...gruppen].map(([baugruppe, teile]) => ({ baugruppe, teile }));
  return [...liste.filter((g) => g.baugruppe !== "Sonstiges"), ...liste.filter((g) => g.baugruppe === "Sonstiges")];
}

/** Wie viele verfolgte Teile noch fehlen. */
export const fehlendeTeile = (teile: Bauteil[]) => teile.filter((t) => t.fehlt !== null && t.fehlt > 0).length;

/** Der Verlauf nach Monaten, neueste zuerst — „November 2026". */
export function nachMonat(verlauf: Bauteilbestellung[]): { monat: string; bestellungen: Bauteilbestellung[] }[] {
  const monate = new Map<string, Bauteilbestellung[]>();
  for (const b of verlauf) {
    const schluessel = b.bestellt_am.slice(0, 7);
    monate.set(schluessel, [...(monate.get(schluessel) ?? []), b]);
  }
  return [...monate].map(([schluessel, bestellungen]) => ({
    monat: new Date(`${schluessel}-01T12:00:00`).toLocaleDateString("de-AT", { month: "long", year: "numeric" }),
    bestellungen,
  }));
}

/** Eine ganze Zahl ab null aus einer Eingabe, sonst null. */
export function anzahlAusEingabe(text: string): number | null {
  const roh = text.trim();
  if (!/^\d+$/.test(roh)) return null;
  return Number(roh);
}

/** „2026-11-20" → „20.11.2026". */
export function tagText(iso: string): string {
  const [j, m, t] = iso.split("-");
  return `${t}.${m}.${j}`;
}
