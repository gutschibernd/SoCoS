/**
 * Was die Stückliste zum Zeichnen braucht. Bedarf, Unterwegs und Fehlt
 * rechnet der Server (`socos/services/stueckliste.py`); hier wird nur
 * gefiltert und gruppiert.
 */

import type { Bauteil, Bauteilart, Bauteilbestellung, Bestandteil, Preisstaffel } from "./daten";

export const ARTEN: { wert: Bauteilart; text: string }[] = [
  { wert: "kauf", text: "Kaufteil" },
  { wert: "druck", text: "Druckteil" },
  { wert: "norm", text: "Normteil" },
  { wert: "platine", text: "Platine" },
  { wert: "kabel", text: "Kabel" },
];

export const artText = (art: Bauteilart) => ARTEN.find((a) => a.wert === art)?.text ?? art;

/** Welche Teile die Liste zeigt: alle, nur die verfolgten, nur was fehlt, nur was noch keinen Preis hat. */
export type Teilfilter = "alle" | "verfolgt" | "fehlt" | "ohnepreis";

/** Gehört ins Gerät: im CAD oder von Hand dazugelegt — wie `zaehlt` im Server. */
export const imGeraet = (teil: Bauteil) => teil.im_cad || !teil.schluessel;

export function passt(teil: Bauteil, filter: Teilfilter, suche: string): boolean {
  if (filter === "verfolgt" && !teil.verfolgt) return false;
  if (filter === "fehlt" && !(teil.fehlt && teil.fehlt > 0)) return false;
  if (filter === "ohnepreis" && !(teil.preis_je_geraet === null && imGeraet(teil))) return false;
  const s = suche.trim().toLowerCase();
  if (!s) return true;
  // Auch in den Bestandteilen: Wer „Haube" sucht, soll die Druckteile finden.
  return [teil.name, teil.baugruppe, teil.produkt?.name ?? "", teil.notiz, ...teil.bestandteile.map((b) => b.name)].some(
    (t) => t.toLowerCase().includes(s),
  );
}

/** Die Bestandteile einer Sammelzeile nach Baugruppe, in der Reihenfolge des Servers. */
export function bestandteileNachBaugruppe(liste: Bestandteil[]): { baugruppe: string; teile: Bestandteil[] }[] {
  const gruppen = new Map<string, Bestandteil[]>();
  for (const b of liste) gruppen.set(b.baugruppe || "Sonstiges", [...(gruppen.get(b.baugruppe || "Sonstiges") ?? []), b]);
  return [...gruppen].map(([baugruppe, teile]) => ({ baugruppe, teile }));
}

/**
 * Die Abschnitte des Kostenbalkens: die teuersten einzeln, der Rest als
 * „übrige" — sonst wird der Balken bei 25 Teilen zu Strichen, die niemand
 * mehr zuordnen kann. Breite in Prozent der Summe.
 */
export function balkenAbschnitte(
  posten: { bauteil: number; name: string; betrag: string }[],
  hoechstens = 5,
): { bauteil: number | null; name: string; betrag: number; breite: number }[] {
  const summe = posten.reduce((s, p) => s + Number(p.betrag), 0);
  if (summe <= 0) return [];
  // Bliebe für „weitere" ein einziges Teil, steht es mit Namen da.
  if (posten.length === hoechstens + 1) hoechstens += 1;
  const einzeln = posten.slice(0, hoechstens).map((p) => ({ bauteil: p.bauteil, name: p.name, betrag: Number(p.betrag) }));
  const rest = posten.slice(hoechstens);
  const alle = rest.length
    ? [...einzeln, { bauteil: null, name: `${rest.length} weitere`, betrag: rest.reduce((s, p) => s + Number(p.betrag), 0) }]
    : einzeln;
  return alle.map((a) => ({ ...a, breite: (a.betrag / summe) * 100 }));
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

/**
 * Welche Staffel beim Bedarf gilt: die höchste, deren „ab" erreicht ist;
 * null heißt Grundpreis. Dieselbe Regel wie `preis_fuer` im Server — hier nur,
 * um die geltende Zeile hervorzuheben, gerechnet wird dort.
 */
export function geltendeStaffel(staffeln: Preisstaffel[], bedarf: number): number | null {
  const erreicht = staffeln.filter((s) => s.ab <= bedarf);
  return erreicht.length ? Math.max(...erreicht.map((s) => s.ab)) : null;
}
