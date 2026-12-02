"""
Die Tafel unter „Intern · Aufgaben".

Geprüft wird, was entschieden wurde: wer schreiben darf, dass „Allgemein" ein
gewöhnlicher Wert ist und kein Sonderfall, und dass eine leere Zeile keine
Aufgabe wird. Dass DRF eine Liste ausgibt, wird nicht geprüft.

Dazu die Ideenliste — sie ist dieselbe Tabelle mit `ist_idee`. Geprüft wird
genau das, was diese Entscheidung tragen muss: dass aus der Idee ohne Abtippen
eine Aufgabe wird und dass der Schritt im Protokoll steht.
"""

from datetime import date

import pytest

from socos.models import (
    Aufgabe,
    Aufgabenprioritaet,
    Kontakt,
    Meeting,
    Organisation,
    Protokolleintrag,
)


@pytest.fixture(autouse=True)
def leere_tafel(db):
    """
    Die Migration 0025 schreibt die Abgaben des Business Plan Lite auf die
    Tafel. Hier wird die Tafel selbst geprüft, und die zählt ab null.
    """
    Aufgabe.objects.all().hart_loeschen()


@pytest.mark.django_db
def test_bearbeiter_darf_anlegen_und_abhaken(client, bearbeiter):
    """Anna trägt ein und hakt ab — beides ohne Adminrecht."""
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/",
        {"text": "Angebot Lieferant nachfassen"},
        content_type="application/json",
    )
    assert antwort.status_code == 201
    # Ohne Angabe steht eine neue Aufgabe auf „mittel": Wer sie aufschreibt,
    # hat sie eingeschätzt — im Zweifel als normal.
    assert antwort.json()["prioritaet"] == Aufgabenprioritaet.MITTEL

    kennung = antwort.json()["id"]
    assert (
        client.patch(
            f"/api/aufgaben/{kennung}/", {"erledigt": True}, content_type="application/json"
        ).status_code
        == 200
    )
    assert Aufgabe.objects.get(pk=kennung).erledigt


@pytest.mark.django_db
def test_leser_darf_sehen_aber_nicht_schreiben(client, leser):
    client.force_login(leser)
    assert client.get("/api/aufgaben/").status_code == 200
    antwort = client.post(
        "/api/aufgaben/", {"text": "Nur geschaut"}, content_type="application/json"
    )
    assert antwort.status_code == 403


@pytest.mark.django_db
def test_die_tafel_ist_gemeinsam(client, bearbeiter, admin_nutzer):
    """
    Der Punkt der ganzen Seite: Man schreibt dem anderen etwas auf. Es gibt
    deshalb **keine** Prüfung auf „meine eigene Aufgabe" — weder beim Anlegen
    noch beim Abhaken.
    """
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/",
        {"text": "Vertrag gegenzeichnen", "personen": [admin_nutzer.pk]},
        content_type="application/json",
    )
    assert antwort.status_code == 201
    assert antwort.json()["personen"] == [admin_nutzer.pk]

    fremde = Aufgabe.objects.create(text="Fremder Punkt")
    fremde.personen.add(admin_nutzer)
    assert (
        client.patch(
            f"/api/aufgaben/{fremde.pk}/",
            {"prioritaet": "hoch"},
            content_type="application/json",
        ).status_code
        == 200
    )


@pytest.mark.django_db
def test_ohne_person_ist_allgemein(client, bearbeiter):
    """
    Keine Person ist „Allgemein" und damit ein gewöhnlicher Wert. Ein zweites
    Feld daneben könnte ihm widersprechen.
    """
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/", {"text": "Kaffee bestellen"}, content_type="application/json"
    )
    assert antwort.status_code == 201
    assert antwort.json()["personen"] == []


@pytest.mark.django_db
def test_eine_aufgabe_kann_zweien_gehoeren(client, bearbeiter, admin_nutzer):
    """Manches machen zwei gemeinsam — dann steht es bei beiden, einmal."""
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/",
        {"text": "Messestand aufbauen", "personen": [bearbeiter.pk, admin_nutzer.pk]},
        content_type="application/json",
    )
    assert antwort.status_code == 201
    assert sorted(antwort.json()["personen"]) == sorted([bearbeiter.pk, admin_nutzer.pk])


