"""
Was eine Phase ausgegeben hat und wie viel davon die Förderung trägt.

Nichts davon wird gespeichert. Ob eine Rechnung anrechenbar ist, folgt aus
ihrem Betrag; ein gespeichertes Häkchen bliebe stehen, wenn jemand den Betrag
korrigiert.
"""

from decimal import Decimal

# Ab hier zählt eine Rechnung beim KWF — darunter nicht (Bernd, 2026-11-27:
# „alle rechnungen über 200€ … anrechenbar, alle anderen nicht"). **Über**,
# also 200,00 € genau zählt nicht. Die eine Stelle, an der die Zahl steht;
# die Oberfläche bekommt sie mit der Antwort.
ANRECHENBAR_UEBER = Decimal("200")

_NULL = Decimal("0")


def anrechenbar(betrag: Decimal) -> bool:
    return betrag > ANRECHENBAR_UEBER


def kosten(phase) -> dict:
    """
    Die Rechnungen einer Phase mit den Summen für die zwei Balken:
    ausgegeben gegen den Rahmen, und was davon anrechenbar ist und in den
    Rahmen fällt.

    `im_rahmen` deckelt das Anrechenbare beim Rahmen: Was darüber liegt, ist
    zwar anrechenbar, bringt aber keinen Euro mehr.
    """
    posten = [
        {"id": k.id, "text": k.text, "betrag": k.betrag, "anrechenbar": anrechenbar(k.betrag), "erstellt_am": k.erstellt_am}
        for k in phase.kosten.filter(geloescht_am__isnull=True)
    ]
    ausgegeben = sum((p["betrag"] for p in posten), _NULL)
    angerechnet = sum((p["betrag"] for p in posten if p["anrechenbar"]), _NULL)
    rahmen = phase.kostenrahmen
    return {
        "rahmen": rahmen,
        "anrechenbar_ueber": ANRECHENBAR_UEBER,
        "posten": posten,
        "ausgegeben": ausgegeben,
        "anrechenbar": angerechnet,
        "im_rahmen": min(angerechnet, rahmen) if rahmen is not None else None,
    }
