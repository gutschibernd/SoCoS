/**
 * Module: zusätzliche Werkzeuge, die mit Projekt und Zeit nichts zu tun haben.
 *
 * `/module` ist die Übersicht aller Module, `/module/praktikanten` der
 * Einstieg der Praktikanten mit einer Kachel je Teil — Meine Aufgaben in
 * `Praktikanten.tsx`, die To-Dos in `Todos.tsx`, die Haupt-Aufgaben in
 * `Praktikum.tsx` —, `/module/thoughts`,
 * `/module/foerderungen` und `/module/design` je eine
 * eigene Seite.
 */

import {
  useDesignentscheidungen,
  useFoerderungen,
  useLagekarte,
  useLieferanten,
  useNebenaufgaben,
  usePraktikumsthemen,
  useProjekte,
  useRunway,
  useTeam,
  type Ich,
} from "../basis/daten";
import { praktikanten } from "../basis/straenge";
import {
  MODULE,
  designAusWeg,
  einstiegAusWeg,
  entscheidungsZahl,
  istPraktikantenteil,
  themenZahl,
  todoZahl,
  teilZuWeg,
  themaAusWeg,
  foerderauslastungAusWeg,
  foerderbisherAusWeg,
  foerderplanungAusWeg,
  foerderungAusWeg,
  lieferantAusWeg,
  praktikantAusWeg,
  zuliefererAusWeg,
  type Bestellteil,
  type Designteil,
  type Foerderteil,
  type Runwayteil,
  type Kartenteil,
  type Modul,
  type Praktikantenteil,
  type Teil,
} from "../basis/module";
import type { Wechseln } from "../basis/router";
import { Zeichen } from "../bausteine/Zeichen";
import { Thoughts } from "./Thoughts";
import { Praktikum, Themenseite } from "./Praktikum";
import { Praktikanten } from "./Praktikanten";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Todos } from "./Todos";
import { Foerderauslastung } from "./Foerderauslastung";
import { Bisherseite } from "./Bisher";
import { Foerderplanung } from "./Foerderplanung";
import { Antragsseite, Foerderungen, Geberseite, Programmseite } from "./Foerderungen";
import { Runway } from "./Runway";
import { Designliste, Entscheidungsseite } from "./Design";
import { Lieferantenliste, Lieferantenseite } from "./Bestellungen";
import { Bestellreiter, Zuliefererseite, Zuliefereruebersicht } from "./Zulieferer";
import { Achse } from "../basis/runway";

