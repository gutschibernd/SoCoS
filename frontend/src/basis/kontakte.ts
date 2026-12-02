/**
 * Was die Kontakteseite rechnet — an einer Stelle, damit es prüfbar ist.
 *
 * Die Seite zeigt zuerst Organisationen. Ein Verlaufseintrag hängt aber
 * entweder an der Organisation **oder** an einer Person darin (siehe
 * `Verlaufseintrag` in socos/models.py). Wer den Verlauf „mit dieser
 * Organisation" lesen will, muss beides zusammenführen — sonst steht das
 * Telefonat mit der Programmleitung an einer anderen Stelle als die Mail an
 * die Behörde, und den Faden sieht niemand mehr.
 *
 * Zusammengeführt wird beim Anzeigen, nicht beim Speichern: Ein zweites Feld
 * „gehört auch zur Organisation" wäre eine zweite Wahrheit, die beim
 * Umhängen einer Person auseinanderläuft.
 */

import type { Kontakt, Meetingzeile, Organisation, Verlaufseintrag } from "./daten";

export type Ballfilter = "alle" | Kontakt["ball"];

/**
 * Wer am Zug ist, mit seiner Beschriftung — die Werte kommen aus `Ball` in
 * socos/models.py.
 *
 * Als Liste und nicht als Bedingung im Markup: Solange es zwei Werte waren,
 * war `ball === "uns" ? … : …` kurz und richtig. Beim dritten wird daraus
 * still eine falsche Aussage — „nichts offen" stünde als „bei ihnen" da, und
 * auffallen würde es niemandem.
 */
export const BAELLE = [
  { wert: "uns", text: "bei uns" },
  { wert: "ihnen", text: "bei ihnen" },
  { wert: "nichts", text: "nichts offen" },
] as const;

export function ballText(ball: string): string {
  return BAELLE.find((b) => b.wert === ball)?.text ?? ball;
}

/**
 * Die Skala der Nähe zu einer Organisation, von fern nach nah — dieselbe
 * Reihenfolge wie `Organisationsstufe` in socos/models.py.
 *
 * Sie steht hier und nicht in der Kontakteseite, weil die Anzeige aus der
 * **Stellung** in dieser Liste besteht: „zwei von fünf". Zwei Listen wären
 * zwei Skalen, und eine eingeschobene Stufe verschöbe nur eine davon.
 */
export const STUFEN = [
  { wert: "erstkontakt", titel: "Erstkontakt" },
  { wert: "kennengelernt", titel: "Kennengelernt" },
  { wert: "austausch", titel: "Im Austausch" },
  { wert: "angebahnt", titel: "Angebahnt" },
  { wert: "partner", titel: "Partner" },
] as const;

export function stufentitel(stufe: string): string {
  return STUFEN.find((s) => s.wert === stufe)?.titel ?? stufe;
}

/**
 * Die wievielte Stufe das ist, 1 … STUFEN.length.
 *
 * Ein unbekannter Wert — eine Stufe, die es einmal gab und nicht mehr gibt —
 * ergibt 0: keine gefüllte Marke, aber auch kein Absturz und keine
 * Behauptung, das Haus stünde ganz am Anfang.
 */
export function stufenrang(stufe: string): number {
  return STUFEN.findIndex((s) => s.wert === stufe) + 1;
}

/**
 * Das Verwertungspotential, von viel nach wenig — dieselbe Reihenfolge wie
 * `Prioritaet` in socos/models.py.
 *
 * **Die Reihenfolge ist zugleich die Sortierung.** Ein zweiter Ort mit einem
 * Rang je Wert („hoch = 1") liefe beim ersten eingeschobenen Wert von dieser
 * Liste weg.
 *
 * „Nicht eingeschätzt" steht hinten und nicht vorn: Was niemand angesehen hat,
 * gehört nicht an die Spitze einer Liste, die nach Wichtigkeit sortiert.
 */
export const PRIORITAETEN = [
  { wert: "hoch", text: "Hoch" },
  { wert: "mittel", text: "Mittel" },
  { wert: "gering", text: "Gering" },
  // „Noch offen" und nicht „nicht eingeschätzt": In der Zeile stehen vier
  // Wörter nebeneinander, und das längste bestimmt die Breite der Spalte.
  { wert: "offen", text: "Noch offen" },
] as const;

export function prioritaetstext(prioritaet: string): string {
  return PRIORITAETEN.find((p) => p.wert === prioritaet)?.text ?? prioritaet;
}

