"""
Die Stückliste: Abgleich mit dem CAD, was fehlt, „Geliefert" (Bernd, 2026-11-27),
Produkte und was ein Gerät kostet (2026-11-28).
"""

from datetime import date
from decimal import Decimal

import pytest

from socos.models import Bauteil, Bauteilbestellung, Bauteilprodukt, Stueckliste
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


def test_sammelzeile_bestandteile_kommen_mit_jedem_abgleich_verfolgt_nur_beim_anlegen(liste):
    satz = {"schluessel": "Satz/Platinen", "name": "Platinensatz", "art": "platine", "menge": 1, "verfolgt": True,
            "bestandteile": [{"name": "MB", "menge": 1}]}
    druck = {"schluessel": "Sammel/Druckteile", "name": "3D-Druckteile", "art": "druck", "menge": 1, "verfolgt": False}
    dienst.abgleichen({"name": "Arzneimittelspender", "teile": [satz, druck]})
    teil = Bauteil.objects.get(schluessel="Satz/Platinen")
    teil.verfolgt = False
    teil.save()

    ergebnis = dienst.abgleichen({"name": "Arzneimittelspender", "teile": [
        {**satz, "bestandteile": [{"name": "MB", "menge": 1}, {"name": "PB", "baugruppe": "Elektronik", "menge": 1}]},
        druck,
    ]})

    teil.refresh_from_db()
    assert ergebnis["geaendert"] == 1
    assert teil.bestandteile == [{"name": "MB", "baugruppe": "", "menge": 1}, {"name": "PB", "baugruppe": "Elektronik", "menge": 1}]
    assert teil.verfolgt is False
    assert Bauteil.objects.get(schluessel="Sammel/Druckteile").verfolgt is False


def _produkt(client, teil, name, preis=None):
    antwort = client.post("/api/bauteilprodukte/", {"bauteil": teil.pk, "name": name, "preis": preis},
                          content_type="application/json")
    assert antwort.status_code == 201, antwort.content
    return Bauteilprodukt.objects.get(pk=antwort.json()["id"])


def test_das_erste_produkt_ist_gewaehlt_waehlen_tauscht_aus(client, bearbeiter, liste):
    pumpe = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    client.force_login(bearbeiter)
    erstes = _produkt(client, pumpe, "TM40A-B", "80.00")
    zweites = _produkt(client, pumpe, "SP 625 EC", "136.15")
    assert (erstes.gewaehlt, zweites.gewaehlt) == (True, False)

    assert client.post(f"/api/bauteilprodukte/{zweites.pk}/waehlen/").status_code == 200

    erstes.refresh_from_db()
    zweites.refresh_from_db()
    assert (erstes.gewaehlt, zweites.gewaehlt) == (False, True)
    # Von außen gewählt wird nur über waehlen/.
    client.patch(f"/api/bauteilprodukte/{erstes.pk}/", {"gewaehlt": True}, content_type="application/json")
    erstes.refresh_from_db()
    assert erstes.gewaehlt is False


def test_wird_das_gewaehlte_entfernt_rueckt_das_aelteste_nach(client, admin_nutzer, liste):
    teil = Bauteil.objects.get(schluessel="Lichtschranke_Type1")
    client.force_login(admin_nutzer)
    erstes = _produkt(client, teil, "A")
    zweites = _produkt(client, teil, "B")
    drittes = _produkt(client, teil, "C")
    client.post(f"/api/bauteilprodukte/{drittes.pk}/waehlen/")

    assert client.delete(f"/api/bauteilprodukte/{drittes.pk}/").status_code == 204

    assert [p.name for p in Bauteilprodukt.objects.filter(gewaehlt=True)] == ["A"]
    assert {p.name for p in Bauteilprodukt.objects.all()} == {"A", "B"}


def test_geraetekosten_zaehlen_die_gewaehlten_und_sagen_was_ohne_preis_ist(client, leser, liste):
    liste.geraete = 5
    liste.save()
    schranke = Bauteil.objects.get(schluessel="Lichtschranke_Type1")  # Menge 5
    platine = Bauteil.objects.get(schluessel="MB_RevA2")
    Bauteilprodukt.objects.create(bauteil=schranke, name="teuer", preis=Decimal("9.99"))
    Bauteilprodukt.objects.create(bauteil=schranke, name="TCST", preis=Decimal("1.95"), gewaehlt=True)
    Bauteilprodukt.objects.create(bauteil=platine, name="JLCPCB", preis=Decimal("95.16"), gewaehlt=True)
    # Nicht mehr im CAD: zählt nicht, auch nicht als „ohne Preis".
    weg = Bauteil.objects.create(stueckliste=liste, schluessel="alt", name="Alt", im_cad=False)
    Bauteilprodukt.objects.create(bauteil=weg, name="x", preis=Decimal("1000"), gewaehlt=True)
    client.force_login(leser)

    kosten = client.get(f"/api/stuecklisten/{liste.pk}/").json()["kosten"]

    assert kosten["je_geraet"] == "104.91"  # 5 × 1,95 + 95,16
    assert kosten["gesamt"] == "524.55"
    assert kosten["ohne_preis"] == 1  # der Heber-Arm
    assert [p["name"] for p in kosten["posten"]] == ["Hauptplatine", "Lichtschranke"]


def test_der_bedarf_waehlt_die_preisstaffel(client, bearbeiter, liste):
    pumpe = Bauteil.objects.get(schluessel="MB_RevA2")  # Menge 1
    client.force_login(bearbeiter)
    antwort = client.post("/api/bauteilprodukte/", {
        "bauteil": pumpe.pk, "name": "SP 625 EC-LC-VD", "preis": "105.35",
        "staffeln": [{"ab": 100, "preis": "57"}, {"ab": 20, "preis": 80.5}],
    }, content_type="application/json")
    assert antwort.status_code == 201, antwort.content
    assert antwort.json()["staffeln"] == [{"ab": 20, "preis": "80.50"}, {"ab": 100, "preis": "57.00"}]

    def je_geraet(geraete):
        client.patch(f"/api/stuecklisten/{liste.pk}/", {"geraete": geraete}, content_type="application/json")
        daten = client.get(f"/api/stuecklisten/{liste.pk}/").json()
        return next(b["preis_je_geraet"] for b in daten["bauteile"] if b["id"] == pumpe.pk)

    assert (je_geraet(5), je_geraet(20), je_geraet(99), je_geraet(100)) == ("105.35", "80.50", "80.50", "57.00")


@pytest.mark.parametrize("staffeln", [
    [{"ab": 1, "preis": "5"}],
    [{"ab": 10, "preis": "x"}],
    [{"ab": 10, "preis": "-1"}],
    [{"ab": 10, "preis": "5"}, {"ab": 10, "preis": "4"}],
    "ab 10",
])
def test_kaputte_staffeln_werden_abgelehnt(client, bearbeiter, liste, staffeln):
    client.force_login(bearbeiter)
    teil = Bauteil.objects.get(schluessel="MB_RevA2")
    antwort = client.post("/api/bauteilprodukte/", {"bauteil": teil.pk, "name": "x", "staffeln": staffeln},
                          content_type="application/json")
    assert antwort.status_code == 400
