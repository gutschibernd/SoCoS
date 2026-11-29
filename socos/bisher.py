"""
Was Sopharmis bisher bekommen hat — die Seite hinter dem Kästchen mit dem
Diamanten unten rechts auf der Förderungsseite (`foerderungen/bisher`), erst
nach dem PIN. Ein zweiter Reiter daneben führt die Rückerstattung der
Gesellschafterdarlehen (unten, seit 2026-11-29).

**Diese Zahlen stehen absichtlich nirgends sonst.** Sie gehen in keine
Auswertung, keine Runway-Rechnung, keine Förderplanung, kein PDF, keine Doku
und keine Änderungsliste, und die Protokollseite blendet sie aus (Bernd,
2026-11-08: „nur aus persönlichem Interesse … sollen nirgends anders
aufscheinen"). Wer sie irgendwo anders braucht, fragt vorher.

**In der Sicherung und im Export stehen sie** (Bernd, 2026-11-09) — darum
sind sie ein Modell (`Eingang`). **Im Repository nicht**: Sie kommen aus
`daten/bisher.json` über `bisher_einspielen`, hinübergebracht von
`skripte/bisher_uebertragen.command`.

Der PIN wird **am Server** geprüft, und die Beträge kommen erst danach über
die Leitung. Stünden sie im Bundle, läse sie jeder Angemeldete aus dem
Quelltext. Der PIN selbst steht hier im Code: Er ist ein Sichtschutz, kein
Geheimnis — vier Ziffern probiert ein Angemeldeter mit einem Skript in
Minuten durch. Was schützt, ist die Anmeldung.
"""

import hmac
from decimal import Decimal

PIN = "1710"


def pin_stimmt(eingabe):
    """Zeitkonstant verglichen — ein `==` verriete über die Laufzeit, wie viele Stellen schon stimmen."""
    return hmac.compare_digest(str(eingabe or "").strip().encode(), PIN.encode())


def aufstellung():
    from socos.models import Eingang

    posten = [{"von": e.von, "wofuer": e.wofuer, "betrag": e.betrag} for e in Eingang.objects.all()]
    return {"posten": posten, "summe": sum((p["betrag"] for p in posten), Decimal("0"))}


# --- Rückerstattung Gesellschafterdarlehen (der zweite Reiter) ---------------
#
# Was Bernd und Florian für Sopharmis ausgelegt haben, und was davon schon
# zurücküberwiesen ist. Gleiche Regeln wie oben: nur hinter dem PIN, nirgends
# sonst, aber in der Sicherung. Anders als die Eingänge wird hier in der
# Anwendung geschrieben — darum prüft jeder Schreibaufruf den PIN erneut.

# Was die Protokollseite und „Zuletzt passiert" auslassen. Eine Liste, damit
# ein neues Modell hinter dem Diamanten an beiden Stellen zugleich fehlt.
VERBORGENE_MODELLE = ("socos.Eingang", "socos.Darlehensposten", "socos.Darlehensrueckzahlung")


def _posten_daten(p):
    return {"id": p.id, "datum": p.datum, "text": p.text, "betrag": p.betrag}


def darlehen():
    """
    Je Gesellschafter: die offenen Posten, der Übertrag aus früheren
    Rücküberweisungen, das Guthaben und das Archiv (neueste zuerst).

    Gerechnet wird der Reihe nach über die Rücküberweisungen: Jede schließt die
    bis dahin offenen Posten ab; was danach übrig blieb, trägt die nächste mit.
    Sortiert nach `id`, nicht nach Datum — es zählt, in welcher Reihenfolge
    abgeschlossen wurde.
    """
    from socos.models import Darlehensposten, Darlehensrueckzahlung, Gesellschafter

    posten = list(Darlehensposten.objects.all())
    rueckzahlungen = list(Darlehensrueckzahlung.objects.order_by("id"))
    ergebnis = []
    for wert, name in Gesellschafter.choices:
        rest = Decimal("0")
        archiv = []
        for rz in (r for r in rueckzahlungen if r.gesellschafter == wert):
            dazu = [p for p in posten if p.rueckzahlung_id == rz.id]
            vorher = rest + sum((p.betrag for p in dazu), Decimal("0"))
            rest = vorher - rz.betrag
            archiv.append(
                {"id": rz.id, "datum": rz.datum, "betrag": rz.betrag, "vorher": vorher, "rest": rest,
                 "posten": [_posten_daten(p) for p in dazu]}
            )
        offen = [p for p in posten if p.gesellschafter == wert and p.rueckzahlung_id is None]
        ergebnis.append(
            {
                "schluessel": wert,
                "name": name,
                "offen": [_posten_daten(p) for p in offen],
                "uebertrag": rest,
                "guthaben": rest + sum((p.betrag for p in offen), Decimal("0")),
                "archiv": archiv[::-1],
            }
        )
    return ergebnis