/** Unbekanntes ganz nach hinten, statt vor „hoch" zu landen (findIndex = -1). */
export function prioritaetsrang(prioritaet: string): number {
  const i = PRIORITAETEN.findIndex((p) => p.wert === prioritaet);
  return i < 0 ? PRIORITAETEN.length : i;
}

/** Wonach die Übersicht sortiert ist. `auf` heißt: die erste Zeile zuerst. */
export type Sortierung = { nach: "name" | "prioritaet"; auf: boolean };

/**
 * Die Übersicht in der gewählten Ordnung.
 *
 * **Gleichstand fällt immer auf den Namen zurück** — sonst stünden die zehn
 * Häuser mit „hoch" bei jedem Neuladen in einer anderen Reihenfolge, weil die
 * Liste vom Server nach Namen kommt, `sort` aber nur *stabil* ist, solange
 * niemand sie vorher gefiltert hat.
 *
 * Sortiert wird hier und nicht am Server: Es sind drei Nutzer und eine Liste,
 * die vollständig geladen ist. Ein `?sortiere=` in der Anfrage brächte einen
 * zweiten Ort, an dem die Reihenfolge steht.
 */
export function sortiereOrganisationen(
  organisationen: Organisation[],
  { nach, auf }: Sortierung,
): Organisation[] {
  const richtung = auf ? 1 : -1;
  return [...organisationen].sort((a, b) => {
    if (nach === "prioritaet") {
      const unterschied = prioritaetsrang(a.prioritaet) - prioritaetsrang(b.prioritaet);
      if (unterschied !== 0) return unterschied * richtung;
      return a.name.localeCompare(b.name, "de");
    }
    return a.name.localeCompare(b.name, "de") * richtung;
  });
}

/**
 * Die vier Arten eines Verlaufseintrags, mit ihrer Beschriftung.
 *
 * Sie stehen hier und nicht in der Kontakteseite, weil die Eventseite denselben
 * Verlauf zeigt. Zwei Listen liefen beim nächsten neuen Wert auseinander — und
 * die Werte selbst kommen ohnehin aus `Verlaufsart` in socos/models.py.
 */
// Nach Häufigkeit: Im Fenster stehen sie als Reihe nebeneinander, und das
// Häufigste gehört nach vorn.
export const VERLAUFSARTEN = [
  { wert: "call", text: "Call" },
  { wert: "mail", text: "Mail" },
  { wert: "meeting", text: "Meeting" },
  { wert: "event", text: "Event" },
] as const;

export function artText(art: string): string {
  return VERLAUFSARTEN.find((a) => a.wert === art)?.text ?? art;
}

/**
 * Eine Zeile im Verlauf — sie kommt aus einem Verlaufseintrag **oder** aus
 * einem Meeting.
 *
 * **Warum ein Meeting hier mitläuft und nicht daneben steht:** „Was ist mit
 * diesem Haus zuletzt passiert?" ist eine Frage mit einer Antwort. Zwei Listen
 * untereinander — Verlauf hier, Besprechungen dort — hieße, dass man sie zum
 * Lesen im Kopf zusammenführt und dabei die Reihenfolge verliert. Gespeichert
 * wird trotzdem nur an einer Stelle: Das Meeting steht auf seiner eigenen
 * Seite, hier steht ein Verweis darauf.
 */
export type Verlaufszeile = {
  /** Woher die Zeile kommt — danach entscheidet sich, was man mit ihr tun kann. */
  quelle: "verlauf" | "meeting";
  /** Die Nummer des Eintrags bzw. des Meetings. */
  id: number;
  datum: string;
  art: string;
  titel: string;
  text: string;
  /** Mit wem — leer, wenn die Zeile an der Organisation selbst hängt. */
  wem: string;
  wer_name: string;
  event_titel: string;
  /**
   * An wem der Eintrag hängt, als Wert der Auswahl „Mit wem": die Nummer der
   * Person oder `haus`. Leer bei einem Meeting — das wird hier nicht bearbeitet.
   */
  ziel: string;
};

function ausEintrag(eintrag: Verlaufseintrag, wem: string): Verlaufszeile {
  return {
    quelle: "verlauf",
    id: eintrag.id,
    datum: eintrag.datum,
    art: eintrag.art,
    titel: eintrag.titel,
    text: eintrag.text,
    wem,
    wer_name: eintrag.wer_name,
    event_titel: eintrag.event_titel,
    ziel: eintrag.kontakt === null ? "haus" : String(eintrag.kontakt),
  };
}

