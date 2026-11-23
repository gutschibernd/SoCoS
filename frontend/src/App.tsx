import { useIch } from "./basis/daten";
import { fuehrtZurAnmeldung, zurAnmeldung } from "./basis/anmeldung";
import {
  designAusWeg,
  einstiegAusWeg,
  lieferantAusWeg,
  praktikantAusWeg,
  foerderauslastungAusWeg,
  foerderbisherAusWeg,
  foerderplanungAusWeg,
  foerderungAusWeg,
  teilZuWeg,
  themaAusWeg,
  zuliefererAusWeg,
} from "./basis/module";
import { useSeite, type Seite } from "./basis/router";
import { Zustand } from "./basis/Zustand";
import { Zeichen } from "./bausteine/Zeichen";
import { Seitenleiste } from "./bausteine/Seitenleiste";
import { Meldungen } from "./bausteine/Meldungen";
import { Neuigkeiten } from "./bausteine/Neuigkeiten";
import { useSuchtaste } from "./bausteine/Suchfeld";
import { Aufgaben } from "./ansichten/Aufgaben";
import { Doku } from "./ansichten/Doku";
import { Einstellungen } from "./ansichten/Einstellungen";
import { Events } from "./ansichten/Events";
import { Kontakte } from "./ansichten/Kontakte";
import { Meetings } from "./ansichten/Meetings";
import { Module } from "./ansichten/Module";
import { Profil } from "./ansichten/Profil";
import { Projekt } from "./ansichten/Projekt";
import { Rueckmeldungen } from "./ansichten/Rueckmeldungen";
import { Integrationen } from "./ansichten/Integrationen";
import { Uebersicht } from "./ansichten/Uebersicht";
import { Zeit } from "./ansichten/Zeit";

const TITEL: Record<Seite, { titel: string; unter: string }> = {
  // Die Übersicht trägt in der Beizeile eine Anrede — siehe unten. Der
  // Eintrag hier ist trotzdem nötig, damit der Record vollständig bleibt und
  // eine neue Seite ohne Zeile nicht durchrutscht.
  start: { titel: "Übersicht", unter: "Was ansteht" },
  projekt: { titel: "Projekt", unter: "Phasen, Pakete, Stunden und Aufgaben" },
  zeit: { titel: "Zeit", unter: "Buchungen und Nachträge" },
  aufgaben: { titel: "Aufgaben", unter: "Was ansteht — nach Fälligkeit" },
  kontakte: { titel: "Kontakte", unter: "Organisationen und Personen" },
  events: { titel: "Events", unter: "Tagungen, Hitlist, wen wir getroffen haben" },
  meetings: { titel: "Meetings", unter: "Vorher planen, mitschreiben, Protokoll" },
  module: { titel: "Module", unter: "Zusätzliche Werkzeuge" },
  profil: { titel: "Profil", unter: "Deine Stammdaten" },
  einstellungen: { titel: "Einstellungen", unter: "Konten, Protokoll, Sicherung" },
  doku: { titel: "Doku", unter: "Wie SoCoS gemeint ist — kurz" },
  rueckmeldungen: { titel: "Wünsche & Fehler", unter: "Was fehlt, was stört, was erledigt ist" },
  integrationen: { titel: "Integrationen", unter: "Was SoCoS nach draußen gibt" },
};

/* Die Unterseiten mit einer eigenen Zeile. Sie steht hier ausgeschrieben,
   statt aus Seitenname und Weg zusammengesetzt zu werden: „Aufgaben · ideen"
   wäre keine Zeile, sondern ein Pfad — und die Regel, die daraus „Ideenliste"
   machte, wäre länger als diese Liste.

   Alles, was kein Eintrag hat, trägt weiter die Zeile seiner Seite. */