def darlehen_aendern(daten):
    """
    Ein Schreibaufruf aus dem zweiten Reiter. `aktion` sagt, welcher:
    anlegen, aendern, entfernen (nur offene Posten), zurueckzahlen,
    zuruecknehmen (nur die jüngste Rücküberweisung eines Gesellschafters).

    Ein Weg mit `aktion` statt fünf Adressen: Jeder braucht den PIN, und jeder
    gibt den ganzen neuen Stand zurück — die Seite zeichnet ihn einfach neu.
    """
    from django.db import transaction
    from rest_framework import serializers
    from rest_framework.exceptions import ValidationError

    from socos.models import Darlehensposten, Darlehensrueckzahlung, Gesellschafter

    class Posten(serializers.Serializer):
        gesellschafter = serializers.ChoiceField(Gesellschafter.choices)
        datum = serializers.DateField(required=False)
        text = serializers.CharField(max_length=200)
        betrag = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))

    def gueltig(serializer):
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def offener_posten():
        try:
            return Darlehensposten.objects.get(pk=daten.get("id"), rueckzahlung__isnull=True)
        except (Darlehensposten.DoesNotExist, ValueError, TypeError):
            raise ValidationError({"id": "Diesen offenen Posten gibt es nicht (mehr)."})

    aktion = daten.get("aktion")
    with transaction.atomic():
        if aktion == "anlegen":
            Darlehensposten.objects.create(**gueltig(Posten(data=daten)))
        elif aktion == "aendern":
            p = offener_posten()
            for feld, wert in gueltig(Posten(data=daten, partial=True)).items():
                if feld != "gesellschafter":
                    setattr(p, feld, wert)
            p.save()
        elif aktion == "entfernen":
            offener_posten().delete()
        elif aktion == "zurueckzahlen":
            werte = gueltig(Posten(data=daten, partial=True))
            wer, betrag = werte.get("gesellschafter"), werte.get("betrag")
            if not wer or betrag is None:
                raise ValidationError({"betrag": "Wem und wie viel zurücküberwiesen wurde, fehlt."})
            guthaben = next(g["guthaben"] for g in darlehen() if g["schluessel"] == wer)
            if betrag > guthaben:
                # Mehr zurück, als offen ist, wäre ein negatives Guthaben —
                # fast immer ein Tippfehler, und keiner, den man später sieht.
                raise ValidationError({"betrag": f"Das ist mehr als das Guthaben ({guthaben} €)."})
            rz = Darlehensrueckzahlung.objects.create(gesellschafter=wer, betrag=betrag)
            for p in Darlehensposten.objects.filter(gesellschafter=wer, rueckzahlung__isnull=True):
                # Einzeln gespeichert, nicht `update()`: Nur so steht im
                # Protokoll je Posten, wann er abgeschlossen wurde.
                p.rueckzahlung = rz
                p.save()
        elif aktion == "zuruecknehmen":
            rz = Darlehensrueckzahlung.objects.filter(pk=daten.get("id") or 0).first()
            juengste = rz and Darlehensrueckzahlung.objects.filter(gesellschafter=rz.gesellschafter).order_by("-id").first()
            if not rz or rz != juengste:
                raise ValidationError({"id": "Zurücknehmen geht nur bei der jüngsten Rücküberweisung."})
            for p in Darlehensposten.objects.filter(rueckzahlung=rz):
                p.rueckzahlung = None
                p.save()
            rz.delete()
        else:
            raise ValidationError({"aktion": "Diese Aktion gibt es nicht."})
    return darlehen()
