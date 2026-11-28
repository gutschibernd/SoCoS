"""
Macht aus dem Baum, den `skripte/fusion/baum_auslesen.py` in Fusion schreibt,
die Datei für den Abgleich der Stückliste — und spielt sie auf Wunsch gleich ein.

    python manage.py stueckliste_aus_fusion baum.json --ausgabe abgleich.json
    python manage.py stueckliste_aus_fusion baum.json --einspielen

**Die Regeln stehen hier und nicht im Fusion-Skript**, weil sie getestet
gehören: Ein Abgleich erkennt ein Teil an seinem Schlüssel wieder. Ändert sich
die Regel, wie ein Schlüssel entsteht, sieht jedes Teil neu aus, und Lager
und Bestellungen hängen an den alten Zeilen, die dann „nicht mehr im CAD"
heißen.

Was eine Zeile ist:
- Ausgeblendetes zählt nicht — dort liegen die alten Stände (Gehäuse V2 …).
- Ein Kaufteil, das im CAD selbst eine Baugruppe ist (Servo, Motor, Pumpe),
  ist **eine** Zeile; seine Innereien nicht.
- Eine Platine ist eine Zeile; ihre Bestückung kommt später aus KiCad. Was
  darauf gesteckt wird (Raspberry Pi, Treiber), zählt als eigenes Teil.
- Ein Bauteil mit einem Körper ist eine Zeile; mit mehreren je Körpername
  eine (die Fußteile, die Marken einer Wand).
- Gleiches über das ganze Gerät zusammengezählt: fünf Lichtschranken sind
  eine Zeile mit Menge 5.
- Schrauben nach Größe.

Danach wird zusammengefasst (`zusammenfassen`, Bernd, 2026-11-28: „geht echt
nur um die Zukaufteile"): Druckteile, Schrauben, Federn, Magnete und die
Vakuum-Kleinteile sind je **eine** Sammelzeile, ohne Beschaffung; Platinen
und Kabel je ein Satz mit einem Preis, verfolgt. Was eine Sammelzeile
zusammenfasst, steht in ihren Bestandteilen. Was auf eine Platine gesteckt
wird und eigens gekauft ist (Raspberry Pi, TMC2209), bleibt eine eigene Zeile.
"""

import json
import re
from collections import OrderedDict

from django.core.management.base import BaseCommand, CommandError

STUECKLISTE = "Arzneimittelspender"

# Oberste Baugruppe im CAD → Baugruppe in der Stückliste. Gilt nach Anfang des Namens.
BAUGRUPPEN = [
    ("GE_Gehaeuse", "Gehäuse"),
    ("Lift_", "Lift"),
    ("LA_Endschalter", "Lift"),
    ("GE_Heber", "Lift"),
    ("GE_Karussell", "Karussell"),
    ("TM40", "Pumpe"),
    ("Pumpenmodul", "Pumpe"),
    ("Display_", "Bedienung"),
    ("GE_Ausgabe", "Ausgabe"),
    ("Kabelbaum", "Kabelbaum"),
    ("Schrauben", "Schrauben"),
]
# Eine Baugruppe darunter, die eine eigene Überschrift verdient.
UNTERGRUPPEN = {"Einfuellstutzen": "Einfüllstutzen", "Seitenwand_Riegel": "Seitenwand-Riegel"}

# Gekauft und im CAD eine eigene Baugruppe: eine Zeile, nichts darunter.
KAUF_GANZ = {
    "Lift_Spindelachse", "TM40A-B", "Display_7Zoll_HDMI", "Nema 17 Closed loop v5", "Servo_MG996R",
    "Servo_MG90S", "Lichtschranke_Type1", "Barcode_Scanner_V3", "Laserschranke_V2", "FC51_Modell",
    "Lager_61808", "Saugnapf_Balg_D7", "Vakuumschlauch_PU_4x2_5",
}
PLATINE = re.compile(r"^(MB|SB|VB|PB)_Rev\w+_Bauraum$")
# Was auf einer Platine steckt und eigens gekauft wird.
AUF_DER_PLATINE = {"Raspberry_Pi_4": "kauf", "TMC2209_Modul_geschaetzt": "kauf", "Pi_Halterung": "druck"}
# Mehrere Körper, die zusammen **ein** gekauftes Teil sind — nach Anfang des Körpernamens.
KOERPERGRUPPEN = {"Bedienknoepfe_22mm_V3": {"Ampel": "Ampel", "Taster": "Taster"}}