const UNTERTITEL: Record<string, { titel: string; unter: string }> = {
  "projekt/bearbeiten": { titel: "Projekt bearbeiten", unter: "Gliedern, umordnen, entfernen" },
  // Der Titel bleibt „Aufgaben": Ideen und Archiv sind Reiter derselben
  // Seite, und ein Titel, der beim Umschalten springt, sähe nach einer
  // anderen Seite aus.
  "aufgaben/ideen": { titel: "Aufgaben", unter: "Ideen — was möglich wäre, noch nicht entschieden" },
  "aufgaben/archiv": { titel: "Aufgaben", unter: "Archiv — was abgehakt ist" },
  "module/praktikum-aufgaben": { titel: "Praktikanten", unter: "Meine Aufgaben — Haupt- und Nebenstränge" },
  "module/praktikum-todos": { titel: "Praktikanten", unter: "To-Dos — Ideen zum Aussuchen" },
  "module/praktikum-einschulung": { titel: "Praktikanten", unter: "Einschulung" },
  "module/praktikum": { titel: "Praktikanten", unter: "Haupt-Aufgabenstellungen" },
  "module/thoughts": { titel: "Thoughts", unter: "Was frei ist, was wartet" },
  "module/foerderungen": { titel: "Förderungen", unter: "Fördergeber, Programme, Anträge" },
  "module/runway": { titel: "Runway-Planung", unter: "Wie lange das Geld reicht" },
  "module/bestellungen": { titel: "Bestellungen", unter: "Lieferanten und was in ihrem Korb liegt" },
  // Der Titel bleibt „Bestellungen": Die Zulieferer sind ein Reiter derselben
  // Seite, wie Ideen und Archiv bei den Aufgaben.
  "module/bestellungen/zulieferer": { titel: "Bestellungen", unter: "Zulieferer — woher die Bauteile kommen" },
};

