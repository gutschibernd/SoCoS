/**
 * Die Zeichen der Oberfläche — selbst gezeichnet, keine Bibliothek.
 *
 * Eine Icon-Bibliothek brächte tausend Zeichen für die fünfzehn, die hier
 * gebraucht werden, und diktierte nebenbei ihren Strich. Stattdessen: **ein**
 * Raster (24), **eine** Strichstärke, Farbe immer `currentColor` — die Regeln
 * dafür stehen in stil/bausteine.css, damit sie nicht je Zeichen abweichen
 * können.
 *
 * Die Zeichen sind `aria-hidden`. Sie stehen entweder neben ihrer Beschriftung
 * — dann läse ein Screenreader sie doppelt — oder allein in einem Knopf, und
 * der trägt dann ein `aria-label`. Ein Zeichen ohne beides gibt es nicht.
 *
 * Das Signet der Marke ist **kein** Zeichen aus dieser Datei: Es ist farbig,
 * fest, und steht als Bild in statisch/favicon.svg.
 */

export type ZeichenName =
  | "dashboard"
  | "projekt"
  | "zeit"
  | "aufgaben"
  | "kontakte"
  | "event"
  | "meeting"
  | "plus"
  | "kreuz"
  | "hoch"
  | "runter"
  | "zeiger"
  | "punkte"
  | "stift"
  | "korb"
  | "start"
  | "stopp"
  | "pdf"
  | "haken"
  | "achtung"
  | "zahnrad"
  | "abmelden"
  | "brief"
  | "hoerer"
  | "fahne"
  | "zuhause"
  | "mehr"
  | "buch"
  | "sprechblase"
  | "stecker"
  | "idee"
  | "module"
  | "mappe"
  | "thoughts"
  | "foerderung"
  | "kopie"
  | "lupe"
  | "saeulen"
  | "archiv"
  | "gantt"
  | "kurve"
  | "schild"
  | "griff"
  | "info"
  | "herunter"
  | "hinauf"
  | "flamme"
  | "tief"
  | "waage"
  | "bruecke"
  | "muenze"
  | "diamant"
  | "wagen"
  | "klammer";

/**
 * Alles liegt zwischen 4 und 20, damit der halbe Strich (1) an keiner Kante
 * abgeschnitten wird.
 *
 * `projekt` ist mit Absicht die Abstufung aus dem Signet: vier Ebenen,
 * Projekt · Bereich · Arbeitspaket · Unteraufgabe. Wer die Marke kennt,
 * erkennt in der Navigation dasselbe Bild wieder.
 */