@pytest.mark.django_db
def test_wer_die_personen_geaendert_hat_steht_im_protokoll(client, bearbeiter, admin_nutzer):
    """
    Die Signale sehen nur Spalten, keine Mengen. Ohne den eigenen Eintrag
    im Serializer wäre „wer hat mir das zugeschoben" nicht zu beantworten.
    """
    aufgabe = Aufgabe.objects.create(text="Angebot prüfen")
    aufgabe.personen.add(bearbeiter)

    client.force_login(bearbeiter)
    client.patch(
        f"/api/aufgaben/{aufgabe.pk}/",
        {"personen": [bearbeiter.pk, admin_nutzer.pk]},
        content_type="application/json",
    )

    eintrag = Protokolleintrag.objects.filter(
        modell="socos.Aufgabe", objekt_id=str(aufgabe.pk), aktion="geaendert"
    ).latest("pk")
    assert eintrag.nutzer == bearbeiter
    assert eintrag.aenderungen["personen"] == {
        "alt": [bearbeiter.pk],
        "neu": sorted([bearbeiter.pk, admin_nutzer.pk]),
    }


@pytest.mark.django_db
def test_eine_leere_zeile_wird_keine_aufgabe(client, bearbeiter):
    """
    Sonst entstünde bei einem Enter auf dem leeren Feld ein Zettel, den danach
    niemand wiederfindet — er zeigt ja nichts an.
    """
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/", {"text": "   "}, content_type="application/json"
    )
    assert antwort.status_code == 400


@pytest.mark.django_db
def test_entfernen_loescht_weich_und_nur_der_admin(client, bearbeiter, admin_nutzer):
    aufgabe = Aufgabe.objects.create(text="Zu viel aufgeschrieben")

    client.force_login(bearbeiter)
    assert client.delete(f"/api/aufgaben/{aufgabe.pk}/").status_code == 403

    client.force_login(admin_nutzer)
    assert client.delete(f"/api/aufgaben/{aufgabe.pk}/").status_code == 204
    assert not Aufgabe.objects.filter(pk=aufgabe.pk).exists()
    assert Aufgabe.alle_objekte.get(pk=aufgabe.pk).geloescht_am is not None


@pytest.mark.django_db
def test_wer_die_prioritaet_gedreht_hat_steht_im_protokoll(client, bearbeiter):
    """
    Die Tafel führt bewusst kein eigenes Feld darüber, wer wann etwas geändert
    hat. Sie braucht auch keines: Das Änderungsprotokoll hängt an jedem
    Fachmodell und damit auch hier.
    """
    client.force_login(bearbeiter)
    aufgabe = Aufgabe.objects.create(text="Prüfbericht lesen")
    client.patch(
        f"/api/aufgaben/{aufgabe.pk}/", {"prioritaet": "hoch"}, content_type="application/json"
    )

    eintrag = Protokolleintrag.objects.filter(
        modell="socos.Aufgabe", objekt_id=str(aufgabe.pk), aktion="geaendert"
    ).first()
    assert eintrag is not None
    assert eintrag.nutzer_text == bearbeiter.name
    assert eintrag.aenderungen["prioritaet"] == {"alt": "mittel", "neu": "hoch"}


@pytest.mark.django_db
def test_erledigtes_laesst_sich_weglassen(client, bearbeiter):
    """
    `?erledigt=nein` ist ein **ausdrücklicher** Filter. Ohne Angabe kommt alles
    — die Tafel hat so wenig eine stille Vorauswahl wie die Zeiterfassung
    einen stillen Monat.
    """
    Aufgabe.objects.create(text="Offen")
    Aufgabe.objects.create(text="Abgehakt", erledigt=True)

    client.force_login(bearbeiter)
    assert len(client.get("/api/aufgaben/").json()) == 2
    offen = client.get("/api/aufgaben/?erledigt=nein").json()
    assert [a["text"] for a in offen] == ["Offen"]


@pytest.mark.django_db
def test_aus_einer_idee_wird_eine_aufgabe_mit_einem_patch(client, bearbeiter):
    """
    Der Grund, warum die Idee **kein eigenes Modell** ist: „Das machen wir"
    darf kein Löschen samt Abtippen sein. Text, Einschätzung und Verlauf
    bleiben dieselbe Zeile.
    """
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/",
        {"text": "Messestand aus Holz statt Alu", "ist_idee": True, "prioritaet": "hoch"},
        content_type="application/json",
    )
    assert antwort.status_code == 201
    kennung = antwort.json()["id"]

    uebernommen = client.patch(
        f"/api/aufgaben/{kennung}/", {"ist_idee": False}, content_type="application/json"
    )
    assert uebernommen.status_code == 200
    aufgabe = Aufgabe.objects.get(pk=kennung)
    assert not aufgabe.ist_idee
    # Dieselbe Kennung, derselbe Text, dieselbe Einschätzung — nichts abgetippt.
    assert aufgabe.text == "Messestand aus Holz statt Alu"
    assert aufgabe.prioritaet == Aufgabenprioritaet.HOCH


