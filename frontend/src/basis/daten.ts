/**
 * Die Abrufe. Ein Ort, damit Schlüssel und Pfade nicht an fünf Stellen
 * auseinanderlaufen.
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hole } from "./api";
import type { Anordnung, Platz } from "./uebersicht";

/**
 * Eine Seite im Fenster, das nach der Anmeldung aufgeht. Der Inhalt kommt aus
 * `socos/aenderungen.py` — es gibt keine zweite Liste im Frontend.
 */
export type Neuigkeit = {
  version: string;
  titel: string;
  text: string;
  /** Wohin der Knopf „Ansehen" führt — ein Weg wie „doku/aenderungen". Optional. */
  wo?: string;
};

export type Ich = {
  id: number;
  name: string;
  email: string;
  initialen: string;
  farbe: string;
  funktion: string;
  rolle: "admin" | "bearbeiter" | "leser" | null;
  darf: {
    bearbeiten: boolean;
    loeschen: boolean;
    finanzen_eintragen: boolean;
    nutzer_verwalten: boolean;
    sichern: boolean;
    /** Stand, Antwort und Version an einer Rückmeldung setzen. */
    rueckmeldungen_verwalten: boolean;
  };
  /** Was dieser Nutzer noch nicht gesehen hat. Leer heißt: nichts Neues. */
  neuigkeiten: Neuigkeit[];
  /** Die eigene Übersicht — oder, solange `eigen` falsch ist, der Vorschlag aus der Nutzung. */
  uebersicht: Anordnung;
};

export type Aenderungsversion = {
  version: string;
  titel: string;
  punkte: { titel: string; text: string; wo?: string }[];
};

export type Rueckmeldung = {
  id: number;
  art: "wunsch" | "fehler";
  titel: string;
  text: string;
  stand: "neu" | "angenommen" | "in_arbeit" | "erledigt" | "abgelehnt";
  antwort: string;
  /** In welcher Version es drin ist — leer, solange nichts erledigt ist. */
  erledigt_in: string;
  melder: number | null;
  melder_name: string;
  melder_initialen: string;
  melder_farbe: string;
  erstellt_am: string;
  geaendert_am: string;
};

/**
 * Ein Punkt auf der Tafel unter „Intern · Aufgaben".
 *
 * `person: null` heißt **Allgemein** — die Spalte, die niemandem gehört. Kein
 * zweites Feld daneben, das dasselbe noch einmal sagt und ihm widersprechen
 * könnte.
 *
 * `ist_idee: true` heißt: Der Punkt steht auf der **Ideenliste** unter
 * `/aufgaben/ideen` und nicht auf der Tafel. Dieselbe Zeile, dieselbe
 * Kennung — „das machen wir" setzt nur dieses eine Feld um.
 */
export type Aufgabe = {
  id: number;
  text: string;
  /** Leer heißt „Allgemein". Mit zwei Personen steht sie bei beiden. */
  personen: number[];
  prioritaet: "hoch" | "mittel" | "gering";
  erledigt: boolean;
  /** "2026-10-12" oder null — die meisten Zettel haben keine. */
  frist: string | null;
  ist_idee: boolean;
  erstellt_am: string;
  geaendert_am: string;
  /**
   * Höchstens ein Meeting, aus dem die Aufgabe kommt oder zu dem sie gehört.
   * `meeting` und `kontakte` sind die Nummern — damit wird geschrieben;
   * `meeting_zeile` und `kontakte_zeilen` dieselben mit Namen, nur lesbar.
   */
  meeting: number | null;
  kontakte: number[];
  meeting_zeile: Meetingverweis | null;
  kontakte_zeilen: Kontaktverweis[];
};

/** Ein Meeting, wie es an einer Aufgabe steht: genug, um es zu nennen und hinzuspringen. */
export type Meetingverweis = { id: number; titel: string; datum: string };
/** Eine Person, wie sie an einer Aufgabe steht. `organisation` ist der Name des Hauses oder "". */
export type Kontaktverweis = { id: number; name: string; organisation: string };

export type Unteraufgabe = {
  id: number;
  paket: number;
  titel: string;
  erledigt: boolean;
  reihenfolge: number;
  /** Zeitraum für den Gantt der Planung — beide oder keines. */
  von: string | null;
  bis: string | null;
  /** Geplante Stunden als Zeichenkette — ein Plan, gegen den nichts gebucht wird. */
  stunden: string | null;
  verantwortlich: number | null;
};
export type Pensum = {
  id: number;
  paket: number;
  person: number;
  person_name: string;
  /** Zeichenkette, nicht Zahl — Stunden sind Decimal (siehe CLAUDE.md). */
  stunden: string;
  /** Was diese Person auf dieses Paket schon gebucht hat. */
  gebuchte_sekunden: number;
  /** Haupt- oder Nebenstrang eines Praktikanten — leer bei einem gewöhnlichen Pensum. */
  strang: "" | "haupt" | "neben";
};
export type Paket = {
  id: number;
  phase: number;
  projekt: number;
  titel: string;
  beschreibung: string;
  status: string;
  gebuchte_sekunden: number;
  /** Summe der Pensen, Decimal als Zeichenkette; "0", wenn keines da ist. */
  pensum_stunden: string;
  /** Gebucht gegen Pensum in Prozent — null, wenn es kein Pensum gibt. Kann über 100 liegen. */
  fortschritt: number | null;
  unteraufgaben: Unteraufgabe[];
  pensen: Pensum[];
  /** Ob die Uhr hier laufen darf. Der Server entscheidet, nicht die Liste unten. */
  buchbar: boolean;
  /** Leer, wenn buchbar — sonst der Satz, der es erklärt. */
  grund_gegen_buchung: string;
  reihenfolge: number;
  /** Das Paket des Förderantrags, in das die Stunden bei der Abrechnung gehören. */
  foerderpaket: number | null;
};
export type Projektphase = {
  id: number;
  projekt: number;
  titel: string;
  art: "dev" | "fin" | "ziel";
  /** JJJJ-MM-TT oder null — eine Phase, die erst ansteht, hat noch kein Datum. */
  von: string | null;
  bis: string | null;
  /** Abgeschlossen nimmt keine Zeit mehr an; „läuft“ ist auf der Projektseite aufgeklappt. */
  stand: "offen" | "laeuft" | "abgeschlossen";
  /** Der Förderantrag, aus dem die Phase bezahlt wird — oder keiner. */
  foerderantrag: number | null;
  reihenfolge: number;
  pakete: Paket[];
};
export type Projekt = {
  id: number;
  titel: string;
  untertitel: string;
  farbe: string;
  phasen: Projektphase[];
  gebuchte_sekunden: number;
  /** Das Projekt mit dem Auffangpaket („Overhead") — steht auf der Projektseite quer über den anderen. */
  ist_auffang: boolean;
};

