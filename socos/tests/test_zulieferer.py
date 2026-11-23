"""
Module · Bestellungen · Zulieferer: Bezugsquellen, Bestellhistorie, Rechnungen.

Geprüft wird, was entschieden wurde: dass die Liste ihre Zähler ohne
Gelöschtes und ohne Vervielfachung rechnet, dass der Betrag als Zeichenkette
hinausgeht, dass ein entfernter Zulieferer seine Historie und Rechnungen
mitnimmt, dass eine Rechnung an ihrer Bestellung hängt und nur hinter der
Anmeldung herauskommt — und dass alles durch die Sicherung wandert.
"""

from datetime import date
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command

from socos.models import Zulieferer, Zuliefereranhang, Zuliefererbestellung


@pytest.fixture
def muster(db):
    return Zulieferer.objects.create(
        name="Muster Elektronik GmbH", kategorie="elektronik", liefert="Barcodescanner",
        bezogen_ueber="Plattform", ansprechperson="Erika Beispiel", email="vertrieb@example.invalid",
    )


@pytest.fixture
def medien(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path / "medien"
    settings.MEDIA_ROOT.mkdir()
    return settings.MEDIA_ROOT


def _anhang(zulieferer, name="rechnung.pdf", inhalt=b"%PDF-1.4", bestellung=None):
    anhang = Zuliefereranhang(zulieferer=zulieferer, bestellung=bestellung, name=name, groesse=len(inhalt))
    anhang.datei.save(name, SimpleUploadedFile(name, inhalt), save=False)
    anhang.save()
    return anhang


# --- Anlegen und lesen ---------------------------------------------------------


class TestZulieferer:
    def test_anlegen_und_lesen(self, client, bearbeiter):
        client.force_login(bearbeiter)

        antwort = client.post(
            "/api/zulieferer/",
            {"name": "Beispiel Mechanik KG", "liefert": "Gehäuseschrauben", "whatsapp": "+49 000 0000"},
            content_type="application/json",
        )

        assert antwort.status_code == 201, antwort.content
        daten = antwort.json()
        assert daten["kategorie"] == "sonstiges"
        assert (daten["letzte_bestellung"], daten["anzahl_bestellungen"]) == (None, 0)
        seite = client.get(f"/api/zulieferer/{daten['id']}/").json()
        assert seite["whatsapp"] == "+49 000 0000"
        assert (seite["bestellungen"], seite["anhaenge"]) == ([], [])

    def test_ein_leser_legt_keinen_an(self, client, leser):
        client.force_login(leser)
        antwort = client.post("/api/zulieferer/", {"name": "Gibt es nicht"}, content_type="application/json")
        assert antwort.status_code == 403

    def test_eine_fremde_kategorie_wird_abgewiesen(self, client, bearbeiter):
        client.force_login(bearbeiter)
        antwort = client.post(
            "/api/zulieferer/", {"name": "X", "kategorie": "chemie"}, content_type="application/json"
        )
        assert antwort.status_code == 400
        assert "kategorie" in antwort.json()

    def test_die_liste_rechnet_ohne_geloeschtes(self, client, leser, muster):
        Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 9, 1), was="Scanner")
        Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 10, 5), was="Kabel")
        Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 11, 1), was="Weg").delete()
        Zulieferer.objects.create(name="Aaa Verpackung")
        client.force_login(leser)

        liste = client.get("/api/zulieferer/").json()

        assert [z["name"] for z in liste] == ["Aaa Verpackung", "Muster Elektronik GmbH"]
        eintrag = liste[1]
        assert eintrag["letzte_bestellung"] == "2026-10-05"
        assert eintrag["anzahl_bestellungen"] == 2
        assert (liste[0]["letzte_bestellung"], liste[0]["anzahl_bestellungen"]) == (None, 0)


# --- Bestellhistorie -----------------------------------------------------------