@pytest.mark.django_db
def test_eine_neue_zeile_ist_ohne_angabe_keine_idee(client, bearbeiter):
    """
    Die Vorgabe ist die Tafel, nicht die Ideenliste: Wer über die API etwas
    anlegt und nichts dazu sagt, meint den Zettel, der jetzt getan werden soll.
    """
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/", {"text": "Rechnung prüfen"}, content_type="application/json"
    )
    assert antwort.status_code == 201
    assert antwort.json()["ist_idee"] is False


@pytest.mark.django_db
def test_das_uebernehmen_steht_im_protokoll(client, bearbeiter):
    """
    Ohne eigenes Modell gilt das Änderungsprotokoll ohne Zutun weiter — „wer
    hat das entschieden" ist damit beantwortet, ohne ein Feld dafür.
    """
    client.force_login(bearbeiter)
    idee = Aufgabe.objects.create(text="Zweiter Lieferant", ist_idee=True)
    client.patch(
        f"/api/aufgaben/{idee.pk}/", {"ist_idee": False}, content_type="application/json"
    )

    eintrag = Protokolleintrag.objects.filter(
        modell="socos.Aufgabe", objekt_id=str(idee.pk), aktion="geaendert"
    ).first()
    assert eintrag is not None
    assert eintrag.aenderungen["ist_idee"] == {"alt": True, "neu": False}


@pytest.mark.django_db
def test_die_frist_ist_freiwillig(client, bearbeiter):
    client.force_login(bearbeiter)

    ohne = client.post("/api/aufgaben/", {"text": "Ohne Termin"}, content_type="application/json")
    mit = client.post(
        "/api/aufgaben/", {"text": "Mit Termin", "frist": "2026-10-12"}, content_type="application/json"
    )

    assert ohne.json()["frist"] is None
    assert mit.json()["frist"] == "2026-10-12"


# --- Meeting und Kontakte (seit 2026-12-02) ----------------------------------
#
# Eine Aufgabe darf von Hand an ein Meeting und an Kontakte gehängt werden.
# Geprüft wird, was diese Entscheidung tragen muss: dass beides schreibbar und
# lesbar ist, dass man danach filtern kann, dass es im Protokoll steht — und
# dass ein gelöschtes Meeting oder ein gelöschter Kontakt die Aufgabe weder
# mitnimmt noch am Löschen hindert.


@pytest.fixture
def termin(db):
    return Meeting.objects.create(titel="Erstgespräch Klinik", datum=date(2026, 11, 20))


@pytest.fixture
def haus(db):
    return Organisation.objects.create(name="Klinikum Nord")


@pytest.fixture
def berta(haus):
    return Kontakt.objects.create(name="Berta Huber", organisation=haus)


@pytest.fixture
def anton(db):
    return Kontakt.objects.create(name="Anton Lose")


@pytest.mark.django_db
def test_anlegen_mit_meeting_und_kontakten(client, bearbeiter, termin, berta, anton):
    client.force_login(bearbeiter)
    antwort = client.post(
        "/api/aufgaben/",
        {"text": "Angebot nachfassen", "meeting": termin.pk, "kontakte": [berta.pk, anton.pk]},
        content_type="application/json",
    )
    assert antwort.status_code == 201
    daten = antwort.json()
    assert daten["meeting"] == termin.pk
    assert sorted(daten["kontakte"]) == sorted([berta.pk, anton.pk])
    assert daten["meeting_zeile"] == {
        "id": termin.pk, "titel": "Erstgespräch Klinik", "datum": "2026-11-20",
    }
    # Nach Name sortiert; ohne Haus steht dort eine leere Zeichenkette, nicht null.
    assert daten["kontakte_zeilen"] == [
        {"id": anton.pk, "name": "Anton Lose", "organisation": ""},
        {"id": berta.pk, "name": "Berta Huber", "organisation": "Klinikum Nord"},
    ]