export type Buchung = {
  id: number;
  person: number;
  person_name: string;
  paket: number;
  paket_titel: string;
  projekt: number;
  projekt_titel: string;
  start: string;
  ende: string | null;
  notiz: string;
  ist_entwurf: boolean;
  sekunden: number;
  laeuft: boolean;
};

export type Kontostand = { id: number; datum: string; betrag: string };

export type Dashboard = {
  zeitraum: { von: string; bis: string };
  finanzen: {
    kontostand: string | null;
    kontostand_stand: string | null;
    fixkosten: string | null;
    erwartete_monatskosten: string | null;
    prognose_grundlage: string;
    runway_monate: string | null;
  };
  kontostand_verlauf: Kontostand[];
  team: {
    id: number;
    name: string;
    initialen: string;
    farbe: string;
    sekunden: number;
    laeuft_auf: string | null;
    laeuft_seit: string | null;
    /** Das Ende der letzten abgeschlossenen Buchung — `null`, wenn es keine gibt. */
    zuletzt_bis: string | null;
  }[];
  team_sekunden: number;
  offene_entwuerfe: Buchung[];
  /**
   * Die letzten Handgriffe aus dem Änderungsprotokoll, als Satz in drei
   * Teilen. `objekt` steht getrennt, damit es hervorgehoben werden kann.
   */
  aktivitaet: {
    id: number;
    zeitpunkt: string;
    wer: { name: string; initialen: string; farbe: string };
    vor: string;
    objekt: string | null;
    nach: string;
  }[];
};

export type Kontakt = {
  id: number;
  name: string;
  /** „herr" oder „frau" — leer heißt: nicht bekannt, nicht geraten. */
  anrede: "" | "herr" | "frau";
  funktion: string;
  email: string;
  telefon: string;
  organisation: number | null;
  organisation_name: string;
  /** Das Event, auf dem die Person kennengelernt wurde — meistens keines. */
  kennengelernt_auf: number | null;
  kennengelernt_auf_titel: string;
  ball: "uns" | "ihnen" | "nichts";
  offener_punkt: string;
  /** Werdegang, Rolle im Haus — was man vor dem ersten Gespräch wissen sollte. */
  hintergrund: string;
  /** Worüber man persönlich ins Gespräch kommt. */
  anknuepfen: string;
  /** Was man besser nicht anspricht. */
  meiden: string;
  letzter_kontakt: string | null;
  verlauf: Verlaufseintrag[];
  /** Besprechungen, bei denen diese Person eingetragen ist — kurz, ohne Texte. */
  meetings: Meetingzeile[];
};
export type Verlaufseintrag = {
  id: number;
  kontakt: number | null;
  kontakt_name: string;
  organisation: number | null;
  organisation_name: string;
  /** Auf welchem Event der Eintrag entstanden ist — meistens auf keinem. */
  event: number | null;
  event_titel: string;
  datum: string;
  art: string;
  titel: string;
  text: string;
  wer_name: string;
};
export type Organisation = {
  id: number;
  name: string;
  kurz: string;
  typ: string;
  stufe: "erstkontakt" | "kennengelernt" | "austausch" | "angebahnt" | "partner";
  prioritaet: "hoch" | "mittel" | "gering" | "offen";
  nutzen: string;
  kontakte: Kontakt[];
  verlauf: Verlaufseintrag[];
  /** Nur die Meetings am Haus selbst — die der Personen stehen bei diesen. */
  meetings: Meetingzeile[];
};

/**
 * Eine Zeile der Hitlist. Sie zeigt auf **genau eines** — eine Organisation
 * oder eine Person; dieselbe Regel wie beim Verlaufseintrag.
 */
export type Eventziel = {
  id: number;
  event: number;
  organisation: number | null;
  organisation_name: string;
  kontakt: number | null;
  kontakt_name: string;
  /** Zu welchem Haus die Person gehört — leer bei einem losen Kontakt. */
  kontakt_organisation: string;
  anliegen: string;
  stand: "offen" | "getroffen" | "verpasst";
  reihenfolge: number;
};

/**
 * Der Name verdeckt in Modulen, die ihn einführen, den DOM-Typ `Event`. Das
 * ist hier ungefährlich — angefasst werden dort nur React-Ereignisse, deren
 * Typ aus dem Handler kommt — und ein zweites Wort für dieselbe Sache
 * („Veranstaltung") wäre der teurere Preis.
 */
export type Event = {
  id: number;
  titel: string;
  ort: string;
  von: string;
  /** Leer heißt eintägig. */
  bis: string | null;
  /** Uhrzeit am ersten Tag, „HH:MM:SS". Leer heißt ganztägig. */
  beginn: string | null;
  /** Uhrzeit am letzten Tag. Nur mit Beginn. */
  ende: string | null;
  notiz: string;
  teilnehmer: number[];
  teilnehmer_namen: string[];
  ziele: Eventziel[];
  verlauf: Verlaufseintrag[];
  anhaenge: Eventanhang[];
};