NAMEN = {
    "Lift_Spindelachse": "Spindelachse",
    # Das Teil heißt nach seiner Aufgabe; welche Pumpe es ist, sagt das gewählte Produkt.
    "TM40A-B": "Pumpe",
    "Display_7Zoll_HDMI": "Display 7\" HDMI",
    "Nema 17 Closed loop v5": "Schrittmotor NEMA 17 Closed Loop",
    "Servo_MG996R": "Servo MG996R",
    "Servo_MG90S": "Servo MG90S",
    "Lichtschranke_Type1": "Gabellichtschranke",
    "Barcode_Scanner_V3": "Barcode-Scanner",
    "Laserschranke_V2": "Laserschranke",
    "FC51_Modell": "IR-Sensor FC-51",
    "Lager_61808": "Kugellager 61808",
    "Saugnapf_Balg_D7": "Saugnapf Balg Ø 7",
    "Vakuumschlauch_PU_4x2_5": "Vakuumschlauch PU 4 × 2,5",
    "Winkelstueck_M5_Schlauch4": "Winkelstück M5 auf Schlauch 4",
    "Raspberry_Pi_4": "Raspberry Pi 4",
    "TMC2209_Modul_geschaetzt": "Schrittmotortreiber TMC2209",
    "Pi_Halterung": "Pi-Halterung",
    "MB_RevA2_Bauraum": "Hauptplatine MB Rev A2",
    "SB_RevA2_Bauraum": "Sensorplatine SB Rev A2",
    "VB_RevA_Bauraum": "Ventilplatine VB Rev A",
    "PB_RevA_Bauraum": "Pumpenplatine PB Rev A",
    "Bedienknoepfe_22mm_V3/Ampel": "Leuchtmelder 22 mm",
    "Bedienknoepfe_22mm_V3/Taster": "Drucktaster 22 mm",
    "Buffer_V3/Servo_SG90": "Servo SG90",
    "Kaufteile_Stutzen/Hall_DRV5023": "Hall-Sensor DRV5023",
    "Kaufteile_Stutzen/Feder_Rueckstell": "Rückstellfeder",
    "Kaufteile_Stutzen/Feder_Stoessel": "Feder Stößel",
    "Kaufteile_Seitenwand/Feder_Riegel": "Feder Riegel",
    "Einfuelldeckel_V3/Magnet_4x2": "Magnet 4 × 2",
    "Seitenwand_links_V3/Magnet_Wand_links": "Magnet Seitenwand",
    "Pumpenmodul/Daempfer": "Dämpfer",
    "Fuesse_V3/Fuss_TPU": "Fuß TPU",
    "Fuesse_V3/Scheibe_3,7x11": "Scheibe 3,7 × 11",
    "Huelse_M8x1": "Hülse M8 × 1",
    "Huelse_M8x1/Mutter_M8": "Mutter M8",
    "Mutter_M8": "Mutter M8",
    "Stoessel_Deckel": "Stößel Deckel",
    "Einfuelldeckel_V3": "Einfülldeckel",
    "Schluessel": "Schlüssel",
    "Displaytraeger_V3/Displaytraeger_links": "Displayträger links",
    "Displaytraeger_V3/Displaytraeger_rechts": "Displayträger rechts",
    "Servotraeger": "Servoträger",
    "Pumpenmodul/Pumpentraeger": "Pumpenträger",
    "Frontblende_V3/Marke_front_V3": "Marke Frontblende",
    "Seitenwand_links_V3/Marke_links_V3": "Marke Seitenwand links",
    "Seitenwand_rechts_V3/Marke_rechts_V3": "Marke Seitenwand rechts",
    "Chassis_V3/Magnet_Turm_links": "Magnetturm links",
    "Ritzel_m1_5_z30": "Ritzel m1,5 z30",
    "Schieberiegel_PETG": "Schieberiegel",
    "Grundplatte_Huelle": "Grundplatte",
    "Buffer_V3/Buffer_Gehaeuse": "Buffer-Gehäuse",
    "Buffer_V3/Buffer_Schieber": "Buffer-Schieber",
    "Einfuelldeckel_V3/Einfuelldeckel": "Einfülldeckel",
    "GE_Ausgabe_Messfallschacht": "Messfallschacht",
    "Heber_Arm": "Heber-Arm",
    "Endschalter_Halter": "Endschalter-Halter",
}

