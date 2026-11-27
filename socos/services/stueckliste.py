"""
Die Stückliste: was fehlt, der Abgleich mit dem CAD, „Geliefert".

Bedarf, Unterwegs und Fehlt werden gerechnet, nie gespeichert.
"""

from django.db import transaction
from django.utils import timezone

from socos.models import Bauteil, Bauteilart, Bauteilbestellung, Stueckliste

ARTEN = {a.value for a in Bauteilart}

# Was beim ersten Abgleich gleich verfolgt wird: Was man kauft, muss man
# bestellen. Druck- und Normteile, Kabel nicht — umschalten lässt es sich je Teil.
VERFOLGT_AB_START = {Bauteilart.KAUF, Bauteilart.PLATINE}


def lebende_bestellungen(bauteil):
    return [b for b in bauteil.bestellungen.all() if b.geloescht_am is None]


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
    return {
        "schluessel": schluessel[:200],
        "name": name[:200],
        "baugruppe": str(roh.get("baugruppe") or "").strip()[:100],
        "art": art,
        "menge": menge,
    }


@transaction.atomic
def abgleichen(daten: dict) -> dict:
    """
    Gleicht eine Stückliste mit dem ab, was aus dem CAD kommt.

    **Name, Baugruppe und Art nur beim Anlegen.** Danach gehören sie dem, der
    sie hier pflegt — ein Abgleich, der „Taster 22 mm" wieder in
    „Bedienknoepfe_22mm_V3" zurückbenennt, würde nach dem zweiten Mal nicht
    mehr eingespielt. Die Menge kommt jedes Mal aus dem CAD; sie ist das,
    was sich dort ändert.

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
            Bauteil.objects.create(stueckliste=liste, verfolgt=t["art"] in VERFOLGT_AB_START, **t)
            ergebnis["neu"] += 1
        elif bauteil.geloescht_am is not None:
            continue
        elif bauteil.menge != t["menge"] or not bauteil.im_cad:
            bauteil.menge, bauteil.im_cad = t["menge"], True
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
