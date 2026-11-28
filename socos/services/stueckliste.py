"""
Die Stückliste: was fehlt, was ein Gerät kostet, der Abgleich mit dem CAD,
„Geliefert", das gewählte Produkt.

Bedarf, Unterwegs, Fehlt und die Gerätekosten werden gerechnet, nie
gespeichert.
"""

from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from socos.models import Bauteil, Bauteilart, Bauteilbestellung, Bauteilprodukt, Stueckliste

ARTEN = {a.value for a in Bauteilart}

# Was beim ersten Abgleich gleich verfolgt wird: Was man kauft, muss man
# bestellen. Druck- und Normteile, Kabel nicht — umschalten lässt es sich je Teil.
VERFOLGT_AB_START = {Bauteilart.KAUF, Bauteilart.PLATINE}


def lebende_bestellungen(bauteil):
    return [b for b in bauteil.bestellungen.all() if b.geloescht_am is None]


def lebende_produkte(bauteil):
    return [p for p in bauteil.produkte.all() if p.geloescht_am is None]


def gewaehltes(bauteil):
    return next((p for p in lebende_produkte(bauteil) if p.gewaehlt), None)


def preis_fuer(produkt, stueck: int) -> Decimal | None:
    """
    Der Stückpreis bei dieser Abnahmemenge: die höchste Staffel, deren „ab"
    erreicht ist, sonst der Grundpreis. Muster 1–5 Stück zu 105,35 €, ab 100
    zu 57 € — welcher gilt, sagt der Bedarf, nicht wer zuletzt geklickt hat.
    """
    erreicht = [s for s in produkt.staffeln if s["ab"] <= stueck]
    if erreicht:
        return Decimal(max(erreicht, key=lambda s: s["ab"])["preis"])
    return produkt.preis


def preis_je_geraet(bauteil, geraete: int = 1) -> Decimal | None:
    """
    Menge je Gerät × Stückpreis des gewählten Produkts beim Bedarf aller
    Geräte (`preis_fuer`); ohne Preis None.
    """
    produkt = gewaehltes(bauteil)
    if produkt is None:
        return None
    preis = preis_fuer(produkt, bauteil.menge * geraete)
    return None if preis is None else preis * bauteil.menge


def zaehlt(bauteil) -> bool:
    """Was ins Gerät gehört: nicht entfernt und nicht aus dem CAD verschwunden."""
    return bauteil.geloescht_am is None and (bauteil.im_cad or not bauteil.schluessel)


def geraetekosten(bauteile, geraete: int) -> dict:
    """
    Was ein Gerät kostet: die Summe der gewählten Produkte, je Teil zum
    Staffelpreis, den der Bedarf aller Geräte erreicht.

    **Ein Teil ohne Preis zählt als null und wird gezählt** (`ohne_preis`) —
    eine Summe, die still kleiner ist, als sie sein müsste, sähe fertig aus.
    `posten` ist für den Balken, teuerstes zuerst.
    """
    posten, ohne = [], 0
    for teil in bauteile:
        if not zaehlt(teil):
            continue
        betrag = preis_je_geraet(teil, geraete)
        if betrag is None:
            ohne += 1
        elif betrag > 0:
            posten.append({"bauteil": teil.id, "name": teil.name, "betrag": betrag})
    je_geraet = sum((p["betrag"] for p in posten), Decimal("0"))
    return {
        "je_geraet": je_geraet,
        "geraete": geraete,
        "gesamt": je_geraet * geraete,
        "ohne_preis": ohne,
        "posten": sorted(posten, key=lambda p: (-p["betrag"], p["name"])),
    }


@transaction.atomic
def waehlen(produkt: Bauteilprodukt) -> Bauteilprodukt:
    """
    Dieses Produkt nehmen — das bisher gewählte gibt seinen Platz ab, im selben
    Schritt. Einzeln gespeichert statt `update()`: Das Änderungsprotokoll
    hängt an `save`, und „wer hat die Pumpe umgestellt" soll drinstehen.
    """
    for anderes in Bauteilprodukt.objects.select_for_update().filter(
        bauteil_id=produkt.bauteil_id, gewaehlt=True
    ).exclude(pk=produkt.pk):
        anderes.gewaehlt = False
        anderes.save()
    if not produkt.gewaehlt:
        produkt.gewaehlt = True
        produkt.save()
    return produkt


@transaction.atomic
def produkt_entfernen(produkt: Bauteilprodukt) -> None:
    """
    Weich entfernen. War es das gewählte, rückt das älteste übrige nach —
    sonst fiele das Teil ohne Nachricht aus den Gerätekosten.
    """
    war_gewaehlt = produkt.gewaehlt
    produkt.gewaehlt = False
    produkt.save()
    produkt.delete()
    if war_gewaehlt:
        naechstes = Bauteilprodukt.objects.filter(bauteil_id=produkt.bauteil_id).order_by("id").first()
        if naechstes:
            waehlen(naechstes)


def zahlen(bauteil, geraete: int) -> dict:
    """
    Bedarf, Unterwegs, Fehlt. Nur für verfolgte Teile — bei den anderen zählt
    niemand das Lager, und ein „fehlt 40" bei den Schrauben wäre falsch.
    """
    bedarf = bauteil.menge * geraete
    if not bauteil.verfolgt:
        return {"bedarf": bedarf, "unterwegs": None, "fehlt": None}
    unterwegs = sum(b.menge for b in lebende_bestellungen(bauteil) if b.geliefert_am is None)
    return {"bedarf": bedarf, "unterwegs": unterwegs, "fehlt": max(0, bedarf - bauteil.lager - unterwegs)}


class UngueltigerAbgleich(ValueError):
    pass