@pytest.mark.django_db
def test_ohne_angabe_haengt_nichts_dran(client, bearbeiter):
    client.force_login(bearbeiter)
    daten = client.post(
        "/api/aufgaben/", {"text": "Kaffee bestellen"}, content_type="application/json"
    ).json()
    assert daten["meeting"] is None
    assert daten["meeting_zeile"] is None
    assert daten["kontakte"] == []
    assert daten["kontakte_zeilen"] == []


@pytest.mark.django_db
def test_aendern_von_meeting_und_kontakten(client, bearbeiter, termin, berta, anton):
    aufgabe = Aufgabe.objects.create(text="Unterlagen schicken")
    client.force_login(bearbeiter)

    antwort = client.patch(
        f"/api/aufgaben/{aufgabe.pk}/",
        {"meeting": termin.pk, "kontakte": [berta.pk]},
        content_type="application/json",
    )
    assert antwort.status_code == 200
    assert antwort.json()["meeting_zeile"]["id"] == termin.pk
    assert [k["id"] for k in antwort.json()["kontakte_zeilen"]] == [berta.pk]

    antwort = client.patch(
        f"/api/aufgaben/{aufgabe.pk}/",
        {"meeting": None, "kontakte": []},
        content_type="application/json",
    )
    assert antwort.status_code == 200
    aufgabe.refresh_from_db()
    assert aufgabe.meeting is None
    assert not aufgabe.kontakte.exists()


@pytest.mark.django_db
def test_filter_nach_meeting_und_kontakt(client, bearbeiter, termin, berta, anton):
    am_termin = Aufgabe.objects.create(text="Am Termin", meeting=termin)
    am_termin.kontakte.add(berta)
    erledigt = Aufgabe.objects.create(text="Erledigt am Termin", meeting=termin, erledigt=True)
    erledigt.kontakte.add(berta, anton)
    Aufgabe.objects.create(text="Lose")

    client.force_login(bearbeiter)

    def texte(adresse):
        return sorted(a["text"] for a in client.get(adresse).json())

    assert texte(f"/api/aufgaben/?meeting={termin.pk}") == ["Am Termin", "Erledigt am Termin"]
    assert texte(f"/api/aufgaben/?kontakt={berta.pk}") == ["Am Termin", "Erledigt am Termin"]
    assert texte(f"/api/aufgaben/?kontakt={anton.pk}") == ["Erledigt am Termin"]
    assert texte(f"/api/aufgaben/?meeting={termin.pk}&erledigt=nein") == ["Am Termin"]
    assert texte(f"/api/aufgaben/?kontakt={berta.pk}&erledigt=ja") == ["Erledigt am Termin"]


@pytest.mark.django_db
def test_kontakte_und_meeting_stehen_im_protokoll(client, bearbeiter, termin, berta, anton):
    """
    Die Kontakte sind eine Menge und laufen nicht über die Signale — der
    Eintrag kommt aus dem Serializer, und zwar mit Namen, damit man ihn ohne
    Nachschlagen lesen kann. Das Meeting ist eine Spalte und läuft von selbst mit.
    """
    aufgabe = Aufgabe.objects.create(text="Angebot prüfen")
    aufgabe.kontakte.add(berta)

    client.force_login(bearbeiter)
    client.patch(
        f"/api/aufgaben/{aufgabe.pk}/",
        {"meeting": termin.pk, "kontakte": [berta.pk, anton.pk]},
        content_type="application/json",
    )

    eintraege = Protokolleintrag.objects.filter(
        modell="socos.Aufgabe", objekt_id=str(aufgabe.pk), aktion="geaendert"
    )
    kontakte = next(e for e in eintraege if "kontakte" in e.aenderungen)
    assert kontakte.nutzer == bearbeiter
    assert kontakte.aenderungen["kontakte"] == {
        "alt": ["Berta Huber"],
        "neu": ["Anton Lose", "Berta Huber"],
    }
    meeting = next(e for e in eintraege if "meeting" in e.aenderungen)
    assert meeting.aenderungen["meeting"] == {"alt": None, "neu": termin.pk}


@pytest.mark.django_db
def test_unveraenderte_kontakte_schreiben_keinen_eintrag(client, bearbeiter, berta):
    aufgabe = Aufgabe.objects.create(text="Nur die Priorität")
    aufgabe.kontakte.add(berta)

    client.force_login(bearbeiter)
    client.patch(
        f"/api/aufgaben/{aufgabe.pk}/",
        {"prioritaet": "hoch", "kontakte": [berta.pk]},
        content_type="application/json",
    )

    eintraege = Protokolleintrag.objects.filter(
        modell="socos.Aufgabe", objekt_id=str(aufgabe.pk), aktion="geaendert"
    )
    assert not any("kontakte" in e.aenderungen for e in eintraege)