export function Module({
  ich,
  unter,
  wechseln,
  zurueck,
}: {
  ich: Ich;
  unter: string | null;
  wechseln: Wechseln;
  /** Nach dem Entfernen einer Einzelseite: dorthin, woher man kam. */
  zurueck: () => void;
}) {
  const praktikant = praktikantAusWeg(unter);
  const strangteil = teilZuWeg("praktikum-aufgaben");
  if (praktikant !== null && strangteil)
    return (
      <Praktikanten
        key={praktikant}
        ich={ich}
        person={praktikant}
        wechseln={wechseln}
        umschalter={<Teilwahl modul={strangteil.modul} teil={strangteil.teil} wechseln={wechseln} />}
      />
    );
  const thema = themaAusWeg(unter);
  if (thema) return <Themenseite key={thema.id} ich={ich} id={thema.id} teil={thema.teil} wechseln={wechseln} zurueck={zurueck} />;
  if (foerderauslastungAusWeg(unter)) return <Foerderauslastung ich={ich} wechseln={wechseln} />;
  if (foerderplanungAusWeg(unter)) return <Foerderplanung ich={ich} wechseln={wechseln} />;
  if (foerderbisherAusWeg(unter)) return <Bisherseite />;
  const entscheidung = designAusWeg(unter);
  if (entscheidung)
    return <Entscheidungsseite key={entscheidung.id} ich={ich} id={entscheidung.id} wechseln={wechseln} zurueck={zurueck} />;
  // Die Bestellungen haben zwei Reiter, Bestellen und Zulieferer. Die
  // Reiterzeile steht hier über den Seiten und nicht in ihnen: So bleibt
  // Bestellungen.tsx, wie es war, und die Zulieferer wissen nichts vom Korb.
  const zulieferer = zuliefererAusWeg(unter);
  if (zulieferer)
    return (
      <div className="spalte">
        <Bestellreiter zulieferer wechseln={wechseln} />
        {zulieferer.id === null ? (
          <Zuliefereruebersicht ich={ich} wechseln={wechseln} />
        ) : (
          <Zuliefererseite key={zulieferer.id} ich={ich} id={zulieferer.id} wechseln={wechseln} />
        )}
      </div>
    );
  const lieferant = lieferantAusWeg(unter);
  if (lieferant)
    return (
      <div className="spalte">
        <Bestellreiter zulieferer={false} wechseln={wechseln} />
        <Lieferantenseite key={lieferant.id} ich={ich} id={lieferant.id} zurueck={zurueck} />
      </div>
    );
  const foerderung = foerderungAusWeg(unter);
  if (foerderung?.antrag)
    return <Antragsseite key={foerderung.antrag} ich={ich} id={foerderung.antrag} wechseln={wechseln} zurueck={zurueck} />;
  if (foerderung?.programm)
    return <Programmseite key={foerderung.programm} ich={ich} id={foerderung.programm} wechseln={wechseln} />;
  if (foerderung) return <Geberseite key={foerderung.geber} ich={ich} id={foerderung.geber} wechseln={wechseln} />;
  const einstieg = einstiegAusWeg(unter);
  if (einstieg) return <Einstieg modul={einstieg.modul} wechseln={wechseln} />;
  const treffer = teilZuWeg(unter);
  if (!treffer) return <Uebersicht wechseln={wechseln} />;
  const { modul, teil } = treffer;
  if (teil.schluessel === "thoughts") return <Thoughts ich={ich} wechseln={wechseln} />;
  if (teil.schluessel === "foerderung") return <Foerderungen ich={ich} wechseln={wechseln} />;
  if (teil.schluessel === "runway") return <Runway ich={ich} />;
  if (teil.schluessel === "design") return <Designliste ich={ich} wechseln={wechseln} />;
  if (teil.schluessel === "bestellungen")
    return (
      <div className="spalte">
        <Bestellreiter zulieferer={false} wechseln={wechseln} />
        <Lieferantenliste ich={ich} wechseln={wechseln} />
      </div>
    );
  if (teil.schluessel === "todos")
    return <Todos ich={ich} umschalter={<Teilwahl modul={modul} teil={teil} wechseln={wechseln} />} />;
  if (teil.schluessel === "straenge")
    return (
      <Praktikanten
        ich={ich}
        person={null}
        wechseln={wechseln}
        umschalter={<Teilwahl modul={modul} teil={teil} wechseln={wechseln} />}
      />
    );
  if (teil.schluessel === "einschulung")
    return (
      <div className="spalte">
        <Teilwahl modul={modul} teil={teil} wechseln={wechseln} />
        {/* Bernd, 2026-11-19: „das bauen wir aber später". Die Kachel steht
            schon, damit die Reihenfolge der Teile feststeht. */}
        <div className="karte">
          <Leerstelle
            was="Die Einschulung kommt noch"
            satz="Hier entsteht der Weg durch alles, was man bei Sopharmis wissen muss. Bis dahin: Meine Aufgaben zeigt, woran du bist."
            aktion={{ text: "Zu Meine Aufgaben", tun: () => wechseln("module", "praktikum-aufgaben") }}
          />
        </div>
      </div>
    );
  return (
    <Praktikum
      key={teil.weg}
      ich={ich}
      teil={teil}
      umschalter={<Teilwahl modul={modul} teil={teil} wechseln={wechseln} />}
      wechseln={wechseln}
    />
  );
}

/* --- Die Übersicht -------------------------------------------------------- */

