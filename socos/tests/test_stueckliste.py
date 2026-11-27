"""
Die Stückliste: Abgleich mit dem CAD, was fehlt, „Geliefert" (Bernd, 2026-11-27).
"""

from datetime import date

import pytest

from socos.models import Bauteil, Bauteilbestellung, Stueckliste
from socos.services import stueckliste as dienst


def _cad(*teile, name="Arzneimittelspender"):
    return {"name": name, "quelle": "Fusion", "teile": [
        {"schluessel": s, "name": n, "baugruppe": "Lift", "art": a, "menge": m} for s, n, a, m in teile
    ]}


@pytest.fixture
def liste(db):
    dienst.abgleichen(_cad(
        ("Lichtschranke_Type1", "Lichtschranke", "kauf", 5),
        ("Heber_Arm", "Heber-Arm", "druck", 1),
        ("MB_RevA2", "Hauptplatine", "platine", 1),
    ))
    return Stueckliste.objects.get()


def test_erster_abgleich_legt_an_und_verfolgt_kauf_und_platine(liste):
    verfolgt = {b.schluessel: b.verfolgt for b in liste.bauteile.all()}
    assert verfolgt == {"Lichtschranke_Type1": True, "Heber_Arm": False, "MB_RevA2": True}


def test_zweiter_abgleich_aendert_menge_behaelt_pflege_und_markiert_entfallenes(liste):
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    schranke.name, schranke.notiz, schranke.lager = "Gabellichtschranke", "von AZ-Delivery", 3
    schranke.save()
    Bauteil.objects.create(stueckliste=liste, name="Filament PETG", art="kauf")  # von Hand

    ergebnis = dienst.abgleichen(_cad(
        ("Lichtschranke_Type1", "Lichtschranke_Type1", "kauf", 6),
        ("Heber_Arm", "Heber-Arm", "druck", 1),
        ("Feder_Riegel", "Feder Riegel", "kauf", 2),
    ))

    assert (ergebnis["neu"], ergebnis["geaendert"], ergebnis["entfallen"], ergebnis["gleich"]) == (1, 1, 1, 1)
    schranke.refresh_from_db()
    assert (schranke.name, schranke.notiz, schranke.lager, schranke.menge) == ("Gabellichtschranke", "von AZ-Delivery", 3, 6)
    assert not Bauteil.objects.get(schluessel="MB_RevA2").im_cad
    assert Bauteil.objects.get(name="Filament PETG").im_cad


def test_ein_entferntes_teil_kommt_mit_dem_abgleich_nicht_zurueck(liste):
    Bauteil.objects.get(schluessel="Heber_Arm").delete()
    dienst.abgleichen(_cad(("Heber_Arm", "Heber-Arm", "druck", 1)))
    assert not Bauteil.objects.filter(schluessel="Heber_Arm").exists()


@pytest.mark.parametrize("teile, meldung", [
    ([], "keine Teile"),
    ([{"schluessel": "a", "name": "A", "art": "gold", "menge": 1}], "Art"),
    ([{"schluessel": "a", "name": "A", "art": "kauf", "menge": 0}], "Menge"),
    ([{"schluessel": "a", "name": "A", "art": "kauf", "menge": 1}] * 2, "Doppelt"),
])
def test_ein_kaputter_abgleich_aendert_nichts(liste, teile, meldung):
    with pytest.raises(dienst.UngueltigerAbgleich, match=meldung):
        dienst.abgleichen({"name": "Arzneimittelspender", "teile": teile})
    assert Bauteil.objects.count() == 3


def test_fehlt_rechnet_lager_und_unterwegs_mit_und_nur_bei_verfolgten(liste):
    liste.geraete = 3
    liste.save()
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    schranke.lager = 4
    schranke.save()
    Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 20), menge=5)
    Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 1), menge=9, geliefert_am=date(2026, 11, 5))

    assert dienst.zahlen(schranke, 3) == {"bedarf": 15, "unterwegs": 5, "fehlt": 6}
    assert dienst.zahlen(Bauteil.objects.get(schluessel="Heber_Arm"), 3)["fehlt"] is None


def test_geliefert_zaehlt_aufs_lager_und_nur_einmal(client, bearbeiter, liste):
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    bestellung = Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 20), menge=5)
    client.force_login(bearbeiter)

    for _ in range(2):
        antwort = client.post(f"/api/bauteilbestellungen/{bestellung.pk}/geliefert/", {"tag": "2026-11-26"},
                              content_type="application/json")
        assert antwort.status_code == 200, antwort.content

    schranke.refresh_from_db()
    bestellung.refresh_from_db()
    assert (schranke.lager, bestellung.geliefert_am) == (5, date(2026, 11, 26))


def test_die_stueckliste_mit_verlauf(client, leser, liste):
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 1), menge=2)
    Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 20), menge=3)
    client.force_login(leser)

    daten = client.get(f"/api/stuecklisten/{liste.pk}/").json()

    assert [z["bestellt_am"] for z in daten["verlauf"]] == ["2026-11-20", "2026-11-01"]
    zeile = next(b for b in daten["bauteile"] if b["schluessel"] == "Lichtschranke_Type1")
    assert (zeile["bedarf"], zeile["unterwegs"], zeile["fehlt"]) == (5, 5, 0)


def test_abgleich_ueber_die_schnittstelle(client, bearbeiter, leser, db):
    client.force_login(leser)
    assert client.post("/api/stuecklisten/abgleich/", _cad(("a", "A", "kauf", 1)), content_type="application/json").status_code == 403
    client.force_login(bearbeiter)
    antwort = client.post("/api/stuecklisten/abgleich/", _cad(("a", "A", "kauf", 1)), content_type="application/json")
    assert antwort.status_code == 200 and antwort.json()["neu"] == 1
    kaputt = client.post("/api/stuecklisten/abgleich/", {"name": "x", "teile": []}, content_type="application/json")
    assert kaputt.status_code == 400


def test_ein_entferntes_bauteil_nimmt_seine_bestellungen_mit(client, admin_nutzer, liste):
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    Bauteilbestellung.objects.create(bauteil=schranke, bestellt_am=date(2026, 11, 1), menge=2)
    client.force_login(admin_nutzer)
    assert client.delete(f"/api/bauteile/{schranke.pk}/").status_code == 204
    assert not Bauteilbestellung.objects.exists()
