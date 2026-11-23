/**
 * Die Zulieferer unter Bestellungen: woher welches Prototyp-Bauteil kommt.
 *
 * Reine Helfer — Ordnen, Suchen, Verweise. Die Seite steht in
 * `ansichten/Zulieferer.tsx`.
 */

import type { Waehrung, Zulieferer, Zuliefererkategorie } from "./daten";
import { betragAusEingabe } from "./module";

/**
 * Die Kategorien in der Reihenfolge, in der die Übersicht sie zeigt. Dieselben
 * Schlüssel und Namen wie `Zuliefererkategorie` in socos/models.py; die
 * Reihenfolge steht nur hier, weil nur die Übersicht sie braucht.
 */
export const KATEGORIEN: { wert: Zuliefererkategorie; titel: string }[] = [
  { wert: "elektronik", titel: "Elektronik" },
  { wert: "mechanik", titel: "Mechanik" },
  { wert: "fertigung", titel: "Fertigung" },
  { wert: "verpackung", titel: "Verpackung" },
  { wert: "sonstiges", titel: "Sonstiges" },
];

export const WAEHRUNGEN: Waehrung[] = ["EUR", "USD", "CNY"];

/** „Elektronik" zu `elektronik` — ein unbekannter Schlüssel steht unter „Sonstiges". */
export function kategorieTitel(wert: string): string {
  return (KATEGORIEN.find((k) => k.wert === wert) ?? KATEGORIEN[KATEGORIEN.length - 1]).titel;
}

/**
 * Je Kategorie ein Abschnitt, in fester Reihenfolge, darin nach Name. Leere
 * Kategorien fallen weg: Eine Überschrift „Verpackung" mit nichts darunter
 * sähe nach einem Fehler aus.
 *
 * Ein Schlüssel, den das Frontend nicht kennt (eine Kategorie, die am Server
 * schon dazugekommen ist), landet unter „Sonstiges" — verschwinden darf ein
 * Zulieferer aus der Übersicht nicht.
 */
export function nachKategorie<T extends Pick<Zulieferer, "kategorie" | "name">>(
  liste: T[],
): { kategorie: (typeof KATEGORIEN)[number]; zulieferer: T[] }[] {
  const bekannt = new Set<string>(KATEGORIEN.map((k) => k.wert));
  const schluessel = (z: T) => (bekannt.has(z.kategorie) ? z.kategorie : "sonstiges");
  return KATEGORIEN.map((kategorie) => ({
    kategorie,
    zulieferer: liste
      .filter((z) => schluessel(z) === kategorie.wert)
      .sort((a, b) => a.name.localeCompare(b.name, "de")),
  })).filter((g) => g.zulieferer.length > 0);
}

/** Die Felder, in denen die Suche nachsieht — „woher haben wir die Barcodescanner?" steht meist in `liefert`. */
const SUCHFELDER = ["name", "liefert", "bezogen_ueber", "ansprechperson", "notiz"] as const;

/**
 * Die Zulieferer, auf die alle Wörter der Suche passen — jedes Wort irgendwo
 * in einem der Suchfelder, gleich in welcher Schreibung. „scanner alibaba"
 * findet also den Scanner, der über Alibaba kam, auch wenn die zwei Wörter
 * in verschiedenen Feldern stehen.
 */
export function zuliefererSuchen<T extends Pick<Zulieferer, (typeof SUCHFELDER)[number]>>(liste: T[], suche: string): T[] {
  const woerter = suche.toLocaleLowerCase("de").split(/\s+/).filter(Boolean);
  if (woerter.length === 0) return liste;
  return liste.filter((z) => {
    const text = SUCHFELDER.map((f) => z[f]).join("\n").toLocaleLowerCase("de");
    return woerter.every((w) => text.includes(w));
  });
}

/**
 * Der Verweis, der den Chat in WhatsApp öffnet: `https://wa.me/` und die
 * Nummer nur aus Ziffern. Eine führende 00 fällt weg — wa.me will die
 * Landesvorwahl ohne sie, so wie „+43" ohne Plus. Ohne eine Ziffer: leer.
 */
