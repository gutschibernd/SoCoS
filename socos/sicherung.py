"""
Was ins Archiv wandert und in welcher Reihenfolge es wieder hineingeht.

**Wer etwas Neues baut, das gespeichert wird, trägt es hier ein — im selben
Commit.** Ein Export, der die Hälfte mitnimmt, ist schlimmer als keiner: Er sieht
vollständig aus, und der Verlust fällt erst beim Wiederherstellen auf, im
Ernstfall, unter Zeitdruck, wenn das Original schon weg ist.

`socos/tests/test_sicherung.py` prüft, dass diese beiden Listen zu den
tatsächlich vorhandenen Modellen passen. Ein vergessenes Modell lässt den Test
fallen, nicht erst den Wiederherstellungsversuch.
"""

# Alles, was im Archiv landet. Modelle außerhalb der eigenen App stehen
# ausdrücklich hier — sie wandern nicht von selbst mit.
MODELLE_IM_ARCHIV = [
    "socos.Nutzer",
    "socos.Protokolleintrag",
    "socos.Projekt",
    "socos.Projektphase",
    "socos.Projektkosten",
    "socos.Arbeitspaket",
    "socos.Pensum",
    "socos.Unteraufgabe",
    "socos.Zeitbuchung",
    "socos.Organisation",
    "socos.Kontakt",
    "socos.Verlaufseintrag",
    "socos.Event",
    "socos.Eventziel",
    # Wie beim Meetinganhang: die Datei wandert mit dem Medienordner.
    "socos.Eventanhang",
    "socos.Meeting",
    "socos.Meetingabschnitt",
    # Die Dateien selbst liegen unter MEDIA_ROOT und wandern mit dem
    # Medienordner; hier steht, zu welchem Meeting sie gehören.
    "socos.Meetinganhang",
    "socos.Kontostand",
    "socos.Fixkosten",
    "socos.Monatskosten",
    "socos.Runwayplan",
    "socos.Rueckmeldung",
    "socos.Aufgabe",
    "socos.Praktikumsthema",
    "socos.Nebenaufgabe",
    "socos.Designentscheidung",
    "socos.Lagethema",
    "socos.Lageschritt",
    "socos.Lageverbindung",
    "socos.Foerdergeber",
    "socos.Foerderprogramm",
    "socos.Foerderfrage",
    "socos.Foerderantrag",
    "socos.Foerderpaket",
    "socos.Foerderstunden",
    "socos.Foerderposten",
    "socos.Foerderabschnitt",
    "socos.Foerderkapazitaet",
    # Das Kästchen mit dem Diamanten (socos/bisher.py) — nicht im Repository,
    # also nur hier gesichert. Die Gesellschafterdarlehen daneben ebenso.
    "socos.Eingang",
    "socos.Darlehensposten",
    "socos.Darlehensrueckzahlung",
    # Die Stückliste aus dem CAD, mit Lager und Bestellungen.
    "socos.Stueckliste",
    "socos.Bauteil",
    "socos.Bauteilprodukt",
    "socos.Bauteilbestellung",
    # Die Rollen. Ohne sie darf nach dem Einspielen niemand mehr etwas.
    "auth.Group",
]