/**
 * Eine Besprechung: vorher geplant, während des Termins mitgeschrieben, danach
 * als Protokoll gegliedert.
 *
 * `kontakte`, `organisationen` und `teilnehmer` sind die Nummern — damit wird
 * geschrieben. `personen`, `haeuser` und `teilnehmer_namen` sind dieselben
 * Beteiligten mit Namen und nur lesbar; ohne sie zeigte die Liste Nummern.
 */
export type Meeting = {
  id: number;
  titel: string;
  datum: string;
  /** „14:30:00" — oder `null`, dann ist nur der Tag bekannt. */
  uhrzeit: string | null;
  ort: string;
  kontakte: number[];
  personen: { id: number; name: string; funktion: string; organisation_name: string }[];
  organisationen: number[];
  haeuser: { id: number; name: string }[];
  teilnehmer: number[];
  teilnehmer_namen: string[];
  vorbereitung: string;
  mitschrift: string;
  abschnitte: Meetingabschnitt[];
  anhaenge: Meetinganhang[];
};

/**
 * Eine Datei an einem Meeting oder Event. Bei einer E-Mail steht ihr Text
 * daneben (Kopf, Inhalt, Namen der Anhänge) — ausgelesen beim Hochladen, am
 * Server.
 */
export type Anhang = {
  id: number;
  name: string;
  groesse: number;
  art: "email" | "datei";
  text: string;
  erstellt_am: string;
};

export type Meetinganhang = Anhang & { meeting: number };
export type Eventanhang = Anhang & { event: number };

export type Meetingabschnitt = {
  id: number;
  meeting: number;
  ueberschrift: string;
  text: string;
  reihenfolge: number;
};

/** Wie ein Meeting im Verlauf einer Person oder eines Hauses erscheint. */
export type Meetingzeile = {
  id: number;
  titel: string;
  datum: string;
  hat_protokoll: boolean;
};

export const useIch = () => useQuery({ queryKey: ["ich"], queryFn: () => hole<Ich>("/ich/") });

/**
 * Der Zeitraum steht als `?von=&bis=` im Aufruf, nicht in einem stillen Filter.
 * Ohne Angabe nimmt der Server die laufende Woche und schreibt sie als
 * `zeitraum` in die Antwort — worauf sich die Zahlen beziehen, muss niemand
 * raten.
 */
export const useDashboard = (parameter: Record<string, string> = {}) => {
  const frage = new URLSearchParams(parameter).toString();
  return useQuery({
    queryKey: ["dashboard", parameter],
    queryFn: () => hole<Dashboard>(`/dashboard/${frage ? `?${frage}` : ""}`),
  });
};

export const useAenderungen = () =>
  useQuery({
    queryKey: ["aenderungen"],
    queryFn: () =>
      hole<{ neueste: string; versionen: Aenderungsversion[] }>("/aenderungen/"),
    // Die Liste steht im Quelltext und ändert sich nur mit einem Deploy.
    staleTime: Infinity,
  });

export const useRueckmeldungen = () =>
  useQuery({
    queryKey: ["rueckmeldungen"],
    queryFn: () => hole<Rueckmeldung[]>("/rueckmeldungen/"),
  });

/**
 * Die ganze Tafel — **ohne** `?erledigt=`, also samt Abgehaktem.
 *
 * Das Erledigte steht zugeklappt am Fuß jeder Spalte; es ein zweites Mal
 * abzurufen hieße, zwei Listen im Zwischenspeicher zu halten, die dieselbe
 * Tafel meinen. Bei drei Leuten und ein paar Dutzend Zeilen ist das die
 * kleinere Lösung.
 */
const tafelAbfrage = { queryKey: ["aufgaben"], queryFn: () => hole<Aufgabe[]>("/aufgaben/") };

export const useAufgaben = () => useQuery(tafelAbfrage);

/**
 * Die Aufgaben an einem Meeting oder einer Person — samt Erledigtem.
 *
 * **Eine Person liest aus der ganzen Tafel** (dieselbe Abfrage wie
 * `useAufgaben`) und filtert im Browser. Eine Organisationsseite zeigt jede
 * Person als Kachel; mit `?kontakt=` je Kachel wären es bei vier Personen vier
 * Anfragen, bei jedem Neuladen wieder. So ist es eine, und die Tafel hat sie
 * danach auch schon. Das Meeting steht allein auf seiner Seite und bleibt beim
 * Filter am Server.
 *
 * Beide Schlüssel beginnen mit `"aufgaben"`: `useNeuLaden` verwirft sie
 * zusammen mit der Tafel. Wer an der Tafel ein Meeting verknüpft, sieht die
 * Zeile auf der Meetingseite, ohne dass irgendwo eine zweite Liste der
 * betroffenen Schlüssel stünde.
 */
export const useVerknuepfteAufgaben = (bezug: { meeting: number } | { kontakt: number }) =>
  useQuery(
    "meeting" in bezug
      ? {
          queryKey: ["aufgaben", "meeting", bezug.meeting],
          queryFn: () => hole<Aufgabe[]>(`/aufgaben/?meeting=${bezug.meeting}`),
        }
      : {
          ...tafelAbfrage,
          select: (liste: Aufgabe[]) => liste.filter((a) => a.kontakte.includes(bezug.kontakt)),
        },
  );

export const useProjekte = () =>
  useQuery({ queryKey: ["projekte"], queryFn: () => hole<Projekt[]>("/projekte/") });

export const useLaufend = () =>
  useQuery({
    queryKey: ["laufend"],
    queryFn: () => hole<{ laufend: Buchung | null }>("/zeiten/laufend/"),
    // Die Uhr im Kopf muss auch stimmen, wenn woanders gestartet wurde.
    refetchInterval: 60_000,
  });

export const useBuchungen = (parameter: Record<string, string> = {}) => {
  const frage = new URLSearchParams(parameter).toString();
  return useQuery({
    queryKey: ["zeiten", parameter],
    queryFn: () => hole<Buchung[]>(`/zeiten/${frage ? `?${frage}` : ""}`),
  });
};