function Uebersicht({ wechseln }: { wechseln: Wechseln }) {
  // Die Übersicht wartet auf nichts: Die Kacheln stehen sofort, nur der Stand
  // in den Zeilen kommt nach. Eine Seite mit Werkzeugen darf nicht „Wird
  // geladen …" sagen, bloß weil eine Zahl fehlt.
  return (
    <div className="modul-kacheln">
      {/* Die Kachel selbst ist kein Link, weil ein Modul mehrere Teile haben
          kann: Jede Zeile führt zu ihrem Teil, und ein Link in einem Link geht
          nicht. Der Kopf führt zum ersten. */}
      {MODULE.map((m) => (
        <div key={m.weg} className="modul-kachel">
          <a
            className="modul-kopf"
            href={`/module/${m.weg}`}
            onClick={(e) => {
              e.preventDefault();
              wechseln("module", m.weg);
            }}
          >
            <i className="modul-siegel">
              <Zeichen name={m.zeichen} />
            </i>
            <span>
              <b>{m.titel}</b>
              <em>{m.wozu}</em>
            </span>
          </a>
          <ul className="modul-teile">
            {m.teile.map((teil, i) =>
              istPraktikantenteil(teil) ? (
                <Praktikantenzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ) : teil.schluessel === "thoughts" ? (
                <Kartenzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ) : teil.schluessel === "runway" ? (
                <Runwayzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ) : teil.schluessel === "design" ? (
                <Designzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ) : teil.schluessel === "bestellungen" ? (
                <Bestellzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ) : (
                <Foerderzeile key={teil.weg} teil={teil} stelle={i} wechseln={wechseln} />
              ),
            )}
          </ul>
        </div>
      ))}

      {/* Neue Module entstehen im Code, nicht in der Oberfläche. Die Kachel
          sagt, wo man eines bestellt — sonst steht neben einem einzigen
          Werkzeug eine leere Fläche, die nach einem Fehler aussieht. */}
      <div className="modul-wunsch">
        <b>Fehlt ein Werkzeug?</b>
        <p>Neue Module entstehen auf Zuruf.</p>
        <button type="button" className="knopf-still" onClick={() => wechseln("rueckmeldungen")}>
          Unter Wünsche &amp; Fehler melden
        </button>
      </div>
    </div>
  );
}

/* --- Der Einstieg eines Moduls mit mehreren Teilen ------------------------ */

/** Das Zeichen auf der großen Kachel eines Teils der Praktikanten. */
const TEILZEICHEN = { straenge: "aufgaben", todos: "haken", einschulung: "buch", praktikum: "mappe" } as const;

/**
 * Eine große Kachel je Teil — die ganze Kachel ist der Link. Bernd,
 * 2026-11-09: „drei große Kacheln, die man auswählen kann", seit 2026-11-19
 * vier. Wie die Übersicht wartet der Einstieg auf nichts; nur die Zahl kommt
 * nach.
 */
function Einstieg({ modul, wechseln }: { modul: Modul; wechseln: Wechseln }) {
  return (
    <div className="einstieg-kacheln">
      {modul.teile.map((teil) =>
        istPraktikantenteil(teil) ? (
          <a
            key={teil.weg}
            className="einstieg-kachel"
            href={`/module/${teil.weg}`}
            onClick={(e) => {
              e.preventDefault();
              wechseln("module", teil.weg);
            }}
          >
            <i className="modul-siegel">
              <Zeichen name={TEILZEICHEN[teil.schluessel]} />
            </i>
            <b>{teil.titel}</b>
            <em>{teil.wozu}</em>
            <span className="einstieg-fuss">
              <Teilstand teil={teil} />
              <Zeichen name="zeiger" klasse="modul-zeiger" />
            </span>
          </a>
        ) : null,
      )}
    </div>
  );
}

/** Der Stand eines Teils der Praktikanten — eine Zahl, die nachkommt. */
function Teilstand({ teil }: { teil: Praktikantenteil }) {
  if (teil.schluessel === "todos") return <TodoStand />;
  if (teil.schluessel === "praktikum") return <ThemenStand />;
  if (teil.schluessel === "straenge") return <StrangStand />;
  return <span className="modul-stand">später</span>;
}

function ThemenStand() {
  const themen = usePraktikumsthemen();
  const zahl = themen.data?.filter((t) => !t.archiviert_am).length;
  return <span className="modul-stand">{zahl === undefined ? "" : themenZahl(zahl)}</span>;
}

function TodoStand() {
  const todos = useNebenaufgaben();
  const zahl = todos.data?.filter((t) => !t.erledigt_am).length;
  return <span className="modul-stand">{zahl === undefined ? "" : `${todoZahl(zahl)} offen`}</span>;
}

function StrangStand() {
  const projekte = useProjekte();
  const team = useTeam();
  if (!projekte.data || !team.data) return <span className="modul-stand" />;
  const zahl = praktikanten(projekte.data, team.data).length;
  return <span className="modul-stand">{zahl === 1 ? "1 Praktikant" : `${zahl} Praktikanten`}</span>;
}

/** Eine Zeile der Kachel für einen Teil der Praktikanten, mit seinem Stand. */
function Praktikantenzeile({ teil, stelle, wechseln }: { teil: Praktikantenteil; stelle: number; wechseln: Wechseln }) {
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <Teilstand teil={teil} />
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}