# Beim Einspielen wird in dieser Reihenfolge geleert: das Abhängige zuerst.
LOESCHREIHENFOLGE = [
    # Das Abhängige zuerst, sonst hält on_delete=PROTECT dagegen. Der
    # Verlaufseintrag hängt am Event *und* am Kontakt, das Eventziel am Event
    # *und* an Kontakt oder Organisation — beide stehen deshalb vor allen
    # dreien.
    "socos.Verlaufseintrag",
    "socos.Eventziel",
    "socos.Eventanhang",
    # Die Aufgabe zeigt auf Meeting, Kontakte und Nutzer und steht deshalb vor
    # allen dreien. Andersherum ginge es auch (SET_NULL, die Zwischentabelle
    # fällt mit), aber dann schriebe das Leeren erst jeden Verweis auf null,
    # bevor es die Aufgabe ohnehin wegwirft.
    "socos.Aufgabe",
    # Der Abschnitt vor dem Meeting, das Meeting vor Kontakt und Organisation:
    # Es zeigt auf beide (als Menge), und die Zwischentabellen hängen an ihm.
    "socos.Meetingabschnitt",
    "socos.Meetinganhang",
    "socos.Meeting",
    # Der Kontakt steht **vor** dem Event, seit er mit `kennengelernt_auf` auf
    # eines zeigt. Andersherum hielte PROTECT beim Leeren dagegen, und das
    # Einspielen bräche mitten im Vorgang ab — mit einer halb geleerten
    # Datenbank und dem Archiv als einziger Quelle.
    "socos.Kontakt",
    "socos.Event",
    "socos.Zeitbuchung",
    # Zeigt auf Paket und Verantwortlichen (Nutzer) und steht vor beiden.
    "socos.Unteraufgabe",
    # Zeigt auf Paket **und** Nutzer und steht deshalb vor beiden.
    "socos.Pensum",
    # Paket und Phase zeigen auf Antragspaket und Antrag (Planung einer
    # geförderten Phase) — die Projektstruktur steht deshalb vor den Förderungen.
    "socos.Arbeitspaket",
    # Zeigt nur auf die Phase.
    "socos.Projektkosten",
    "socos.Projektphase",
    "socos.Projekt",
    # Paket vor Antrag, Frage und Antrag vor ihrem Programm, das Programm vor
    # seinem Fördergeber — und alles vor der Organisation, auf die der
    # Fördergeber zeigt. Stunden und Posten vor dem Paket, an dem sie hängen.
    "socos.Foerderstunden",
    "socos.Foerderposten",
    "socos.Foerderabschnitt",
    "socos.Foerderpaket",
    "socos.Foerderantrag",
    "socos.Foerderfrage",
    "socos.Foerderprogramm",
    "socos.Foerdergeber",
    # Zeigt auf den Nutzer, sonst auf nichts.
    "socos.Foerderkapazitaet",
    # Zeigt auf nichts, und auf ihn zeigt nichts.
    "socos.Eingang",
    # Der Posten zeigt auf die Rücküberweisung, die ihn abschloss — also zuerst.
    "socos.Darlehensposten",
    "socos.Darlehensrueckzahlung",
    "socos.Organisation",
    "socos.Kontostand",
    "socos.Fixkosten",
    "socos.Monatskosten",
    # Zeigt auf nichts, und auf ihn zeigt nichts.
    "socos.Runwayplan",
    "socos.Rueckmeldung",
    "socos.Praktikumsthema",
    # Zeigt auf nichts, und auf sie zeigt nichts.
    "socos.Nebenaufgabe",
    "socos.Designentscheidung",
    # Verbindungen vor Schritten vor Themen: jedes hängt am nächsten.
    "socos.Lageverbindung",
    "socos.Lageschritt",
    "socos.Lagethema",
    # Bestellung und Produkt vor Bauteil vor Stückliste; sonst zeigt nichts auf sie.
    "socos.Bauteilbestellung",
    "socos.Bauteilprodukt",
    "socos.Bauteil",
    "socos.Stueckliste",
    "socos.Protokolleintrag",
    "socos.Nutzer",
    "auth.Group",
]

# Bewusst **nicht** im Archiv:
#
# contenttypes, auth.Permission  Legt Django beim Migrieren selbst an. Mit
#                                festen IDs im Archiv kollidierten sie mit den
#                                frisch angelegten.
# sessions                       Angemeldete Sitzungen sind kein Bestand. Nach
#                                dem Einspielen meldet man sich neu an.
# axes                           Fehlversuche und Sperren sind Betriebszustand.
# admin.LogEntry                 Das eigene Änderungsprotokoll ist die Quelle.
#
# Verweise auf diese Modelle werden über natürliche Schlüssel gesichert
# (--natural-foreign), damit sie nach dem Migrieren wieder auflösbar sind.

# Modelle, die es nicht mehr gibt, die aber in älteren Archiven stehen. Sie
# werden beim Einspielen übergangen. Ohne das bräche `loaddata` an der ersten
# Zeile ab („Invalid model identifier") — und jedes Archiv von vor der
# Entfernung wäre wertlos, auch für alles andere, was darin steht.
#
# Die SPG Academy (Migration 0047): entfernt, weil sie nicht genutzt wurde.
# Die Planposten (Migration 0052): stehen seitdem im Dokument des Runway-Plans.
# Bestellungen und Zulieferer (Migration 0066): entfernt, weil unübersichtlich
# und nicht gebraucht; an ihre Stelle tritt die Stückliste.
ENTFERNTE_MODELLE = {
    "socos.vorhaben",
    "socos.canvaspunkt",
    "socos.persona",
    "socos.planposten",
    "socos.lieferant",
    "socos.bestellartikel",
    "socos.bestellung",
    "socos.bestellposition",
    "socos.lieferantenanhang",
    "socos.zulieferer",
    "socos.zuliefererbestellung",
    "socos.zuliefereranhang",
}

