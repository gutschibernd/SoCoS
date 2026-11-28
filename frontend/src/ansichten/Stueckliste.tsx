/**
 * Die Stückliste — was im Gerät steckt, was fehlt, was bestellt ist
 * (Bernd, 2026-11-27).
 *
 * **Zwei Reiter auf einer Seite**, wie bei der Phase: „Teile" nach
 * Baugruppe, „Bestellungen" als Zeitleiste über alle Teile. Je Bauteil eine
 * eigene Seite darunter (`/module/stueckliste/12`) mit seiner Zeitleiste.
 *
 * **Nicht jedes Teil wird beschafft.** Bei einem Druckteil oder einer
 * Schraube steht nur die Notiz; erst „Beschaffung verfolgen" bringt Lager
 * und Bestellungen dazu. Sonst stünde bei 40 Schrauben ein rotes „fehlt",
 * das niemand zählt. Druckteile, Schrauben, Federn … sind je eine
 * Sammelzeile, die aufklappt (Bernd, 2026-11-28: „geht echt nur um die
 * Zukaufteile").
 *
 * **Was ein Gerät kostet** steht oben als Balken: je Bauteil zwei, drei
 * Produkte, eines gewählt, dessen Preis zählt. Das ist der Produktpreis, nicht
 * das Geld eines Projekts — das steht unter den Kosten einer Phase.
 *
 * Gefüllt wird aus Fusion: Claude liest die Baugruppe aus und schreibt eine
 * Datei, die hier eingespielt wird (`services/stueckliste.abgleichen`). Was
 * hier gepflegt ist, überlebt jeden Abgleich.
 */

import { Fragment, useRef, useState, type ReactNode } from "react";

import { ApiFehler, hole, lesbarerGrund } from "../basis/api";
import {
  useBauteil,
  useNeuLaden,
  useStueckliste,
  useStuecklisten,
  type Bauteil,
  type Bauteilart,
  type Bauteilbestellung,
  type Bauteilprodukt,
  type Bestandteil,
  type Geraetekosten,
  type Preisstaffel,
  type Ich,
  type Bauteilseite as BauteilseiteDaten,
  type Stuecklistenseite,
} from "../basis/daten";
import { heuteIso } from "../basis/gantt";
import { melden } from "../basis/meldungen";
import { alsEuro, betragAusEingabe, betragZumBearbeiten } from "../basis/module";
import { alsPfad, type Wechseln } from "../basis/router";
import {
  ARTEN,
  anzahlAusEingabe,
  artText,
  balkenAbschnitte,
  bestandteileNachBaugruppe,
  geltendeStaffel,
  fehlendeTeile,
  nachBaugruppe,
  nachMonat,
  passt,
  tagText,
  type Teilfilter,
} from "../basis/stueckliste";
import { Zustand } from "../basis/Zustand";
import { Anlegekarte, Beschriftet, Neuknopf } from "../bausteine/Anlegekarte";
import { Feldtext } from "../bausteine/Feldtext";
import { Fehlerzeile } from "../bausteine/Fehlerzeile";
import { Hinweis } from "../bausteine/Hinweis";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Loeschdialog } from "../bausteine/Loeschdialog";
import { Zeichen } from "../bausteine/Zeichen";

const fehlertext = (e: unknown) => (e instanceof ApiFehler ? lesbarerGrund(e) : "Das hat nicht geklappt.");

/** Speichern, danach alles neu holen — Bedarf, Unterwegs und Fehlt rechnet der Server. */
function useSpeichern(setFehler: (t: string) => void) {
  const neuLaden = useNeuLaden();
  return async (pfad: string, methode: "POST" | "PATCH" | "DELETE", daten?: Record<string, unknown>) => {
    setFehler("");
    try {
      const antwort = await hole<unknown>(pfad, { method: methode, body: daten ? JSON.stringify(daten) : undefined });
      neuLaden();
      return antwort ?? true;
    } catch (e) {
      setFehler(fehlertext(e));
      return false;
    }
  };
}

/* --- Die Liste ---------------------------------------------------------------- */

export function Stueckliste({ ich, wechseln }: { ich: Ich; wechseln: Wechseln }) {
  const listen = useStuecklisten();
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const id = listen.data ? (gewaehlt ?? listen.data[0]?.id) : undefined;
  const liste = useStueckliste(id);

  if (!listen.data) return <Zustand abfrage={listen} erneut={() => listen.refetch()} />;
  if (listen.data.length === 0)
    return (
      <div className="spalte">
        <Leerstelle
          was="Noch keine Stückliste"
          satz="Sie kommt aus Fusion: Claude liest die Baugruppe aus und legt eine Datei an, die du hier einspielst."
        />
        {ich.darf.bearbeiten && <Abgleichknopf />}
      </div>
    );
  if (!liste.data) return <Zustand abfrage={liste} erneut={() => liste.refetch()} />;

  return (
    <Listenseite
      key={liste.data.id}
      liste={liste.data}
      ich={ich}
      wechseln={wechseln}
      andere={listen.data.length > 1 ? { alle: listen.data, waehlen: setGewaehlt } : null}
    />
  );
}

type Reiter = "teile" | "bestellungen";
const MERKEN = "socos-stueckliste";

