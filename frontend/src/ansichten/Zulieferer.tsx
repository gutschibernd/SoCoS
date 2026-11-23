/**
 * Bestellungen · Zulieferer: woher welches Prototyp-Bauteil kommt (Bernd,
 * 2026-11-23).
 *
 * `/module/bestellungen/zulieferer` ist die Übersicht nach Kategorie,
 * `/module/bestellungen/zulieferer/4` die Seite eines Zulieferers mit
 * Kontakt, Bestellhistorie und Rechnungen.
 *
 * **Bewusst nicht mit den Lieferanten verknüpft.** Der Lieferant ist der Weg
 * zum Sammelkorb; der Zulieferer ist die Antwort auf „woher haben wir die
 * Barcodescanner, und wen fragen wir dort?". Dieselbe Firma darf in beiden
 * stehen. Ein gemeinsames Modell hätte dem Korb Kontaktfelder und dem
 * Zulieferer einen Bestellweg aufgezwungen, die beide niemand ausfüllt.
 *
 * **Die Kontaktwege sind schon in der Übersicht antippbar** — Mail, Anruf,
 * WhatsApp. Wer den Scanner nachbestellen will, will den Händler erreichen,
 * nicht erst seine Seite öffnen.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useState, type MouseEvent } from "react";

import { hole } from "../basis/api";
import { datumIn } from "../basis/aufgaben";
import { istLink, kurzerLink, tagText } from "../basis/bestellungen";
import {
  useNeuLaden,
  useZulieferer,
  useZuliefererseite,
  type Ich,
  type Zulieferer,
  type Zuliefererbestellung,
  type Zuliefererkategorie,
  type Zuliefererseite as Seitendaten,
} from "../basis/daten";
import { betragZumBearbeiten, ZULIEFERERWEG } from "../basis/module";
import { melden } from "../basis/meldungen";
import type { Wechseln } from "../basis/router";
import {
  KATEGORIEN,
  WAEHRUNGEN,
  betragText,
  bestellungAusEingabe,
  bestellungsZahl,
  kategorieTitel,
  nachKategorie,
  nichtMehrVermerk,
  telefonVerweis,
  whatsappVerweis,
  zuliefererSuchen,
  type Bestelldaten,
  type Bestelleingabe,
} from "../basis/zulieferer";
import { Zustand } from "../basis/Zustand";
import { Anhangkarte } from "../bausteine/Anhangkarte";
import { Anlegekarte, Beschriftet, Neuknopf } from "../bausteine/Anlegekarte";
import { Feldtext } from "../bausteine/Feldtext";
import { Fehlerzeile } from "../bausteine/Fehlerzeile";
import { Hinweis } from "../bausteine/Hinweis";
import { Leerstelle } from "../bausteine/Leerstelle";
import { Loeschdialog } from "../bausteine/Loeschdialog";
import { Suchfeld } from "../bausteine/Suchfeld";
import { Zeichen, type ZeichenName } from "../bausteine/Zeichen";

/* --- Die Reiterzeile ------------------------------------------------------ */

/**
 * „Bestellen" und „Zulieferer" über beiden Hälften der Bestellungen.
 *
 * Ein Umschalter, kein Verweis: Er ersetzt den Eintrag in der Geschichte,
 * damit „Zurück" auf die Seite davor führt und nicht durch jeden angetippten
 * Reiter — wie bei den Aufgaben (siehe basis/router.ts).
 */
export function Bestellreiter({ zulieferer, wechseln }: { zulieferer: boolean; wechseln: Wechseln }) {
  return (
    <div className="spannenwahl bestellreiter" role="group" aria-label="Bestellungen">
      <button type="button" aria-pressed={!zulieferer} onClick={() => wechseln("module", "bestellungen", { ersetzen: true })}>
        Bestellen
      </button>
      <button type="button" aria-pressed={zulieferer} onClick={() => wechseln("module", ZULIEFERERWEG, { ersetzen: true })}>
        Zulieferer
      </button>
    </div>
  );
}

/* --- Die Übersicht -------------------------------------------------------- */