function ausMeeting(meeting: Meetingzeile, wem: string): Verlaufszeile {
  return {
    quelle: "meeting",
    id: meeting.id,
    datum: meeting.datum,
    art: "meeting",
    titel: meeting.titel,
    // Der Inhalt steht auf der Meetingseite. Hier nur, ob es dort etwas zu
    // lesen gibt — ein geplanter Termin ohne Protokoll sieht sonst aus wie
    // einer, bei dem nichts herauskam.
    text: meeting.hat_protokoll ? "" : "Noch kein Protokoll.",
    wem,
    wer_name: "",
    event_titel: "",
    ziel: "",
  };
}

/**
 * Neuestes zuerst, bei gleichem Datum die jüngere Zeile — dieselbe Ordnung
 * wie im Backend (`ordering = ["-datum", "-id"]`). Zwei Ordnungen für
 * dieselbe Liste wären der Fehler, den man erst bei zwei Einträgen am selben
 * Tag sieht.
 *
 * Nummern aus zwei Quellen sind untereinander nicht vergleichbar — ein
 * Meeting Nr. 3 ist nicht jünger als Eintrag Nr. 9. Am selben Tag steht
 * deshalb das Meeting oben: Es ist das Ereignis, der Eintrag oft die Notiz
 * dazu.
 */
function neuesteZuerst(a: Verlaufszeile, b: Verlaufszeile): number {
  if (a.datum !== b.datum) return a.datum < b.datum ? 1 : -1;
  if (a.quelle !== b.quelle) return a.quelle === "meeting" ? -1 : 1;
  return b.id - a.id;
}

/**
 * Die Meetings eines Hauses — **jedes genau einmal**.
 *
 * Ein Meeting kann am Haus *und* an mehreren Personen daraus hängen; das ist
 * der Normalfall, wenn man es ordentlich nachträgt. Ohne Zusammenfassen stünde
 * dieselbe Besprechung drei Mal untereinander im Verlauf, und der Leser hielte
 * das für drei Termine. Die Namen der Beteiligten aus diesem Haus stehen
 * stattdessen nebeneinander in einer Zeile.
 */
function meetingreihen(
  amHaus: Meetingzeile[],
  personen: { name: string; meetings: Meetingzeile[] }[],
): Verlaufszeile[] {
  const gesammelt = new Map<number, { zeile: Meetingzeile; wer: string[] }>();
  for (const m of amHaus) gesammelt.set(m.id, { zeile: m, wer: [] });
  for (const person of personen)
    for (const m of person.meetings) {
      const schon = gesammelt.get(m.id);
      if (schon) schon.wer.push(person.name);
      else gesammelt.set(m.id, { zeile: m, wer: [person.name] });
    }
  return [...gesammelt.values()].map(({ zeile, wer }) => ausMeeting(zeile, wer.join(", ")));
}

export function verlaufDerOrganisation(org: Organisation): Verlaufszeile[] {
  return [
    ...org.verlauf.map((v) => ausEintrag(v, "")),
    ...org.kontakte.flatMap((k) => k.verlauf.map((v) => ausEintrag(v, k.name))),
    ...meetingreihen(org.meetings, org.kontakte),
  ].sort(neuesteZuerst);
}

/** Derselbe Strang für die losen Kontakte — sie haben keine Organisation. */
export function verlaufDerPersonen(kontakte: Kontakt[]): Verlaufszeile[] {
  return [
    ...kontakte.flatMap((k) => k.verlauf.map((v) => ausEintrag(v, k.name))),
    ...meetingreihen([], kontakte),
  ].sort(neuesteZuerst);
}

/** Das Datum des jüngsten Eintrags, egal ob an der Organisation oder an einer Person. */
export function letzterKontakt(org: Organisation): string | null {
  return verlaufDerOrganisation(org)[0]?.datum ?? null;
}

export function wartenAufUns(kontakte: Kontakt[]): number {
  return kontakte.filter((k) => k.ball === "uns").length;
}

/**
 * Was in der Übersicht als offener Punkt der Organisation steht.
 *
 * Es gibt keinen offenen Punkt *der Organisation* — den haben die Personen.
 * Gezeigt wird einer, die übrigen als Zahl daneben: Alle aufzuzählen sprengt
 * die Zeile, gar keinen zu zeigen macht die Spalte wertlos.
 *
 * Vorne steht, was **wir** schulden, dahinter, worauf wir warten. Ein Punkt,
 * auf den wir bloß warten, ist auch offen — ihn zu verschweigen ließe die
 * Zeile leer aussehen, obwohl dort etwas läuft.
 *
 * Ganz hinten steht der Text einer Person, bei der nichts offen ist: Er ist
 * stehengebliebene Notiz, kein Vorgang. Ihn zu unterschlagen wäre trotzdem
 * falsch — er stünde sonst nirgends mehr, obwohl ihn jemand geschrieben hat.
 */