function Listenseite({
  liste,
  ich,
  wechseln,
  andere,
}: {
  liste: Stuecklistenseite;
  ich: Ich;
  wechseln: Wechseln;
  andere: { alle: { id: number; name: string }[]; waehlen: (id: number) => void } | null;
}) {
  const [reiter, setReiter] = useState<Reiter>(() =>
    localStorage.getItem(MERKEN) === "bestellungen" ? "bestellungen" : "teile",
  );
  const [filter, setFilter] = useState<Teilfilter>("alle");
  const [suche, setSuche] = useState("");
  const [neu, setNeu] = useState(false);
  const [fehler, setFehler] = useState("");
  const speichern = useSpeichern(setFehler);
  const darf = ich.darf.bearbeiten;

  const waehlen = (r: Reiter) => {
    setReiter(r);
    try {
      localStorage.setItem(MERKEN, r);
    } catch {
      /* ohne Speicher im Browser geht es auch */
    }
  };

  const fehlen = fehlendeTeile(liste.bauteile);
  const unterwegs = liste.verlauf.filter((b) => b.geliefert_am === null).length;
  const sichtbar = liste.bauteile.filter((t) => passt(t, filter, suche));

  return (
    <div className="spalte st">
      <div className="karte st-kopf">
        <div className="st-titel">
          {andere ? (
            <div className="spannenwahl" role="group" aria-label="Stückliste">
              {andere.alle.map((l) => (
                <button key={l.id} type="button" aria-pressed={l.id === liste.id} onClick={() => andere.waehlen(l.id)}>
                  {l.name}
                </button>
              ))}
            </div>
          ) : (
            <h2>{liste.name}</h2>
          )}
          <span className="st-geraete">
            für{" "}
            <Feldtext
              klasse="zahl"
              wert={String(liste.geraete)}
              aendern={darf}
              speichern={(text) => {
                const zahl = anzahlAusEingabe(text);
                if (!zahl) {
                  setFehler("Mindestens ein Gerät.");
                  return false;
                }
                return speichern(`/stuecklisten/${liste.id}/`, "PATCH", { geraete: zahl }).then(Boolean);
              }}
            />{" "}
            {liste.geraete === 1 ? "Gerät" : "Geräte"}
            <Hinweis worum="Geräte" text="Für wie viele Geräte gerechnet wird. Der Bedarf eines Teils ist seine Menge je Gerät mal diese Zahl." />
          </span>
        </div>
        <div className="st-zahlen">
          <span>
            <b className="zahl">{liste.bauteile.length}</b> Teile
          </span>
          <span>
            <b className="zahl">{liste.bauteile.filter((t) => t.verfolgt).length}</b> verfolgt
          </span>
          <button type="button" className="st-zahl-knopf" data-ton={fehlen > 0 ? "schlecht" : undefined} onClick={() => { waehlen("teile"); setFilter("fehlt"); }}>
            <b className="zahl">{fehlen}</b> fehlen
          </button>
          <button type="button" className="st-zahl-knopf" onClick={() => waehlen("bestellungen")}>
            <b className="zahl">{unterwegs}</b> unterwegs
          </button>
          {liste.abgeglichen_am && (
            <span className="st-quelle">
              CAD-Stand {tagText(liste.abgeglichen_am.slice(0, 10))}
              {liste.quelle && ` · ${liste.quelle}`}
            </span>
          )}
          {darf && <Abgleichknopf />}
        </div>
      </div>

      <Kostenkarte
        kosten={liste.kosten}
        wechseln={wechseln}
        ohnePreisZeigen={() => {
          waehlen("teile");
          setFilter("ohnepreis");
        }}
      />

      <div className="st-werkzeug">
        <div className="spannenwahl" role="group" aria-label="Ansicht">
          <button type="button" aria-pressed={reiter === "teile"} onClick={() => waehlen("teile")}>
            Teile
          </button>
          <button type="button" aria-pressed={reiter === "bestellungen"} onClick={() => waehlen("bestellungen")}>
            Bestellungen
          </button>
        </div>
        {reiter === "teile" && (
          <>
            <div className="spannenwahl" role="group" aria-label="Filter">
              {(
                [
                  ["alle", "Alle"],
                  ["verfolgt", "Verfolgt"],
                  ["fehlt", "Fehlt"],
                  ["ohnepreis", "Ohne Preis"],
                ] as const
              ).map(([wert, text]) => (
                <button key={wert} type="button" aria-pressed={filter === wert} onClick={() => setFilter(wert)}>
                  {text}
                </button>
              ))}
            </div>
            <input
              className="feld st-suche"
              type="search"
              placeholder="Teil, Produkt, Notiz …"
              aria-label="Suchen"
              value={suche}
              onChange={(e) => setSuche(e.target.value)}
            />
            {darf && !neu && <Neuknopf text="Teil hinzufügen" oeffnen={() => setNeu(true)} />}
          </>
        )}
      </div>
      <Fehlerzeile text={fehler} />

      {reiter === "teile" && neu && <NeuesTeil liste={liste.id} schliessen={() => setNeu(false)} />}

      {reiter === "bestellungen" ? (
        <Verlauf verlauf={liste.verlauf} darf={darf} wechseln={wechseln} />
      ) : sichtbar.length === 0 ? (
        <Leerstelle
          was={filter === "fehlt" ? "Es fehlt nichts" : filter === "ohnepreis" && !suche ? "Jedes Teil hat einen Preis" : "Kein Teil passt"}
          satz={
            filter === "fehlt"
              ? "Jedes verfolgte Teil ist auf Lager oder unterwegs."
              : filter === "ohnepreis" && !suche
                ? "Die Gerätekosten oben sind vollständig."
                : "Anderer Filter oder ein anderes Suchwort."
          }
          aktion={{ text: "Alle zeigen", tun: () => { setFilter("alle"); setSuche(""); } }}
        />
      ) : (
        nachBaugruppe(sichtbar).map((g) => (
          <section key={g.baugruppe} className="karte st-gruppe">
            <h2>
              {g.baugruppe} <span className="st-gruppe-zahl">{g.teile.length}</span>
            </h2>
            <table className="tabelle st-tabelle">
              <thead>
                <tr>
                  <th>Teil</th>
                  <th className="st-rechts">Je Gerät</th>
                  <th className="st-rechts">Preis</th>
                  <th className="st-rechts">Lager</th>
                  <th className="st-rechts">Fehlt</th>
                  <th>Notiz</th>
                </tr>
              </thead>
              <tbody>
                {g.teile.map((t) => (
                  <Teilzeile key={t.id} teil={t} wechseln={wechseln} />
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}
    </div>
  );
}

function Teilzeile({ teil, wechseln }: { teil: Bauteil; wechseln: Wechseln }) {
  const weg = `stueckliste/${teil.id}`;
  const [offen, setOffen] = useState(false);
  const sammel = teil.bestandteile.length > 0;
  return (
    <Fragment>
      <tr className="st-zeile" data-verfolgt={teil.verfolgt ? "ja" : "nein"} onClick={() => wechseln("module", weg)}>
        <td data-spalte="Teil">
          <a
            className="st-name"
            href={alsPfad("module", weg)}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              wechseln("module", weg);
            }}
          >
            {teil.name}
          </a>
          <span className="st-marken">
            <span className="st-art" data-art={teil.art}>
              {artText(teil.art)}
            </span>
            {!teil.im_cad && <span className="st-weg">nicht mehr im CAD</span>}
            {sammel && (
              <button
                type="button"
                className="st-aufklappen"
                aria-expanded={offen}
                onClick={(e) => {
                  e.stopPropagation();
                  setOffen(!offen);
                }}
              >
                {teil.bestandteile.length} Teile
                <Zeichen name={offen ? "hoch" : "runter"} />
              </button>
            )}
          </span>
        </td>
        <td data-spalte="Je Gerät" className="st-rechts zahl">
          {sammel && teil.menge === 1 ? "1 Satz" : teil.menge}
        </td>
        <td data-spalte="Preis" className="st-rechts zahl" data-leer={teil.preis_je_geraet === null ? "" : undefined}>
          {teil.preis_je_geraet === null ? <span className="leer">—</span> : alsEuro(teil.preis_je_geraet)}
        </td>
        <td data-spalte="Lager" className="st-rechts zahl" data-leer={teil.verfolgt ? undefined : ""}>
          {teil.verfolgt ? teil.lager : <span className="leer">—</span>}
        </td>
        <td
          data-spalte="Fehlt"
          className="st-rechts zahl"
          data-ton={teil.fehlt ? "schlecht" : undefined}
          data-leer={teil.fehlt === null ? "" : undefined}
        >
          {teil.fehlt === null ? (
            <span className="leer">—</span>
          ) : teil.fehlt > 0 ? (
            teil.fehlt
          ) : teil.unterwegs ? (
            <span className="st-unterwegs">{teil.unterwegs} unterwegs</span>
          ) : (
            <Zeichen name="haken" />
          )}
        </td>
        <td data-spalte="Notiz" className="st-notiz" data-leer={teil.notiz || teil.produkt ? undefined : ""}>
          {teil.notiz || teil.produkt?.name || <span className="leer">—</span>}
        </td>
      </tr>
      {sammel && offen && (
        <tr className="st-inhalt">
          <td colSpan={6} data-spalte="">
            <Bestandteile liste={teil.bestandteile} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/** Was eine Sammelzeile zusammenfasst — in der Liste aufgeklappt und auf der Seite des Teils. */
function Bestandteile({ liste }: { liste: Bestandteil[] }) {
  return (
    <div className="st-bestandteile">
      {bestandteileNachBaugruppe(liste).map((g) => (
        <section key={g.baugruppe}>
          <h3>{g.baugruppe}</h3>
          <ul>
            {g.teile.map((b) => (
              <li key={b.name}>
                <span>{b.name}</span>
                {b.menge > 1 && <span className="zahl st-bestandteil-menge">{b.menge} ×</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * Was ein Gerät kostet: die Summe der gewählten Produkte, darunter ein Balken
 * aus den teuersten Teilen. Ohne Preis zählt ein Teil als null — darum steht
 * gleich daneben, wie viele es sind, und ein Griff zeigt sie.
 */
function Kostenkarte({
  kosten,
  wechseln,
  ohnePreisZeigen,
}: {
  kosten: Geraetekosten;
  wechseln: Wechseln;
  ohnePreisZeigen: () => void;
}) {
  const abschnitte = balkenAbschnitte(kosten.posten);
  return (
    <section className="karte st-kosten" aria-label="Was ein Gerät kostet">
      <div className="st-kosten-kopf">
        <span className="st-kosten-summe">
          <span className="beschriftung-klein">
            Ein Gerät
            <Hinweis
              worum="Gerätekosten"
              text="Die Summe der gewählten Produkte: Preis je Stück mal Menge je Gerät, netto. Welches Produkt gilt, wählst du auf der Seite eines Teils."
            />
          </span>
          <b className="zahl">{alsEuro(kosten.je_geraet)}</b>
        </span>
        {kosten.geraete > 1 && (
          <span className="st-kosten-gesamt">
            {kosten.geraete} Geräte <b className="zahl">{alsEuro(kosten.gesamt)}</b>
          </span>
        )}
        {kosten.ohne_preis > 0 && (
          <button type="button" className="st-zahl-knopf st-ohne-preis" onClick={ohnePreisZeigen}>
            <b className="zahl">{kosten.ohne_preis}</b> {kosten.ohne_preis === 1 ? "Teil" : "Teile"} ohne Preis
          </button>
        )}
      </div>
      {abschnitte.length === 0 ? (
        <p className="st-leer">Noch bei keinem Teil ein Produkt mit Preis gewählt.</p>
      ) : (
        <>
          <div className="st-kostenbalken" role="img" aria-label={abschnitte.map((a) => `${a.name} ${alsEuro(String(a.betrag))}`).join(", ")}>
            {abschnitte.map((a, i) => (
              <i key={a.bauteil ?? "rest"} data-stufe={a.bauteil === null ? "rest" : i} style={{ width: `${a.breite}%` }} title={`${a.name} · ${alsEuro(String(a.betrag))}`} />
            ))}
          </div>
          <ul className="st-kosten-legende">
            {abschnitte.map((a, i) => (
              <li key={a.bauteil ?? "rest"} data-stufe={a.bauteil === null ? "rest" : i}>
                <span className="st-kosten-punkt" aria-hidden="true" />
                {a.bauteil === null ? (
                  <span>{a.name}</span>
                ) : (
                  <a
                    href={alsPfad("module", `stueckliste/${a.bauteil}`)}
                    onClick={(e) => {
                      e.preventDefault();
                      wechseln("module", `stueckliste/${a.bauteil}`);
                    }}
                  >
                    {a.name}
                  </a>
                )}
                <span className="zahl">{alsEuro(String(a.betrag))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function NeuesTeil({ liste, schliessen }: { liste: number; schliessen: () => void }) {
  const [fehler, setFehler] = useState("");
  const speichern = useSpeichern(setFehler);
  const [teil, setTeil] = useState({ name: "", baugruppe: "", art: "kauf" as Bauteilart, menge: "1" });
  return (
    <Anlegekarte
      titel="Teil hinzufügen"
      knopf="Teil anlegen"
      fehler={fehler}
      abbrechen={schliessen}
      anlegen={async () => {
        const menge = anzahlAusEingabe(teil.menge);
        if (!teil.name.trim()) return setFehler("Der Name fehlt.");
        if (menge === null) return setFehler("Die Menge ist eine ganze Zahl.");
        const art = teil.art;
        const ok = await speichern("/bauteile/", "POST", {
          stueckliste: liste,
          name: teil.name.trim(),
          baugruppe: teil.baugruppe.trim(),
          art,
          menge,
          verfolgt: art === "kauf" || art === "platine",
        });
        if (ok) schliessen();
      }}
    >
      <Beschriftet text="Name" art="breit">
        <input className="feld" placeholder="Filament PETG schwarz" value={teil.name} onChange={(e) => setTeil({ ...teil, name: e.target.value })} />
      </Beschriftet>
      <Beschriftet text="Baugruppe">
        <input className="feld" placeholder="Gehäuse" value={teil.baugruppe} onChange={(e) => setTeil({ ...teil, baugruppe: e.target.value })} />
      </Beschriftet>
      <Beschriftet text="Art">
        <select className="feld" value={teil.art} onChange={(e) => setTeil({ ...teil, art: e.target.value as Bauteilart })}>
          {ARTEN.map((a) => (
            <option key={a.wert} value={a.wert}>
              {a.text}
            </option>
          ))}
        </select>
      </Beschriftet>
      <Beschriftet text="Je Gerät">
        <input className="feld" inputMode="numeric" value={teil.menge} onChange={(e) => setTeil({ ...teil, menge: e.target.value })} />
      </Beschriftet>
    </Anlegekarte>
  );
}

/** Die Datei aus Fusion einspielen. Was sich geändert hat, steht danach als Meldung da. */
function Abgleichknopf() {
  const datei = useRef<HTMLInputElement>(null);
  const neuLaden = useNeuLaden();
  const [laeuft, setLaeuft] = useState(false);

  const einspielen = async (f: File) => {
    setLaeuft(true);
    try {
      let daten: unknown;
      try {
        daten = JSON.parse(await f.text());
      } catch {
        melden("fehler", `„${f.name}“ ist keine Stückliste aus Fusion.`);
        return;
      }
      const e = await hole<{ neu: number; geaendert: number; entfallen: number; gleich: number }>("/stuecklisten/abgleich/", {
        method: "POST",
        body: JSON.stringify(daten),
      });
      melden("gut", `CAD abgeglichen: ${e.neu} neu, ${e.geaendert} geändert, ${e.entfallen} entfallen, ${e.gleich} gleich.`);
      neuLaden();
    } catch (e) {
      melden("fehler", fehlertext(e));
    } finally {
      setLaeuft(false);
      if (datei.current) datei.current.value = "";
    }
  };

  return (
    <>
      <button type="button" className="knopf-still st-abgleich" disabled={laeuft} onClick={() => datei.current?.click()}>
        <Zeichen name="herunter" />
        {laeuft ? "Wird abgeglichen …" : "CAD-Abgleich einspielen"}
      </button>
      <input
        ref={datei}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) einspielen(f);
        }}
      />
    </>
  );
}

/* --- Der Verlauf über alle Teile -------------------------------------------- */

function Verlauf({ verlauf, darf, wechseln }: { verlauf: Bauteilbestellung[]; darf: boolean; wechseln: Wechseln }) {
  const [fehler, setFehler] = useState("");
  const speichern = useSpeichern(setFehler);
  if (verlauf.length === 0)
    return (
      <Leerstelle
        was="Noch nichts bestellt"
        satz="Bestellungen trägst du auf der Seite eines verfolgten Teils ein — sie erscheinen dann hier, nach Monaten."
      />
    );
  return (
    <div className="karte st-verlauf">
      <Fehlerzeile text={fehler} />
      {nachMonat(verlauf).map((m) => (
        <section key={m.monat}>
          <h3 className="st-monat">{m.monat}</h3>
          <ol className="st-zeitleiste">
            {m.bestellungen.map((b) => (
              <Zeitpunkt
                key={b.id}
                bestellung={b}
                darf={darf}
                titel={
                  <a
                    href={alsPfad("module", `stueckliste/${b.bauteil}`)}
                    onClick={(e) => {
                      e.preventDefault();
                      wechseln("module", `stueckliste/${b.bauteil}`);
                    }}
                  >
                    {b.menge} × {b.bauteil_name}
                  </a>
                }
                geliefert={() => speichern(`/bauteilbestellungen/${b.id}/geliefert/`, "POST", { tag: heuteIso() })}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Ein Punkt der Zeitleiste — im Verlauf aller Teile und auf der Seite eines Teils derselbe. */
function Zeitpunkt({
  bestellung,
  titel,
  darf,
  geliefert,
  notiz,
  weg,
}: {
  bestellung: Bauteilbestellung;
  titel: ReactNode;
  darf: boolean;
  geliefert: () => void;
  /** Nur auf der Seite des Teils: die Notiz zum Ändern. */
  notiz?: ReactNode;
  weg?: () => void;
}) {
  const da = bestellung.geliefert_am !== null;
  return (
    <li className="st-punkt" data-stand={da ? "geliefert" : "unterwegs"}>
      <span className="st-punkt-tag zahl">{tagText(bestellung.bestellt_am)}</span>
      <div className="st-punkt-inhalt">
        <span className="st-punkt-titel">{titel}</span>
        {notiz ?? (bestellung.notiz && <span className="st-punkt-notiz">{bestellung.notiz}</span>)}
      </div>
      <span className="st-punkt-stand">
        {da ? (
          <span className="st-geliefert">
            <Zeichen name="haken" /> geliefert {tagText(bestellung.geliefert_am!)}
          </span>
        ) : darf ? (
          <button type="button" className="knopf-still st-liefern" onClick={geliefert} title={`${bestellung.menge} Stück aufs Lager`}>
            Geliefert
          </button>
        ) : (
          <span className="st-unterwegs">unterwegs</span>
        )}
        {weg && (
          <button type="button" className="mini" aria-label="Bestellung entfernen" title="Entfernen" onClick={weg}>
            <Zeichen name="kreuz" />
          </button>
        )}
      </span>
    </li>
  );
}

/* --- Die Seite eines Bauteils ------------------------------------------------ */

export function Bauteilseite({ id, ich, zurueck }: { id: number; ich: Ich; zurueck: () => void }) {
  const abfrage = useBauteil(id);
  const [fehler, setFehler] = useState("");
  const speichern = useSpeichern(setFehler);
  const [bestellung, setBestellung] = useState({ menge: "", bestellt_am: heuteIso(), notiz: "" });
  const [loeschen, setLoeschen] = useState<"teil" | Bauteilbestellung | null>(null);

  if (!abfrage.data) return <Zustand abfrage={abfrage} erneut={() => abfrage.refetch()} />;
  const t = abfrage.data;
  const darf = ich.darf.bearbeiten;
  const weg = `/bauteile/${t.id}/`;

  return (
    <div className="spalte st st-teil">
      <div className="karte st-teilkopf">
        <div className="st-teilname">
          <Feldtext wert={t.name} aendern={darf} hoechstens={200} speichern={(name) => (name ? speichern(weg, "PATCH", { name }).then(Boolean) : false)} />
        </div>
        <div className="st-teilfelder">
          <label className="st-feld">
            <span className="beschriftung-klein">Baugruppe</span>
            <Feldtext wert={t.baugruppe} aendern={darf} platzhalter="Sonstiges" speichern={(baugruppe) => speichern(weg, "PATCH", { baugruppe }).then(Boolean)} />
          </label>
          <label className="st-feld">
            <span className="beschriftung-klein">Art</span>
            {darf ? (
              <select className="feld" value={t.art} onChange={(e) => speichern(weg, "PATCH", { art: e.target.value }).then(Boolean)}>
                {ARTEN.map((a) => (
                  <option key={a.wert} value={a.wert}>
                    {a.text}
                  </option>
                ))}
              </select>
            ) : (
              <span>{artText(t.art)}</span>
            )}
          </label>
          <label className="st-feld">
            <span className="beschriftung-klein">
              Je Gerät
              {t.schluessel && <Hinweis worum="Menge aus dem CAD" text="Die Menge kommt aus dem CAD und wird beim nächsten Abgleich wieder überschrieben." />}
            </span>
            <Feldtext
              klasse="zahl"
              wert={String(t.menge)}
              aendern={darf}
              speichern={(text) => {
                const menge = anzahlAusEingabe(text);
                if (menge === null) {
                  setFehler("Die Menge ist eine ganze Zahl.");
                  return false;
                }
                return speichern(weg, "PATCH", { menge }).then(Boolean);
              }}
            />
          </label>
          {!t.im_cad && <span className="st-weg">nicht mehr im CAD</span>}
        </div>
        <label className="st-schalter">
          <input type="checkbox" checked={t.verfolgt} disabled={!darf} onChange={(e) => speichern(weg, "PATCH", { verfolgt: e.target.checked }).then(Boolean)} />
          Beschaffung verfolgen
          <Hinweis
            worum="Beschaffung verfolgen"
            text="Mit Lagerstand und Bestellungen. Ohne steht nur die Notiz da — für Druckteile und Schrauben, die niemand zählt."
          />
        </label>
        <div className="st-feld st-feld-ganz">
          <span className="beschriftung-klein">Notiz</span>
          <Feldtext mehrzeilig wert={t.notiz} aendern={darf} platzhalter="Bezugsquelle, Material, Druckeinstellungen …" speichern={(notiz) => speichern(weg, "PATCH", { notiz }).then(Boolean)} />
        </div>
      </div>
      <Fehlerzeile text={fehler} />

      <Produkte teil={t} ich={ich} />

      {t.bestandteile.length > 0 && (
        <section className="karte st-enthaelt">
          <h2>
            Enthält <span className="st-gruppe-zahl">{t.bestandteile.length}</span>
            <Hinweis worum="Enthält" text="Was diese Sammelzeile im CAD zusammenfasst. Kommt mit jedem Abgleich neu — geändert wird es im CAD." />
          </h2>
          <Bestandteile liste={t.bestandteile} />
        </section>
      )}

      {t.verfolgt && (
        <>
          <div className="karte st-lagerkarte">
            <div className="st-kennzahlen">
              <span className="st-kennzahl">
                <b className="zahl">{t.bedarf}</b>
                <em>Bedarf</em>
              </span>
              <span className="st-kennzahl">
                <b className="zahl">
                  <Feldtext
                    wert={String(t.lager)}
                    aendern={darf}
                    speichern={(text) => {
                      const lager = anzahlAusEingabe(text);
                      if (lager === null) {
                        setFehler("Der Lagerstand ist eine ganze Zahl.");
                        return false;
                      }
                      return speichern(weg, "PATCH", { lager }).then(Boolean);
                    }}
                  />
                </b>
                <em>auf Lager</em>
              </span>
              <span className="st-kennzahl">
                <b className="zahl">{t.unterwegs}</b>
                <em>unterwegs</em>
              </span>
              <span className="st-kennzahl" data-ton={t.fehlt ? "schlecht" : "gut"}>
                <b className="zahl">{t.fehlt}</b>
                <em>fehlen</em>
              </span>
            </div>
          </div>

          <section className="karte st-bestellungen">
            <h2>Bestellungen</h2>
            {darf && (
              <Anlegekarte
                eingebettet
                knopf="Bestellung eintragen"
                anlegen={async () => {
                  const menge = anzahlAusEingabe(bestellung.menge);
                  if (!menge) return setFehler("Wie viele? Eine ganze Zahl ab 1.");
                  const ok = await speichern("/bauteilbestellungen/", "POST", {
                    bauteil: t.id,
                    menge,
                    bestellt_am: bestellung.bestellt_am,
                    notiz: bestellung.notiz.trim(),
                  });
                  if (ok) setBestellung({ menge: "", bestellt_am: heuteIso(), notiz: "" });
                }}
              >
                <Beschriftet text="Menge">
                  <input
                    className="feld st-menge"
                    inputMode="numeric"
                    placeholder={String(Math.max(t.fehlt ?? 0, 1))}
                    value={bestellung.menge}
                    onChange={(e) => setBestellung({ ...bestellung, menge: e.target.value })}
                  />
                </Beschriftet>
                <Beschriftet text="Bestellt am" art="tag">
                  <input
                    className="feld"
                    type="date"
                    value={bestellung.bestellt_am}
                    onChange={(e) => setBestellung({ ...bestellung, bestellt_am: e.target.value })}
                  />
                </Beschriftet>
                <Beschriftet text="Notiz" art="breit">
                  <input
                    className="feld"
                    placeholder="Wo, Bestellnummer …"
                    maxLength={300}
                    value={bestellung.notiz}
                    onChange={(e) => setBestellung({ ...bestellung, notiz: e.target.value })}
                  />
                </Beschriftet>
              </Anlegekarte>
            )}
            {t.bestellungen.length === 0 ? (
              <p className="st-leer">Noch nicht bestellt.</p>
            ) : (
              <ol className="st-zeitleiste">
                {t.bestellungen.map((b) => (
                  <Zeitpunkt
                    key={b.id}
                    bestellung={b}
                    darf={darf}
                    titel={
                      <>
                        {b.menge} Stück
                      </>
                    }
                    notiz={
                      <span className="st-punkt-notiz">
                        <Feldtext
                          wert={b.notiz}
                          aendern={darf}
                          platzhalter="Notiz"
                          hoechstens={300}
                          speichern={(notiz) => speichern(`/bauteilbestellungen/${b.id}/`, "PATCH", { notiz }).then(Boolean)}
                        />
                      </span>
                    }
                    geliefert={() => speichern(`/bauteilbestellungen/${b.id}/geliefert/`, "POST", { tag: heuteIso() })}
                    weg={ich.darf.loeschen ? () => setLoeschen(b) : undefined}
                  />
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      {ich.darf.loeschen && (
        <div className="st-ende">
          <button type="button" className="knopf-still" data-ton="schlecht" onClick={() => setLoeschen("teil")}>
            Bauteil entfernen
          </button>
        </div>
      )}

      {loeschen === "teil" && (
        <Loeschdialog
          name={t.name}
          was={t.bestellungen.length ? "Das Bauteil mit seinen Bestellungen" : "Das Bauteil"}
          milder={
            t.verfolgt
              ? { text: "Nur nicht mehr verfolgen", tun: () => { setLoeschen(null); speichern(weg, "PATCH", { verfolgt: false }).then(Boolean); } }
              : undefined
          }
          folgen={t.schluessel ? "Auch ein späterer Abgleich mit dem CAD holt es nicht zurück." : undefined}
          abbrechen={() => setLoeschen(null)}
          loeschen={async () => {
            setLoeschen(null);
            if (await speichern(`/bauteile/${t.id}/`, "DELETE")) zurueck();
          }}
        />
      )}
      {loeschen && loeschen !== "teil" && (
        <Loeschdialog
          name={`${loeschen.menge} Stück vom ${tagText(loeschen.bestellt_am)}`}
          was="Die Bestellung"
          folgen={
            loeschen.geliefert_am
              ? "Der Lagerstand bleibt, wie er ist — die Lieferung war ja da. Ist er falsch, ändere ihn oben."
              : "Sie fällt aus „unterwegs“ heraus."
          }
          abbrechen={() => setLoeschen(null)}
          loeschen={() => {
            const b = loeschen;
            setLoeschen(null);
            speichern(`/bauteilbestellungen/${b.id}/`, "DELETE");
          }}
        />
      )}
    </div>
  );
}

/* --- Die Produkte eines Bauteils ------------------------------------------- */

/**
 * Zwei, drei Produkte, die für ein Teil in Frage kommen; eines ist gewählt und
 * geht mit seinem Preis in die Gerätekosten. Alles an Ort und Stelle
 * änderbar — ein Fenster je Produkt wäre ein Klick mehr für eine Zahl.
 */
function Produkte({ teil, ich }: { teil: BauteilseiteDaten; ich: Ich }) {
  const [fehler, setFehler] = useState("");
  const speichern = useSpeichern(setFehler);
  const [neu, setNeu] = useState({ name: "", hersteller: "", preis: "", link: "" });
  const [loeschen, setLoeschen] = useState<Bauteilprodukt | null>(null);
  const darf = ich.darf.bearbeiten;
  const sammel = teil.bestandteile.length > 0;

  return (
    <section className="karte st-produkte">
      <div className="st-produkte-kopf">
        <h2>
          Produkte
          <Hinweis
            worum="Produkte"
            text={`Was für dieses Teil in Frage kommt. Das gewählte geht mit seinem Preis ${sammel ? "je Satz" : "je Stück"} in die Gerätekosten.`}
          />
        </h2>
        {teil.preis_je_geraet !== null && (
          <span className="st-produkte-summe">
            {teil.menge > 1 && (
              <>
                {teil.menge} × {alsEuro(teil.produkt!.preis!)} ={" "}
              </>
            )}
            <b className="zahl">{alsEuro(teil.preis_je_geraet)}</b> je Gerät
          </span>
        )}
      </div>

      {teil.produkte.length === 0 ? (
        <p className="st-leer">Noch kein Produkt — das erste, das du einträgst, ist gleich gewählt.</p>
      ) : (
        <ul className="st-produktliste">
          {teil.produkte.map((p) => (
            <li
              key={p.id}
              data-gewaehlt={p.gewaehlt ? "ja" : "nein"}
              data-staffel-gilt={geltendeStaffel(p.staffeln, teil.bedarf) !== null ? "ja" : undefined}
            >
              <button
                type="button"
                className="st-wahl"
                aria-pressed={p.gewaehlt}
                disabled={!darf || p.gewaehlt}
                title={p.gewaehlt ? "Gewählt — zählt in den Gerätekosten" : "Dieses nehmen"}
                onClick={() => speichern(`/bauteilprodukte/${p.id}/waehlen/`, "POST")}
              >
                <span className="st-wahl-punkt" aria-hidden="true">
                  {p.gewaehlt && <Zeichen name="haken" />}
                </span>
                <span className="st-wahl-text">{p.gewaehlt ? "gewählt" : "wählen"}</span>
              </button>
              <div className="st-produkt-felder">
                <span className="st-produkt-name">
                  <Feldtext
                    wert={p.name}
                    aendern={darf}
                    hoechstens={200}
                    speichern={(name) => (name ? speichern(`/bauteilprodukte/${p.id}/`, "PATCH", { name }).then(Boolean) : false)}
                  />
                </span>
                <span className="st-produkt-hersteller">
                  <Feldtext
                    wert={p.hersteller}
                    aendern={darf}
                    platzhalter="Hersteller"
                    hoechstens={200}
                    speichern={(hersteller) => speichern(`/bauteilprodukte/${p.id}/`, "PATCH", { hersteller }).then(Boolean)}
                  />
                </span>
                <span className="st-link st-produkt-link">
                  <Feldtext
                    wert={p.link}
                    aendern={darf}
                    platzhalter="Link"
                    speichern={(link) => speichern(`/bauteilprodukte/${p.id}/`, "PATCH", { link }).then(Boolean)}
                  />
                  {p.link && (
                    <a className="mini" href={p.link} target="_blank" rel="noopener noreferrer" aria-label="Link öffnen" title="Öffnen">
                      <Zeichen name="zeiger" />
                    </a>
                  )}
                </span>
              </div>
              <span className="st-produkt-preis zahl">
                <Feldtext
                  wert={betragZumBearbeiten(p.preis)}
                  aendern={darf}
                  platzhalter="Preis"
                  speichern={(eingabe) => {
                    const preis = betragAusEingabe(eingabe);
                    if (preis === undefined) {
                      setFehler(`„${eingabe}“ ist kein Betrag.`);
                      return false;
                    }
                    return speichern(`/bauteilprodukte/${p.id}/`, "PATCH", { preis }).then(Boolean);
                  }}
                />
                {p.preis !== null && " €"}
              </span>
              {ich.darf.loeschen && (
                <button type="button" className="mini" aria-label={`„${p.name}“ entfernen`} title="Entfernen" onClick={() => setLoeschen(p)}>
                  <Zeichen name="kreuz" />
                </button>
              )}
              {(p.staffeln.length > 0 || darf) && (
                <Staffeln
                  produkt={p}
                  bedarf={teil.bedarf}
                  darf={darf}
                  setFehler={setFehler}
                  aendern={(staffeln) => speichern(`/bauteilprodukte/${p.id}/`, "PATCH", { staffeln }).then(Boolean)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {darf && (
        <Anlegekarte
          eingebettet
          knopf="Produkt eintragen"
          anlegen={async () => {
            const preis = betragAusEingabe(neu.preis);
            if (!neu.name.trim()) return setFehler("Wie heißt das Produkt?");
            if (preis === undefined) return setFehler(`„${neu.preis}“ ist kein Betrag.`);
            const ok = await speichern("/bauteilprodukte/", "POST", {
              bauteil: teil.id,
              name: neu.name.trim(),
              hersteller: neu.hersteller.trim(),
              preis,
              link: neu.link.trim(),
            });
            if (ok) setNeu({ name: "", hersteller: "", preis: "", link: "" });
          }}
        >
          <Beschriftet text="Produkt" art="breit">
            <input className="feld" placeholder="SP 625 EC" maxLength={200} value={neu.name} onChange={(e) => setNeu({ ...neu, name: e.target.value })} />
          </Beschriftet>
          <Beschriftet text="Hersteller">
            <input className="feld" placeholder="Schwarzer Precision" maxLength={200} value={neu.hersteller} onChange={(e) => setNeu({ ...neu, hersteller: e.target.value })} />
          </Beschriftet>
          <Beschriftet text={sammel ? "Preis je Satz" : "Preis je Stück"}>
            <input className="feld st-preis-feld" inputMode="decimal" placeholder="0,00" value={neu.preis} onChange={(e) => setNeu({ ...neu, preis: e.target.value })} />
          </Beschriftet>
          <Beschriftet text="Link" art="breit">
            <input className="feld" type="url" placeholder="https://…" value={neu.link} onChange={(e) => setNeu({ ...neu, link: e.target.value })} />
          </Beschriftet>
        </Anlegekarte>
      )}
      <Fehlerzeile text={fehler} />

      {loeschen && (
        <Loeschdialog
          name={loeschen.name}
          was="Das Produkt"
          folgen={
            loeschen.gewaehlt && teil.produkte.length > 1
              ? "Es ist das gewählte — an seine Stelle rückt das nächste."
              : loeschen.gewaehlt
                ? "Das Teil steht danach ohne Preis in den Gerätekosten."
                : undefined
          }
          abbrechen={() => setLoeschen(null)}
          loeschen={() => {
            const p = loeschen;
            setLoeschen(null);
            speichern(`/bauteilprodukte/${p.id}/`, "DELETE");
          }}
        />
      )}
    </section>
  );
}

/**
 * Preisstaffeln eines Produkts: „ab 100 St. · 57 €". Welche gilt, entscheidet
 * der Bedarf (Menge je Gerät × Geräte) — die geltende ist hervorgehoben, der
 * Grundpreis daneben tritt dann zurück.
 */
function Staffeln({
  produkt,
  bedarf,
  darf,
  setFehler,
  aendern,
}: {
  produkt: Bauteilprodukt;
  bedarf: number;
  darf: boolean;
  setFehler: (t: string) => void;
  aendern: (staffeln: Preisstaffel[]) => Promise<boolean>;
}) {
  const [offen, setOffen] = useState(false);
  const [neu, setNeu] = useState({ ab: "", preis: "" });
  const gilt = geltendeStaffel(produkt.staffeln, bedarf);

  const eintragen = async () => {
    const ab = anzahlAusEingabe(neu.ab);
    const preis = betragAusEingabe(neu.preis);
    if (ab === null || ab < 2) return setFehler("Ab wie vielen Stück? Eine ganze Zahl ab 2 — ab 1 gilt der Preis daneben.");
    if (!preis) return setFehler(`„${neu.preis}“ ist kein Betrag.`);
    if (produkt.staffeln.some((s) => s.ab === ab)) return setFehler(`Ab ${ab} Stück gibt es schon einen Preis.`);
    if (await aendern([...produkt.staffeln, { ab, preis }])) {
      setNeu({ ab: "", preis: "" });
      setOffen(false);
    }
  };

  return (
    <div className="st-staffeln">
      {produkt.staffeln.map((st) => (
        <span key={st.ab} className="st-staffel" data-gilt={st.ab === gilt ? "ja" : undefined}>
          ab <span className="zahl">{st.ab}</span> St. · <b className="zahl">{alsEuro(st.preis)}</b>
          {darf && (
            <button
              type="button"
              className="st-staffel-weg"
              aria-label={`Staffel ab ${st.ab} Stück entfernen`}
              title="Entfernen"
              onClick={() => aendern(produkt.staffeln.filter((s) => s.ab !== st.ab))}
            >
              <Zeichen name="kreuz" />
            </button>
          )}
        </span>
      ))}
      {darf &&
        (offen ? (
          <form
            className="st-staffel-neu"
            onSubmit={(e) => {
              e.preventDefault();
              eintragen();
            }}
          >
            <label>
              ab
              <input className="feld st-staffel-ab" inputMode="numeric" placeholder="100" autoFocus value={neu.ab} onChange={(e) => setNeu({ ...neu, ab: e.target.value })} />
              St.
            </label>
            <input className="feld st-preis-feld" inputMode="decimal" placeholder="Preis" aria-label="Preis je Stück" value={neu.preis} onChange={(e) => setNeu({ ...neu, preis: e.target.value })} />
            <button type="submit" className="knopf-still">
              Eintragen
            </button>
            <button type="button" className="knopf-still" onClick={() => setOffen(false)}>
              Abbrechen
            </button>
          </form>
        ) : (
          <button type="button" className="st-aufklappen" onClick={() => setOffen(true)}>
            <Zeichen name="plus" /> Staffel
          </button>
        ))}
      {produkt.staffeln.length > 0 && (
        <Hinweis
          worum="Preisstaffeln"
          text="Ab welcher Stückzahl ein anderer Preis gilt. Welcher zählt, entscheidet der Bedarf: Menge je Gerät mal die Geräte oben auf der Stückliste."
        />
      )}
    </div>
  );
}