KAUF_KOERPER = ("Magnet_Wand", "Magnet_4x2", "Feder", "Hall_", "Servo_", "Daempfer")
NORM = ("Schraube", "Mutter", "Scheibe")


def _baugruppe(oberste: str) -> str:
    for anfang, gruppe in BAUGRUPPEN:
        if oberste.startswith(anfang):
            return gruppe
    return "Sonstiges"


def _koerpername(koerper: str) -> str:
    """„Marke_front_V3_7" → „Marke_front_V3", „Feder_Riegel_links" → „Feder_Riegel"."""
    name = re.sub(r"_\d+$", "", koerper)
    if name.startswith(("Feder_Riegel", "Mutter_")):
        name = re.sub(r"_(links|rechts|oben|unten)$", "", name)
    return name


def _lesbar(schluessel: str) -> str:
    if schluessel in NAMEN:
        return NAMEN[schluessel]
    teil = schluessel.split("/")[-1]
    # „Kabel_15_MB_J10_PB_J50" → „Kabel MB J10 → PB J50"
    kabel = re.match(r"^Kabel_\d+_([A-Z]+)_(J\d+)_([A-Z]+)_(J\d+)$", teil)
    if kabel:
        return f"Kabel {kabel[1]} {kabel[2]} → {kabel[3]} {kabel[4]}"
    teil = re.sub(r"_V\d$", "", teil)
    teil = re.sub(r"(\d)x(\d)", r"\1 × \2", teil)
    return teil.replace("_", " ").strip()


def _art(schluessel: str, standard: str) -> str:
    teil = schluessel.split("/")[-1]
    if teil.startswith(NORM):
        return "norm"
    if teil.startswith("Kabel_"):
        return "kabel"
    if teil.startswith(KAUF_KOERPER) or schluessel in {"Winkelstueck_M5_Schlauch4"}:
        return "kauf"
    return standard


def teile_aus_baum(baum: dict) -> list[dict]:
    """Die Zeilen für `services/stueckliste.abgleichen`, in der Reihenfolge des CAD."""
    zeilen: "OrderedDict[str, dict]" = OrderedDict()

    def zaehlen(schluessel, baugruppe, art, menge=1, name=None):
        if schluessel not in zeilen:
            zeilen[schluessel] = {
                "schluessel": schluessel,
                "name": name or _lesbar(schluessel),
                "baugruppe": baugruppe,
                "art": _art(schluessel, art),
                "menge": 0,
            }
        zeilen[schluessel]["menge"] += menge

    def gehen(knoten, baugruppe):
        if not knoten["sichtbar"]:
            return
        name = knoten["name"]
        if name.startswith("Platzhalter"):
            return
        baugruppe = UNTERGRUPPEN.get(name, baugruppe)

        if name in KAUF_GANZ:
            zaehlen(name, baugruppe, "kauf")
            return
        if PLATINE.match(name):
            zaehlen(name, "Elektronik", "platine")
            for kind in knoten["kinder"]:
                if kind["sichtbar"] and kind["name"] in AUF_DER_PLATINE:
                    zaehlen(kind["name"], "Elektronik", AUF_DER_PLATINE[kind["name"]])
            return
        if name == "Schrauben":
            for k in knoten["koerper"]:
                zaehlen(f"Schraube {k.split('_')[0]}", "Schrauben", "norm", name=f"Schraube {k.split('_')[0].replace('x', ' × ')}")
            return

        koerper = knoten["koerper"]
        if name in KOERPERGRUPPEN:
            gruppen = {g for k in koerper for anfang, g in KOERPERGRUPPEN[name].items() if k.startswith(anfang)}
            for g in sorted(gruppen):
                zaehlen(f"{name}/{g}", baugruppe, "kauf")
        elif len(koerper) == 1:
            # „Mutter_M8_oben" und „_unten" sind zweimal dieselbe Mutter.
            gruppe = "Schrauben" if name.startswith(NORM) else baugruppe
            zaehlen(_koerpername(name), gruppe, "druck")
        elif len(koerper) > 1:
            for k in koerper:
                schluessel = f"{name}/{_koerpername(k)}"
                zaehlen(schluessel, "Schrauben" if _koerpername(k).startswith(NORM) else baugruppe, "druck")
        for kind in knoten["kinder"]:
            gehen(kind, baugruppe)

    for oberste in baum["kinder"]:
        gehen(oberste, _baugruppe(oberste["name"]))
    return list(zeilen.values())