@pytest.mark.django_db
def test_geloeschtes_meeting_laesst_die_aufgabe_leben(client, admin_nutzer, termin):
    """
    Ein Zettel an einem Meeting darf das Meeting nicht festhalten (keine 409),
    und das Meeting darf den Zettel nicht mitnehmen: Er ist ja noch zu tun.
    """
    aufgabe = Aufgabe.objects.create(text="Nachfassen", meeting=termin)

    client.force_login(admin_nutzer)
    assert client.delete(f"/api/meetings/{termin.pk}/").status_code == 204

    assert Aufgabe.objects.filter(pk=aufgabe.pk).exists()
    daten = client.get(f"/api/aufgaben/{aufgabe.pk}/").json()
    assert daten["meeting"] is None
    assert daten["meeting_zeile"] is None
    assert client.get(f"/api/aufgaben/?meeting={termin.pk}").status_code == 200

    # Wiederhergestellt ist der Verweis wieder da — er wurde nie gelöscht.
    Meeting.alle_objekte.get(pk=termin.pk).wiederherstellen()
    assert client.get(f"/api/aufgaben/{aufgabe.pk}/").json()["meeting"] == termin.pk


@pytest.mark.django_db
def test_geloeschter_kontakt_laesst_die_aufgabe_leben(client, admin_nutzer, berta, anton):
    aufgabe = Aufgabe.objects.create(text="Einladung schicken")
    aufgabe.kontakte.add(berta, anton)

    client.force_login(admin_nutzer)
    assert client.delete(f"/api/kontakte/{berta.pk}/").status_code == 204

    assert Aufgabe.objects.filter(pk=aufgabe.pk).exists()
    daten = client.get(f"/api/aufgaben/{aufgabe.pk}/").json()
    assert daten["kontakte"] == [anton.pk]
    assert [k["id"] for k in daten["kontakte_zeilen"]] == [anton.pk]


@pytest.mark.django_db
def test_zurueckschicken_nach_geloeschtem_meeting_geht_durch(client, admin_nutzer, termin, berta):
    """
    Wer die Aufgabe so zurückschickt, wie er sie bekommen hat, darf nicht an
    einem Meeting scheitern, das inzwischen gelöscht ist und das er gar nicht
    mehr sieht.
    """
    aufgabe = Aufgabe.objects.create(text="Rückruf", meeting=termin)
    aufgabe.kontakte.add(berta)
    termin.delete()
    berta.delete()

    client.force_login(admin_nutzer)
    daten = client.get(f"/api/aufgaben/{aufgabe.pk}/").json()
    antwort = client.put(f"/api/aufgaben/{aufgabe.pk}/", daten, content_type="application/json")
    assert antwort.status_code == 200


@pytest.mark.django_db
def test_geloeschte_ziele_werden_abgelehnt(client, bearbeiter, termin, berta):
    termin.delete()
    berta.delete()

    client.force_login(bearbeiter)
    mit_meeting = client.post(
        "/api/aufgaben/",
        {"text": "An Gelöschtes", "meeting": termin.pk},
        content_type="application/json",
    )
    assert mit_meeting.status_code == 400
    assert "meeting" in mit_meeting.json()

    mit_kontakt = client.post(
        "/api/aufgaben/",
        {"text": "An Gelöschte", "kontakte": [berta.pk]},
        content_type="application/json",
    )
    assert mit_kontakt.status_code == 400
    assert "kontakte" in mit_kontakt.json()
    assert not Aufgabe.objects.exists()


@pytest.mark.django_db
def test_die_liste_fragt_nicht_je_zeile_nach(client, bearbeiter, termin, berta, anton):
    """Meeting und Kontakte samt Haus kommen gebündelt, nicht einmal je Zettel."""
    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    def zettel(anzahl):
        for i in range(anzahl):
            aufgabe = Aufgabe.objects.create(text=f"Zettel {i}", meeting=termin)
            aufgabe.kontakte.add(berta, anton)

    client.force_login(bearbeiter)
    zettel(2)
    with CaptureQueriesContext(connection) as wenige:
        client.get("/api/aufgaben/")
    zettel(6)
    with CaptureQueriesContext(connection) as viele:
        assert len(client.get("/api/aufgaben/").json()) == 8
    assert len(viele) == len(wenige)