/**
 * Die eigenen Entwürfe — abgeschnittene Clock-outs, die noch bestätigt
 * werden wollen. Eigener Abruf, **nicht** aus der Monatsliste gefiltert:
 * Die Übersicht meldet alle offenen, die Liste zeigt nur den gewählten
 * Monat. Ein Entwurf vom Monatsende stand dann in der Übersicht und war in
 * der Zeitliste nicht zu finden (Bernd, 2026-11-03).
 *
 * Der Schlüssel beginnt mit „zeiten", damit `useNeuLaden` ihn nach dem
 * Bestätigen mit verwirft.
 */
export const useEntwuerfe = () =>
  useQuery({
    queryKey: ["zeiten", "entwuerfe"],
    queryFn: () => hole<Buchung[]>("/zeiten/entwuerfe/"),
  });

export type Teammitglied = {
  id: number;
  name: string;
  initialen: string;
  farbe: string;
  funktion: string;
  email: string;
  is_active: boolean;
  rolle: "admin" | "bearbeiter" | "leser" | null;
};

export const useTeam = () =>
  useQuery({ queryKey: ["team"], queryFn: () => hole<Teammitglied[]>("/nutzer/") });

export const useOrganisationen = () =>
  useQuery({ queryKey: ["organisationen"], queryFn: () => hole<Organisation[]>("/organisationen/") });

export const useKontakte = () =>
  useQuery({ queryKey: ["kontakte"], queryFn: () => hole<Kontakt[]>("/kontakte/") });

export const useEvents = () =>
  useQuery({ queryKey: ["events"], queryFn: () => hole<Event[]>("/events/") });

export const useMeetings = () =>
  useQuery({ queryKey: ["meetings"], queryFn: () => hole<Meeting[]>("/meetings/") });

/** Ein Thema für ein Praktikum — eine der Haupt-Aufgabenstellungen. */
export type Praktikumsthema = {
  id: number;
  titel: string;
  kurzbeschreibung: string;
  /** Ein Punkt je Zeile. */
  punkte: string;
  /** Der Text aus dem LLM, mit seinen `#`-Überschriften. */
  ausschreibung: string;
  /** Der Auftrag an das LLM — vom Server geschrieben, siehe services/ausschreibung.py. */
  auftrag: string;
  /** `"JJJJ-MM-TT"` oder null — archivierte stehen nicht in der Liste. */
  archiviert_am: string | null;
  geaendert_am: string;
};

export const usePraktikumsthemen = () =>
  useQuery({
    queryKey: ["praktikumsthemen"],
    queryFn: () => hole<Praktikumsthema[]>("/praktikumsthemen/"),
  });

/** Wie groß ein To-Do ist — vom Vormittag bis „größer". Siehe `UMFAENGE` in basis/module.ts. */
export type Umfang = "vormittag" | "tag" | "woche" | "gross";

/** Ein To-Do für Praktikanten — getrennt von den Haupt-Aufgabenstellungen. */
export type Nebenaufgabe = {
  id: number;
  titel: string;
  beschreibung: string;
  umfang: Umfang;
  /** `"JJJJ-MM-TT"` oder null — erledigte stehen nicht in der Liste. */
  erledigt_am: string | null;
  geaendert_am: string;
};

export const useNebenaufgaben = () =>
  useQuery({
    queryKey: ["nebenaufgaben"],
    queryFn: () => hole<Nebenaufgabe[]>("/nebenaufgaben/"),
  });

/* --- Designentscheidungen ------------------------------------------------- */

export type Entscheidungsstand = "entwurf" | "entschieden" | "ersetzt";

/**
 * Eine begründete Designentscheidung. `nummer` vergibt der Server und gibt
 * sie nie ein zweites Mal aus; `kennung` ist „DE-007".
 */
export type Designentscheidung = {
  id: number;
  nummer: number;
  kennung: string;
  titel: string;
  stand: Entscheidungsstand;
  /** `"JJJJ-MM-TT"` oder null. */
  entschieden_am: string | null;
  entschieden_von: string;
  ausgangslage: string;
  alternativen: string;
  entscheidung: string;
  begruendung: string;
  sicherheit: string;
  /** Ein Verweis je Zeile. */
  verweise: string;
  /** Die Pflichtfelder, die für „entschieden" noch leer sind — die Regel steht am Server. */
  fehlt: string[];
  geaendert_am: string;
};

/* --- Stückliste ----------------------------------------------------------- */

/** Siehe `Bauteilart` in socos/models.py. */
export type Bauteilart = "druck" | "kauf" | "norm" | "platine" | "kabel";

export type Bauteilbestellung = {
  id: number;
  bauteil: number;
  bauteil_name: string;
  bestellt_am: string;
  menge: number;
  /** Null, solange es unterwegs ist. */
  geliefert_am: string | null;
  notiz: string;
};

export type Bauteil = {
  id: number;
  stueckliste: number;
  /** Der Name im CAD; leer bei einem Teil, das von Hand dazukam. */
  schluessel: string;
  baugruppe: string;
  name: string;
  art: Bauteilart;
  menge: number;
  /** Falsch, wenn das Teil beim letzten Abgleich nicht mehr im CAD stand. */
  im_cad: boolean;
  notiz: string;
  /** Was eine Sammelzeile zusammenfasst, aus dem CAD; leer bei einem einzelnen Teil. */
  bestandteile: Bestandteil[];
  /** Ob Lager und Bestellungen gepflegt werden. */
  verfolgt: boolean;
  lager: number;
  bedarf: number;
  /** Nur bei verfolgten Teilen, sonst null. */
  unterwegs: number | null;
  fehlt: number | null;
  letzte_bestellung: string | null;
  /** Das gewählte Produkt mit dem Stückpreis, der beim Bedarf gilt; sonst null. */
  produkt: { id: number; name: string; preis: string | null } | null;
  /** Menge je Gerät × Preis des gewählten Produkts; null, solange einer fehlt. */
  preis_je_geraet: string | null;
};

