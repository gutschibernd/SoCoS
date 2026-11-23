/**
 * Bestellungen · Zulieferer: woher welches Prototyp-Bauteil kommt (Bernd,
 * 2026-11-23).
 *
 * `/module/bestellungen/zulieferer` ist die Übersicht nach Kategorie,
 * `/module/bestellungen/zulieferer/4` die Seite eines Zulieferers mit
 * Kontakt, Bestellungen samt Rechnung und weiteren Unterlagen.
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
import { useEffect, useRef, useState, type DragEvent, type MouseEvent } from "react";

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
  abgelegtWas,
  betragText,
  dateienGehenMit,
  bestellungAusEingabe,
  bestellungsZahl,
  kategorieTitel,
  nachKategorie,
  nichtMehrVermerk,
  schnellBestellung,
  telefonVerweis,
  whatsappVerweis,
  zuGross,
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

/** `folgen` steht vor dem Satz zum Änderungsprotokoll — etwa, welche Dateien mitgehen. */
type Entfernauftrag = { pfad: string; name: string; was: string; folgen?: string };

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
          <Bestellkarte z={z} ich={ich} entfernen={setZuEntfernen} />
          <Anhangkarte
            titel="Weitere Unterlagen"
            anhaenge={z.anhaenge}
            pfad="/zuliefereranhaenge/"
            besitzer={{ feld: "zulieferer", id: z.id }}
            woran="am Zulieferer"
            leer="Angebote, Datenblätter und was an keiner Bestellung hängt, hierher ziehen — oder die Mail dazu als .eml."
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
          folgen={[zuEntfernen.folgen, "Es bleibt im Änderungsprotokoll — ein Admin kann das Entfernen rückgängig machen."]
            .filter(Boolean)
            .join(" ")}
          laeuft={laeuft}
          abbrechen={() => setZuEntfernen(null)}
          loeschen={entfernen}
        />
      )}

      {fragtLoeschen && (
        <Loeschdialog
          name={z.name}
          was="Der Zulieferer"
          folgen="Seine Bestellungen samt Rechnungen und die weiteren Unterlagen gehen mit. Wird dort nur nicht mehr bestellt, genügt ein Vermerk in der Notiz — dann bleibt auffindbar, woher die Teile kamen."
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

/* --- Bestellungen --------------------------------------------------------- */

const ANHANGWEG = "/zuliefereranhaenge/";

/** Eine Datei an eine Bestellung hängen. Wirft, wenn der Server ablehnt — `hole` hat den Grund dann gemeldet. */
async function anBestellungHaengen(bestellung: number, datei: File) {
  const inhalt = new FormData();
  inhalt.append("bestellung", String(bestellung));
  inhalt.append("datei", datei);
  await hole(ANHANGWEG, { method: "POST", body: inhalt });
}

/** Ob Dateien gezogen werden — und nicht etwa markierter Text. */
const ziehtDateien = (e: DragEvent) => e.dataTransfer.types.includes("Files");

/** „„rechnung.pdf“ hängt", „2 Dateien hängen" — für die Meldung danach. */
const haengt = (dateien: File[]) =>
  dateien.length === 1 ? `„${dateien[0].name}“ hängt` : `${dateien.length} Dateien hängen`;

const zuGrossText = (name: string) => `„${name}“ ist größer als 12 MB — mehr nimmt der Server nicht an.`;

/**
 * Die Bestellungen eines Zulieferers: oben die Schnellzeile, darunter jede
 * Bestellung mit ihren Dateien (Bernd, 2026-11-23: „heute 15 Stk bestellt
 * und Rechnung zu dieser Bestellung dazu gehängt" — ohne viel Tippen).
 *
 * **Die Rechnung hängt an der Bestellung, nicht daneben.** Lagen beide
 * getrennt, war aus dem Dateinamen zu raten, welche zu welcher gehört.
 *
 * **Betrag, Währung und Notiz stehen nicht in der Schnellzeile.** Sie sind
 * beim Bestellen oft noch nicht bekannt und kommen am fertigen Eintrag dazu;
 * in der Zeile hielten sie nur den häufigen Fall auf.
 *
 * **Eine Datei auf die Karte gezogen legt eine Bestellung von heute an**, auf
 * einen Eintrag gezogen hängt sie an diesem. Wer die Rechnung aus der Mail
 * zieht, tippt so gar nichts.
 */
function Bestellkarte({
  z,
  ich,
  entfernen,
}: {
  z: Seitendaten;
  ich: Ich;
  entfernen: (auftrag: Entfernauftrag) => void;
}) {
  const neuLaden = useNeuLaden();
  const darf = ich.darf.bearbeiten;
  const [menge, setMenge] = useState("");
  // null, solange niemand hineingetippt hat: Dann gilt, was der Zulieferer
  // liefert — auch wenn das oben eben erst geändert wurde.
  const [was, setWas] = useState<string | null>(null);
  const [datum, setDatum] = useState(() => datumIn(0));
  const [rechnung, setRechnung] = useState<File | null>(null);
  const [fehler, setFehler] = useState("");
  const [bearbeitet, setBearbeitet] = useState<number | null>(null);
  // Wohin eine gezogene Datei gerade fiele — auf die Karte oder an einen Eintrag.
  const [ziel, setZiel] = useState<"karte" | number | null>(null);
  const [laedt, setLaedt] = useState<"karte" | number | null>(null);
  const mengenfeld = useRef<HTMLInputElement>(null);

  // Seite öffnen, „15", Enter. Nur mit Maus und Trackpad: Am Handy spränge
  // sonst bei jedem Öffnen die Tastatur auf und verdeckte die halbe Seite.
  const mengeFokussieren = () => {
    if (window.matchMedia?.("(pointer: fine)").matches) mengenfeld.current?.focus();
  };
  useEffect(mengeFokussieren, []);

  /**
   * Erst die Bestellung, dann ihre Dateien. Scheitert eine Datei, bleibt die
   * Bestellung stehen, und die Meldung sagt, was noch fehlt. Wirft nur, wenn
   * schon die Bestellung abgelehnt wurde.
   */
  async function anlegen(daten: { datum: string; was: string }, dateien: File[]) {
    const neu = await hole<Zuliefererbestellung>("/zuliefererbestellungen/", {
      method: "POST",
      body: JSON.stringify({ zulieferer: z.id, ...daten }),
    });
    try {
      for (const datei of dateien) await anBestellungHaengen(neu.id, datei);
      if (dateien.length > 0) melden("gut", `„${neu.was}“ ist eingetragen, ${haengt(dateien)} daran.`);
    } catch {
      melden("fehler", `„${neu.was}“ ist eingetragen, die Rechnung fehlt aber noch — am Eintrag „Rechnung anhängen“.`);
    } finally {
      neuLaden();
    }
  }

  /**
   * Der eine Weg aus der Schnellzeile — für „Eintragen" und für eine auf die
   * Karte gezogene Datei. Beide nehmen Menge, „Was" und Datum, wie sie
   * dastehen, und leeren die Zeile danach gleich. Zwei Wege liefen beim
   * ersten Nachbessern auseinander: Dann bliebe die „15" nach dem Ziehen
   * stehen und fehlte im Eintrag.
   *
   * Gezogen darf „Was" leer sein — dann heißt die Bestellung „Bestellung":
   * Wer die Rechnung hineinzieht, soll nichts tippen müssen.
   */
  async function ausDerZeile(dateien: File[], gezogen: boolean) {
    const text = was ?? z.liefert;
    const geprueft = schnellBestellung({ menge, was: gezogen ? abgelegtWas(text) : text, datum });
    if ("fehler" in geprueft) {
      setFehler(geprueft.fehler);
      return;
    }
    setFehler("");
    await anlegen(geprueft.daten, rechnung ? [rechnung, ...dateien] : dateien);
    // Das Datum bleibt: Wer mehrere Bestellungen eines Tages nachträgt, tippt es sonst jedesmal neu.
    setMenge("");
    setWas(null);
    setRechnung(null);
    mengeFokussieren();
  }

  const eintragen = () => ausDerZeile([], false);

  function rechnungWaehlen(datei: File | undefined) {
    if (!datei) return;
    if (zuGross([datei])) return melden("fehler", zuGrossText(datei.name));
    setRechnung(datei);
  }

  async function aufDieKarte(dateien: File[]) {
    if (dateien.length === 0) return;
    const gross = zuGross(dateien);
    if (gross) return melden("fehler", zuGrossText(gross));
    setLaedt("karte");
    try {
      await ausDerZeile(dateien, true);
    } catch {
      // `hole` hat den Grund gemeldet; angelegt wurde nichts.
    } finally {
      setLaedt(null);
    }
  }

  async function anDenEintrag(b: Zuliefererbestellung, dateien: File[]) {
    if (dateien.length === 0) return;
    const gross = zuGross(dateien);
    if (gross) return melden("fehler", zuGrossText(gross));
    setLaedt(b.id);
    try {
      for (const datei of dateien) await anBestellungHaengen(b.id, datei);
      melden("gut", `${haengt(dateien)} an „${b.was}“.`);
    } catch {
      // `hole` hat den Grund gemeldet. Was bis dahin ankam, bleibt.
    } finally {
      setLaedt(null);
      neuLaden();
    }
  }

  /** Die Ablagefläche — nur für wen bearbeiten darf. Ein Eintrag fängt die Datei, bevor die Karte sie sieht. */
  const ziehen = (wohin: "karte" | number, ablegen: (dateien: File[]) => void) =>
    darf
      ? {
          onDragOver: (e: DragEvent) => {
            if (!ziehtDateien(e)) return;
            e.preventDefault();
            e.stopPropagation();
            setZiel(wohin);
          },
          onDragLeave: () => setZiel(null),
          onDrop: (e: DragEvent) => {
            if (!ziehtDateien(e)) return;
            e.preventDefault();
            e.stopPropagation();
            setZiel(null);
            ablegen(Array.from(e.dataTransfer.files));
          },
        }
      : {};

  return (
    <section className={ziel === "karte" ? "karte anhangkarte-darueber" : "karte"} {...ziehen("karte", aufDieKarte)}>
      <div className="kartenkopf">
        <h2>
          Bestellungen {z.bestellungen.length > 0 && <span className="zahl korb-zahl">{z.bestellungen.length}</span>}
        </h2>
        {laedt === "karte" && <span className="zulieferer-laedt">Lädt hoch …</span>}
      </div>

      {darf && (
        <div className="zulieferer-schnell">
          <Anlegekarte eingebettet knopf="Eintragen" anlegen={eintragen} fehler={fehler}>
            <label className="feldblock zulieferer-menge">
              <span className="beschriftung-klein">Menge</span>
              <input
                ref={mengenfeld}
                className="feld zahl"
                value={menge}
                inputMode="numeric"
                placeholder="15"
                onChange={(e) => setMenge(e.target.value)}
                onKeyDown={(e) => {
                  // Enter im leeren Mengenfeld trägt nichts ein: „Was" ist
                  // vorbelegt, und ein versehentliches Enter legte sonst still
                  // eine Bestellung ohne Menge an. Knopf und „Was" tragen weiter ein.
                  if (e.key === "Enter" && !menge.trim()) e.preventDefault();
                }}
              />
            </label>
            <Beschriftet text="Was" art="breit">
              <input
                className="feld"
                value={was ?? z.liefert}
                maxLength={300}
                placeholder="z. B. Barcodescanner"
                onChange={(e) => setWas(e.target.value)}
              />
            </Beschriftet>
            <Beschriftet text="Datum" art="tag">
              <input className="feld" type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
            </Beschriftet>
            {rechnung ? (
              <span className="zulieferer-gewaehlt" title={rechnung.name}>
                <Zeichen name="klammer" />
                <span className="zulieferer-gewaehlt-name">{rechnung.name}</span>
                <button
                  type="button"
                  className="mini"
                  aria-label={`${rechnung.name} wieder weglassen`}
                  onClick={() => setRechnung(null)}
                >
                  <Zeichen name="kreuz" />
                </button>
              </span>
            ) : (
              <label className="knopf-still anhang-waehlen zulieferer-rechnung">
                <Zeichen name="klammer" />
                Rechnung
                <input
                  type="file"
                  onChange={(e) => {
                    // Erst die Datei nehmen: Das Leeren des Feldes leert auch seine Liste.
                    rechnungWaehlen(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </Anlegekarte>
        </div>
      )}

      {z.bestellungen.length === 0 ? (
        <p className="leerzeile zulieferer-leer">
          Noch keine Bestellung eingetragen.
          {darf && " Menge tippen und Enter — oder die Rechnung auf diese Karte ziehen."}
        </p>
      ) : (
        <ul className="zulieferer-historie">
          {z.bestellungen.map((b) => {
            const offen = bearbeitet === b.id;
            const klasse = offen ? "zulieferer-bestellung-offen" : "zulieferer-bestellung";
            // Datum mit hinein: Zwei Bestellungen „15 × Kabel" hießen sonst für
            // Vorlesesoftware gleich, und die Nachfrage vor dem Entfernen auch.
            const benannt = `${b.was} vom ${tagText(b.datum)}`;
            return (
              <li
                key={b.id}
                className={ziel === b.id ? `${klasse} anhangkarte-darueber` : klasse}
                {...ziehen(b.id, (dateien) => anDenEintrag(b, dateien))}
              >
                {offen ? (
                  <Bestellaenderung
                    bestellung={b}
                    fertig={() => setBearbeitet(null)}
                    speichern={async (daten) => {
                      await hole(`/zuliefererbestellungen/${b.id}/`, { method: "PATCH", body: JSON.stringify(daten) });
                      neuLaden();
                    }}
                  />
                ) : (
                  <div className="zulieferer-bestellzeile">
                    <span className="zahl zulieferer-bestelldatum">{tagText(b.datum)}</span>
                    <span className="artikeltext">
                      <b>{b.was}</b>
                      {b.notiz && <span className="unterzeile">{b.notiz}</span>}
                    </span>
                    <span className="zahl zulieferer-bestellbetrag">{b.betrag ? betragText(b.betrag, b.waehrung) : ""}</span>
                    {darf && (
                      <button
                        type="button"
                        className="mini"
                        aria-label={`${benannt} bearbeiten`}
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
                        aria-label={`${benannt} entfernen`}
                        title="Entfernen"
                        onClick={() =>
                          entfernen({
                            pfad: `/zuliefererbestellungen/${b.id}/`,
                            name: benannt,
                            was: "Die Bestellung",
                            folgen: dateienGehenMit(b.anhaenge.map((a) => a.name)),
                          })
                        }
                      >
                        <Zeichen name="kreuz" />
                      </button>
                    )}
                  </div>
                )}
                {/* Auch beim Bearbeiten bleiben die Dateien stehen — man ändert
                    den Betrag meist mit der Rechnung vor Augen. */}
                {(b.anhaenge.length > 0 || darf) && (
                  <div className="zulieferer-belege">
                    {b.anhaenge.map((a) => (
                      <span key={a.id} className="zulieferer-beleg">
                        <a className="zulieferer-beleg-datei" href={`/api${ANHANGWEG}${a.id}/datei/`} title={a.name}>
                          <Zeichen name={a.art === "email" ? "brief" : "pdf"} />
                          <span className="zulieferer-beleg-name">{a.name}</span>
                        </a>
                        {ich.darf.loeschen && (
                          <button
                            type="button"
                            className="mini"
                            aria-label={`${a.name} entfernen`}
                            title="Entfernen"
                            onClick={() => entfernen({ pfad: `${ANHANGWEG}${a.id}/`, name: a.name, was: "Die Datei" })}
                          >
                            <Zeichen name="kreuz" />
                          </button>
                        )}
                      </span>
                    ))}
                    {darf && (
                      // Ohne Datei deutlich, mit Datei leise: Was fehlt, soll auffallen;
                      // eine zweite Datei ist die Ausnahme.
                      <label
                        className={[
                          b.anhaenge.length > 0 ? "mini" : "knopf-still",
                          "anhang-waehlen",
                          laedt === b.id ? "laeuft" : "",
                        ].filter(Boolean).join(" ")}
                      >
                        <Zeichen name="klammer" />
                        {laedt === b.id ? "Lädt hoch …" : b.anhaenge.length > 0 ? "Weitere Datei" : "Rechnung anhängen"}
                        <input
                          type="file"
                          multiple
                          aria-label={`Datei an ${benannt} anhängen`}
                          disabled={laedt === b.id}
                          onChange={(e) => {
                            const dateien = Array.from(e.target.files ?? []);
                            e.target.value = "";
                            anDenEintrag(b, dateien);
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </li>
            );
          })}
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