export function offenerPunkt(kontakte: Kontakt[]): { text: string; weitere: number } {
  const offene = kontakte.filter((k) => k.offener_punkt.trim());
  const rang = (k: Kontakt) => {
    const i = BAELLE.findIndex((b) => b.wert === k.ball);
    return i < 0 ? BAELLE.length : i;
  };
  const zuerst = [...offene].sort((a, b) => rang(a) - rang(b));
  return { text: zuerst[0]?.offener_punkt ?? "", weitere: Math.max(0, zuerst.length - 1) };
}

function enthaelt(heuhaufen: string, nadel: string): boolean {
  return heuhaufen.toLowerCase().includes(nadel.trim().toLowerCase());
}

export function passtKontakt(k: Kontakt, suche: string, ball: Ballfilter): boolean {
  if (ball !== "alle" && k.ball !== ball) return false;
  if (!suche.trim()) return true;
  return enthaelt(`${k.name} ${k.funktion} ${k.offener_punkt} ${k.organisation_name}`, suche);
}

/**
 * Der Ball liegt bei Personen, nicht bei der Organisation: Sie passt zum
 * Filter, wenn eine ihrer Personen passt. Eine Organisation ohne Personen
 * fällt bei gesetztem Filter heraus — sie schuldet niemandem etwas und
 * niemand ihr.
 *
 * Die Suche geht dagegen über beides: Wer „Biomechanik" eingibt, will die
 * Organisation finden, wer einen Personennamen eingibt, die Organisation
 * dahinter.
 */
export function passtOrganisation(org: Organisation, suche: string, ball: Ballfilter): boolean {
  if (ball !== "alle" && !org.kontakte.some((k) => k.ball === ball)) return false;
  if (!suche.trim()) return true;
  if (enthaelt(`${org.name} ${org.kurz} ${org.typ} ${org.nutzen}`, suche)) return true;
  return org.kontakte.some((k) => passtKontakt(k, suche, "alle"));
}

/**
 * Die Personen einer Organisation, auf die die Suche zeigt.
 *
 * **Wofür:** Die Übersicht listet Organisationen, nie Personen. Wer einen
 * Namen sucht, bekam darum bisher eine Organisationszeile zurück und musste
 * raten, wen darin er gefunden hatte — bei einem Haus mit acht Personen ist
 * das keine Antwort. Steht der Name in der Zeile, ist die Suche fertig.
 *
 * Nur bei gesetzter Suche: Ohne sie stünden unter jeder Organisation alle
 * ihre Personen, und die Übersicht wäre wieder die lange Liste, die sie
 * bewusst nicht mehr ist. Der Ballfilter zählt hier **nicht** mit — er hat
 * die Zeile schon ausgewählt; ihn ein zweites Mal anzulegen ließe eine Zeile
 * mit leerer Namensliste stehen.
 *
 * **Gesucht wird nur in der Person selbst** — Name, Rolle, Mail, Telefon —
 * und ausdrücklich nicht über `passtKontakt`. Das nimmt den Namen der
 * Organisation mit, und wer „Förderstelle" eingibt, bekäme darüber die ganze
 * Belegschaft unter die Zeile geschrieben. Der offene Punkt bleibt ebenfalls
 * draußen: Er sagt, was ansteht, nicht wer jemand ist.
 */
export function gesuchtePersonen(kontakte: Kontakt[], suche: string): Kontakt[] {
  if (!suche.trim()) return [];
  return kontakte.filter((k) =>
    enthaelt(`${k.name} ${k.funktion} ${k.email} ${k.telefon}`, suche),
  );
}

/**
 * Ob die Zeile „Lose Kontakte" in der Übersicht steht.
 *
 * Sie ist der einzige Weg zu den Personen ohne Organisation. Stünde sie nur
 * da, wenn es welche gibt, ließe sich die erste nie anlegen — die Seite
 * dahinter wäre erst erreichbar, wenn man sie nicht mehr braucht. Ungefiltert
 * steht sie darum immer da, auch mit null Personen. Sobald welche da sind,
 * folgt sie dem Filter wie jede andere Zeile: eine leere Zeile neben
 * „Nichts gefunden" wäre eine Antwort, die der Suche widerspricht.
 */