export type Bestandteil = { name: string; baugruppe: string; menge: number };

export type Bauteilprodukt = {
  id: number;
  bauteil: number;
  name: string;
  hersteller: string;
  link: string;
  /** Je Stück, netto; bei einer Sammelzeile je Satz. Gilt ab 1 Stück. */
  preis: string | null;
  /** Weitere Staffeln, nach „ab" sortiert; welche gilt, sagt der Bedarf. */
  staffeln: Preisstaffel[];
  notiz: string;
  gewaehlt: boolean;
};

export type Preisstaffel = { ab: number; preis: string };

export type Bauteilseite = Bauteil & { bestellungen: Bauteilbestellung[]; produkte: Bauteilprodukt[] };

export type Stueckliste = { id: number; name: string; geraete: number; quelle: string; abgeglichen_am: string | null };

/** Was ein Gerät kostet — `services/stueckliste.geraetekosten`. */
export type Geraetekosten = {
  je_geraet: string;
  geraete: number;
  gesamt: string;
  /** Teile im Gerät, bei denen noch kein Preis steht. */
  ohne_preis: number;
  /** Teuerstes zuerst; nur Teile mit Preis. */
  posten: { bauteil: number; name: string; betrag: string }[];
};

export type Stuecklistenseite = Stueckliste & { bauteile: Bauteil[]; verlauf: Bauteilbestellung[]; kosten: Geraetekosten };

export const useStuecklisten = () =>
  useQuery({ queryKey: ["stuecklisten"], queryFn: () => hole<Stueckliste[]>("/stuecklisten/") });

export const useStueckliste = (id: number | undefined) =>
  useQuery({
    queryKey: ["stuecklisten", id],
    queryFn: () => hole<Stuecklistenseite>(`/stuecklisten/${id}/`),
    enabled: id !== undefined,
  });

export const useBauteil = (id: number) =>
  useQuery({ queryKey: ["bauteile", id], queryFn: () => hole<Bauteilseite>(`/bauteile/${id}/`) });

export const useDesignentscheidungen = () =>
  useQuery({
    queryKey: ["designentscheidungen"],
    queryFn: () => hole<Designentscheidung[]>("/designentscheidungen/"),
  });

/* --- Thoughts (im Code: die Lagekarte) ----------------------------------- */

/**
 * Ein Themenfeld in Thoughts. `farbe` ist einer der acht Thementöne (1–8).
 * Ein abgeschlossenes Thema steht samt Schritten nicht mehr auf der Karte.
 */
export type Lagethema = { id: number; name: string; farbe: number; x: number; y: number; abgeschlossen_am: string | null };

export type Schrittart = "schritt" | "warten" | "entscheidung" | "termin";

/**
 * Ein Schritt. Nur zwei Status — ob er wartet oder als Nächstes frei ist,
 * rechnet `basis/lagekarte.ts` aus den Verbindungen.
 */
export type Lageschritt = {
  id: number;
  thema: number | null;
  titel: string;
  art: Schrittart;
  status: "offen" | "erledigt";
  frist: string | null;
  notiz: string;
  x: number;
  y: number;
};

/** „`nach` hängt an `von`". */
export type Lageverbindung = { id: number; von: number; nach: number; text: string };

export type Karte = { themen: Lagethema[]; schritte: Lageschritt[]; verbindungen: Lageverbindung[] };

/* Eine Abfrage für die ganze Karte: Die drei Listen gehören zusammen, und ein
   Pfeil, der vor seinem Schritt ankommt, zeigte ins Leere. */
export const useLagekarte = () =>
  useQuery({
    queryKey: ["lagekarte"],
    queryFn: async (): Promise<Karte> => {
      const [themen, schritte, verbindungen] = await Promise.all([
        hole<Lagethema[]>("/lagethemen/"),
        hole<Lageschritt[]>("/lageschritte/"),
        hole<Lageverbindung[]>("/lageverbindungen/"),
      ]);
      return { themen, schritte, verbindungen };
    },
  });

/* --- Förderungen ------------------------------------------------------------ */

/** „verfallen" heißt: nie eingereicht — die Ausschreibung schloss vorher. */
export type Antragsstand = "entwurf" | "eingereicht" | "bewilligt" | "abgelehnt" | "verfallen";

/** Ein Arbeitspaket eines Antrags. Die Laufzeit in Projektmonaten (M1 …). */
export type Foerderpaket = {
  id: number;
  antrag: number;
  titel: string;
  ziel: string;
  ergebnis: string;
  von: number;
  bis: number;
  /** Pauschalbetrag als Zeichenkette, z. B. "12000.00" — oder keiner. */
  betrag: string | null;
  reihenfolge: number;
  stunden: Foerderstunden[];
  /** Gerechnet in socos/services/foerderung.py: Stunden mal Satz, Posten, Pauschale. */
  kosten: { stunden: string; personal: string; sach: string; gesamt: string };
};

/**
 * Wie viele Stunden eine Person in einem Paket plant — entweder ein Nutzer
 * oder ein Name ohne Konto („N. N."), nie beides. `name` sagt, wie sie heißt.
 */
export type Foerderstunden = {
  id: number;
  paket: number;
  nutzer: number | null;
  person: string;
  name: string;
  stunden: string;
};

/** Eine Sachposition eines Antrags — einem Paket zugeordnet oder nicht. */
export type Foerderposten = {
  id: number;
  antrag: number;
  paket: number | null;
  bezeichnung: string;
  betrag: string;
  reihenfolge: number;
};

/** Ein Textabschnitt eines Antrags — „Kostenprognose Regelbetrieb". */
export type Foerderabschnitt = { id: number; antrag: number; titel: string; text: string; reihenfolge: number };

/** Die Kalkulation eines Antrags, alles Geld als Zeichenkette. */
export type Antragskosten = {
  stunden: string;
  personal: string;
  sach: string;
  pauschal: string;
  direkt: string;
  gemeinkosten: string;
  gesamt: string;
  zuschuss: string;
  eigenmittel: string;
};