export function App() {
  const ich = useIch();
  const { ort, wechseln, zurueck, kannZurueck } = useSeite();
  useSuchtaste();

  // Wer nicht angemeldet ist, gehört zur Anmeldung — nicht auf eine
  // Fehlerseite, von der aus es keinen Weg weitergibt.
  if (fuehrtZurAnmeldung(ich.error)) {
    zurAnmeldung();
    return null;
  }

  // Hinter der Prüfung auf die Daten selbst — nicht hinter isLoading oder
  // isError. Siehe basis/Zustand.tsx.
  if (!ich.data) return <Zustand abfrage={ich} erneut={() => ich.refetch()} />;

  const bearbeiten = ort.seite === "projekt" && ort.unter === "bearbeiten";
  const auslastung = ort.seite === "module" ? foerderauslastungAusWeg(ort.unter) : null;
  const planung = ort.seite === "module" ? foerderplanungAusWeg(ort.unter) : null;
  const bisher = ort.seite === "module" ? foerderbisherAusWeg(ort.unter) : null;
  const zulieferer = ort.seite === "module" ? zuliefererAusWeg(ort.unter) : null;
  const thema =
    ort.seite === "module"
      ? (themaAusWeg(ort.unter) ??
        foerderungAusWeg(ort.unter) ??
        designAusWeg(ort.unter) ??
        lieferantAusWeg(ort.unter) ??
        (auslastung && { ...auslastung, teil: { ...auslastung.teil, titel: "Auslastung" } }) ??
        (planung && { ...planung, teil: { ...planung.teil, titel: "Planung" } }) ??
        (bisher && { ...bisher, teil: { ...bisher.teil, titel: "Bisher bekommen" } }) ??
        (zulieferer && { ...zulieferer, teil: { ...zulieferer.teil, titel: "Zulieferer" } }))
      : null;
  // Die oberste Stufe eines Moduls trägt seinen Namen und wozu es da ist —
  // nicht „Module", seit es im Menü wie jede andere Seite steht.
  const modul = ort.seite === "module" ? (teilZuWeg(ort.unter) ?? einstiegAusWeg(ort.unter))?.modul : undefined;
  const kopfzeile =
    UNTERTITEL[`${ort.seite}/${ort.unter}`] ??
    // Die Seite eines Praktikanten: wessen, steht groß auf der Seite selbst.
    (ort.seite === "module" && praktikantAusWeg(ort.unter) !== null ? UNTERTITEL["module/praktikum-aufgaben"] : null) ??
    // Ein einzelnes Thema: Sein Titel steht groß auf der Seite selbst.
    (thema ? { titel: thema.modul.titel, unter: thema.teil.titel } : null) ??
    (modul ? { titel: modul.titel, unter: modul.wozu } : null) ??
    (ort.seite === "start"
      ? { titel: TITEL.start.titel, unter: `Hallo ${ich.data.name.split(" ")[0]}` }
      : TITEL[ort.seite]);

  return (
    <div className="geruest">
      <Seitenleiste ich={ich.data} ort={ort} wechseln={wechseln} />
      <Meldungen />

      {/* Was sich geändert hat — einmal je Änderung, gleich nach der
          Anmeldung. Die Liste kommt aus /api/ich/ und ist leer, sobald sie
          bestätigt wurde; es gibt hier nichts zu merken. */}
      {ich.data.neuigkeiten.length > 0 && (
        <Neuigkeiten punkte={ich.data.neuigkeiten} wechseln={wechseln} />
      )}
      <div className="inhalt">
        {/*
          Die Kontextleiste trägt, wo man ist — und sonst nichts. Zeitraum und
          Anlegeknöpfe standen im Entwurf einmal rechts darin und gehören nicht
          hierher: Ein Zeitraum ist ein Filter und steht über den Zahlen, die
          er ändert; eine seltene Handlung gehört an die Karte, um die es geht.

          Sie bleibt beim Scrollen stehen. Auf einer langen Buchungsliste ist
          die Überschrift sonst nach zwei Handbewegungen weg, und mit ihr der
          einzige Hinweis, welchen Monat man gerade ansieht.
        */}
        <div className="kontextleiste">
          {/*
            Der Zurück-Knopf steht hier und nicht in den einzelnen Ansichten.
            Er stand vorher in zweien von acht — auf den übrigen Seiten führte
            der einzige Weg zurück über die Kopfleiste, und auf dem Profil und
            in den Einstellungen, die dort keinen Eintrag haben, gar keiner.
            Ein Ort für alle: Was in acht Ansichten steht, weicht in der
            neunten ab.
          */}
          {kannZurueck && (
            <button type="button" className="zurueck" onClick={zurueck}>
              <Zeichen name="zeiger" klasse="zeiger-zurueck" />
              Zurück
            </button>
          )}
          <h1>{kopfzeile.titel}</h1>
          <i className="kontext-trenner" />
          <div className="unter">{kopfzeile.unter}</div>
        </div>

        {/* Thoughts ist eine Fläche bis an die Ränder — ohne den Innenabstand
            und die Höchstbreite, die einer Liste Luft geben. */}
        <main className="seite" data-voll={ort.seite === "module" && ort.unter === "thoughts" ? "ja" : undefined}>
          {ort.seite === "start" && <Uebersicht ich={ich.data} wechseln={wechseln} />}
          {ort.seite === "projekt" && (
            <Projekt
              ich={ich.data}
              bearbeiten={bearbeiten}
              phase={ort.seite === "projekt" && ort.unter && /^\d+$/.test(ort.unter) ? Number(ort.unter) : null}
              wechseln={wechseln}
            />
          )}
          {ort.seite === "zeit" && <Zeit ich={ich.data} />}
          {ort.seite === "aufgaben" && (
            <Aufgaben ich={ich.data} unter={ort.unter} wechseln={wechseln} />
          )}
          {ort.seite === "kontakte" && (
            <Kontakte ich={ich.data} unter={ort.unter} wechseln={wechseln} zurueck={zurueck} />
          )}
          {ort.seite === "events" && (
            <Events ich={ich.data} unter={ort.unter} wechseln={wechseln} zurueck={zurueck} />
          )}
          {ort.seite === "meetings" && (
            <Meetings ich={ich.data} unter={ort.unter} wechseln={wechseln} zurueck={zurueck} />
          )}
          {ort.seite === "module" && (
            <Module ich={ich.data} unter={ort.unter} wechseln={wechseln} zurueck={zurueck} />
          )}
          {ort.seite === "profil" && (
            <Profil ich={ich.data} unter={ort.unter} wechseln={wechseln} />
          )}
          {ort.seite === "einstellungen" && (
            <Einstellungen ich={ich.data} unter={ort.unter} wechseln={wechseln} />
          )}
          {ort.seite === "doku" && <Doku unter={ort.unter} wechseln={wechseln} />}
          {ort.seite === "rueckmeldungen" && <Rueckmeldungen ich={ich.data} />}
          {ort.seite === "integrationen" && <Integrationen />}
        </main>
      </div>
    </div>
  );
}