class TestHistorie:
    def test_der_betrag_kommt_als_zeichenkette(self, client, bearbeiter, muster):
        client.force_login(bearbeiter)

        antwort = client.post(
            "/api/zuliefererbestellungen/",
            {"zulieferer": muster.pk, "datum": "2026-11-02", "was": "20 Scanner", "betrag": "412.30", "waehrung": "USD"},
            content_type="application/json",
        )

        assert antwort.status_code == 201, antwort.content
        assert antwort.json()["betrag"] == "412.30"
        assert Zuliefererbestellung.objects.get().betrag == Decimal("412.30")
        zeile = client.get(f"/api/zulieferer/{muster.pk}/").json()["bestellungen"][0]
        assert zeile == {
            "id": zeile["id"], "zulieferer": muster.pk, "datum": "2026-11-02", "was": "20 Scanner",
            "betrag": "412.30", "waehrung": "USD", "notiz": "", "anhaenge": [],
        }

    def test_ohne_betrag_und_waehrung(self, client, bearbeiter, muster):
        client.force_login(bearbeiter)
        antwort = client.post(
            "/api/zuliefererbestellungen/",
            {"zulieferer": muster.pk, "datum": "2026-11-02", "was": "Muster"},
            content_type="application/json",
        )
        assert antwort.status_code == 201, antwort.content
        assert (antwort.json()["betrag"], antwort.json()["waehrung"]) == (None, "EUR")

    def test_neueste_zuerst_und_aendern(self, client, bearbeiter, muster):
        alt = Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 3, 1), was="Alt")
        Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 8, 1), was="Neu")
        client.force_login(bearbeiter)

        antwort = client.patch(
            f"/api/zuliefererbestellungen/{alt.pk}/", {"betrag": "9.99"}, content_type="application/json"
        )

        assert antwort.status_code == 200, antwort.content
        seite = client.get(f"/api/zulieferer/{muster.pk}/").json()
        assert [b["was"] for b in seite["bestellungen"]] == ["Neu", "Alt"]
        assert seite["bestellungen"][1]["betrag"] == "9.99"

    def test_der_zulieferer_einer_bestellung_bleibt(self, client, bearbeiter, muster):
        """Umgehängt behielten ihre Rechnungen den alten Zulieferer."""
        anderer = Zulieferer.objects.create(name="Beispiel Mechanik KG")
        bestellung = Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 9, 1), was="Scanner")
        client.force_login(bearbeiter)

        antwort = client.patch(
            f"/api/zuliefererbestellungen/{bestellung.pk}/",
            {"zulieferer": anderer.pk, "was": "Scanner, geprüft"},
            content_type="application/json",
        )

        assert antwort.status_code == 200, antwort.content
        bestellung.refresh_from_db()
        assert (bestellung.zulieferer_id, bestellung.was) == (muster.pk, "Scanner, geprüft")


# --- Löschen -------------------------------------------------------------------


class TestLoeschen:
    def test_ein_zulieferer_nimmt_historie_und_anhaenge_weich_mit(self, client, admin_nutzer, muster, medien):
        bestellung = Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 9, 1), was="Scanner")
        anhang = _anhang(muster)
        client.force_login(admin_nutzer)

        assert client.delete(f"/api/zulieferer/{muster.pk}/").status_code == 204

        assert not Zulieferer.objects.exists()
        assert not Zuliefererbestellung.objects.exists()
        assert not Zuliefereranhang.objects.exists()
        # Weich: in der Datenbank steht alles noch.
        assert Zuliefererbestellung.alle_objekte.get(pk=bestellung.pk).ist_geloescht
        assert Zuliefereranhang.alle_objekte.get(pk=anhang.pk).ist_geloescht

    def test_entfernen_darf_nur_der_admin(self, client, bearbeiter, muster):
        client.force_login(bearbeiter)
        assert client.delete(f"/api/zulieferer/{muster.pk}/").status_code == 403


# --- Rechnungen ----------------------------------------------------------------