/** Ein Punkt der Antragsreife — gerechnet in socos/services/foerderung.py. */
export type Reifepunkt = { schluessel: string; text: string; erfuellt: boolean; hinweis: string };

export type Foerderantrag = {
  id: number;
  programm: number;
  nummer: number;
  titel: string;
  stand: Antragsstand;
  foerderwerber: string;
  /** Beim Drittleister liefern wir einem anderen Förderwerber zu. */
  rolle: "foerderwerber" | "drittleister";
  /** Ob die Stunden in die Kalkulation gehen — beim Drittleister sind sie geschätzter Aufwand. */
  stunden_sind_geld: boolean;
  /** Geplanter Beginn — M1 fängt an diesem Tag an. */
  beginn: string | null;
  /** Geplantes Ende; mit dem Beginn der Förderzeitraum, der Rahmen des Zeitplans. */
  ende: string | null;
  /**
   * Die Förderplanung: wann wir schreiben, einreichen, entschieden wird. Vor
   * dem Ereignis die Frist oder Erwartung, danach der Tag.
   */
  schreiben_ab: string | null;
  einreichung: string | null;
  entscheidung: string | null;
  /** 1 ist das Wichtigste; leer heißt: nicht im Fokus. */
  prioritaet: number | null;
  /** Ein Satz neben dem Balken. */
  vermerk: string;
  beschreibung: string;
  /** Die Texte, die das Programm verlangt — je Antrag frei angelegt, in ihrer Reihenfolge. */
  abschnitte: Foerderabschnitt[];
  /** Eine Zeile je Punkt; „✓ " davor heißt: ist da. */
  datenbedarf: string;
  /** Leer heißt: nicht gefragt (siehe socos/services/foerderung.py). */
  stundensatz: string | null;
  gemeinkosten: string | null;
  foerderquote: string | null;
  pakete: Foerderpaket[];
  posten: Foerderposten[];
  kosten: Antragskosten;
  summe: string;
  /** Der Förderzeitraum in Monaten, wenn er feststeht — sonst bis zum Ende des letzten Pakets. */
  laufzeit: number;
  /** Wie viele Projektmonate Beginn bis Ende umfassen; leer, solange eins davon fehlt. */
  rahmen: number | null;
  /** In welchem Monat das letzte Paket endet. */
  paketende: number;
  reife: Reifepunkt[];
  /** Was das Online-Formular höchstens nimmt. */
  zeichen: { titel: number; beschreibung: number };
  geaendert_am: string;
};

export type Foerderfrage = {
  id: number;
  programm: number;
  frage: string;
  antwort: string;
  /** Abgehakt — unabhängig davon, ob schon ein Antworttext dasteht. */
  beantwortet: boolean;
  quelle: string;
  reihenfolge: number;
  geaendert_am: string;
};

/** Wer fördert — FFG, aws, KWF, ein Land. */
export type Foerdergeber = {
  id: number;
  name: string;
  kurz: string;
  link: string;
  beschreibung: string;
  /** Dasselbe Haus unter Kontakte — dort stehen Personen und Verlauf. */
  organisation: number | null;
};

export type Foerderprogramm = {
  id: number;
  /** Der Fördergeber, unter dem das Programm steht. */
  geber: number;
  name: string;
  stelle: string;
  link: string;
  max_foerderung: string | null;
  max_monate: number | null;
  /** Eine Zeile je Punkt: „Begriff: Erklärung". */
  steckbrief: string;
  fragen: Foerderfrage[];
  antraege: Foerderantrag[];
};

/* Eine Abfrage für das ganze Modul: Programm, Fragen, Anträge, Pakete. */
export const useFoerderungen = () =>
  useQuery({ queryKey: ["foerderungen"], queryFn: () => hole<Foerderprogramm[]>("/foerderprogramme/") });

/** Ein Antrag, wie die Auslastung ihn nennt — Kopf ohne Texte und Kalkulation. */
export type Auslastungsantrag = {
  id: number;
  titel: string;
  nummer: number;
  stand: Antragsstand;
  rolle: Foerderantrag["rolle"];
  beginn: string | null;
  ende: string | null;
  geber: number;
  /** Kürzel, sonst der Name. */
  geber_name: string;
  programm: number;
  programm_name: string;
  stunden: string;
};

/** Ein Paket auf der Kalenderachse; `von` und `bis` sind Monate wie „2027-03". */
export type Auslastungspaket = { id: number; titel: string; ergebnis: string; von: string; bis: string; stunden: string };

/** Eine Person der Auslastung: `n<id>` ist ein Nutzer, `p:<Name>` jemand ohne Konto. */
export type Auslastungsperson = {
  schluessel: string;
  nutzer: number | null;
  name: string;
  voller_name: string;
  kapazitaet: string | null;
  stunden: string;
  /** Je Monat die Stunden und der Anteil an der Kapazität in ganzen Prozent — ohne Kapazität `null`. */
  je_monat: Record<string, { stunden: string; anteil: string | null }>;
};

/** Gerechnet in socos/services/foerderung.py (`auslastung`) — die Seite summiert nichts selbst. */
export type Foerderauslastung = {
  staende: Antragsstand[];
  /** Lückenlos vom ersten bis zum letzten Paketmonat — und immer über den laufenden Monat. */
  monate: string[];
  /** Der laufende Monat, „2026-10". */
  heute: string;
  antraege: (Auslastungsantrag & { pakete: Auslastungspaket[]; je_monat: Record<string, string> })[];
  /** Ohne Beginn: kein Platz auf der Achse, in keiner Summe. */
  ohne_termin: (Auslastungsantrag & { laufzeit: number })[];
  personen: Auslastungsperson[];
  je_monat: Record<string, string>;
  /** Die Kapazität aller zusammen je Monat — oder keine. */
  kapazitaet: string | null;
  /** Die feinste Ebene: Monat · Antrag · Paket · Person. */
  verteilung: { monat: string; antrag: number; paket: number; person: string; stunden: string }[];
};