def _letzter(t):
    return t["schluessel"].split("/")[-1]


# Sammelzeile: (Schlüssel, Name, Baugruppe, Art, verfolgt, Bedingung). Die
# erste passende nimmt das Teil — die Druckteile stehen deshalb vor den
# Magneten, sonst landete der gedruckte „Magnetturm" bei den Magneten.
SAMMELZEILEN = [
    ("Satz/Platinen", "Platinensatz", "Elektronik", "platine", True, lambda t: t["art"] == "platine"),
    ("Satz/Kabel", "Kabelsatz", "Elektronik", "kabel", True, lambda t: t["art"] == "kabel"),
    ("Sammel/Druckteile", "3D-Druckteile", "Druckteile", "druck", False, lambda t: t["art"] == "druck"),
    ("Sammel/Schrauben", "Schrauben & Muttern", "Kleinteile", "norm", False, lambda t: t["art"] == "norm"),
    ("Sammel/Federn", "Federn", "Kleinteile", "kauf", False, lambda t: _letzter(t).startswith("Feder_")),
    ("Sammel/Magnete", "Magnete", "Kleinteile", "kauf", False, lambda t: _letzter(t).startswith("Magnet_")),
    (
        "Sammel/Vakuum", "Vakuum-Kleinteile", "Lift", "kauf", False,
        lambda t: t["schluessel"] in {"Vakuumschlauch_PU_4x2_5", "Winkelstueck_M5_Schlauch4", "Saugnapf_Balg_D7"},
    ),
]


def zusammenfassen(zeilen: list[dict]) -> list[dict]:
    """
    Fasst die Zeilen nach `SAMMELZEILEN` zusammen. Eine Sammelzeile hat die
    Menge 1 — ein Satz je Gerät — und zählt ihre Teile als Bestandteile auf.
    Sie steht dort, wo ihr erstes Teil stand.
    """
    ergebnis, saetze = [], {}
    for t in zeilen:
        regel = next((r for r in SAMMELZEILEN if r[5](t)), None)
        if regel is None:
            ergebnis.append({**t, "verfolgt": t["art"] in {"kauf", "platine", "kabel"}})
            continue
        schluessel, name, baugruppe, art, verfolgt, _ = regel
        if schluessel not in saetze:
            saetze[schluessel] = {
                "schluessel": schluessel, "name": name, "baugruppe": baugruppe, "art": art,
                "menge": 1, "verfolgt": verfolgt, "bestandteile": [],
            }
            ergebnis.append(saetze[schluessel])
        saetze[schluessel]["bestandteile"].append({"name": t["name"], "baugruppe": t["baugruppe"], "menge": t["menge"]})
    for satz in saetze.values():
        satz["bestandteile"].sort(key=lambda b: (b["baugruppe"], b["name"]))
    return ergebnis


class Command(BaseCommand):
    help = "Macht aus dem Fusion-Baum die Datei für den Abgleich der Stückliste."

    def add_arguments(self, parser):
        parser.add_argument("baum")
        parser.add_argument("--ausgabe", help="Hierhin die Datei für den Abgleich schreiben.")
        parser.add_argument("--einspielen", action="store_true", help="Gleich abgleichen, in dieser Datenbank.")

    def handle(self, *args, baum, ausgabe=None, einspielen=False, **optionen):
        try:
            with open(baum, encoding="utf-8") as f:
                daten = json.load(f)
        except (OSError, ValueError) as fehler:
            raise CommandError(f"{baum}: {fehler}")
        abgleich = {"name": STUECKLISTE, "quelle": daten.get("datei", ""), "teile": zusammenfassen(teile_aus_baum(daten))}
        if ausgabe:
            with open(ausgabe, "w", encoding="utf-8") as f:
                json.dump(abgleich, f, ensure_ascii=False, indent=1)
            self.stdout.write(f"{len(abgleich['teile'])} Teile → {ausgabe}")
        if einspielen:
            from socos.services import stueckliste

            ergebnis = stueckliste.abgleichen(abgleich)
            self.stdout.write(
                f"Abgeglichen: {ergebnis['neu']} neu, {ergebnis['geaendert']} geändert, "
                f"{ergebnis['entfallen']} entfallen, {ergebnis['gleich']} gleich."
            )