# Dasselbe für Felder: `loaddata` bricht an einem Feld ab, das es nicht mehr
# gibt, und mit ihm das ganze Archiv.
#
# Die Monate im Zeitplan (Migration 0055): stehen seitdem als geplantes Ende.
ENTFERNTE_FELDER = {"socos.foerderantrag": {"zeitachse"}}

DATENBANK_IM_ARCHIV = "datenbank.json"
MEDIEN_IM_ARCHIV = "medien"


def archivname(zeitpunkt):
    """
    Der Dateiname eines Archivs. Steht hier, weil ihn zwei Stellen brauchen:
    die Vorgabe von `sicherung_erstellen` und der Name, unter dem der Download
    aus der Oberfläche im Ordner des Nutzers landet.
    """
    return f"socos-{zeitpunkt:%Y%m%d-%H%M%S}.tar.gz"


def alte_archive_entfernen(ordner, tage, jetzt):
    """
    Entfernt im `ordner` die Archive, die älter als `tage` sind, und gibt ihre
    Pfade zurück.

    Das Alter kommt aus dem **Dateinamen**, nicht aus dem Änderungsdatum der
    Datei. Ein `docker compose cp` oder ein Kopieren von Hand setzt das
    Änderungsdatum neu; nach dem Namen gerechnet bleibt ein Archiv so alt, wie
    der Stand ist, den es enthält.

    Angefasst wird nur, was genau wie `archivname` heißt. Eine Datei, die
    jemand von Hand in den Ordner gelegt und anders genannt hat, bleibt —
    der Ordner gehört nicht diesem Befehl allein.
    """
    grenze = jetzt.replace(tzinfo=None) - timedelta(days=tage)
    entfernt = []
    for pfad in sorted(Path(ordner).glob("socos-*.tar.gz")):
        try:
            zeitpunkt = datetime.strptime(pfad.name, "socos-%Y%m%d-%H%M%S.tar.gz")
        except ValueError:
            continue
        if zeitpunkt < grenze:
            pfad.unlink()
            entfernt.append(pfad)
    return entfernt


# --- Der Mechanismus --------------------------------------------------------
#
# Die Logik steht hier und nicht in den Management-Befehlen, weil sie zwei
# Aufrufer hat: `sicherung_erstellen`/`sicherung_einspielen` am Server und die
# beiden Endpunkte unter `/api/sicherung/`, die dasselbe aus der Oberfläche
# heraus tun. Zwei Kopien liefen auseinander — und die Sicherung ist genau die
# Stelle, an der man das erst im Ernstfall merkt.

import json
import shutil
import tarfile
import tempfile
from datetime import datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management import call_command


class ArchivFehler(Exception):
    """Das Archiv passt nicht. Der Grund steht in der Meldung."""


def archiv_schreiben(ziel):
    """Schreibt Datenbank und Medien nach `ziel` (eine .tar.gz) und gibt sie zurück."""
    ziel = Path(ziel)
    ziel.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)

        datenbank = tmp / DATENBANK_IM_ARCHIV
        with datenbank.open("w", encoding="utf-8") as datei:
            call_command(
                "dumpdata",
                *MODELLE_IM_ARCHIV,
                # Auch weich Gelöschtes muss mit. Es ist Bestand: das
                # Änderungsprotokoll verweist darauf, und der Admin kann es
                # wiederherstellen.
                all=True,
                natural_foreign=True,
                indent=2,
                stdout=datei,
            )

        medien_quelle = Path(settings.MEDIA_ROOT)
        medien_ziel = tmp / MEDIEN_IM_ARCHIV
        if medien_quelle.exists():
            shutil.copytree(medien_quelle, medien_ziel)
        else:
            medien_ziel.mkdir()

        with tarfile.open(ziel, "w:gz") as archiv:
            archiv.add(datenbank, arcname=DATENBANK_IM_ARCHIV)
            archiv.add(medien_ziel, arcname=MEDIEN_IM_ARCHIV)

    return ziel