export type Foerderkapazitaet = { id: number; nutzer: number; stunden_je_monat: string };

/* Unter dem Schlüssel der Förderungen: `neuLaden` verwirft sie mit, sobald
   irgendwo ein Antrag, ein Paket oder eine Stunde geändert wird. Beim
   Umschalten der Stände bleibt die vorige Antwort stehen, bis die neue da ist —
   sonst verschwände mit den Zahlen auch der Schalter, auf den man gerade
   getippt hat. */
export const useFoerderauslastung = (staende: Antragsstand[]) =>
  useQuery({
    queryKey: ["foerderungen", "auslastung", staende],
    queryFn: () => hole<Foerderauslastung>(`/foerderauslastung/?stand=${staende.join(",")}`),
    placeholderData: keepPreviousData,
  });

export const useFoerderkapazitaeten = () =>
  useQuery({
    queryKey: ["foerderungen", "kapazitaeten"],
    queryFn: () => hole<Foerderkapazitaet[]>("/foerderkapazitaeten/"),
  });

/* Unter demselben Schlüssel wie die Programme — `neuLaden` verwirft beide. */
export const useFoerdergeber = () =>
  useQuery({ queryKey: ["foerderungen", "geber"], queryFn: () => hole<Foerdergeber[]>("/foerdergeber/") });

/* --- Projektplanung ------------------------------------------------------- */

/** Wo eine Aufgabe steht — gerechnet am Server (`services/planung.lage`). */
export type Aufgabenlage = "erledigt" | "ohne_termin" | "ueberfaellig" | "laeuft" | "steht_an";

export type Planungsaufgabe = {
  id: number;
  paket: number;
  titel: string;
  erledigt: boolean;
  reihenfolge: number;
  von: string | null;
  bis: string | null;
  stunden: string | null;
  verantwortlich: number | null;
  verantwortlich_name: string;
  lage: Aufgabenlage;
};

/** Eine Person in einem Paket: Soll (aus Antrag oder Pensum — oder keines) und was sie gebucht hat. */
export type Planungsperson = { nutzer: number | null; name: string; soll: string | null; gebucht: string };

export type Planungspaket = {
  id: number;
  titel: string;
  status: string;
  beschreibung: string;
  foerderpaket: number | null;
  /** Woher das Soll kommt: aus dem Antrag, sobald ein Antragspaket zugeordnet ist, sonst aus dem Pensum. */
  soll_quelle: "antrag" | "pensum";
  soll: string;
  gebucht: string;
  /** Was laut Antrag bis heute gearbeitet sein sollte — nur mit Zeitraum aus dem Antrag. */
  soll_bis_heute: string | null;
  personen: Planungsperson[];
  /** Der Zeitraum, den die Aufgaben belegen. */
  plan_von: string | null;
  plan_bis: string | null;
  aufgaben_stunden: string;
  aufgaben: Planungsaufgabe[];
};

export type Antragspaket = {
  id: number;
  nummer: number;
  titel: string;
  ziel: string;
  ergebnis: string;
  monat_von: number;
  monat_bis: number;
  von: string | null;
  bis: string | null;
  stunden: string;
};

/** Eine Rechnung einer Phase. Ob sie anrechenbar ist, sagt der Server — aus dem Betrag. */
export type Projektkosten = { id: number; text: string; betrag: string; anrechenbar: boolean; erstellt_am: string };

export type Phasenkosten = {
  /** Der Rahmen der Phase („7000.00"), oder null, solange keiner gesetzt ist. */
  rahmen: string | null;
  /** Ab hier — ausschließlich — zählt eine Rechnung: „200". */
  anrechenbar_ueber: string;
  posten: Projektkosten[];
  ausgegeben: string;
  anrechenbar: string;
  /** Das Anrechenbare, beim Rahmen gedeckelt. Ohne Rahmen null. */
  im_rahmen: string | null;
};

export type Planung = {
  heute: string;
  phase: {
    id: number;
    titel: string;
    von: string | null;
    bis: string | null;
    stand: Projektphase["stand"];
    projekt: number;
    projekt_titel: string;
    foerderantrag: number | null;
  };
  antrag: {
    id: number;
    titel: string;
    stand: Antragsstand;
    beschreibung: string;
    programm: number;
    programm_name: string;
    geber: number;
    geber_name: string;
    beginn: string | null;
    /** Der Antrag hat keinen Beginn; gerechnet wird mit dem der Phase. */
    beginn_aus_phase: boolean;
    abschnitte: { titel: string; text: string }[];
    pakete: Antragspaket[];
  } | null;
  /** Die Rechnungen der Phase und ihre Summen — gerechnet in `socos/services/kosten.py`. */
  kosten: Phasenkosten;
  achse: { von: string; bis: string };
  pakete: Planungspaket[];
  /** Was als Nächstes ansteht — Kennungen von Aufgaben, in der Reihenfolge, in der sie dastehen. */
  naechste: number[];
  summen: {
    soll: string;
    gebucht: string;
    soll_bis_heute: string | null;
    aufgaben_stunden: string;
    aufgaben: number;
    erledigt: number;
    ohne_termin: number;
  };
};

export const usePlanung = (phase: number) =>
  useQuery({ queryKey: ["planung", phase], queryFn: () => hole<Planung>(`/planung/${phase}/`) });

/* --- Runway-Planung -------------------------------------------------------- */

export type Szenario = "konservativ" | "basis" | "optimistisch";

/** Eine Zahl, wie sie im Plan steht: als Zahl, oder leer aus einem geleerten Feld. */
export type Planzahl = number | "";

/**
 * Der Plan — ein Dokument im Format des Runway-Planers, aus dem das Modul
 * stammt (siehe `Runwayplan` in socos/models.py). Die Feldnamen sind die des
 * Planers, damit Export und Import zwischen beiden gehen.
 */