class TestAnhaenge:
    def test_hochladen_und_herunterladen(self, client, bearbeiter, muster, medien):
        client.force_login(bearbeiter)

        antwort = client.post(
            "/api/zuliefereranhaenge/",
            {"zulieferer": muster.pk, "datei": SimpleUploadedFile("rechnung.pdf", b"%PDF-1.4 Inhalt")},
        )

        assert antwort.status_code == 201, antwort.content
        daten = antwort.json()
        assert set(daten) == {"id", "zulieferer", "bestellung", "name", "groesse", "art", "text", "erstellt_am"}
        assert daten["bestellung"] is None
        assert (daten["zulieferer"], daten["name"], daten["art"]) == (muster.pk, "rechnung.pdf", "datei")
        assert Zuliefereranhang.objects.get().datei.name.startswith("zulieferer/")

        download = client.get(f"/api/zuliefereranhaenge/{daten['id']}/datei/")
        assert download.status_code == 200
        assert b"".join(download.streaming_content) == b"%PDF-1.4 Inhalt"
        assert "attachment" in download["Content-Disposition"]
        assert client.get(f"/api/zulieferer/{muster.pk}/").json()["anhaenge"][0]["id"] == daten["id"]

    def test_herunterladen_nur_hinter_der_anmeldung(self, client, muster, medien):
        anhang = _anhang(muster)
        antwort = client.get(f"/api/zuliefereranhaenge/{anhang.pk}/datei/")
        assert antwort.status_code == 403

    def test_ohne_zulieferer_kein_anhang(self, client, bearbeiter, medien):
        client.force_login(bearbeiter)
        antwort = client.post(
            "/api/zuliefereranhaenge/", {"zulieferer": 999, "datei": SimpleUploadedFile("x.pdf", b"x")}
        )
        assert antwort.status_code == 400
        assert "zulieferer" in antwort.json()


class TestRechnungAnDerBestellung:
    @pytest.fixture
    def bestellung(self, muster):
        return Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 11, 23), was="15 Stk Scanner")

    @pytest.mark.parametrize("mit_zulieferer", [True, False])
    def test_hochladen_an_eine_bestellung(self, client, bearbeiter, muster, bestellung, medien, mit_zulieferer):
        client.force_login(bearbeiter)
        formular = {"bestellung": bestellung.pk, "datei": SimpleUploadedFile("rechnung.pdf", b"%PDF")}
        if mit_zulieferer:
            formular["zulieferer"] = muster.pk

        antwort = client.post("/api/zuliefereranhaenge/", formular)

        assert antwort.status_code == 201, antwort.content
        assert (antwort.json()["zulieferer"], antwort.json()["bestellung"]) == (muster.pk, bestellung.pk)

    def test_eine_fremde_bestellung_wird_abgewiesen(self, client, bearbeiter, muster, bestellung, medien):
        anderer = Zulieferer.objects.create(name="Beispiel Verpackung OG")
        client.force_login(bearbeiter)

        antwort = client.post(
            "/api/zuliefereranhaenge/",
            {"zulieferer": anderer.pk, "bestellung": bestellung.pk, "datei": SimpleUploadedFile("r.pdf", b"x")},
        )

        assert antwort.status_code == 400
        assert "Muster Elektronik GmbH" in str(antwort.json()["bestellung"])
        assert not Zuliefereranhang.objects.exists()

    def test_eine_unbekannte_bestellung_wird_abgewiesen(self, client, bearbeiter, medien):
        client.force_login(bearbeiter)
        antwort = client.post(
            "/api/zuliefereranhaenge/", {"bestellung": 999, "datei": SimpleUploadedFile("r.pdf", b"x")}
        )
        assert antwort.status_code == 400
        assert "bestellung" in antwort.json()

    def test_die_rechnung_steht_an_der_bestellung_nicht_am_zulieferer(
        self, client, bearbeiter, muster, bestellung, medien, django_assert_max_num_queries
    ):
        rechnung = _anhang(muster, "rechnung.pdf", bestellung=bestellung)
        unterlage = _anhang(muster, "preisliste.pdf")
        zweite = Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 11, 1), was="Kabel")
        _anhang(muster, "zweite.pdf", bestellung=zweite)
        client.force_login(bearbeiter)

        seite = client.get(f"/api/zulieferer/{muster.pk}/").json()

        assert [a["id"] for a in seite["anhaenge"]] == [unterlage.pk]
        zeile = seite["bestellungen"][0]
        assert zeile["id"] == bestellung.pk
        assert [a["id"] for a in zeile["anhaenge"]] == [rechnung.pk]
        assert zeile["anhaenge"][0]["bestellung"] == bestellung.pk
        assert [a["name"] for a in seite["bestellungen"][1]["anhaenge"]] == ["zweite.pdf"]

        # Ohne N+1: Eine dritte Bestellung mit Rechnung kostet keine Abfrage mehr.
        with django_assert_max_num_queries(20) as vorher:
            client.get(f"/api/zulieferer/{muster.pk}/")
        dritte = Zuliefererbestellung.objects.create(zulieferer=muster, datum=date(2026, 10, 1), was="Gehäuse")
        _anhang(muster, "dritte.pdf", bestellung=dritte)
        with django_assert_max_num_queries(len(vorher.captured_queries)):
            client.get(f"/api/zulieferer/{muster.pk}/")

    def test_post_und_patch_antworten_mit_den_anhaengen(self, client, bearbeiter, muster, bestellung, medien):
        _anhang(muster, "rechnung.pdf", bestellung=bestellung)
        client.force_login(bearbeiter)

        neu = client.post(
            "/api/zuliefererbestellungen/",
            {"zulieferer": muster.pk, "datum": "2026-11-23", "was": "3 Stk Kabel"},
            content_type="application/json",
        )
        geaendert = client.patch(
            f"/api/zuliefererbestellungen/{bestellung.pk}/", {"betrag": "80.00"}, content_type="application/json"
        )

        assert neu.status_code == 201, neu.content
        assert neu.json()["anhaenge"] == []
        assert geaendert.status_code == 200, geaendert.content
        assert [a["name"] for a in geaendert.json()["anhaenge"]] == ["rechnung.pdf"]

    def test_loeschen_der_bestellung_nimmt_die_rechnung_weich_mit(
        self, client, admin_nutzer, muster, bestellung, medien
    ):
        rechnung = _anhang(muster, "rechnung.pdf", bestellung=bestellung)
        unterlage = _anhang(muster, "preisliste.pdf")
        client.force_login(admin_nutzer)

        assert client.delete(f"/api/zuliefererbestellungen/{bestellung.pk}/").status_code == 204

        assert Zuliefereranhang.alle_objekte.get(pk=rechnung.pk).ist_geloescht
        assert list(Zuliefereranhang.objects.all()) == [unterlage]
        assert Zulieferer.objects.filter(pk=muster.pk).exists()