export function Zuliefereruebersicht({ ich, wechseln }: { ich: Ich; wechseln: Wechseln }) {
  const abfrage = useZulieferer();
  const [suche, setSuche] = useState("");
  const [anlegenOffen, setAnlegenOffen] = useState(false);

  // Hinter der Prüfung auf die Daten selbst — siehe basis/Zustand.tsx.
  if (!abfrage.data) return <Zustand abfrage={abfrage} erneut={() => abfrage.refetch()} />;
  const alle = abfrage.data;
  const gefunden = zuliefererSuchen(alle, suche);
  const gruppen = nachKategorie(gefunden);
  const darf = ich.darf.bearbeiten;
  const oeffnen = (id: number) => wechseln("module", `${ZULIEFERERWEG}/${id}`);

  // Eine leere Liste zeigt das Anlegen gleich offen: Es ist das Einzige, was
  // es hier zu tun gibt (siehe bausteine/Anlegekarte.tsx).
  if (alle.length === 0)
    return (
      <>
        {darf && <NeuerZulieferer angelegt={oeffnen} />}
        <div className="karte">
          <Leerstelle
            was="Noch kein Zulieferer"
            satz={
              darf
                ? "Name, Kategorie und was von dort kommt genügen. Kontakt, Bestellungen und Rechnungen kommen auf seiner Seite dazu."
                : "Zulieferer trägt ein Bearbeiter oder Admin ein."
            }
          />
        </div>
      </>
    );

  return (
    <>
      <div className="werkzeugleiste">
        <Suchfeld
          wert={suche}
          setzen={setSuche}
          platzhalter="Was, wer, woher — etwa Barcodescanner"
          treffer={{ gezeigt: gefunden.length, von: alle.length }}
        />
        {darf && !anlegenOffen && <Neuknopf text="Neuer Zulieferer" oeffnen={() => setAnlegenOffen(true)} />}
      </div>

      {darf && anlegenOffen && <NeuerZulieferer abbrechen={() => setAnlegenOffen(false)} angelegt={oeffnen} />}

      {gruppen.length === 0 ? (
        <div className="karte">
          <Leerstelle
            was="Nichts gefunden"
            satz={`Kein Zulieferer passt zu „${suche.trim()}“ — weder im Namen noch bei dem, was er liefert.`}
            aktion={{ text: "Suche leeren", tun: () => setSuche("") }}
          />
        </div>
      ) : (
        gruppen.map((g) => (
          <section key={g.kategorie.wert} className="karte" aria-label={g.kategorie.titel}>
            <div className="kartenkopf">
              <h2>
                {g.kategorie.titel} <span className="zahl korb-zahl">{g.zulieferer.length}</span>
              </h2>
            </div>
            <table className="tabelle zulieferer-tabelle">
              <thead>
                <tr>
                  <th>Zulieferer</th>
                  <th>Liefert</th>
                  <th>Kontakt</th>
                  <th>Letzte Bestellung</th>
                </tr>
              </thead>
              <tbody>
                {g.zulieferer.map((z) => (
                  <Zuliefererzeile key={z.id} z={z} oeffnen={oeffnen} />
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}
    </>
  );
}

/**
 * Eine Zeile der Übersicht. Der Name ist der Verweis (für Tastatur und
 * mittleren Mausklick); ein Klick irgendwo sonst in der Zeile öffnet die
 * Seite ebenso — nur nicht auf einem der Kontaktwege und nicht, solange
 * jemand gerade eine Nummer markiert, um sie zu kopieren.
 */
function Zuliefererzeile({ z, oeffnen }: { z: Zulieferer; oeffnen: (id: number) => void }) {
  const zeileKlick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    oeffnen(z.id);
  };
  return (
    <tr className="zulieferer-zeile" onClick={zeileKlick}>
      <td data-spalte="Zulieferer">
        <a
          className="lieferant-name"
          href={`/module/${ZULIEFERERWEG}/${z.id}`}
          onClick={(e) => {
            e.preventDefault();
            oeffnen(z.id);
          }}
        >
          <b>{z.name}</b>
          {z.bezogen_ueber && <span className="unterzeile">über {z.bezogen_ueber}</span>}
        </a>
      </td>
      <td data-spalte="Liefert" data-breit="ja">
        {z.liefert || "—"}
      </td>
      <td data-spalte="Kontakt" data-breit="ja">
        <Kontaktwege z={z} />
      </td>
      <td data-spalte="Letzte Bestellung" className="zahl">
        {z.letzte_bestellung ? tagText(z.letzte_bestellung) : "—"}
        {z.anzahl_bestellungen > 1 && <span className="unterzeile">{bestellungsZahl(z.anzahl_bestellungen)}</span>}
      </td>
    </tr>
  );
}

/** Ansprechperson und die drei Wege, sie zu erreichen — jeder direkt antippbar. */
function Kontaktwege({ z }: { z: Zulieferer }) {
  const tel = telefonVerweis(z.telefon);
  const wa = whatsappVerweis(z.whatsapp);
  if (!z.ansprechperson && !z.email && !tel && !wa) return <>—</>;
  return (
    <span className="zulieferer-draht">
      {z.ansprechperson && (
        <span className="draht-zeile">
          <Zeichen name="kontakte" klasse="draht-zeichen" />
          <span>{z.ansprechperson}</span>
        </span>
      )}
      {z.email && (
        <a className="draht-zeile" href={`mailto:${z.email}`}>
          <Zeichen name="brief" klasse="draht-zeichen" />
          <span>{z.email}</span>
        </a>
      )}
      {tel && (
        <a className="draht-zeile" href={tel}>
          <Zeichen name="hoerer" klasse="draht-zeichen" />
          <span className="zahl">{z.telefon}</span>
        </a>
      )}
      {wa && (
        <a className="draht-zeile" href={wa} target="_blank" rel="noopener noreferrer">
          <Zeichen name="sprechblase" klasse="draht-zeichen" />
          <span>
            WhatsApp <span className="zahl">{z.whatsapp}</span>
          </span>
        </a>
      )}
    </span>
  );
}

/** Nur das Nötigste beim Anlegen — der Rest kommt auf der Seite dazu, an Ort und Stelle. */
function NeuerZulieferer({ abbrechen, angelegt }: { abbrechen?: () => void; angelegt: (id: number) => void }) {
  const neuLaden = useNeuLaden();
  const [name, setName] = useState("");
  // Keine Vorgabe: Eine still vorgewählte Kategorie sortierte den Zulieferer
  // an eine Stelle, an der ihn später niemand sucht.
  const [kategorie, setKategorie] = useState<Zuliefererkategorie | "">("");
  const [liefert, setLiefert] = useState("");
  const [fehler, setFehler] = useState("");

  async function anlegen() {
    if (!name.trim()) return setFehler("Wie heißt der Zulieferer?");
    if (!kategorie) return setFehler("Welche Kategorie — Elektronik, Mechanik, Fertigung …?");
    setFehler("");
    const neu = await hole<Zulieferer>("/zulieferer/", {
      method: "POST",
      body: JSON.stringify({ name: name.trim(), kategorie, liefert: liefert.trim() }),
    });
    neuLaden();
    melden("gut", `„${neu.name}“ ist angelegt.`);
    angelegt(neu.id);
  }

  return (
    <Anlegekarte titel="Neuer Zulieferer" knopf="Zulieferer anlegen" anlegen={anlegen} abbrechen={abbrechen} fehler={fehler}>
      <Beschriftet text="Name" art="breit">
        <input
          className="feld"
          value={name}
          maxLength={200}
          autoFocus={Boolean(abbrechen)}
          placeholder="z. B. Muster Elektronik GmbH"
          onChange={(e) => setName(e.target.value)}
        />
      </Beschriftet>
      <Beschriftet text="Kategorie">
        <select
          className="feld"
          value={kategorie}
          onChange={(e) => setKategorie(e.target.value as Zuliefererkategorie)}
        >
          <option value="" disabled>
            Wählen …
          </option>
          {KATEGORIEN.map((k) => (
            <option key={k.wert} value={k.wert}>
              {k.titel}
            </option>
          ))}
        </select>
      </Beschriftet>
      <Beschriftet text="Liefert" art="breit">
        <input
          className="feld"
          value={liefert}
          maxLength={300}
          placeholder="z. B. Barcodescanner, USB-Kabel"
          onChange={(e) => setLiefert(e.target.value)}
        />
      </Beschriftet>
    </Anlegekarte>
  );
}

/* --- Die Seite eines Zulieferers ----------------------------------------- */

type Entfernauftrag = { pfad: string; name: string; was: string };

export function Zuliefererseite({ ich, id, wechseln }: { ich: Ich; id: number; wechseln: Wechseln }) {
  const seite = useZuliefererseite(id);
  const neuLaden = useNeuLaden();
  const speicher = useQueryClient();
  const [zuEntfernen, setZuEntfernen] = useState<Entfernauftrag | null>(null);
  const [fragtLoeschen, setFragtLoeschen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);

  if (!seite.data) return <Zustand abfrage={seite} erneut={() => seite.refetch()} />;
  const z = seite.data;
  const darf = ich.darf.bearbeiten;

  /** Wirft, wenn der Server ablehnt — `Feldtext` hält den Entwurf dann im Feld. */
  const speichern = async (daten: Partial<Zulieferer>) => {
    await hole(`/zulieferer/${z.id}/`, { method: "PATCH", body: JSON.stringify(daten) });
    neuLaden();
  };

  async function entfernen() {
    if (!zuEntfernen) return;
    setLaeuft(true);
    try {
      await hole(zuEntfernen.pfad, { method: "DELETE" });
      neuLaden();
    } catch {
      // `hole` hat den Grund gemeldet.
    }
    setLaeuft(false);
    setZuEntfernen(null);
  }

  async function zuliefererEntfernen() {
    setLaeuft(true);
    try {
      await hole(`/zulieferer/${z.id}/`, { method: "DELETE" });
      melden("gut", `„${z.name}“ ist entfernt.`);
      // Die Seite erst aus dem Zwischenspeicher nehmen: Sie steht noch, bis
      // der Wechsel gezeichnet ist, und `neuLaden` holte sie sonst ein letztes
      // Mal — gegen eine 404, weil es sie nicht mehr gibt.
      speicher.removeQueries({ queryKey: ["zulieferer", z.id], exact: true });
      // Ersetzen: Ein „Zurück" auf die Seite, die es nicht mehr gibt, liefe ins Leere.
      wechseln("module", ZULIEFERERWEG, { ersetzen: true });
      neuLaden();
    } catch {
      setLaeuft(false);
      setFragtLoeschen(false);
    }
  }

  async function vermerken() {
    setFragtLoeschen(false);
    try {
      await speichern({ notiz: nichtMehrVermerk(z.notiz, datumIn(0)) });
      melden("gut", "In der Notiz steht jetzt, dass dort nicht mehr bestellt wird.");
    } catch {
      // `hole` hat den Grund gemeldet.
    }
  }

  return (
    <>
      <div className="vorhabenleiste">
        <div className="vorhaben-kopf">
          <b>
            <Feldtext
              wert={z.name}
              aendern={darf}
              hoechstens={200}
              speichern={(name) => {
                if (!name) {
                  melden("fehler", "Ein Zulieferer braucht einen Namen.");
                  return false;
                }
                return speichern({ name });
              }}
            />
          </b>
          <span>
            {z.letzte_bestellung
              ? `Zuletzt bestellt am ${tagText(z.letzte_bestellung)} · ${bestellungsZahl(z.bestellungen.length)}`
              : "Noch keine Bestellung eingetragen"}
          </span>
        </div>
        {ich.darf.loeschen && (
          <div className="vorhaben-aktionen">
            <button type="button" className="knopf-still" onClick={() => setFragtLoeschen(true)}>
              <Zeichen name="korb" />
              Entfernen
            </button>
          </div>
        )}
        <div className="zulieferer-kopffelder">
          <label className="feldblock">
            <span className="beschriftung-klein">Kategorie</span>
            {darf ? (
              <select
                className="feld"
                value={z.kategorie}
                onChange={(e) => speichern({ kategorie: e.target.value as Zuliefererkategorie }).catch(() => {})}
              >
                {KATEGORIEN.map((k) => (
                  <option key={k.wert} value={k.wert}>
                    {k.titel}
                  </option>
                ))}
              </select>
            ) : (
              <span>{kategorieTitel(z.kategorie)}</span>
            )}
          </label>
          <div className="feldblock">
            <span className="beschriftung-klein">Liefert</span>
            <Feldtext
              wert={z.liefert}
              aendern={darf}
              hoechstens={300}
              platzhalter="Was kommt von dort?"
              speichern={(liefert) => speichern({ liefert })}
            />
          </div>
          <div className="feldblock">
            <span className="beschriftung-klein">
              Bezogen über{" "}
              <Hinweis
                worum="Bezogen über"
                text="Die Plattform oder der Händler dazwischen, etwa ein Marktplatz. Leer heißt: direkt beim Zulieferer."
              />
            </span>
            <Feldtext
              wert={z.bezogen_ueber}
              aendern={darf}
              hoechstens={100}
              platzhalter="direkt"
              speichern={(bezogen_ueber) => speichern({ bezogen_ueber })}
            />
          </div>
        </div>
      </div>

      {/* Links, wen man fragt, rechts, was schon war: Kontakt ist der Grund,
          die Seite zu öffnen, und kommt am Handy zuerst. */}
      <div className="zulieferer-raster">
        <div className="spalte">
          <Kontaktkarte z={z} darf={darf} speichern={speichern} />
          <section className="karte">
            <div className="kartenkopf">
              <h2>Notiz</h2>
            </div>
            <Feldtext
              wert={z.notiz}
              aendern={darf}
              mehrzeilig
              zeilen={4}
              klasse="zulieferer-mehrzeilig"
              platzhalter="Lieferzeit, Mindestmenge, worauf man achten muss"
              speichern={(notiz) => speichern({ notiz })}
            />
          </section>
        </div>
        <div className="spalte">
          <Historienkarte z={z} ich={ich} entfernen={setZuEntfernen} />
          <Anhangkarte
            titel="Rechnungen und Belege"
            anhaenge={z.anhaenge}
            pfad="/zuliefereranhaenge/"
            besitzer={{ feld: "zulieferer", id: z.id }}
            woran="am Zulieferer"
            leer="Rechnungen, Angebote und Lieferscheine als PDF hierher ziehen — oder die Mail dazu als .eml."
            ich={ich}
            neuLaden={neuLaden}
            zumLoeschen={setZuEntfernen}
          />
        </div>
      </div>

      {zuEntfernen && (
        <Loeschdialog
          name={zuEntfernen.name}
          was={zuEntfernen.was}
          folgen="Es bleibt im Änderungsprotokoll — ein Admin kann das Entfernen rückgängig machen."
          laeuft={laeuft}
          abbrechen={() => setZuEntfernen(null)}
          loeschen={entfernen}
        />
      )}

      {fragtLoeschen && (
        <Loeschdialog
          name={z.name}
          was="Der Zulieferer"
          folgen="Seine Bestellhistorie und alle Rechnungen und Belege gehen mit. Wird dort nur nicht mehr bestellt, genügt ein Vermerk in der Notiz — dann bleibt auffindbar, woher die Teile kamen."
          milder={{ text: "In der Notiz vermerken", tun: vermerken }}
          laeuft={laeuft}
          abbrechen={() => setFragtLoeschen(false)}
          loeschen={zuliefererEntfernen}
        />
      )}
    </>
  );
}

/* --- Kontakt -------------------------------------------------------------- */

function Kontaktkarte({
  z,
  darf,
  speichern,
}: {
  z: Seitendaten;
  darf: boolean;
  speichern: (daten: Partial<Zulieferer>) => Promise<void>;
}) {
  // Nur der Link wird vor dem Speichern geprüft — die übrigen Felder sind freier Text.
  const geprueft = (daten: Partial<Zulieferer>) => {
    if (daten.link && !istLink(daten.link)) {
      melden("fehler", "Ein Link beginnt mit https://");
      return false as const;
    }
    return speichern(daten);
  };
  return (
    <section className="karte">
      <div className="kartenkopf">
        <h2>Kontakt</h2>
      </div>
      <div className="zulieferer-kontakt">
        <Kontaktfeld
          beschriftung="Ansprechperson"
          wert={z.ansprechperson}
          darf={darf}
          hoechstens={200}
          feld="ansprechperson"
          speichern={geprueft}
        />
        <Kontaktfeld
          beschriftung="E-Mail"
          wert={z.email}
          darf={darf}
          hoechstens={254}
          verweis={z.email ? { ziel: `mailto:${z.email}`, zeichen: "brief", text: `Mail an ${z.email}` } : null}
          feld="email"
          speichern={geprueft}
        />
        <Kontaktfeld
          beschriftung="Telefon"
          wert={z.telefon}
          darf={darf}
          hoechstens={50}
          zahl
          verweis={telefonVerweis(z.telefon) ? { ziel: telefonVerweis(z.telefon), zeichen: "hoerer", text: `${z.telefon} anrufen` } : null}
          feld="telefon"
          speichern={geprueft}
        />
        <Kontaktfeld
          beschriftung="WhatsApp"
          hinweis="Mit Landesvorwahl, etwa +43 … oder 0086 … — daraus wird der Verweis, der den Chat in WhatsApp öffnet."
          wert={z.whatsapp}
          darf={darf}
          hoechstens={50}
          zahl
          verweis={
            whatsappVerweis(z.whatsapp)
              ? { ziel: whatsappVerweis(z.whatsapp), zeichen: "sprechblase", text: "Chat in WhatsApp öffnen", neu: true }
              : null
          }
          feld="whatsapp"
          speichern={geprueft}
        />
        <Kontaktfeld
          beschriftung="Anschrift"
          wert={z.anschrift}
          darf={darf}
          mehrzeilig
          feld="anschrift"
          speichern={geprueft}
        />
        <Kontaktfeld
          beschriftung="Link"
          wert={z.link}
          anzeige={z.link ? kurzerLink(z.link) : ""}
          darf={darf}
          hoechstens={500}
          verweis={z.link ? { ziel: z.link, zeichen: "zeiger", text: "Seite öffnen", neu: true } : null}
          feld="link"
          speichern={geprueft}
        />
      </div>
    </section>
  );
}

type Kontaktschluessel = "ansprechperson" | "email" | "telefon" | "whatsapp" | "anschrift" | "link";

/**
 * Ein Kontaktfeld: Beschriftung, der Wert an Ort und Stelle änderbar, daneben
 * der Weg, ihn zu benutzen. Wer bearbeiten darf, öffnet mit einem Tippen auf
 * den Wert das Feld — deshalb steht der Verweis als eigener Knopf daneben,
 * statt dass der Wert selbst einer ist.
 */
function Kontaktfeld({
  beschriftung,
  hinweis,
  wert,
  anzeige,
  darf,
  hoechstens,
  mehrzeilig,
  zahl,
  verweis,
  feld,
  speichern,
}: {
  beschriftung: string;
  hinweis?: string;
  wert: string;
  /** Was ohne Bearbeiten dasteht, wenn es kürzer sein soll als der Wert — der Link als Domain. */
  anzeige?: string;
  darf: boolean;
  hoechstens?: number;
  mehrzeilig?: boolean;
  zahl?: boolean;
  verweis?: { ziel: string; zeichen: ZeichenName; text: string; neu?: boolean } | null;
  feld: Kontaktschluessel;
  /** Der PATCH der Seite, der danach neu lädt; `false` heißt: abgewiesen, der Entwurf bleibt. */
  speichern: (daten: Partial<Zulieferer>) => false | Promise<void>;
}) {
  const fremd = verweis?.neu ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const klasse = [mehrzeilig ? "zulieferer-mehrzeilig" : "", zahl ? "zahl" : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="zulieferer-feld">
      <span className="beschriftung-klein">
        {beschriftung}
        {hinweis && (
          <>
            {" "}
            <Hinweis worum={beschriftung} text={hinweis} />
          </>
        )}
      </span>
      <div className="zulieferer-feldwert">
        {darf ? (
          <Feldtext
            wert={wert}
            aendern
            hoechstens={hoechstens}
            mehrzeilig={mehrzeilig}
            klasse={klasse}
            speichern={(neu) => speichern({ [feld]: neu })}
          />
        ) : verweis ? (
          <a className={zahl ? "zulieferer-verweis zahl" : "zulieferer-verweis"} href={verweis.ziel} {...fremd}>
            {anzeige || wert}
          </a>
        ) : (
          <span className={klasse}>{wert || <span className="leer">—</span>}</span>
        )}
        {darf && verweis && (
          <a className="mini zulieferer-weg" href={verweis.ziel} aria-label={verweis.text} title={verweis.text} {...fremd}>
            <Zeichen name={verweis.zeichen} />
          </a>
        )}
      </div>
    </div>
  );
}

/* --- Bestellhistorie ------------------------------------------------------ */

const leereEingabe = (): Bestelleingabe => ({ datum: datumIn(0), was: "", betrag: "", waehrung: "EUR", notiz: "" });

function Historienkarte({
  z,
  ich,
  entfernen,
}: {
  z: Seitendaten;
  ich: Ich;
  entfernen: (auftrag: Entfernauftrag) => void;
}) {
  const neuLaden = useNeuLaden();
  const [eingabe, setEingabe] = useState<Bestelleingabe>(leereEingabe);
  const [fehler, setFehler] = useState("");
  const [bearbeitet, setBearbeitet] = useState<number | null>(null);

  async function eintragen() {
    const geprueft = bestellungAusEingabe(eingabe);
    if ("fehler" in geprueft) return setFehler(geprueft.fehler);
    setFehler("");
    await hole("/zuliefererbestellungen/", {
      method: "POST",
      body: JSON.stringify({ zulieferer: z.id, ...geprueft.daten }),
    });
    // Datum und Währung bleiben: Wer mehrere Zeilen einer Rechnung nachträgt,
    // tippt sie sonst jedesmal neu.
    setEingabe((alt) => ({ ...leereEingabe(), datum: alt.datum, waehrung: alt.waehrung }));
    neuLaden();
  }

  return (
    <section className="karte">
      <div className="kartenkopf">
        <h2>
          Bestellhistorie {z.bestellungen.length > 0 && <span className="zahl korb-zahl">{z.bestellungen.length}</span>}
        </h2>
      </div>

      {ich.darf.bearbeiten && (
        <div className="zulieferer-bestellform">
          <Anlegekarte eingebettet knopf="Eintragen" anlegen={eintragen} fehler={fehler}>
            <Bestellfelder werte={eingabe} setzen={setEingabe} />
          </Anlegekarte>
        </div>
      )}

      {z.bestellungen.length === 0 ? (
        <p className="leerzeile zulieferer-leer">
          Noch keine Bestellung eingetragen.
          {ich.darf.bearbeiten && " Datum ist heute — „Was“ genügt, Betrag und Notiz sind freiwillig."}
        </p>
      ) : (
        <ul className="zulieferer-historie">
          {z.bestellungen.map((b) =>
            bearbeitet === b.id ? (
              <li key={b.id} className="zulieferer-bestellung-offen">
                <Bestellaenderung
                  bestellung={b}
                  fertig={() => setBearbeitet(null)}
                  speichern={async (daten) => {
                    await hole(`/zuliefererbestellungen/${b.id}/`, { method: "PATCH", body: JSON.stringify(daten) });
                    neuLaden();
                  }}
                />
              </li>
            ) : (
              <li key={b.id} className="zulieferer-bestellung">
                <span className="zahl zulieferer-bestelldatum">{tagText(b.datum)}</span>
                <span className="artikeltext">
                  <b>{b.was}</b>
                  {b.notiz && <span className="unterzeile">{b.notiz}</span>}
                </span>
                <span className="zahl zulieferer-bestellbetrag">{b.betrag ? betragText(b.betrag, b.waehrung) : ""}</span>
                {ich.darf.bearbeiten && (
                  <button
                    type="button"
                    className="mini"
                    aria-label={`${b.was} bearbeiten`}
                    title="Bearbeiten"
                    onClick={() => setBearbeitet(b.id)}
                  >
                    <Zeichen name="stift" />
                  </button>
                )}
                {ich.darf.loeschen && (
                  <button
                    type="button"
                    className="mini"
                    aria-label={`${b.was} entfernen`}
                    title="Entfernen"
                    onClick={() =>
                      entfernen({ pfad: `/zuliefererbestellungen/${b.id}/`, name: b.was, was: "Die Zeile der Bestellhistorie" })
                    }
                  >
                    <Zeichen name="kreuz" />
                  </button>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

/**
 * Die Felder einer Bestellung — dieselben beim Eintragen und beim Ändern, aus
 * einer Hand: Kommt ein Feld dazu, fehlt es sonst an einem der beiden Orte.
 */
function Bestellfelder({ werte, setzen }: { werte: Bestelleingabe; setzen: (werte: Bestelleingabe) => void }) {
  const teil = (t: Partial<Bestelleingabe>) => setzen({ ...werte, ...t });
  return (
    <>
      <Beschriftet text="Datum" art="tag">
        <input className="feld" type="date" value={werte.datum} onChange={(e) => teil({ datum: e.target.value })} />
      </Beschriftet>
      <Beschriftet text="Was" art="breit">
        <input
          className="feld"
          value={werte.was}
          maxLength={300}
          placeholder="z. B. 20 × Barcodescanner"
          onChange={(e) => teil({ was: e.target.value })}
        />
      </Beschriftet>
      <Beschriftet text="Betrag">
        <input
          className="feld zulieferer-klein"
          value={werte.betrag}
          inputMode="decimal"
          placeholder="249,90"
          onChange={(e) => teil({ betrag: e.target.value })}
        />
      </Beschriftet>
      <Beschriftet text="Währung">
        <select
          className="feld zulieferer-klein"
          value={werte.waehrung}
          onChange={(e) => teil({ waehrung: e.target.value as Bestelleingabe["waehrung"] })}
        >
          {WAEHRUNGEN.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </Beschriftet>
      <Beschriftet text="Notiz" art="breit">
        <input
          className="feld"
          value={werte.notiz}
          placeholder="Bestellnummer, Lieferzeit"
          onChange={(e) => teil({ notiz: e.target.value })}
        />
      </Beschriftet>
    </>
  );
}

/** Eine Zeile der Historie zum Ändern, an ihrer Stelle in der Liste — kein Fenster darüber. */
function Bestellaenderung({
  bestellung,
  fertig,
  speichern,
}: {
  bestellung: Zuliefererbestellung;
  fertig: () => void;
  speichern: (daten: Bestelldaten) => Promise<void>;
}) {
  const [werte, setWerte] = useState<Bestelleingabe>({
    datum: bestellung.datum,
    was: bestellung.was,
    betrag: betragZumBearbeiten(bestellung.betrag),
    waehrung: bestellung.waehrung,
    notiz: bestellung.notiz,
  });
  const [fehler, setFehler] = useState("");
  const [laeuft, setLaeuft] = useState(false);

  return (
    <form
      className="anlegekarte-eingebettet zulieferer-bestellform"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (laeuft) return;
        const geprueft = bestellungAusEingabe(werte);
        if ("fehler" in geprueft) return setFehler(geprueft.fehler);
        setFehler("");
        setLaeuft(true);
        try {
          await speichern(geprueft.daten);
          fertig();
        } catch {
          // `hole` hat den Grund gemeldet; die Eingaben bleiben stehen.
          setLaeuft(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          fertig();
        }
      }}
    >
      <div className="anlegefelder">
        <Bestellfelder werte={werte} setzen={setWerte} />
      </div>
      <Fehlerzeile text={fehler} />
      <div className="anlegeknoepfe">
        <button type="submit" className="knopf" disabled={laeuft}>
          <Zeichen name="haken" />
          Speichern
        </button>
        <button type="button" className="knopf-still" onClick={fertig}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
