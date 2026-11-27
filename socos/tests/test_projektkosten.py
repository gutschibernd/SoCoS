"""
Die Kosten einer Phase: Rechnungen, was davon anrechenbar ist, und die zwei
Balken gegen den Rahmen (Bernd, 2026-11-27, für die KWF-Umsetzung).
"""

from decimal import Decimal

import pytest

from socos.models import Projekt, Projektkosten, Projektphase
from socos.services import kosten as kostendienst


@pytest.fixture
def phase(db):
    projekt = Projekt.objects.create(titel="Arzneimittelspender")
    return Projektphase.objects.create(projekt=projekt, titel="KWF Umsetzung", art="fin", kostenrahmen=Decimal("7000"))


def test_ueber_200_euro_ist_anrechenbar_genau_200_nicht():
    assert kostendienst.anrechenbar(Decimal("200.01"))
    assert not kostendienst.anrechenbar(Decimal("200.00"))
    assert not kostendienst.anrechenbar(Decimal("19.90"))


def test_summen_und_rahmen(phase):
    Projektkosten.objects.create(phase=phase, text="Barcodescanner, 15 Stk", betrag=Decimal("1450.00"))
    Projektkosten.objects.create(phase=phase, text="Schrauben", betrag=Decimal("38.40"))
    Projektkosten.objects.create(phase=phase, text="Platinen", betrag=Decimal("612.10"))
    weg = Projektkosten.objects.create(phase=phase, text="Irrtum", betrag=Decimal("999.00"))
    weg.delete()

    k = kostendienst.kosten(phase)

    assert k["ausgegeben"] == Decimal("2100.50")
    assert k["anrechenbar"] == Decimal("2062.10")
    assert k["im_rahmen"] == Decimal("2062.10")
    assert k["rahmen"] == Decimal("7000")
    assert [p["anrechenbar"] for p in k["posten"]] == [True, False, True]


def test_anrechenbar_ueber_dem_rahmen_wird_gedeckelt(phase):
    phase.kostenrahmen = Decimal("1000")
    phase.save()
    Projektkosten.objects.create(phase=phase, text="Spritzguss", betrag=Decimal("1500"))

    k = kostendienst.kosten(phase)

    assert (k["anrechenbar"], k["im_rahmen"]) == (Decimal("1500"), Decimal("1000"))


def test_ohne_rahmen_gibt_es_nur_summen(phase):
    phase.kostenrahmen = None
    phase.save()
    Projektkosten.objects.create(phase=phase, text="Filament", betrag=Decimal("300"))

    assert kostendienst.kosten(phase)["im_rahmen"] is None


def test_anlegen_ueber_die_schnittstelle_und_in_der_planung(client, bearbeiter, phase):
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/projektkosten/", {"phase": phase.pk, "text": "Gehäuse SLS", "betrag": "480.00"},
        content_type="application/json",
    )
    assert antwort.status_code == 201, antwort.content

    planung = client.get(f"/api/planung/{phase.pk}/").json()
    # Geld geht als Zeichenkette hinaus, nie als Gleitkommazahl.
    assert planung["kosten"]["ausgegeben"] == "480.00"
    assert planung["kosten"]["rahmen"] == "7000.00"
    assert planung["kosten"]["anrechenbar_ueber"] == "200"
    assert planung["kosten"]["posten"][0]["anrechenbar"] is True


def test_negativer_betrag_wird_abgewiesen(client, bearbeiter, phase):
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/projektkosten/", {"phase": phase.pk, "text": "Gutschrift", "betrag": "-20"},
        content_type="application/json",
    )
    assert antwort.status_code == 400


def test_die_phase_einer_rechnung_steht_fest(client, bearbeiter, phase):
    andere = Projektphase.objects.create(projekt=phase.projekt, titel="Andere", art="fin")
    rechnung = Projektkosten.objects.create(phase=phase, text="Scanner", betrag=Decimal("300"))
    client.force_login(bearbeiter)
    client.patch(f"/api/projektkosten/{rechnung.pk}/", {"phase": andere.pk, "betrag": "310"}, content_type="application/json")
    rechnung.refresh_from_db()
    assert (rechnung.phase_id, rechnung.betrag) == (phase.pk, Decimal("310"))


def test_leser_darf_nicht_eintragen(client, leser, phase):
    client.force_login(leser)
    antwort = client.post(
        "/api/projektkosten/", {"phase": phase.pk, "text": "x", "betrag": "1"}, content_type="application/json"
    )
    assert antwort.status_code == 403


def test_rahmen_an_der_phase_setzen(client, bearbeiter, phase):
    client.force_login(bearbeiter)
    antwort = client.patch(f"/api/phasen/{phase.pk}/", {"kostenrahmen": "6500"}, content_type="application/json")
    assert antwort.status_code == 200, antwort.content
    phase.refresh_from_db()
    assert phase.kostenrahmen == Decimal("6500")