@pytest.mark.django_db(transaction=True)
def test_zulieferer_wandern_durch_die_sicherung(tmp_path, medien):
    zulieferer = Zulieferer.objects.create(
        name="Muster Fertigung AG", kategorie="fertigung", liefert="Platinen", telefon="+49 000 1111",
        anschrift="Musterweg 1\n00000 Musterstadt",
    )
    bestellt = Zuliefererbestellung.objects.create(
        zulieferer=zulieferer, datum=date(2026, 10, 14), was="50 Platinen", betrag=Decimal("1234.56"), waehrung="CNY"
    )
    _anhang(zulieferer, "preisliste.pdf", b"%PDF")
    _anhang(zulieferer, "rechnung.pdf", b"%PDF-R", bestellung=bestellt)

    archiv = tmp_path / "archiv.tar.gz"
    call_command("sicherung_erstellen", ziel=str(archiv), verbosity=0)
    for modell in (Zuliefereranhang, Zuliefererbestellung, Zulieferer):
        modell.alle_objekte.all().hart_loeschen()
    call_command("sicherung_einspielen", str(archiv), ja_bestand_ersetzen=True, verbosity=0)

    wieder = Zulieferer.objects.get(name="Muster Fertigung AG")
    assert (wieder.kategorie, wieder.telefon, wieder.anschrift) == (
        "fertigung", "+49 000 1111", "Musterweg 1\n00000 Musterstadt"
    )
    bestellung = Zuliefererbestellung.objects.get()
    assert (bestellung.zulieferer_id, bestellung.betrag, bestellung.waehrung) == (wieder.pk, Decimal("1234.56"), "CNY")
    unterlage = Zuliefereranhang.objects.get(name="preisliste.pdf")
    assert (unterlage.zulieferer_id, unterlage.bestellung_id) == (wieder.pk, None)
    assert unterlage.datei.read() == b"%PDF"
    rechnung = Zuliefereranhang.objects.get(name="rechnung.pdf")
    assert (rechnung.zulieferer_id, rechnung.bestellung_id) == (wieder.pk, bestellung.pk)
    assert rechnung.datei.read() == b"%PDF-R"
