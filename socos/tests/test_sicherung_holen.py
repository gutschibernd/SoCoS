"""
Die Ausdünnung der Kopie außer Haus (`skripte/sicherung_holen.sh`).

Geprüft wird nur, was rechnet: welche Namen weg dürfen. Das Holen selbst
braucht den Server und Synology Drive und wird hier nicht nachgestellt.
"""

import subprocess
from datetime import date, timedelta
from pathlib import Path

import pytest

SKRIPT = Path(__file__).resolve().parents[2] / "skripte" / "sicherung_holen.sh"
HEUTE = date(2026, 12, 7)


def entbehrlich(namen, heute=HEUTE):
    ergebnis = subprocess.run(
        ["bash", str(SKRIPT), "--entbehrlich", f"{heute:%Y%m%d}"],
        input="\n".join(namen) + "\n",
        capture_output=True,
        text=True,
        check=True,
    )
    return set(ergebnis.stdout.split())


def name(tag, stunde=12, art="socos"):
    endung = "tar.gz" if art == "socos" else "sqlite3"
    return f"{art}-{tag:%Y%m%d}-{stunde:02d}0000.{endung}"


def alle_zwei_stunden(von, bis, art="socos"):
    tag, namen = von, []
    while tag <= bis:
        namen += [name(tag, stunde, art) for stunde in range(0, 24, 2)]
        tag += timedelta(days=1)
    return namen


def alter(dateiname, heute=HEUTE):
    tag = dateiname.split("-")[1]
    return (heute - date(int(tag[:4]), int(tag[4:6]), int(tag[6:]))).days


def test_heute_und_gestern_bleiben_alle():
    namen = alle_zwei_stunden(HEUTE - timedelta(days=1), HEUTE)
    assert entbehrlich(namen) == set()


def test_erste_woche_eine_je_tag_und_zwar_die_aelteste():
    namen = alle_zwei_stunden(HEUTE - timedelta(days=6), HEUTE)
    bleiben = set(namen) - entbehrlich(namen)
    for tage in range(2, 7):
        tag = HEUTE - timedelta(days=tage)
        assert [n for n in bleiben if alter(n) == tage] == [name(tag, 0)]


def test_die_faecher_von_woche_zwei_bis_zum_jahr():
    namen = [name(HEUTE - timedelta(days=t)) for t in range(7, 800)]
    bleiben = set(namen) - entbehrlich(namen)
    # Je Fach die älteste, und die neueste bleibt ohnehin.
    erwartet = {8, 10, 13, 20, 27, 59, 179, 364, 729, 799}
    assert {alter(n) for n in bleiben} == erwartet | {7}


def test_die_neueste_bleibt_auch_wenn_ihr_fach_voll_ist():
    # Der Laptop war sechs Wochen nicht online: Alle Kopien liegen im Fach
    # „um einen Monat", und ohne die Regel bliebe nur die älteste.
    namen = alle_zwei_stunden(HEUTE - timedelta(days=50), HEUTE - timedelta(days=42))
    bleiben = set(namen) - entbehrlich(namen)
    assert bleiben == {namen[0], namen[-1]}


def test_socos_und_assistent_werden_getrennt_gerechnet():
    tag = HEUTE - timedelta(days=3)
    namen = [name(tag, 4), name(tag, 8), name(tag, 6, "assistent"), name(tag, 10, "assistent")]
    namen += [name(HEUTE, 0), name(HEUTE, 0, "assistent")]
    assert entbehrlich(namen) == {name(tag, 8), name(tag, 10, "assistent")}


@pytest.mark.parametrize(
    "fremd",
    [
        "socos-20250101-120000.tar.gz.teil",
        ".socos-20250101-120000.tar.gz.teil",
        "socos-2025-01-01.tar.gz",
        "socos-20250101-120000 Kopie.tar.gz",
        "notiz.txt",
    ],
)
def test_fremde_namen_werden_nie_genannt(fremd):
    namen = [fremd, name(date(2025, 1, 2)), name(date(2025, 1, 3)), name(HEUTE)]
    assert fremd not in entbehrlich(namen)


def test_zwei_jahre_lang_alle_zwei_stunden_bleibt_es_klein():
    """
    Jeden Tag zwölf Kopien, jeden Tag einmal ausgedünnt: So läuft es mit dem
    Laptop. Nach zwei Jahren sollen es ein paar Dutzend sein, und die Fächer
    nach hinten dürfen nicht leer laufen.
    """
    start = date(2025, 1, 1)
    ende = start + timedelta(days=730)
    bestand = []
    tag = start
    while tag <= ende:
        bestand += [name(tag, stunde) for stunde in range(0, 24, 2)]
        weg = entbehrlich(bestand, tag)
        bestand = [n for n in bestand if n not in weg]
        tag += timedelta(days=1)

    alter_ = sorted(alter(n, ende) for n in bestand)
    assert len(bestand) <= 40
    assert alter_.count(0) == 12 and alter_.count(1) == 12
    for tage in range(2, 7):
        assert alter_.count(tage) == 1
    assert any(28 <= a < 60 for a in alter_)
    assert any(180 <= a < 365 for a in alter_)
    assert any(365 <= a for a in alter_)
