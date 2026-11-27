/**
 * Die Stückliste — was im Gerät steckt, was fehlt, was bestellt ist
 * (Bernd, 2026-11-27).
 *
 * **Zwei Reiter auf einer Seite**, wie bei der Phase: „Teile" nach
 * Baugruppe, „Bestellungen" als Zeitleiste über alle Teile. Je Bauteil eine
 * eigene Seite darunter (`/module/stueckliste/12`) mit seiner Zeitleiste.
 *
 * **Nicht jedes Teil wird beschafft.** Bei einem Druckteil oder einer
 * Schraube steht nur die Notiz; erst „Beschaffung verfolgen" bringt
 * Hersteller, Lager und Bestellungen dazu. Sonst stünde bei 40 Schrauben ein
 * rotes „fehlt", das niemand zählt.
 *
 * Gefüllt wird aus Fusion: Claude liest die Baugruppe aus und schreibt eine
 * Datei, die hier eingespielt wird (`services/stueckliste.abgleichen`). Was
 * hier gepflegt ist, überlebt jeden Abgleich.
 */

import { useRef, useState, type ReactNode } from "react";

import { ApiFehler, hole, lesbarerGrund } from "../basis/api";
import {
  useBauteil,
  useNeuLaden,
  useStueckliste,
  useStuecklisten,
  type Bauteil,
  type Bauteilart,
  type Bauteilbestellung,
  type Ich,
  type Stuecklistenseite,
} from "../basis/daten";
import { heuteIso } from "../basis/gantt";
import { melden } from "../basis/meldungen";
import { alsPfad, type Wechseln } from "../basis/router";
import {
  ARTEN,
  anzahlAusEingabe,
  artText,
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
              placeholder="Teil, Hersteller, Notiz …"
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
          was={filter === "fehlt" ? "Es fehlt nichts" : "Kein Teil passt"}
          satz={filter === "fehlt" ? "Jedes verfolgte Teil ist auf Lager oder unterwegs." : "Anderer Filter oder ein anderes Suchwort."}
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
  return (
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
        </span>
      </td>
      <td data-spalte="Je Gerät" className="st-rechts zahl">
        {teil.menge}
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
      <td data-spalte="Notiz" className="st-notiz" data-leer={teil.notiz || teil.hersteller ? undefined : ""}>
        {teil.notiz || teil.hersteller || <span className="leer">—</span>}
      </td>
    </tr>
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
            text="Mit Hersteller, Lagerstand und Bestellungen. Ohne steht nur die Notiz da — für Druckteile und Schrauben, die niemand zählt."
          />
        </label>
        <div className="st-feld st-feld-ganz">
          <span className="beschriftung-klein">Notiz</span>
          <Feldtext mehrzeilig wert={t.notiz} aendern={darf} platzhalter="Bezugsquelle, Material, Druckeinstellungen …" speichern={(notiz) => speichern(weg, "PATCH", { notiz }).then(Boolean)} />
        </div>
      </div>
      <Fehlerzeile text={fehler} />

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
            <div className="st-teilfelder">
              <label className="st-feld">
                <span className="beschriftung-klein">Hersteller</span>
                <Feldtext wert={t.hersteller} aendern={darf} platzhalter="—" speichern={(hersteller) => speichern(weg, "PATCH", { hersteller }).then(Boolean)} />
              </label>
              <label className="st-feld st-feld-breit">
                <span className="beschriftung-klein">Link</span>
                <span className="st-link">
                  <Feldtext wert={t.link} aendern={darf} platzhalter="https://…" speichern={(link) => speichern(weg, "PATCH", { link }).then(Boolean)} />
                  {t.link && (
                    <a className="mini" href={t.link} target="_blank" rel="noopener noreferrer" aria-label="Link öffnen" title="Öffnen">
                      <Zeichen name="zeiger" />
                    </a>
                  )}
                </span>
              </label>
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