export function zeigtLoseZeile(
  lose: Kontakt[],
  gefilterteLose: Kontakt[],
  suche: string,
  ball: Ballfilter,
): boolean {
  if (lose.length > 0) return gefilterteLose.length > 0;
  return !suche.trim() && ball === "alle";
}

/* --- Der Mailentwurf ------------------------------------------------------- */

/**
 * Die Anreden, wie sie im Feld stehen — die Werte kommen aus `Anrede` in
 * socos/models.py. Leer steht mit in der Liste, weil „nicht bekannt" ein
 * gültiger Zustand ist und wählbar bleiben muss: Wer sich vertippt hat, kommt
 * sonst nicht mehr zurück.
 */
export const ANREDEN = [
  { wert: "", text: "ohne Anrede" },
  { wert: "herr", text: "Herr" },
  { wert: "frau", text: "Frau" },
] as const;

/**
 * Der Nachname — alles bis zum letzten Leerzeichen weggeschnitten.
 *
 * Das ist eine Faustregel und trifft bei nachgestellten Graden („Anna Muster,
 * MSc") und bei mehrteiligen Namen („van der Berg") daneben. Sie steht
 * trotzdem hier, weil „Sehr geehrte Frau Anna Muster" in einem Brief falsch
 * klingt und die Alternative — den Namen in zwei Felder zerlegen — jede
 * Person doppelt zu pflegen hieße.
 *
 * **Tragbar ist die Faustregel nur, weil daraus ein Entwurf wird und keine
 * gesendete Mail:** Was danebengeht, steht im Mailprogramm vor jemandem, der
 * es in zwei Sekunden ausbessert.
 */
function nachname(name: string): string {
  const teile = name.trim().split(/\s+/);
  return teile[teile.length - 1] ?? "";
}

/**
 * Die erste Zeile des Entwurfs — ohne Anrede förmlich-neutral mit vollem
 * Namen, sonst „Sehr geehrte Frau Muster".
 */
export function anredezeile(kontakt: Pick<Kontakt, "name" | "anrede">): string {
  const name = kontakt.name.trim();
  if (!name) return "Guten Tag,";
  if (kontakt.anrede === "herr") return `Sehr geehrter Herr ${nachname(name)},`;
  if (kontakt.anrede === "frau") return `Sehr geehrte Frau ${nachname(name)},`;
  return `Guten Tag ${name},`;
}

/**
 * Die `mailto:`-Adresse, die das Mailprogramm mit fertiger Anrede öffnet.
 *
 * Kein Betreff: Den kennt nur, wer die Mail schreibt. Ein geratener
 * („Kontaktaufnahme") müsste jedes Mal gelöscht werden, und irgendwann geht
 * er einmal so hinaus.
 *
 * Nach der Anrede stehen zwei Umbrüche, damit der Cursor dort landet, wo der
 * erste Satz hingehört.
 */
export function mailentwurf(kontakt: Pick<Kontakt, "name" | "anrede" | "email">): string {
  const koerper = `${anredezeile(kontakt)}\n\n`;
  return `mailto:${encodeURIComponent(kontakt.email)}?body=${encodeURIComponent(koerper)}`;
}

/**
 * Der Weg zu einer Person: Eine eigene Seite hat sie nicht, sie steht als
 * Kachel bei ihrem Haus — oder unter den losen Kontakten. Ihre Kennung steht
 * deshalb **hinter** dem Haus (`12/34`, `lose/34`): an erster Stelle öffnete
 * sie die Organisation, die zufällig dieselbe Nummer trägt.
 *
 * Seit 2026-12-02 führt der Weg bis zur Kachel (Bernd, E-6): Die Seite des
 * Hauses rollt dorthin und zeigt sie kurz an. Im Weg und nicht in einem
 * Zustand daneben, damit es auch nach dem Neuladen und beim Zurück gilt.
 */
export function kontaktWeg(kontakt: Pick<Kontakt, "id" | "organisation"> | undefined): string | null {
  if (!kontakt) return null;
  return `${kontakt.organisation === null ? "lose" : kontakt.organisation}/${kontakt.id}`;
}

/** Das Gegenstück zu `kontaktWeg`: welches Haus (oder „lose") und welche Person der Weg nennt. */
export function kontaktZiel(unter: string | null): { haus: string | null; person: number | null } {
  if (!unter) return { haus: null, person: null };
  const [haus, person] = unter.split("/");
  return { haus, person: person && /^\d+$/.test(person) ? Number(person) : null };
}