def archiv_einspielen(quelle):
    """
    Ersetzt den **gesamten** Bestand durch das Archiv — Datenbank und Medien.

    Wer das aufruft, hat die Bestätigung schon eingeholt: hier wird nicht mehr
    gefragt.
    """
    from django.apps import apps
    from django.db import transaction

    quelle = Path(quelle)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        try:
            with tarfile.open(quelle, "r:gz") as archiv:
                # filter="data" wehrt Pfade ab, die aus dem Zielordner
                # herausführen. Ein Archiv ist eine fremde Datei.
                archiv.extractall(tmp, filter="data")
        except tarfile.TarError as fehler:
            raise ArchivFehler(f"Das ist kein lesbares .tar.gz-Archiv: {fehler}")

        datenbank = tmp / DATENBANK_IM_ARCHIV
        if not datenbank.exists():
            raise ArchivFehler(
                f"Das Archiv enthält kein {DATENBANK_IM_ARCHIV}. "
                "Stammt es aus der Sicherung von SoCoS?"
            )
        _entfernte_uebergehen(datenbank)

        geleert = []
        with transaction.atomic():
            for bezeichner in LOESCHREIHENFOLGE:
                modell = apps.get_model(bezeichner)
                menge = getattr(modell, "alle_objekte", modell.objects).all()
                # Hart löschen: ein weiches ließe die alten Zeilen stehen und
                # das Einspielen liefe auf doppelte Schlüssel.
                anzahl = (
                    menge.hart_loeschen()
                    if hasattr(menge, "hart_loeschen")
                    else menge.delete()
                )
                geleert.append((bezeichner, anzahl))

            try:
                call_command("loaddata", str(datenbank), verbosity=0)
            except Exception as fehler:  # noqa: BLE001 — der Grund gehört zum Aufrufer
                # Die Transaktion nimmt das Leeren mit zurück; der Bestand steht
                # danach wieder so da wie vorher.
                raise ArchivFehler(f"Das Archiv ließ sich nicht einlesen: {fehler}")

        medien_quelle = tmp / MEDIEN_IM_ARCHIV
        if medien_quelle.exists():
            _medien_ersetzen(medien_quelle)

    return geleert


def _entfernte_uebergehen(datenbank):
    """Schreibt `datenbank` ohne die Zeilen der entfernten Modelle und die entfernten Felder zurück."""
    try:
        zeilen = json.loads(datenbank.read_text(encoding="utf-8"))
    except ValueError as fehler:
        raise ArchivFehler(f"Das Archiv ließ sich nicht einlesen: {fehler}")
    if not isinstance(zeilen, list):
        raise ArchivFehler(f"{DATENBANK_IM_ARCHIV} ist keine Liste von Datensätzen.")
    behalten = [z for z in zeilen if str(z.get("model", "")).lower() not in ENTFERNTE_MODELLE]
    geaendert = len(behalten) != len(zeilen)
    for zeile in behalten:
        felder = zeile.get("fields")
        for feld in ENTFERNTE_FELDER.get(str(zeile.get("model", "")).lower(), ()):
            if isinstance(felder, dict) and feld in felder:
                del felder[feld]
                geaendert = True
    if geaendert:
        datenbank.write_text(json.dumps(behalten, ensure_ascii=False), encoding="utf-8")


def _medien_ersetzen(quelle):
    """
    Den Medienordner **leeren und neu füllen** — nicht wegwerfen und neu anlegen.

    Am Server ist `MEDIA_ROOT` der Einhängepunkt eines Docker-Volumes. Ein
    `rmtree` darauf scheitert mit „Device or resource busy": Der Inhalt lässt
    sich löschen, das Verzeichnis selbst nicht. Und der Fehler kommt **nach**
    dem Datenbankteil — der Bestand wäre schon getauscht, das Einspielen
    trotzdem abgebrochen.
    """
    ziel = Path(settings.MEDIA_ROOT)
    ziel.mkdir(parents=True, exist_ok=True)

    for eintrag in ziel.iterdir():
        if eintrag.is_dir() and not eintrag.is_symlink():
            shutil.rmtree(eintrag)
        else:
            eintrag.unlink()

    shutil.copytree(quelle, ziel, dirs_exist_ok=True)