const PFADE: Record<ZeichenName, string> = {
  dashboard: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  projekt: "M4 5h16M4 10h12M4 15h8M4 20h4",
  zeit: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 12V6.5M12 12h4.5",
  // Zwei Haken und zwei Zeilen daneben — eine abgehakte Liste. Kein Blatt
  // mit Kästchen: Bei 18 px wird aus dem Kästchen ein Punkt, und aus dem
  // Haken darin nichts mehr.
  aufgaben: "M4 7.5l2 2 3.5-3.5M4 16.5l2 2 3.5-3.5M13 8h7M13 17h7",
  kontakte: "M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M4.5 20.5c0-4.1 3.4-6.5 7.5-6.5s7.5 2.4 7.5 6.5",
  // Ein Blatt mit Kopfzeile und zwei Reitern — kein Kalender mit Gitter: Bei
  // 18 px zerfällt ein Gitter zu Grau. Die Kopfzeile allein trägt das Bild.
  event: "M4 6.5h16v14H4zM4 11h16M8.5 3.5v5M15.5 3.5v5",
  plus: "M12 5v14M5 12h14",
  kreuz: "M6 6l12 12M18 6L6 18",
  hoch: "M12 20V4M5 11l7-7 7 7",
  runter: "M12 4v16M5 13l7 7 7-7",
  zeiger: "M9 4l8 8-8 8",
  stift: "M4 20h4L20 8l-4-4L4 16v4zM14 6l4 4",
  korb: "M4 6.5h16M9 6.5V3.5h6v3M6.5 6.5l1 14h9l1-14",
  start: "M8 5l11 7-11 7z",
  stopp: "M6.5 6.5h11v11h-11z",
  pdf: "M14 3H6.5v18h11V6.5L14 3zM14 3v3.5h3.5M12 11.5v5M9.5 14l2.5 2.5 2.5-2.5",
  haken: "M4 12.5l5.5 5.5L20 7",
  achtung: "M12 3.5L22 20.5H2zM12 10v4.5M12 17.6v1.2",
  // Ring, Nabe und acht Zähne — alle Zähne gleich lang, damit das Zeichen bei
  // 16 px nicht ausfranst. Ein nachgezeichnetes Zahnrad mit Kontur hätte bei
  // dieser Größe nur noch Grau ergeben.
  zahnrad:
    "M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M12 5.5V4M12 18.5V20M5.5 12H4M18.5 12H20M16.6 7.4l1.06-1.06M7.4 16.6l-1.06 1.06M7.4 7.4L6.34 6.34M16.6 16.6l1.06 1.06",
  // Ein Rahmen, der nach rechts offen ist, und ein Pfeil, der dort hinaus
  // geht. Kein Schlüssel und kein Schalter: Beide bedeuten ebenso gut
  // „sperren" oder „ausschalten" — hier geht jemand hinaus, sonst nichts.
  abmelden: "M12 4.5H4.5v15H12M10 12h9.5M16 8.5l3.5 3.5-3.5 3.5",
  // Umschlag mit einem Knick statt zwei sich kreuzenden Linien: Bei 14 px in
  // der Personenkachel wird aus dem gekreuzten Umschlag ein Fleck.
  brief: "M4 6.5h16v11H4zM4 7l8 6 8-6",
  // Ein Hörer, auf die Grundform reduziert — Bogen mit zwei Enden. Der
  // klassische gedrehte Telefonhörer braucht Rundungen, die bei dieser Größe
  // ineinanderlaufen.
  hoerer:
    "M8.5 4.5H5.2a1.2 1.2 0 0 0-1.2 1.3c.5 7.3 6.2 13 13.5 13.5a1.2 1.2 0 0 0 1.3-1.2v-3.3l-4-1.4-2 2a14.5 14.5 0 0 1-5.9-5.9l2-2z",
  // Eine Fahne an einem Mast: „hier war das". Kein Ortsnadel-Zeichen — die
  // Person wurde auf einem Anlass kennengelernt, nicht an einem Ort.
  fahne: "M6 20.5V4M6 4.5h12l-2.5 4 2.5 4H6",
  /* „start" ist schon das Dreieck, mit dem die Uhr losgeht — der Menüeintrag
     zur Startseite braucht deshalb einen eigenen Namen. */
  zuhause: "M3.5 11L12 3.5l8.5 7.5V20.5h-17zM9.5 20.5v-6h5v6",
  /* Nur am Handy: der fünfte Platz in der Fußleiste, hinter dem steht, was
     dort nicht mehr hinpasst. */
  mehr: "M4 6.5h16M4 12h16M4 17.5h16",
  /* „…" an einer Zeile: das Seltene dahinter. Nicht „mehr" — die drei
     Striche sind am Handy schon das Menü der Fußleiste. Mit eckigem
     Linienende werden die kurzen Striche zu Punkten. */
  punkte: "M5 12h1M11.5 12h1M18 12h1",
  /* Der Griff zum Ziehen: zwei Reihen zu drei Punkten, aufrecht — dasselbe
     Bild wie „punkte", nur um Längs- statt Querlage, damit es als „hier
     anfassen" und nicht als „mehr" gelesen wird. */
  griff: "M9 6h1M14 6h1M9 12h1M14 12h1M9 18h1M14 18h1",
  /* Ein aufgeschlagenes Buch, zwei Seiten am Falz. Kein „i" im Kreis: Das
     stand bis hierher als Fragezeichen neben jeder Beschriftung und heißt
     „eine Erklärung an dieser Stelle" — hier geht es zu allen. */
  buch: "M12 7.5v12M12 7.5C12 6.4 10.2 5 7.5 5H4v12h3.5c2.7 0 4.5 1.4 4.5 2.5M12 7.5C12 6.4 13.8 5 16.5 5H20v12h-3.5c-2.7 0-4.5 1.4-4.5 2.5",
  /* Eine Sprechblase mit Zipfel nach links unten — „jemand sagt etwas". Der
     Zipfel sitzt am Rand und nicht in der Mitte: mittig wird er bei 18 px zu
     einem Zacken, den man für einen Fehler im Strich hält. */
  sprechblase: "M4 5h16v11H9l-4 4v-4H4z",
  /* Ein Stecker mit zwei Stiften und Kabel — „hier wird etwas angeschlossen".
     Kein Kettenglied: das heißt im Netz „Link", und der ist hier nur das
     Mittel, nicht die Sache. */
  stecker: "M9 4v3.5M15 4v3.5M6.5 7.5h11V11a5.5 5.5 0 0 1-11 0zM12 16.5V20",
  /* Dieselbe Blase mit zwei Zeilen darin — „es wird geredet und mitgeschrieben".
     Sie muss neben `sprechblase` (Wünsche & Fehler) im selben Menü noch
     unterscheidbar sein; zwei Blasen übereinander waren es bei 18 px nicht. */
  meeting: "M4 5h16v11H9l-4 4v-4H4zM7.5 8.5h9M7.5 12h5.5",
  /* Eine Glühbirne: Kolben als voller Kreis, darunter zwei Striche als Sockel.
     Kein Kolben mit eingezogenem Hals — der Einzug braucht zwei Bögen, die bei
     18 px ineinanderlaufen, und übrig bleibt ein Fleck mit Strichen. Der Kreis
     bleibt ein Kreis. */
  idee: "M12 4a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11M9.5 17.5h5M10.7 20h2.6",
  // Vier Bausteine, einer davon gedreht: Werkzeuge, die man dazusteckt.
  module: "M4 4h6.5v6.5H4zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5zM16.75 4L20 7.25l-3.25 3.25-3.25-3.25z",
  // Eine Aktentasche — für die Praktikanten. Der Strich quer durch ist
  // der Verschluss; ohne ihn liest sich das Zeichen bei 18 px als Kalender.
  mappe: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  // Eine Mitte und drei Themen darum, jedes mit seinem Strich dorthin — die
  // Sternkarte im Kleinen. Drei und nicht vier: Symmetrisch wird daraus bei
  // 18 px ein Kreuz, und ein Kreuz heißt „schließen".
  thoughts: "M10 10h4v4h-4zM4 4h4v4H4zM16 4h4v4h-4zM4 16h4v4H4zM8 8l2 2M16 8l-2 2M8 16l2-2",
  // Ein Glas mit Griff nach rechts unten — Suchen. Der Griff ist kurz: lang
  // wird aus dem Zeichen bei 18 px ein Schläger.
  lupe: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M15.5 15.5 20 20",
  // Vier Säulen auf einer Grundlinie — die Förderauslastung. Ungleich hoch,
  // sonst liest man ein Raster und keine Last.
  saeulen: "M4 20h16M6.5 20v-6M10.5 20V8M14.5 20v-9M18.5 20V5",
  // Zwei Blätter versetzt — das vordere ganz, vom hinteren nur die Ecke.
  kopie: "M8.5 8.5h11v11h-11zM15.5 8.5V4.5h-11v11h4",
  // Eine Kiste mit Deckel und Griffleiste — archivieren. Der Deckel steht
  // über, sonst ist es bei 18 px bloß ein Rechteck.
  archiv: "M4 5h16v4H4zM5.5 9v11h13V9M10 13h4",
  // Drei Münzen übereinander — Geld, das zu einem Vorhaben dazukommt.
  foerderung:
    "M4 7c0-1.4 3.6-2.5 8-2.5s8 1.1 8 2.5-3.6 2.5-8 2.5S4 8.4 4 7zM4 7v5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V7M4 12v5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-5",
  // Drei Balken, nach rechts versetzt, an einer Zeitlinie — der Gantt. Die
  // Balken sind Rahmen und keine Striche: Als Striche läse man eine Liste.
  gantt: "M4 4v16M7 5.5h6v3H7zM10 10.5h7v3h-7zM14 15.5h6v3h-6z",
  // Eine Linie, die fällt, wieder steigt und dann ausläuft, über einer
  // Grundlinie — der Kontostand über die Monate. Keine Säulen: die stehen
  // schon für die Auswertung („saeulen").
  kurve: "M4 20h16M4 7l4 5 3-2 4 5 5-3",
  // Ein Schild mit Haken — die Designentscheidungen: begründet, warum das
  // Produkt sicher ist. Kein Schloss: das hieße „gesperrt" oder „Passwort".
  schild: "M12 4l7 2.5V12c0 4-3 6.8-7 8-4-1.2-7-4-7-8V6.5zM9 12l2.2 2.2L15.5 10",
  // Ein i im Kreis — „was heißt das?" (bausteine/Hinweis.tsx). Kein
  // Fragezeichen: das liest sich wie „Hilfe", und die steht in der Doku.
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5.5M12 7.5v1.5",
  // Ausgeben und Einlesen einer Datei: der Pfeil zur Ablage hin und von ihr weg.
  herunter: "M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15",
  hinauf: "M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 19.5h15",
  // Die Kennzahlen der Runway-Planung — je eine Form für das, was die Zahl
  // misst, damit man sie wiederfindet, ohne die Überschrift zu lesen:
  // was jeden Monat verbrennt,
  flamme: "M12 4c3.5 3.5 6 6.3 6 10a6 6 0 0 1-12 0c0-2.4 1.3-4 2.8-5.4.2 1.8 1 3 2.2 3.4C11 9.4 11.2 6.6 12 4z",
  // der tiefste Punkt, auf den der Stand fällt,
  tief: "M4 6l6 7 3.5-3.5L20 16M15.5 16H20v-4.5",
  // wo Einnahmen und Ausgaben gleich schwer sind,
  waage: "M12 4.5v15M8.5 19.5h7M6 7.5h12M6 7.5L4 13h4zM18 7.5L16 13h4z",
  // was über ein Loch hinüberhilft,
  bruecke: "M4 17h16M4 17v-6.5M20 17v-6.5M4 10.5c3.5 0 5-3.5 8-3.5s4.5 3.5 8 3.5M8.5 17v-4.5M12 17V11M15.5 17v-4.5",
  // und Geld, das jemand hineinlegt.
  muenze: "M12 4.5c3.6 0 6.5 1.1 6.5 2.5S15.6 9.5 12 9.5 5.5 8.4 5.5 7 8.4 4.5 12 4.5M5.5 7v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V7M5.5 12v5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-5",
  // Ein geschliffener Stein — das Kästchen unten auf der Förderungsseite:
  // was bisher hereinkam. Kein Euro-Zeichen: das stünde für jeden Betrag.
  diamant: "M8 4.5h8l4 5-8 10.5-8-10.5zM4 9.5h16M10 4.5 8.5 9.5 12 20M14 4.5l1.5 5L12 20",
  // Der Einkaufswagen — die Bestellungen. Zwei Räder als kleine Ringe, damit
  // er bei 16 px nicht wie eine Karre ohne Boden aussieht.
  wagen: "M4 5h2.5l2 10h9.5L20 8H7.2M10 18.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2M16.5 18.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2",
  // Die Büroklammer — eine Rechnung an eine Bestellung hängen. Drei Bögen
  // ineinander; mit zweien läse man bei 16 px eine Haarnadel.
  klammer: "M16 8v7.5a4 4 0 0 1-8 0V6.5a2.5 2.5 0 0 1 5 0V15a1 1 0 0 1-2 0V8.5",
};

export function Zeichen({ name, klasse }: { name: ZeichenName; klasse?: string }) {
  return (
    <svg
      className={klasse ? `zeichen ${klasse}` : "zeichen"}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PFADE[name]} />
    </svg>
  );
}
