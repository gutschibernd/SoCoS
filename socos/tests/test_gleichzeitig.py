"""
Zwei Änderungen am selben Objekt, die sich überschneiden.

`Feldtext` speichert beim Verlassen des Feldes. Wer von einem Feld ins nächste
springt, schickt zwei PATCH-Aufrufe kurz hintereinander, und gunicorn nimmt
sie in zwei Prozessen an. Geprüft wird, dass danach beide Werte stehen und das
Protokoll je Feld genau das festhält, was jemand getan hat.

Am Kontakt geprüft; die Sperre sitzt in `SocosViewSet` und gilt für alle.
"""

import threading

import pytest
from django.db import connections
from django.test import Client

from socos import api
from socos.models import Kontakt, Protokolleintrag

#: So lange hält der erste Aufruf nach dem Lesen still, damit der zweite in
#: die Lücke kann. Mit der Sperre wartet der zweite stattdessen — der Test
#: dauert dann genau so lange.
LUECKE = 0.5


@pytest.fixture
def verschraenkt(transactional_db, bearbeiter, monkeypatch):
    """
    Der erste Aufruf liest, der zweite liest und speichert, der erste speichert.

    Zwei Fäden mit je eigener Verbindung — in einem Faden teilten sich beide
    Aufrufe eine Transaktion, und eine Zeilensperre hielte dort niemanden auf.
    """
    kontakt = Kontakt.objects.create(name="Erika Beispiel", funktion="Einkauf")
    Protokolleintrag.objects.all().delete()

    erster_hat_gelesen = threading.Event()
    zweiter_ist_fertig = threading.Event()
    antworten = {}

    echt = api.SocosViewSet.get_object

    def get_object(self):
        objekt = echt(self)
        if threading.current_thread().name == "erster":
            erster_hat_gelesen.set()
            zweiter_ist_fertig.wait(LUECKE)
        return objekt

    monkeypatch.setattr(api.SocosViewSet, "get_object", get_object)

    def aendern(daten, vorher=None, nachher=None):
        try:
            if vorher:
                vorher.wait(5)
            client = Client()
            client.force_login(bearbeiter)
            antworten[threading.current_thread().name] = client.patch(
                f"/api/kontakte/{kontakt.pk}/", daten, content_type="application/json"
            ).status_code
        finally:
            if nachher:
                nachher.set()
            # Sonst hängt die Verbindung des Fadens noch an der Testdatenbank,
            # wenn pytest sie am Ende leeren will.
            connections.close_all()

    faeden = [
        threading.Thread(target=aendern, name="erster", args=({"telefon": "+49 000 2222"},)),
        threading.Thread(
            target=aendern, name="zweiter",
            args=({"funktion": "Geschäftsführung"}, erster_hat_gelesen, zweiter_ist_fertig),
        ),
    ]
    for faden in faeden:
        faden.start()
    for faden in faeden:
        faden.join(10)

    assert antworten == {"erster": 200, "zweiter": 200}
    kontakt.refresh_from_db()
    return kontakt


def test_zwei_felder_kurz_hintereinander_bleiben_beide_stehen(verschraenkt):
    assert (verschraenkt.telefon, verschraenkt.funktion) == ("+49 000 2222", "Geschäftsführung")


def test_das_protokoll_haelt_je_aufruf_nur_sein_feld_fest(verschraenkt):
    """
    Ohne die Sperre stand hier ein dritter Wechsel, den niemand gemacht hat:
    die Rolle zurück auf die alte.
    """
    eintraege = Protokolleintrag.objects.filter(
        modell="socos.Kontakt", objekt_id=str(verschraenkt.pk), aktion=Protokolleintrag.Aktion.GEAENDERT
    )
    assert sorted((e.aenderungen for e in eintraege), key=str) == sorted(
        [
            {"telefon": {"alt": "", "neu": "+49 000 2222"}},
            {"funktion": {"alt": "Einkauf", "neu": "Geschäftsführung"}},
        ],
        key=str,
    )


def test_eine_unsinnige_kennung_bleibt_eine_404(client, bearbeiter):
    """Die Sperre sucht vor `get_object` nach der Zeile — und darf daran nicht scheitern."""
    client.force_login(bearbeiter)
    for kennung in ("abc", "999999"):
        antwort = client.patch(f"/api/kontakte/{kennung}/", {"name": "x"}, content_type="application/json")
        assert antwort.status_code == 404, kennung