def _teil(roh, stelle):
    if not isinstance(roh, dict):
        raise UngueltigerAbgleich(f"Teil {stelle}: kein Eintrag.")
    schluessel = str(roh.get("schluessel") or "").strip()
    name = str(roh.get("name") or "").strip()
    art = roh.get("art")
    menge = roh.get("menge")
    if not schluessel or not name:
        raise UngueltigerAbgleich(f"Teil {stelle}: Schlüssel und Name fehlen.")
    if art not in ARTEN:
        raise UngueltigerAbgleich(f"„{name}“: Art „{art}“ gibt es nicht.")
    if not isinstance(menge, int) or menge < 1:
        raise UngueltigerAbgleich(f"„{name}“: Menge muss eine ganze Zahl ab 1 sein.")
    verfolgt = roh.get("verfolgt", art in VERFOLGT_AB_START)
    if not isinstance(verfolgt, bool):
        raise UngueltigerAbgleich(f"„{name}“: „verfolgt“ ist ja oder nein.")
    return {
        "schluessel": schluessel[:200],
        "name": name[:200],
        "baugruppe": str(roh.get("baugruppe") or "").strip()[:100],
        "art": art,
        "menge": menge,
        "verfolgt": verfolgt,
        "bestandteile": _bestandteile(roh.get("bestandteile", []), name),
    }


def _bestandteile(roh, name):
    if not isinstance(roh, list):
        raise UngueltigerAbgleich(f"„{name}“: Bestandteile sind eine Liste.")
    liste = []
    for b in roh:
        if not isinstance(b, dict) or not str(b.get("name") or "").strip():
            raise UngueltigerAbgleich(f"„{name}“: ein Bestandteil ohne Namen.")
        menge = b.get("menge", 1)
        if not isinstance(menge, int) or menge < 1:
            raise UngueltigerAbgleich(f"„{name}“: Menge von „{b['name']}“ muss eine ganze Zahl ab 1 sein.")
        liste.append({
            "name": str(b["name"]).strip()[:200],
            "baugruppe": str(b.get("baugruppe") or "").strip()[:100],
            "menge": menge,
        })
    return liste


@transaction.atomic
def abgleichen(daten: dict) -> dict:
    """
    Gleicht eine Stückliste mit dem ab, was aus dem CAD kommt.

    **Name, Baugruppe, Art und „verfolgt" nur beim Anlegen.** Danach gehören
    sie dem, der sie hier pflegt — ein Abgleich, der „Taster 22 mm" wieder in
    „Bedienknoepfe_22mm_V3" zurückbenennt, würde nach dem zweiten Mal nicht
    mehr eingespielt. Menge und Bestandteile einer Sammelzeile kommen jedes
    Mal aus dem CAD; sie sind das, was sich dort ändert.

    Ein Teil, das nicht mehr im CAD steht, bleibt mit `im_cad=False` — mit
    seinen Bestellungen. Ein hier entferntes Teil kommt nicht zurück.
    """
    name = str(daten.get("name") or "").strip()
    if not name:
        raise UngueltigerAbgleich("Der Name der Stückliste fehlt.")
    roh = daten.get("teile")
    if not isinstance(roh, list) or not roh:
        raise UngueltigerAbgleich("Es kamen keine Teile an.")
    teile = [_teil(t, i + 1) for i, t in enumerate(roh)]
    doppelt = {t["schluessel"] for t in teile if sum(1 for u in teile if u["schluessel"] == t["schluessel"]) > 1}
    if doppelt:
        raise UngueltigerAbgleich(f"Doppelt: {', '.join(sorted(doppelt))}.")

    liste = Stueckliste.objects.filter(name=name).first() or Stueckliste.objects.create(name=name)
    liste.quelle = str(daten.get("quelle") or "")[:200]
    liste.abgeglichen_am = timezone.now()
    liste.save()

    vorhanden = {b.schluessel: b for b in Bauteil.alle_objekte.filter(stueckliste=liste).exclude(schluessel="")}
    ergebnis = {"stueckliste": liste.id, "neu": 0, "geaendert": 0, "entfallen": 0, "gleich": 0}
    for t in teile:
        bauteil = vorhanden.pop(t["schluessel"], None)
        if bauteil is None:
            Bauteil.objects.create(stueckliste=liste, **t)
            ergebnis["neu"] += 1
        elif bauteil.geloescht_am is not None:
            continue
        elif bauteil.menge != t["menge"] or bauteil.bestandteile != t["bestandteile"] or not bauteil.im_cad:
            bauteil.menge, bauteil.bestandteile, bauteil.im_cad = t["menge"], t["bestandteile"], True
            bauteil.save()
            ergebnis["geaendert"] += 1
        else:
            ergebnis["gleich"] += 1
    for bauteil in vorhanden.values():
        if bauteil.geloescht_am is None and bauteil.im_cad:
            bauteil.im_cad = False
            bauteil.save()
            ergebnis["entfallen"] += 1
    return ergebnis


@transaction.atomic
def geliefert(bestellung: Bauteilbestellung, tag) -> Bauteilbestellung:
    """
    Die Lieferung ist da: Datum an die Bestellung, die Menge aufs Lager.
    In einem Schritt, damit das eine nicht ohne das andere steht.
    """
    bestellung = Bauteilbestellung.objects.select_for_update().get(pk=bestellung.pk)
    if bestellung.geliefert_am is not None:
        return bestellung
    bauteil = Bauteil.objects.select_for_update().get(pk=bestellung.bauteil_id)
    bestellung.geliefert_am = tag
    bestellung.save()
    bauteil.lager += bestellung.menge
    bauteil.save()
    return bestellung