/** Eine Zeile der Kachel für Thoughts: wie viele Themen, wie viel noch offen ist. */
function Kartenzeile({ teil, stelle, wechseln }: { teil: Kartenteil; stelle: number; wechseln: Wechseln }) {
  const karte = useLagekarte();
  const stand = karte.data
    ? `${karte.data.themen.length} ${karte.data.themen.length === 1 ? "Thema" : "Themen"} · ${
        karte.data.schritte.filter((x) => x.status === "offen").length
      } offen`
    : "";
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <span className="modul-stand">{stand}</span>
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}

/** Eine Zeile der Kachel für die Bestellungen: bei wie vielen Lieferanten etwas im Korb liegt. */
function Bestellzeile({ teil, stelle, wechseln }: { teil: Bestellteil; stelle: number; wechseln: Wechseln }) {
  const lieferanten = useLieferanten();
  const voll = lieferanten.data?.filter((l) => l.im_korb > 0).length;
  const stand =
    voll === undefined ? "" : voll === 0 ? "alle Körbe leer" : `${voll} ${voll === 1 ? "Korb" : "Körbe"} mit Inhalt`;
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <span className="modul-stand">{stand}</span>
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}

/** Eine Zeile der Kachel für die Förderungen: wie viele Anträge, wie viele Fragen offen. */
function Foerderzeile({ teil, stelle, wechseln }: { teil: Foerderteil; stelle: number; wechseln: Wechseln }) {
  const programme = useFoerderungen();
  const antraege = programme.data?.reduce((n, p) => n + p.antraege.length, 0);
  const offen = programme.data?.reduce((n, p) => n + p.fragen.filter((f) => !f.beantwortet).length, 0);
  const stand =
    antraege === undefined
      ? ""
      : `${antraege} ${antraege === 1 ? "Antrag" : "Anträge"}${offen ? ` · ${offen} ${offen === 1 ? "Frage" : "Fragen"} offen` : ""}`;
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <span className="modul-stand">{stand}</span>
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}

/**
 * Die Teile eines Moduls als Umschalter — dieselbe Form wie die Zeitraumwahl:
 * ein Zustand, mehrere Werte, einer gilt.
 */
function Teilwahl({ modul, teil, wechseln }: { modul: Modul; teil: Teil; wechseln: Wechseln }) {
  return (
    <div className="spannenwahl workshopwahl" role="group" aria-label={modul.titel}>
      {modul.teile.map((t, i) => (
        <button
          key={t.weg}
          type="button"
          aria-pressed={t.weg === teil.weg}
          onClick={() => wechseln("module", t.weg)}
        >
          <span className="zahl">{String(i + 1).padStart(2, "0")}</span>
          {t.titel}
        </button>
      ))}
    </div>
  );
}

/**
 * Eine Zeile der Kachel für die Runway-Planung: ab wann das Konto im Minus ist
 * — im Basis-Szenario, demselben, mit dem die Seite aufgeht.
 */
function Runwayzeile({ teil, stelle, wechseln }: { teil: Runwayteil; stelle: number; wechseln: Wechseln }) {
  const runway = useRunway("basis");
  const d = runway.data;
  const stand = !d
    ? ""
    : d.rechnung.leer
      ? "noch kein Plan"
      : d.rechnung.kpi.neg !== null
        ? `Minus ab ${new Achse(d.plan.settings.start).labL(d.rechnung.kpi.neg)}`
        : "durchfinanziert";
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <span className="modul-stand">{stand}</span>
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}

/** Eine Zeile der Kachel für die Designentscheidungen: wie viele, wie viele davon Entwurf. */
function Designzeile({ teil, stelle, wechseln }: { teil: Designteil; stelle: number; wechseln: Wechseln }) {
  const liste = useDesignentscheidungen();
  const d = liste.data;
  const entwuerfe = d?.filter((e) => e.stand === "entwurf").length ?? 0;
  const stand = !d ? "" : `${entscheidungsZahl(d.length)}${entwuerfe ? ` · ${entwuerfe} ${entwuerfe === 1 ? "Entwurf" : "Entwürfe"}` : ""}`;
  return (
    <li>
      <a
        href={`/module/${teil.weg}`}
        onClick={(e) => {
          e.preventDefault();
          wechseln("module", teil.weg);
        }}
      >
        <span className="zahl">{String(stelle + 1).padStart(2, "0")}</span>
        {teil.titel}
        <span className="modul-stand">{stand}</span>
        <Zeichen name="zeiger" klasse="modul-zeiger" />
      </a>
    </li>
  );
}