export type Runwayplan = {
  v: 2;
  settings: {
    company: string; start: string; months: number; cash: Planzahl; buffer: Planzahl; lnk: Planzahl;
    sonder: boolean; raise: Planzahl; bridgeGroup: number; ust: boolean; uva: "monat" | "quartal";
    contingency: Planzahl; rebase: boolean;
  };
  neufoeg: { aktiv: boolean; gruendung: string; satz: Planzahl; check: Record<string, boolean> };
  fp: { aktiv: boolean; satz: Planzahl; monat: number };
  baseline: { savedAt: string; scenario: string; keys: string[]; cash: number[] } | null;
  notes: string;
  foerderungen: { id: string; name: string; geber: string; tranchen: Planeintrag[] }[];
  investments: Planeintrag[];
  umsaetze: Planeintrag[];
  team: Planeintrag[];
  kosten: Planeintrag[];
  darlehen: Planeintrag[];
};

/** Ein Eintrag einer Liste — die Felder je Art stehen in ansichten/Runway.tsx. */
export type Planeintrag = { id: string; [feld: string]: unknown };

/** Ein Monat der Rechnung. Geld als Zeichenkette (Decimal), siehe CLAUDE.md. */
export type Runwaymonat = {
  i: number;
  key: string;
  foerd: string; fp: string; inv: string; ums: string; ustIn: string; darl: string; kredit: string; uvaIn: string;
  team: string; kosten: string; vst: string; foerdBack: string; tilg: string; uvaOut: string;
  neuf: string; neufPot: string;
  inSum: string; outSum: string; net: string; open: string; planCash: string; cash: string;
  kostCat: Record<string, string>;
  head: number;
  ist: string | null;
  ist_datum: string | null;
  ev: { t: string; v: string }[];
};

/** Gerechnet in socos/services/runway.py — die Seite rechnet nichts davon nach. */
export type Runwayrechnung = {
  szenario: Szenario;
  leer: boolean;
  A: Runwaymonat[];
  /** Der Kontostand ohne Gesellschafterdarlehen, je Monat. */
  Z: string[];
  sug: { i: number; amount: string; before: string }[];
  fpBase: Record<string, string>;
  kpi: {
    neg: number | null; low: number | null; negZ: number | null; need: string; mi: number;
    burn: string; be: number | null; gdSum: string; gdN: number; hasGD: boolean;
  };
  jahre: {
    y: number; von: number; bis: number; monate: number; sum: Record<string, string>;
    cat: Record<string, string>; end: string; head: number; vat: string;
  }[];
  neufoeg: { G: number | null; personen: { id: string; mo: number; sum: string; first: boolean }[] };
  abgeleitet: { foerderung: Record<string, string>; agKosten: Record<string, string>; teamJahr: string };
};

export type Runway = { plan: Runwayplan; stand: string | null; darf_schreiben: boolean; rechnung: Runwayrechnung };

/* Beim Umschalten des Szenarios bleibt die vorige Antwort stehen, bis die
   neue da ist — sonst verschwände mit den Zahlen auch der Schalter. */
export const useRunway = (szenario: Szenario) =>
  useQuery({
    queryKey: ["runway", szenario],
    queryFn: () => hole<Runway>(`/runway/?szenario=${szenario}`),
    placeholderData: keepPreviousData,
  });

/**
 * Nach jeder Änderung werden **alle** betroffenen Abrufe verworfen.
 *
 * Gezielt einzelne Einträge im Zwischenspeicher zu ändern wäre schneller und
 * eine zweite Stelle, an der steht, was eine Buchung mit einer Projektsumme
 * macht. Die beiden laufen auseinander.
 */
export function useNeuLaden() {
  const speicher = useQueryClient();
  return () => {
    for (const schluessel of [
      "dashboard", "projekte", "zeiten", "laufend", "kontakte", "organisationen",
      "events", "meetings", "team", "ich", "protokoll", "rueckmeldungen", "aufgaben",
      "praktikumsthemen", "nebenaufgaben", "designentscheidungen", "stuecklisten", "bauteile", "lagekarte", "foerderungen", "planung", "runway",
    ]) {
      speicher.invalidateQueries({ queryKey: [schluessel] });
    }
  };
}

/**
 * Die eigene Übersicht speichern.
 *
 * **Sofort im Zwischenspeicher, dann am Server** — und nicht über `useNeuLaden`:
 * Ein gezogener Baustein, der erst nach der Antwort an seinem Platz steht,
 * springt sichtbar zurück und wieder hin. Und alle Abrufe zu verwerfen, weil
 * jemand eine Kachel verschoben hat, lüde jeden Baustein der Seite neu.
 * Geht das Speichern schief, kommt der Stand vom Server zurück.
 */
export function useUebersichtSpeichern() {
  const speicher = useQueryClient();
  return useMutation({
    mutationFn: (bausteine: Platz[]) =>
      hole<Anordnung>("/ich/uebersicht/", { method: "PUT", body: JSON.stringify({ bausteine }) }),
    onMutate: (bausteine) => {
      speicher.setQueryData<Ich>(["ich"], (ich) =>
        ich && { ...ich, uebersicht: { bausteine, eigen: bausteine.length > 0 } },
      );
    },
    onSuccess: (anordnung) => {
      speicher.setQueryData<Ich>(["ich"], (ich) => ich && { ...ich, uebersicht: anordnung });
    },
    onError: () => speicher.invalidateQueries({ queryKey: ["ich"] }),
  });
}

export function useSchreiben<T = unknown>(
  pfad: (argument: never) => string,
  methode: "POST" | "PATCH" | "DELETE" = "POST",
) {
  const neuLaden = useNeuLaden();
  return useMutation({
    mutationFn: ({ daten, ...rest }: { daten?: unknown } & Record<string, unknown>) =>
      hole<T>(pfad(rest as never), {
        method: methode,
        body: daten === undefined ? undefined : JSON.stringify(daten),
      }),
    onSuccess: neuLaden,
  });
}
