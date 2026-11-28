"""
Wie aus dem Fusion-Baum Zeilen werden. Die Schlüssel müssen über Abgleiche
hinweg gleich bleiben — sonst hängen Lager und Bestellungen an Zeilen, die
plötzlich „nicht mehr im CAD" heißen.
"""

from socos.management.commands.stueckliste_aus_fusion import teile_aus_baum, zusammenfassen


def k(name, *kinder, koerper=(), sichtbar=True):
    return {"name": name, "sichtbar": sichtbar, "koerper": list(koerper), "kinder": list(kinder)}


BAUM = {"kinder": [
    k("GE_Gehaeuse_V2", k("Chassis_V2", koerper=["Chassis"]), sichtbar=False),
    k("GE_Gehaeuse_V3",
      k("Chassis_V3", koerper=["Chassis", "Rahmen_oben"]),
      k("Fuesse_V3", koerper=["Fuss_TPU_1", "Fuss_TPU_2", "Scheibe_3,7x11_1", "Scheibe_3,7x11_2"]),
      k("Bedienknoepfe_22mm_V3", koerper=["Ampel_Ring", "Ampel_Linse", "Taster_Kappe"]),
      k("Platzhalter_Elektronik_V3", koerper=["x"]),
      k("Einfuellstutzen", k("Servo_MG90S", koerper=["Servo_MG90S", "Servohorn"]))),
    k("LA_Endschalter_Halter", k("Lichtschranke_Type1", koerper=["Körper1", "Körper2"])),
    k("GE_Karussell", k("BG_Homing", k("Lichtschranke_Type1"), k("Schraube_3x12_Linsenkopf", koerper=["s"]))),
    k("Lift_Vakuumgreifer", k("Huelse_M8x1", k("Mutter_M8_oben", koerper=["m"]), k("Mutter_M8_unten", koerper=["m"]), koerper=["Huelse"])),
    k("MB_RevA2_Bauraum", k("C1", koerper=["c"]), k("Raspberry_Pi_4", koerper=["p"])),
    k("Schrauben", koerper=["2,9x9_VB_1", "2,9x9_VB_2", "M3x10_Lift_a"]),
    k("Kabelbaum", koerper=["Kabel_15_MB_J10_PB_J50", "Kabel_16_MB_J11_VB_J60"]),
]}


def _nach_schluessel():
    return {t["schluessel"]: t for t in teile_aus_baum(BAUM)}


def test_ausgeblendetes_und_platzhalter_zaehlen_nicht():
    teile = _nach_schluessel()
    assert "Chassis_V2" not in teile and not any("Platzhalter" in s for s in teile)


def test_mehrere_koerper_werden_je_name_gezaehlt():
    teile = _nach_schluessel()
    assert teile["Fuesse_V3/Fuss_TPU"]["menge"] == 2
    assert (teile["Fuesse_V3/Scheibe_3,7x11"]["art"], teile["Fuesse_V3/Scheibe_3,7x11"]["baugruppe"]) == ("norm", "Schrauben")
    assert teile["Chassis_V3/Rahmen_oben"]["art"] == "druck"


def test_kaufteile_sind_eine_zeile_und_werden_ueber_das_geraet_gezaehlt():
    teile = _nach_schluessel()
    assert teile["Lichtschranke_Type1"]["menge"] == 2
    assert teile["Servo_MG90S"] == {
        "schluessel": "Servo_MG90S", "name": "Servo MG90S", "baugruppe": "Einfüllstutzen", "art": "kauf", "menge": 1,
    }
    assert {s for s in teile if s.startswith("Bedienknoepfe")} == {"Bedienknoepfe_22mm_V3/Ampel", "Bedienknoepfe_22mm_V3/Taster"}


def test_platine_ist_eine_zeile_was_darauf_steckt_eine_eigene():
    teile = _nach_schluessel()
    assert teile["MB_RevA2_Bauraum"]["art"] == "platine"
    assert teile["Raspberry_Pi_4"]["art"] == "kauf"
    assert "C1" not in teile


def test_schrauben_nach_groesse_muttern_zusammen():
    teile = _nach_schluessel()
    assert (teile["Schraube 2,9x9"]["menge"], teile["Schraube 2,9x9"]["name"]) == (2, "Schraube 2,9 × 9")
    assert teile["Mutter_M8"]["menge"] == 2
    assert teile["Schraube_3x12_Linsenkopf"]["baugruppe"] == "Schrauben"


def test_kabel_lesbar():
    assert _nach_schluessel()["Kabelbaum/Kabel_15_MB_J10_PB_J50"]["name"] == "Kabel MB J10 → PB J50"


def test_zusammenfassen_laesst_die_zukaufteile_einzeln():
    teile = {t["schluessel"]: t for t in zusammenfassen(teile_aus_baum(BAUM))}
    druck = teile["Sammel/Druckteile"]
    assert (druck["menge"], druck["verfolgt"]) == (1, False)
    assert {"name": "Fuß TPU", "baugruppe": "Gehäuse", "menge": 2} in druck["bestandteile"]
    assert teile["Satz/Platinen"]["verfolgt"] and teile["Satz/Kabel"]["verfolgt"]
    assert [b["name"] for b in teile["Satz/Kabel"]["bestandteile"]] == ["Kabel MB J10 → PB J50", "Kabel MB J11 → VB J60"]
    assert not teile["Sammel/Schrauben"]["verfolgt"]
    # Eigens gekauft, auch wenn es auf der Platine steckt.
    assert teile["Raspberry_Pi_4"]["verfolgt"] and teile["Lichtschranke_Type1"]["menge"] == 2
    assert not any(t["art"] in {"druck", "norm"} for s, t in teile.items() if not s.startswith("Sammel/"))