export function whatsappVerweis(nummer: string): string {
  const ziffern = nummer.replace(/\D/g, "").replace(/^00/, "");
  return ziffern ? `https://wa.me/${ziffern}` : "";
}

/** `tel:` mit Plus und Ziffern — Leerzeichen und Striche wählt kein Telefon mit. */
export function telefonVerweis(nummer: string): string {
  const roh = nummer.replace(/[^+\d]/g, "");
  return roh ? `tel:${roh}` : "";
}

/**
 * „1 234,50 €", „980 USD" — aus der Zeichenkette, ohne den Umweg über eine
 * Gleitkommazahl. Ein Betrag ist hier nur zum Lesen da; gerechnet wird mit
 * ihm nicht, und dann soll er auch nicht durch `Number` laufen.
 *
 * Ganze Beträge ohne „,00", wie `alsEuro`. Euro als Zeichen, wie überall in
 * SoCoS; die anderen als Kürzel, weil „$" nicht sagt, welcher Dollar, und
 * „¥" nicht, ob Yuan oder Yen.
 */
export function betragText(betrag: string, waehrung: Waehrung): string {
  const [ganz, rest = ""] = betrag.replace(/^-/, "").split(".");
  const vorzeichen = betrag.startsWith("-") ? "−" : "";
  // Tausender mit geschütztem Leerzeichen, wie de-AT es schreibt — die Zahl
  // bricht so nicht mitten in der Zeile um.
  const gruppiert = ganz.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const nachkomma = /^0*$/.test(rest) ? "" : `,${rest.padEnd(2, "0")}`;
  const zeichen = waehrung === "EUR" ? "€" : waehrung;
  return `${vorzeichen}${gruppiert}${nachkomma} ${zeichen}`;
}

/** „1 Bestellung", „3 Bestellungen". */
export function bestellungsZahl(n: number): string {
  return `${n} ${n === 1 ? "Bestellung" : "Bestellungen"}`;
}

/** Was in der Zeile zum Eintragen einer Bestellung steht — alles als Text, wie getippt. */
export type Bestelleingabe = { datum: string; was: string; betrag: string; waehrung: Waehrung; notiz: string };

/** Die Zeile, wie sie an den Server geht. */
export type Bestelldaten = Omit<Bestelleingabe, "betrag"> & { betrag: string | null };

/**
 * Die Eingabe geprüft und für die API aufbereitet — oder der Satz, der unter
 * der Zeile steht. Nur „Was" ist Pflicht: Der Betrag steht bei einer
 * Plattform oft erst mit der Rechnung fest.
 */
export function bestellungAusEingabe(e: Bestelleingabe): { daten: Bestelldaten } | { fehler: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.datum)) return { fehler: "Wann wurde bestellt?" };
  const was = e.was.trim();
  if (!was) return { fehler: "Was wurde bestellt?" };
  const betrag = betragAusEingabe(e.betrag);
  if (betrag === undefined) return { fehler: "Der Betrag ist keine Zahl — etwa 249,90." };
  return { daten: { datum: e.datum, was, betrag, waehrung: e.waehrung, notiz: e.notiz.trim() } };
}

/**
 * Der mildere Weg statt Entfernen: oben in die Notiz, dass dort nicht mehr
 * bestellt wird, mit dem Tag. Der Zulieferer bleibt samt Rechnungen
 * auffindbar — wer in einem Jahr fragt, woher der alte Scanner kam, findet
 * die Antwort und den Grund, warum man woanders bestellt.
 */
export function nichtMehrVermerk(notiz: string, heute: string): string {
  const vermerk = `Hier bestellen wir nicht mehr (Stand ${heute.split("-").reverse().join(".")}).`;
  return notiz.trim() ? `${vermerk}\n\n${notiz.trim()}` : vermerk;
}
