"""
Die Schnittstelle unter /api/.

Zeiträume sind **ausdrückliche Parameter** (`?von=&bis=`). Ohne Angabe kommt
alles — es gibt keinen stillen Filter auf „aktueller Monat".
"""

import logging
import tempfile
from datetime import date, timedelta
from pathlib import Path

from django.contrib.auth import logout
from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Count, Max, Q
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.utils.http import content_disposition_header
from rest_framework import viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from socos import aenderungen, assistent, berechtigung, bisher, kalender, serializer as ser, sicherung
from socos.models import (
    Lageschritt,
    Lagethema,
    Lageverbindung,
    Anhangart,
    Arbeitspaket,
    Aufgabe,
    Bestellartikel,
    Bestellposition,
    Lieferant,
    Lieferantenanhang,
    Designentscheidung,
    Eingang,
    Event,
    Eventanhang,
    Eventziel,
    Fixkosten,
    Kontakt,
    Kontostand,
    Meeting,
    Meetinganhang,
    Meetingabschnitt,
    Monatskosten,
    Nutzer,
    Organisation,
    Pensum,
    Nebenaufgabe,
    Praktikumsthema,
    Foerderantrag,
    Foerdergeber,
    Foerderfrage,
    Foerderpaket,
    Foerderposten,
    Foerderabschnitt,
    Foerderkapazitaet,
    Foerderprogramm,
    Foerderstunden,
    Projekt,
    Projektphase,
    Protokolleintrag,
    Rueckmeldung,
    Runwayplan,
    Unteraufgabe,
    Verlaufseintrag,
    Zeitbuchung,
    Zulieferer,
    Zuliefereranhang,
    Zuliefererbestellung,
    auffangpaket,
)
from socos.services import aktivitaet, auswertung, finanzen, foerderung, planung as planungsdienst
from socos.services import runway as runwaydienst
from socos.services import uebersicht
from socos.services import bestellung as bestelldienst
from socos.services import zeit as zeitdienst

logger = logging.getLogger(__name__)


def _datum(request, name):
    """Ein Datumsparameter. Ein unlesbarer Wert wird gemeldet, nicht verworfen."""
    roh = request.query_params.get(name)
    if not roh:
        return None
    try:
        return date.fromisoformat(roh)
    except ValueError:
        raise ValidationError({name: f"„{roh}“ ist kein Datum im Format JJJJ-MM-TT."})


class SocosViewSet(viewsets.ModelViewSet):
    """
    Gemeinsame Grundlage. Die Berechtigung kommt aus `socos/berechtigung.py`;
    `DELETE` löscht weich, weil `Basismodell.delete()` das tut.
    """

    permission_classes = [berechtigung.SocosBerechtigung]

    def update(self, request, *args, **kwargs):
        """
        Sperrt die Zeile, bevor sie gelesen wird — auch für `PATCH`.

        DRF liest das Objekt, setzt die geschickten Felder und schreibt **alle**
        Spalten zurück. Zwei Aufrufe, die sich überschneiden (zwei Felder kurz
        hintereinander verlassen, zwei gunicorn-Prozesse), lesen beide den
        alten Stand, und der spätere nimmt die Änderung des früheren wieder
        mit. Mit der Sperre wartet der zweite, bis der erste fertig ist, und
        liest dann dessen Stand.

        **Warum nicht nur die geschickten Felder schreiben** (`update_fields`):
        Dann fiele weg, was ein `save()` am Modell aus anderen Feldern ableitet
        (das Kürzel der Organisation), die Prüfungen im Serializer rechneten
        weiter gegen den alten Stand, und das Protokoll müsste es eigens
        wissen. Die Sperre braucht nichts davon.

        Eine eigene Abfrage statt `select_for_update` in `get_queryset`: Manche
        Abfragen zählen mit (`annotate`), und mit GROUP BY lässt PostgreSQL
        keine Sperre zu.
        """
        modell = self.get_queryset().model
        with transaction.atomic():
            try:
                modell._base_manager.select_for_update().filter(
                    pk=self.kwargs[self.lookup_field]
                ).first()
            except (TypeError, ValueError):
                pass  # Keine gültige Kennung — die 404 kommt gleich aus `get_object`.
            return super().update(request, *args, **kwargs)


# --- Projektstruktur --------------------------------------------------------


def _mit_buchungssummen(kontext):
    """
    Die gebuchte Zeit je Projekt, je Paket und je Paket und Person — einmal
    für die ganze Antwort gerechnet, nicht einmal je Zeile. Die Serializer
    lesen sie aus dem Kontext; fehlt er, steht 0 da.
    """
    kontext["sekunden_je_projekt"] = auswertung.sekunden_je_projekt()
    kontext["sekunden_je_paket"] = auswertung.sekunden_je_paket()
    kontext["sekunden_je_paket_und_person"] = auswertung.sekunden_je_paket_und_person()
    return kontext


class ProjektViewSet(SocosViewSet):
    serializer_class = ser.ProjektSerializer
    queryset = Projekt.objects.all()

    def get_serializer_context(self):
        return _mit_buchungssummen(super().get_serializer_context())


class ProjektphaseViewSet(SocosViewSet):
    serializer_class = ser.ProjektphaseSerializer
    queryset = Projektphase.objects.select_related("projekt")

    def get_serializer_context(self):
        return _mit_buchungssummen(super().get_serializer_context())


class ArbeitspaketViewSet(SocosViewSet):
    serializer_class = ser.ArbeitspaketSerializer
    queryset = Arbeitspaket.objects.select_related("phase", "phase__projekt")

    def get_serializer_context(self):
        return _mit_buchungssummen(super().get_serializer_context())

    def get_queryset(self):
        menge = super().get_queryset()
        if projekt := self.request.query_params.get("projekt"):
            menge = menge.filter(phase__projekt_id=projekt)
        if status := self.request.query_params.get("status"):
            menge = menge.filter(status=status)
        return menge


class PensumViewSet(SocosViewSet):
    serializer_class = ser.PensumSerializer
    queryset = Pensum.objects.select_related("paket", "person")

    def get_serializer_context(self):
        return _mit_buchungssummen(super().get_serializer_context())

    def get_queryset(self):
        menge = super().get_queryset()
        if paket := self.request.query_params.get("paket"):
            menge = menge.filter(paket_id=paket)
        return menge


class UnteraufgabeViewSet(SocosViewSet):
    serializer_class = ser.UnteraufgabeSerializer
    queryset = Unteraufgabe.objects.select_related("paket")

    def get_queryset(self):
        menge = super().get_queryset()
        if paket := self.request.query_params.get("paket"):
            menge = menge.filter(paket_id=paket)
        return menge


# --- Zeit -------------------------------------------------------------------


class ZeitbuchungViewSet(SocosViewSet):
    serializer_class = ser.ZeitbuchungSerializer
    queryset = Zeitbuchung.objects.select_related(
        "person", "paket", "paket__phase", "paket__phase__projekt"
    )

    def _schneide_vergessene(self):
        """
        Vergessene Clock-outs werden hier abgeschnitten, nicht von einem
        nächtlichen Dienst. Ein Dienst wäre eine zweite Stelle, an der
        Buchungen verändert werden, und die sieht man beim Lesen des Codes
        nicht.

        Gerufen von jedem Einstieg, der Buchungen zeigt — auch von `laufend`
        und `entwuerfe`, die nicht über `get_queryset` gehen.
        """
        auswertung.entwuerfe_aus_vergessenen_clockouts()

    def get_queryset(self):
        self._schneide_vergessene()
        menge = super().get_queryset()
        von, bis = _datum(self.request, "von"), _datum(self.request, "bis")
        if von:
            menge = menge.filter(start__date__gte=von)
        if bis:
            menge = menge.filter(start__date__lte=bis)
        if person := self.request.query_params.get("person"):
            menge = menge.filter(person_id=person)
        if paket := self.request.query_params.get("paket"):
            menge = menge.filter(paket_id=paket)
        if projekt := self.request.query_params.get("projekt"):
            menge = menge.filter(paket__phase__projekt_id=projekt)
        return menge

    def perform_create(self, serializer):
        person = serializer.validated_data.get("person") or self.request.user
        self._pruefe_fremde(person)
        serializer.save(person=person)

    def perform_update(self, serializer):
        self._pruefe_fremde(serializer.instance.person)
        serializer.save()

    def _pruefe_fremde(self, person):
        if person != self.request.user and not berechtigung.darf_fremde_zeiten_aendern(
            self.request.user
        ):
            raise PermissionDenied("Fremde Zeiten darfst du nicht ändern.")

    @action(detail=False, methods=["get"])
    def laufend(self, request):
        """
        Die eigene laufende Buchung.

        Immer ein Objekt mit dem Schlüssel `laufend`, nie ein blankes `null`:
        Ein Body, der nur aus `null` besteht, wird von DRF als **leerer** Body
        gerendert, und der Aufrufer bekommt einen Parserfehler statt einer
        Antwort.
        """
        self._schneide_vergessene()
        buchung = auswertung.laufende_buchung(request.user)
        return Response({"laufend": self.get_serializer(buchung).data if buchung else None})

    def _paket(self, request):
        """
        Das Paket aus der Anfrage — oder None, wenn keines mitkam.

        Hier steht die Torwache für Start und Umbuchen: Beide wählen ein Paket
        als **Ziel**, und beide kamen bisher an jeder Prüfung vorbei, weil die
        Liste der buchbaren Stände nur im Frontend stand.
        """
        paket_id = request.data.get("paket")
        if not paket_id:
            return None
        paket = Arbeitspaket.objects.filter(pk=paket_id).first()
        if paket is None:
            raise ValidationError({"paket": "Dieses Arbeitspaket gibt es nicht."})
        if grund := paket.grund_gegen_buchung():
            raise ValidationError({"paket": grund})
        return paket

    @action(detail=False, methods=["post"])
    def clock_in(self, request):
        """
        Startet die Uhr — auf einem Paket, oder ohne.

        **Ohne `paket` läuft sie auf dem Auffangpaket** („Overhead"). Zeit soll
        sich aufzeichnen lassen, bevor man weiß, wohin sie gehört; umgebucht
        wird beim Clock-out oder später in der Zeitliste. Eine Buchung ohne
        Paket gibt es dabei nicht — siehe `auffangpaket()`.

        Läuft schon eine, wird sie beendet — mit der mitgeschickten Notiz. Das
        Nachfragen erledigt die Oberfläche, nicht der Server: Der Server darf
        nicht davon abhängen, dass jemand einen Dialog beantwortet.
        """
        paket = self._paket(request) or auffangpaket()

        with transaction.atomic():
            laufend = auswertung.laufende_buchung(request.user)
            if laufend:
                laufend.ende = timezone.now()
                laufend.notiz = request.data.get("notiz", laufend.notiz)
                laufend.save()
            neu = Zeitbuchung.objects.create(
                person=request.user, paket=paket, start=timezone.now()
            )
        return Response(self.get_serializer(neu).data, status=201)

    @action(detail=False, methods=["post"])
    def clock_out(self, request):
        """
        Beendet die laufende Buchung.

        Kommt ein `paket` mit, wird die Buchung dorthin umgebucht. Das ist der
        Gegenpart zum Start ohne Paket: Beim Aufhören weiß man, woran man
        gearbeitet hat — beim Anfangen oft noch nicht.
        """
        laufend = auswertung.laufende_buchung(request.user)
        if laufend is None:
            raise ValidationError({"detail": "Es läuft gerade keine Buchung."})
        if paket := self._paket(request):
            laufend.paket = paket
        laufend.ende = timezone.now()
        laufend.notiz = request.data.get("notiz", "")
        laufend.save()
        return Response(self.get_serializer(laufend).data)

    @action(detail=True, methods=["post"])
    def entwurf_bestaetigen(self, request, pk=None):
        """
        Bestätigt eine am Tagesende abgeschnittene Buchung — mit dem Ende, das
        die Person angibt. Erst danach zählt sie in Auswertungen mit.
        """
        buchung = self.get_object()
        self._pruefe_fremde(buchung.person)
        if not buchung.ist_entwurf:
            raise ValidationError({"detail": "Diese Buchung ist kein Entwurf."})

        if rohes_ende := request.data.get("ende"):
            feld = ser.ZeitbuchungSerializer().fields["ende"]
            buchung.ende = feld.to_internal_value(rohes_ende)
        if buchung.ende <= buchung.start:
            raise ValidationError({"ende": "Das Ende muss nach dem Start liegen."})

        buchung.notiz = request.data.get("notiz", buchung.notiz)
        buchung.ist_entwurf = False
        buchung.save()
        return Response(self.get_serializer(buchung).data)

    @action(detail=False, methods=["get"])
    def entwuerfe(self, request):
        self._schneide_vergessene()
        menge = auswertung.offene_entwuerfe(request.user)
        return Response(self.get_serializer(menge, many=True).data)


# --- Kontakte ---------------------------------------------------------------


class OrganisationViewSet(SocosViewSet):
    serializer_class = ser.OrganisationSerializer
    queryset = Organisation.objects.all()


class KontaktViewSet(SocosViewSet):
    serializer_class = ser.KontaktSerializer
    queryset = Kontakt.objects.select_related("organisation")

    def get_queryset(self):
        menge = super().get_queryset()
        if ball := self.request.query_params.get("ball"):
            menge = menge.filter(ball=ball)
        if suche := self.request.query_params.get("suche"):
            menge = menge.filter(name__icontains=suche)
        return menge


class VerlaufViewSet(SocosViewSet):
    serializer_class = ser.VerlaufseintragSerializer
    queryset = Verlaufseintrag.objects.select_related("kontakt", "organisation", "wer")

    def perform_create(self, serializer):
        # Wer den Eintrag geschrieben hat, bestimmt der Server. Ein Feld, das
        # der Aufrufer setzen darf, ist keine Auskunft mehr.
        serializer.save(wer=self.request.user)


# --- Events -----------------------------------------------------------------


class EventViewSet(SocosViewSet):
    serializer_class = ser.EventSerializer
    queryset = Event.objects.prefetch_related(
        "teilnehmer",
        "ziele__organisation",
        "ziele__kontakt__organisation",
        "verlauf__kontakt",
        "verlauf__organisation",
        "verlauf__wer",
        "anhaenge",
    )


class EventzielViewSet(SocosViewSet):
    """Die Hitlist. Eine Zeile zeigt auf eine Organisation **oder** eine Person."""

    serializer_class = ser.EventzielSerializer
    queryset = Eventziel.objects.select_related(
        "event", "organisation", "kontakt", "kontakt__organisation"
    )

    def get_queryset(self):
        menge = super().get_queryset()
        if event := self.request.query_params.get("event"):
            menge = menge.filter(event_id=event)
        return menge


# --- Meetings ---------------------------------------------------------------


class MeetingViewSet(SocosViewSet):
    """
    Besprechungen samt Protokoll.

    Kein Zeitfilter: Es gibt ein paar Dutzend Meetings im Jahr, und ein stiller
    Filter auf „dieser Monat" wäre genau die Art Fehler, bei der eine Liste
    vollständig aussieht und es nicht ist. Gesucht und geteilt wird in der
    Oberfläche.
    """

    serializer_class = ser.MeetingSerializer
    queryset = Meeting.objects.prefetch_related(
        "kontakte__organisation", "organisationen", "teilnehmer", "abschnitte", "anhaenge"
    )

    @action(detail=True, methods=["post"])
    def protokoll(self, request, pk=None):
        """
        Setzt das Protokoll — die geschickten Abschnitte **ersetzen** die
        vorhandenen.

        So kommt das aufbereitete Protokoll in einem Stück herein: Der Text aus
        dem LLM wird in der Oberfläche an seinen Überschriften zerlegt (siehe
        `frontend/src/basis/meetings.ts`) und hier als Liste abgeliefert.

        **Warum ersetzen und nicht anhängen:** Wer den Text ein zweites Mal
        durch das LLM schickt, weil beim ersten Versuch die Hälfte fehlte, will
        das Ergebnis — nicht beides untereinander. Dass dabei Änderungen von
        Hand verlorengehen, ist die Nachfrage in der Oberfläche wert; sie steht
        dort, weil nur sie weiß, ob schon etwas dasteht.

        Ein Abschnitt ohne Überschrift *und* ohne Text wird übergangen: Das ist
        eine Leerzeile aus der Zwischenablage, kein Abschnitt.

        **Eine leere Liste verwirft das Protokoll.** So macht die Oberfläche das
        Erstellen rückgängig — das Meeting steht danach wieder bei der
        Mitschrift. Kein eigener Endpunkt dafür: Es ist dasselbe Ersetzen, nur
        durch nichts. Und weich gelöscht wie alles andere, das Alte steht im
        Änderungsprotokoll.
        """
        meeting = self.get_object()
        roh = request.data.get("abschnitte")
        if not isinstance(roh, list):
            raise ValidationError({"abschnitte": "Erwartet wird eine Liste von Abschnitten."})
        if len(roh) > 200:
            raise ValidationError(
                {"abschnitte": "Über 200 Abschnitte — das ist kein Protokoll mehr."}
            )

        neue = []
        for stelle, eintrag in enumerate(roh):
            if not isinstance(eintrag, dict):
                raise ValidationError(
                    {"abschnitte": "Jeder Abschnitt ist ein Objekt aus Überschrift und Text."}
                )
            ueberschrift = str(eintrag.get("ueberschrift") or "").strip()[:200]
            text = str(eintrag.get("text") or "").strip()
            if not ueberschrift and not text:
                continue
            neue.append((ueberschrift, text, stelle))

        # In einem Zug: Ein Abbruch zwischen Leeren und Schreiben ließe das
        # Meeting ohne Protokoll zurück, und das Original steht dann nur noch
        # in der Zwischenablage von jemandem.
        with transaction.atomic():
            for alt in meeting.abschnitte.filter(geloescht_am__isnull=True):
                alt.delete()
            for ueberschrift, text, stelle in neue:
                Meetingabschnitt.objects.create(
                    meeting=meeting, ueberschrift=ueberschrift, text=text, reihenfolge=stelle
                )

        return Response(self.get_serializer(meeting).data)


class MeetingabschnittViewSet(SocosViewSet):
    """Einzelne Abschnitte — angelegt, geändert und verschoben wird hier."""

    serializer_class = ser.MeetingabschnittSerializer
    queryset = Meetingabschnitt.objects.select_related("meeting")

    def get_queryset(self):
        menge = super().get_queryset()
        if meeting := self.request.query_params.get("meeting"):
            menge = menge.filter(meeting_id=meeting)
        return menge

    @action(detail=True, methods=["post"])
    def verschieben(self, request, pk=None):
        """
        Einen Abschnitt um eine Stelle nach oben oder unten.

        **Warum das der Server macht und nicht die Oberfläche:** Getauscht
        werden müssten zwei `reihenfolge`-Werte — und die sind nicht
        zwangsläufig verschieden. Ein Abschnitt, der von Hand angefügt wurde,
        und einer aus einer Aufbereitung können dieselbe Zahl tragen; ein
        Tausch bewegte dann nichts, und niemand sähe warum. Hier wird die
        ganze Liste in ihrer sichtbaren Ordnung neu durchnummeriert, und der
        Tausch ist danach immer echt.
        """
        abschnitt = self.get_object()
        richtung = request.data.get("richtung")
        if richtung not in ("hoch", "runter"):
            raise ValidationError(
                {"richtung": "Erwartet wird „hoch“ oder „runter“."}
            )

        geschwister = list(
            abschnitt.meeting.abschnitte.filter(geloescht_am__isnull=True).order_by(
                "reihenfolge", "id"
            )
        )
        stelle = [g.pk for g in geschwister].index(abschnitt.pk)
        ziel = stelle - 1 if richtung == "hoch" else stelle + 1
        if 0 <= ziel < len(geschwister):
            geschwister[stelle], geschwister[ziel] = geschwister[ziel], geschwister[stelle]

        with transaction.atomic():
            for nummer, g in enumerate(geschwister):
                if g.reihenfolge != nummer:
                    g.reihenfolge = nummer
                    g.save(update_fields=["reihenfolge", "geaendert_am"])

        return Response(
            ser.MeetingabschnittSerializer(geschwister, many=True).data
        )


# 12 MB je Datei. Eine Mail mit großen Anhängen passt trotzdem: Beim
# Hochladen lassen sich ihre Anhänge weglassen, dann bleibt nur der Text.
#
# Caddy lässt knapp darüber nichts mehr durch (`request_body` im Caddyfile,
# 13 MB wegen der Hülle des Formulars). Die Grenze hier ist die, deren Meldung
# man zu sehen bekommt; die dort schützt davor, dass jemand den Server mit
# einer riesigen Anfrage beschäftigt. Wer sie ändert, ändert beide — und
# den Satz zur 413 in frontend/src/basis/api.ts und in der Doku.
ANHANG_HOECHSTENS = 12 * 1024 * 1024


class AnhangViewSet(SocosViewSet):
    """
    Dateien an einem Meeting oder Event: hochladen, herunterladen, entfernen.

    Beide gehen über diesen einen Weg, samt dem Lesen einer Mail. Zwei Kopien
    davon liefen beim ersten Nachbessern auseinander — und welche Mail an
    welchem Ort ihre Ausweiskopien behält, merkte niemand.

    Kein Ändern: Eine Datei ersetzt man, indem man die neue hochlädt und die
    alte entfernt. Ein PATCH auf „Name" wäre eine zweite Wahrheit neben dem,
    was in der Datei steht.

    Angenommen wird jede Datei, nicht nur PDF, Bild und Mail. Eine Liste
    erlaubter Endungen schützte vor nichts, was der Download nicht ohnehin
    abfängt.
    """

    # Das Modell, an dem die Datei hängt, und der Name des Feldes dorthin —
    # zugleich der Name im Formular und im Filter (`?meeting=3`).
    besitzer = None
    besitzerfeld = ""
    besitzer_fehlt = ""

    parser_classes = [MultiPartParser, FormParser, JSONParser]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        menge = super().get_queryset()
        if wert := self.request.query_params.get(self.besitzerfeld):
            menge = menge.filter(**{f"{self.besitzerfeld}_id": wert})
        return menge

    def besitzerangaben(self, request):
        """
        Woran die neue Datei hängt, als Felder für das Modell. Eine eigene
        Methode, damit der Zulieferer eine Bestellung dazunehmen kann, ohne
        dass der Rest des Hochladens ein zweites Mal dasteht.
        """
        try:
            besitzer = self.besitzer.objects.get(pk=request.data.get(self.besitzerfeld))
        except (self.besitzer.DoesNotExist, ValueError, TypeError):
            raise ValidationError({self.besitzerfeld: self.besitzer_fehlt})
        return {self.besitzerfeld: besitzer}

    def create(self, request, *args, **kwargs):
        from socos.services import mailtext

        angaben = self.besitzerangaben(request)

        datei = request.FILES.get("datei")
        if datei is None:
            raise ValidationError({"datei": "Es kam keine Datei an."})
        if datei.size > ANHANG_HOECHSTENS:
            raise ValidationError(
                {"datei": f"„{datei.name}“ ist größer als {ANHANG_HOECHSTENS // (1024 * 1024)} MB."}
            )

        # `anhaenge=ohne`: Die Oberfläche hat gefragt, und die Antwort war,
        # dass die Anhänge einer Mail nicht mit abgelegt werden.
        ohne = request.data.get("anhaenge") == "ohne"

        art, text, inhalt = Anhangart.DATEI, "", datei
        anfang = datei.read(4000)
        datei.seek(0)
        if mailtext.ist_mail(datei.name, anfang):
            try:
                roh = datei.read()
                weg = []
                if ohne:
                    roh, weg = mailtext.ohne_anhaenge(roh)
                    inhalt = ContentFile(roh)
                text = mailtext.mailtext(roh, weggelassen=weg)
                art = Anhangart.EMAIL
            except mailtext.KeineMail:
                # Dann liegt sie eben als Datei da. Abgelehnt wird nichts, nur
                # weil der Text nicht herauskommt — die Datei selbst ist das,
                # was aufbewahrt werden soll.
                inhalt = datei
            datei.seek(0)

        anhang = self.queryset.model(
            **angaben,
            name=datei.name[:255],
            groesse=inhalt.size,
            art=art,
            text=text,
        )
        anhang.datei.save(datei.name, inhalt, save=False)
        anhang.save()
        return Response(self.get_serializer(anhang).data, status=201)

    @action(detail=True, methods=["get"])
    def datei(self, request, pk=None):
        """
        Die Datei selbst — hinter der Anmeldung, nicht unter `/medien/`.

        Immer als Download, auch bei PDF und Bild: Eine .eml oder ein HTML-
        Anhang, im Browser unter unserem Ursprung geöffnet, liefe mit der
        Sitzung dessen, der klickt.
        """
        anhang = self.get_object()
        try:
            griff = anhang.datei.open("rb")
        except FileNotFoundError:
            raise ValidationError({"datei": "Die Datei fehlt auf dem Server."})
        antwort = FileResponse(griff, as_attachment=True, filename=anhang.name)
        antwort["X-Content-Type-Options"] = "nosniff"
        return antwort


class MeetinganhangViewSet(AnhangViewSet):
    serializer_class = ser.MeetinganhangSerializer
    queryset = Meetinganhang.objects.select_related("meeting")
    besitzer = Meeting
    besitzerfeld = "meeting"
    besitzer_fehlt = "Dieses Meeting gibt es nicht."


class EventanhangViewSet(AnhangViewSet):
    serializer_class = ser.EventanhangSerializer
    queryset = Eventanhang.objects.select_related("event")
    besitzer = Event
    besitzerfeld = "event"
    besitzer_fehlt = "Dieses Event gibt es nicht."


class LieferantenanhangViewSet(AnhangViewSet):
    """Mails und Angebote am Lieferanten — derselbe Weg wie am Meeting."""

    serializer_class = ser.LieferantenanhangSerializer
    queryset = Lieferantenanhang.objects.select_related("lieferant")
    besitzer = Lieferant
    besitzerfeld = "lieferant"
    besitzer_fehlt = "Diesen Lieferanten gibt es nicht."


class ZuliefereranhangViewSet(AnhangViewSet):
    """Rechnungen und Angebote am Zulieferer — derselbe Weg wie am Lieferanten."""

    serializer_class = ser.ZuliefereranhangSerializer
    queryset = Zuliefereranhang.objects.select_related("zulieferer")
    besitzer = Zulieferer
    besitzerfeld = "zulieferer"
    besitzer_fehlt = "Diesen Zulieferer gibt es nicht."

    def besitzerangaben(self, request):
        """
        Mit `bestellung` hängt die Datei an dieser Bestellung, und der
        Zulieferer folgt aus ihr — die Oberfläche muss ihn nicht mitschicken.
        Schickt sie beide und sie passen nicht, wird abgewiesen statt einer
        der beiden still bevorzugt: Sonst läge die Rechnung beim falschen.
        """
        roh = request.data.get("bestellung")
        if roh in (None, ""):
            return super().besitzerangaben(request)
        try:
            bestellung = Zuliefererbestellung.objects.select_related("zulieferer").get(pk=roh)
        except (Zuliefererbestellung.DoesNotExist, ValueError, TypeError):
            raise ValidationError({"bestellung": "Diese Bestellung gibt es nicht."})
        zulieferer = request.data.get("zulieferer")
        if zulieferer not in (None, "") and str(zulieferer) != str(bestellung.zulieferer_id):
            raise ValidationError(
                {"bestellung": f"Diese Bestellung gehört zu „{bestellung.zulieferer}“, nicht zu diesem Zulieferer."}
            )
        return {"zulieferer": bestellung.zulieferer, "bestellung": bestellung}


# --- Module: Bestellungen ---------------------------------------------------


class LieferantViewSet(SocosViewSet):
    """
    Die Lieferanten. In der Liste mit dem Stand des Korbs, einzeln mit allem,
    was auf ihrer Seite steht. Die gewöhnliche Regel: anlegen und ändern
    Admin und Bearbeiter, entfernen nur der Admin.
    """

    serializer_class = ser.LieferantSerializer

    def get_queryset(self):
        return Lieferant.objects.annotate(
            im_korb=Count(
                "artikel__positionen",
                filter=Q(
                    artikel__geloescht_am__isnull=True,
                    artikel__positionen__geloescht_am__isnull=True,
                    artikel__positionen__bestellung__isnull=True,
                ),
                distinct=True,
            ),
            zuletzt_bestellt=Max("bestellungen__bestellt_am", filter=Q(bestellungen__geloescht_am__isnull=True)),
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ser.LieferantDetailSerializer
        return ser.LieferantSerializer

    @action(detail=True, methods=["post"])
    def bestellt(self, request, pk=None):
        """
        „Als bestellt markieren": Der Korb wandert als Bestellung ins Archiv.
        Ohne Datum gilt heute — wer erst am nächsten Morgen dazu kommt, trägt
        den Tag ein, an dem wirklich bestellt wurde.
        """
        lieferant = self.get_object()
        roh = request.data.get("bestellt_am")
        try:
            tag = date.fromisoformat(roh) if roh else timezone.localdate()
        except (TypeError, ValueError):
            raise ValidationError({"bestellt_am": f"„{roh}“ ist kein Datum im Format JJJJ-MM-TT."})
        bestellung = bestelldienst.als_bestellt(
            lieferant, request.user, tag, str(request.data.get("notiz") or "")
        )
        return Response(ser.BestellungSerializer(bestellung).data, status=201)


class BestellartikelViewSet(SocosViewSet):
    """
    Das Sortiment. Entfernen (nur der Admin) nimmt den Artikel aus dem
    Sortiment und aus dem Korb; im Archiv steht er weiter.
    """

    serializer_class = ser.BestellartikelSerializer

    def get_queryset(self):
        menge = Bestellartikel.objects.select_related("lieferant")
        if wert := self.request.query_params.get("lieferant"):
            menge = menge.filter(lieferant_id=wert)
        return menge


class BestellpositionViewSet(SocosViewSet):
    """
    Die Zeilen im Korb. Hineinlegen geht über `services/bestellung`, damit
    dieselbe Person mit demselben Artikel keine zweite Zeile bekommt.

    **Was bestellt ist, ändert sich nicht mehr.** Das Archiv sagt, was
    bestellt wurde; eine nachträglich geänderte Menge machte es zur Behauptung.
    """

    serializer_class = ser.BestellpositionSerializer
    queryset = Bestellposition.objects.select_related("artikel", "von")
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def create(self, request, *args, **kwargs):
        pruefung = self.get_serializer(data=request.data)
        pruefung.is_valid(raise_exception=True)
        position = bestelldienst.hineinlegen(
            pruefung.validated_data["artikel"], pruefung.validated_data.get("menge", 1), request.user
        )
        return Response(self.get_serializer(position).data, status=201)

    def _nicht_im_archiv(self, position):
        if position.bestellung_id:
            raise ValidationError({"bestellung": "Schon bestellt — im Archiv ändert sich nichts mehr."})

    def perform_update(self, serializer):
        self._nicht_im_archiv(serializer.instance)
        serializer.save()

    def perform_destroy(self, position):
        self._nicht_im_archiv(position)
        position.delete()


class ZuliefererViewSet(SocosViewSet):
    """
    Die Zulieferer — bewusst ohne Verbindung zu den Lieferanten oben. In der
    Liste mit der letzten Bestellung und den Zählern, einzeln mit Historie
    und Rechnungen. Die gewöhnliche Regel aus `berechtigung.py`.
    """

    def get_queryset(self):
        # Nur ein Join (die Bestellungen) — ein zweiter, etwa auf die Anhänge,
        # vervielfachte die Zeilen, und der Zähler bräuchte dann `distinct`.
        nicht_geloescht = Q(bestellungen__geloescht_am__isnull=True)
        return Zulieferer.objects.annotate(
            letzte_bestellung=Max("bestellungen__datum", filter=nicht_geloescht),
            anzahl_bestellungen=Count("bestellungen", filter=nicht_geloescht),
        ).order_by("name", "id")  # Mit GROUP BY lässt Django `Meta.ordering` fallen.

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ser.ZuliefererDetailSerializer
        return ser.ZuliefererSerializer


class ZuliefererbestellungViewSet(SocosViewSet):
    """Die Bestellhistorie eines Zulieferers, Zeile für Zeile nachgetragen."""

    serializer_class = ser.ZuliefererbestellungSerializer

    queryset = ser.bestellungen_mit_anhaengen(Zuliefererbestellung.objects.select_related("zulieferer"))


@api_view(["POST"])
def artikelvorschlag(request):
    """
    Ein Name für einen eingefügten Link — siehe socos/services/produktlink.py.

    POST und nicht GET, obwohl nichts gespeichert wird: Der Server ruft dabei
    eine fremde Seite auf, und das soll nicht schon ein Link in einer Mail
    auslösen können, sondern nur ein Formular mit CSRF-Schutz.
    """
    from socos.services import produktlink

    if not berechtigung.darf_bearbeiten(request.user):
        raise PermissionDenied()
    try:
        name = produktlink.vorschlag(str(request.data.get("link") or ""))
    except produktlink.KeinLink as fehler:
        raise ValidationError({"link": str(fehler)})
    return Response({"name": name})


# --- Module: Praktikantenstellen ---------------------------------------------


class PraktikumsthemaViewSet(SocosViewSet):
    """
    Die Haupt-Aufgabenstellungen für Praktika. Die gewöhnliche Regel: sehen
    alle, anlegen und ändern Admin und Bearbeiter, entfernen nur der Admin.
    """

    serializer_class = ser.PraktikumsthemaSerializer
    queryset = Praktikumsthema.objects.all()

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        """Der Aushang — genau eine Seite A4."""
        from socos.services import ausschreibung

        thema = self.get_object()
        if not thema.ausschreibung.strip():
            raise ValidationError({"ausschreibung": "Noch keine Ausschreibung — erst den Text aus dem LLM einfügen."})
        try:
            daten = ausschreibung.erzeugen(thema)
        except ausschreibung.PasstNicht:
            raise ValidationError({"ausschreibung": "Die Ausschreibung passt nicht auf eine Seite. Kürze sie."})
        antwort = HttpResponse(daten, content_type="application/pdf")
        antwort["Content-Disposition"] = f'attachment; filename="{ausschreibung.dateiname(thema)}"'
        return antwort

    @action(detail=False, methods=["get"])
    def pdfs(self, request):
        """
        Alle Aushänge auf einmal, als ZIP.

        Archivierte Themen gehen nicht mit: Wer „alle“ druckt, will die, die
        gerade ausgeschrieben sind, und nicht die besetzten vom letzten Jahr.
        Themen ohne Ausschreibung auch nicht — von ihnen gibt es noch kein PDF.
        """
        from socos.services import ausschreibung

        themen = self.get_queryset().filter(archiviert_am__isnull=True)
        themen = [t for t in themen if t.ausschreibung.strip()]
        if not themen:
            raise ValidationError({"ausschreibung": "Noch kein Thema mit Ausschreibung — es gibt kein PDF zu laden."})
        try:
            daten = ausschreibung.sammlung(themen)
        except ausschreibung.PasstNicht as fehler:
            raise ValidationError(
                {"ausschreibung": f"Die Ausschreibung zu „{fehler.args[0].titel}“ passt nicht auf eine Seite. Kürze sie."}
            )
        antwort = HttpResponse(daten, content_type="application/zip")
        antwort["Content-Disposition"] = f'attachment; filename="{ausschreibung.sammelname()}"'
        return antwort


class NebenaufgabeViewSet(SocosViewSet):
    """
    Die To-Dos der Praktikanten. Die gewöhnliche Regel wie bei den Themen:
    sehen alle, anlegen und ändern Admin und Bearbeiter, entfernen nur der
    Admin. Der gewöhnliche Weg aus der Liste ist „erledigt", nicht entfernen.
    """

    serializer_class = ser.NebenaufgabeSerializer
    queryset = Nebenaufgabe.objects.all()


# --- Module: Designentscheidungen ---------------------------------------------------


class DesignentscheidungViewSet(SocosViewSet):
    """
    Die gewöhnliche Regel: sehen alle, anlegen und ändern Admin und
    Bearbeiter, entfernen nur der Admin. Entfernen ist der Ausnahmefall — der
    gewöhnliche Weg für eine überholte Entscheidung ist der Stand „ersetzt".
    """

    serializer_class = ser.DesignentscheidungSerializer
    queryset = Designentscheidung.objects.all()

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        """Eine Entscheidung allein — auch ein Entwurf, dann als solcher gekennzeichnet."""
        from socos.services import designentscheidung as dienst

        entscheidung = self.get_object()
        return _pdf_antwort(dienst.erzeugen([entscheidung]), dienst.dateiname(entscheidung))

    @action(detail=False, methods=["get"])
    def gesamt(self, request):
        """
        Alle Entscheidungen in einem Dokument, für die technische
        Dokumentation. **Ohne Entwürfe** — was nicht entschieden ist, gehört
        nicht in die Akte. Wie viele fehlen, sagt das PDF selbst.
        """
        from socos.services import designentscheidung as dienst

        alle = list(self.get_queryset())
        fertig = [e for e in alle if e.stand != "entwurf"]
        if not fertig:
            raise ValidationError({"stand": "Noch keine Entscheidung ist entschieden — es gibt nichts für die Akte."})
        daten = dienst.erzeugen(fertig, entwuerfe_ausgelassen=len(alle) - len(fertig))
        return _pdf_antwort(daten, dienst.sammelname())


def _pdf_antwort(daten, dateiname):
    antwort = HttpResponse(daten, content_type="application/pdf")
    antwort["Content-Disposition"] = content_disposition_header(True, dateiname)
    return antwort


# --- Module: Thoughts (die Lagekarte) -------------------------------------------------------
#
# Die gewöhnliche Regel: sehen alle, anlegen und ändern Admin und Bearbeiter,
# entfernen nur der Admin. Was beim Entfernen mitgeht, steht hier und nicht in
# der Oberfläche — sonst hinge es davon ab, welcher Knopf gedrückt wurde.


class LagethemaViewSet(SocosViewSet):
    serializer_class = ser.LagethemaSerializer
    queryset = Lagethema.objects.all()

    @transaction.atomic
    def perform_destroy(self, thema):
        """
        Ein Thema auflösen heißt nicht, seine Schritte wegzuwerfen: Sie bleiben
        als lose Gedanken um die Mitte liegen. Einzeln gespeichert, damit das
        Protokoll bei jedem Schritt sagt, dass er sein Thema verloren hat.
        """
        for schritt in Lageschritt.objects.filter(thema=thema):
            schritt.thema = None
            schritt.save()
        thema.delete()


class LageschrittViewSet(SocosViewSet):
    serializer_class = ser.LageschrittSerializer
    queryset = Lageschritt.objects.all()

    @transaction.atomic
    def perform_destroy(self, schritt):
        """Mit dem Schritt gehen seine Verbindungen — ein Pfeil ins Leere hülfe niemandem."""
        for verbindung in Lageverbindung.objects.filter(Q(von=schritt) | Q(nach=schritt)):
            verbindung.delete()
        schritt.delete()


class LageverbindungViewSet(SocosViewSet):
    serializer_class = ser.LageverbindungSerializer

    def get_queryset(self):
        # Nur Verbindungen, deren beide Enden noch da sind. Über eine
        # Beziehung sähe Django auch weich gelöschte Schritte.
        return Lageverbindung.objects.filter(von__geloescht_am__isnull=True, nach__geloescht_am__isnull=True)


# --- Finanzen ---------------------------------------------------------------
#
# Sehen dürfen alle. Eintragen nur der Admin — deshalb `schreiben_nur_admin`.


class KontostandViewSet(SocosViewSet):
    serializer_class = ser.KontostandSerializer
    queryset = Kontostand.objects.all()
    schreiben_nur_admin = True


class FixkostenViewSet(SocosViewSet):
    serializer_class = ser.FixkostenSerializer
    queryset = Fixkosten.objects.all()
    schreiben_nur_admin = True


class MonatskostenViewSet(SocosViewSet):
    serializer_class = ser.MonatskostenSerializer
    queryset = Monatskosten.objects.all()
    schreiben_nur_admin = True


# --- Module: Runway-Planung ---------------------------------------------------
#
# Ein Dokument, gespeichert wie im Planer, aus dem das Modul stammt: Die Seite
# schickt nach jeder Eingabe den ganzen Plan, der Server rechnet und schickt
# die Rechnung zurück. Geld, also: sehen alle, schreiben nur der Admin.


def _runway_antwort(request, plan_zeile):
    szenario = request.query_params.get("szenario", "basis")
    if szenario not in runwaydienst.SZENARIEN:
        raise ValidationError(
            {"szenario": f"Dieses Szenario gibt es nicht: {szenario}. Möglich: {', '.join(runwaydienst.SZENARIEN)}."}
        )
    plan = runwaydienst.normalisieren(plan_zeile.daten) if plan_zeile else runwaydienst.leerer_plan()
    return Response(
        {
            "plan": plan,
            # Woran die Seite beim Speichern zeigt, auf welchem Stand sie war.
            "stand": plan_zeile.geaendert_am.isoformat() if plan_zeile else None,
            "darf_schreiben": berechtigung.darf_finanzen_eintragen(request.user),
            "rechnung": runwaydienst.rechnen(plan, szenario),
        }
    )


@api_view(["GET", "PUT"])
@permission_classes([berechtigung.SocosBerechtigung])
def runway(request):
    """
    `GET`: der Plan und die Rechnung (`services/runway.py`) im Szenario
    `?szenario=konservativ|basis|optimistisch`, ohne Angabe `basis`. Gibt es
    noch keinen Plan, kommt ein leerer — angelegt wird er beim ersten Speichern.

    `PUT {plan, stand}`: ersetzt den Plan. **`stand` muss der sein, den die
    Seite geladen hat** — sonst 409: Zwei Admins am selben Plan überschrieben
    einander sonst still, und der zweite merkte nicht einmal, dass der erste da
    war. Ins Protokoll geht der Unterschied, Pfad für Pfad.
    """
    plan_zeile = Runwayplan.objects.first()
    if request.method == "GET":
        return _runway_antwort(request, plan_zeile)

    if not berechtigung.darf_finanzen_eintragen(request.user):
        raise PermissionDenied("Die Runway-Planung ändern darf nur ein Admin.")
    roh = request.data.get("plan")
    if not isinstance(roh, dict):
        raise ValidationError({"plan": "Es kam kein Plan an."})
    stand = plan_zeile.geaendert_am.isoformat() if plan_zeile else None
    if request.data.get("stand") != stand:
        return Response(
            {"detail": "Der Plan wurde inzwischen woanders geändert. Die Seite lädt den neuen Stand.", "code": "veraltet"},
            status=409,
        )

    neu = runwaydienst.normalisieren(roh)
    with transaction.atomic():
        if plan_zeile is None:
            plan_zeile = Runwayplan.objects.create(daten=neu)
        else:
            alt = runwaydienst.normalisieren(plan_zeile.daten)
            if neu != alt:
                plan_zeile.daten = neu
                plan_zeile.save()
                # Gespeichert wird jede Änderung, protokolliert, was einen
                # Pfad hat — die Notizen nicht (siehe `unterschiede`).
                unterschied = runwaydienst.unterschiede(alt, neu)
                if unterschied:
                    Protokolleintrag.schreiben(plan_zeile, Protokolleintrag.Aktion.GEAENDERT, unterschied)
    return _runway_antwort(request, plan_zeile)


@api_view(["POST"])
@permission_classes([berechtigung.SocosBerechtigung])
def runway_ist(request):
    """
    Die Ist-Zelle der Monatsübersicht: `{monat: "2026-10", betrag: "8600.00"}`
    — oder `betrag: null` zum Leeren. Der Knopf „Kontostand“ oben schickt
    statt des Monats einen Tag (`datum: "2026-11-16"`): Dann gilt genau dieser
    Tag, und gerechnet wird ab ihm (Bernd, 2026-11-16: „vom heutigen Stand
    weiterrechnen“). Ein Tag in der Zukunft ist kein Bankstand.

    **Sie schreibt einen `Kontostand`**, denselben, den das Dashboard zeigt —
    kein zweiter Ort für den Bankstand. Gibt es im Monat schon einen, wird er
    geändert (sein Tag bleibt); sonst entsteht einer am Monatsletzten. Ein
    weich entfernter am selben Tag wird zurückgeholt: Der Tag ist eindeutig,
    und ein neuer daneben scheiterte daran.
    """
    from calendar import monthrange
    from decimal import Decimal, InvalidOperation

    if not berechtigung.darf_finanzen_eintragen(request.user):
        raise PermissionDenied("Kontostände trägt nur ein Admin ein.")
    roh = request.data.get("betrag")
    betrag = None
    if roh not in (None, ""):
        try:
            betrag = Decimal(str(roh)).quantize(Decimal("0.01"))
        except InvalidOperation:
            raise ValidationError({"betrag": f"„{roh}“ ist kein Betrag."})

    tag = request.data.get("datum")
    if tag:
        try:
            tag = date.fromisoformat(str(tag))
        except ValueError:
            raise ValidationError({"datum": f"„{tag}“ ist kein Datum im Format JJJJ-MM-TT."})
        if tag > timezone.localdate():
            raise ValidationError({"datum": "Ein Kontostand kann nicht in der Zukunft liegen."})
        if betrag is None:
            raise ValidationError({"betrag": "Ohne Betrag gibt es keinen Kontostand."})
        with transaction.atomic():
            # Auch ein weich entfernter am selben Tag: Der Tag ist eindeutig.
            alt = Kontostand.alle_objekte.filter(datum=tag).first()
            if alt:
                alt.betrag = betrag
                alt.geloescht_am = None
                alt.save()
            else:
                Kontostand.objects.create(datum=tag, betrag=betrag)
        return _runway_antwort(request, Runwayplan.objects.first())

    monat = str(request.data.get("monat") or "")
    try:
        erster = date.fromisoformat(f"{monat}-01")
    except ValueError:
        raise ValidationError({"monat": f"„{monat}“ ist kein Monat im Format JJJJ-MM."})
    letzter = erster.replace(day=monthrange(erster.year, erster.month)[1])

    vorhanden = Kontostand.objects.filter(datum__gte=erster, datum__lte=letzter).order_by("-datum", "-id").first()
    with transaction.atomic():
        if betrag is None:
            if vorhanden:
                vorhanden.delete()
        elif vorhanden:
            vorhanden.betrag = betrag
            vorhanden.save()
        else:
            alt = Kontostand.alle_objekte.filter(datum=letzter).first()
            if alt:
                alt.betrag = betrag
                alt.geloescht_am = None
                alt.save()
            else:
                Kontostand.objects.create(datum=letzter, betrag=betrag)
    return _runway_antwort(request, Runwayplan.objects.first())


# --- Nutzer und Protokoll ---------------------------------------------------


class NutzerViewSet(SocosViewSet):
    serializer_class = ser.NutzerSerializer
    queryset = Nutzer.objects.all()

    def get_queryset(self):
        menge = super().get_queryset()
        # Stillgelegte Konten sieht nur der Admin. Für alle anderen wären sie
        # in jeder Auswahlliste im Weg.
        if not berechtigung.ist_admin(self.request.user):
            menge = menge.filter(is_active=True)
        return menge

    def perform_create(self, serializer):
        # Ein Konto anzulegen ist Nutzerverwaltung — ohne diese Prüfung käme
        # ein Bearbeiter über die gewöhnliche Regel (POST = bearbeiten) daran.
        if not berechtigung.darf_nutzer_verwalten(self.request.user):
            raise PermissionDenied("Konten legt ein Admin an.")
        serializer.save()

    def perform_update(self, serializer):
        # Sein Profil bearbeitet jeder selbst; fremde nur der Admin.
        if serializer.instance != self.request.user and not berechtigung.ist_admin(
            self.request.user
        ):
            raise PermissionDenied("Nur das eigene Profil.")
        serializer.save()

    def destroy(self, request, *args, **kwargs):
        """
        Konten werden nicht gelöscht, sondern stillgelegt.

        Django hat mit `is_active` bereits diesen Schalter, und an einem Konto
        hängen Zeitbuchungen, die im Nachweis stehen bleiben müssen.
        """
        raise ValidationError(
            {"detail": "Konten werden stillgelegt, nicht gelöscht. Dafür gibt es "
                       "„stilllegen“ — die gebuchten Zeiten bleiben erhalten."}
        )

    @action(detail=True, methods=["post"])
    def rolle(self, request, pk=None):
        """Setzt die Rolle. Nur der Admin, und niemals die eigene."""
        from django.contrib.auth.models import Group

        if not berechtigung.darf_nutzer_verwalten(request.user):
            raise PermissionDenied("Rollen vergibt ein Admin.")

        nutzer = self.get_object()
        if nutzer == request.user:
            # Sonst nimmt sich der letzte Admin versehentlich selbst die
            # Rechte und kommt an die Nutzerverwaltung nicht mehr heran.
            raise ValidationError({"detail": "Die eigene Rolle kann man hier nicht ändern."})

        neue = request.data.get("rolle")
        if neue not in berechtigung.ALLE_ROLLEN:
            raise ValidationError(
                {"rolle": f"Erlaubt sind: {', '.join(berechtigung.ALLE_ROLLEN)}."}
            )

        nutzer.groups.clear()
        nutzer.groups.add(Group.objects.get(name=neue))
        nutzer.is_staff = neue == berechtigung.ADMIN
        nutzer.save(update_fields=["is_staff"])
        return Response(self.get_serializer(nutzer).data)

    @action(detail=True, methods=["post"])
    def stilllegen(self, request, pk=None):
        if not berechtigung.darf_nutzer_verwalten(request.user):
            raise PermissionDenied("Konten verwaltet ein Admin.")
        nutzer = self.get_object()
        if nutzer == request.user:
            raise ValidationError({"detail": "Das eigene Konto kann man nicht stilllegen."})
        nutzer.is_active = False
        nutzer.save(update_fields=["is_active"])
        return Response(self.get_serializer(nutzer).data)

    @action(detail=True, methods=["post"])
    def aktivieren(self, request, pk=None):
        if not berechtigung.darf_nutzer_verwalten(request.user):
            raise PermissionDenied("Konten verwaltet ein Admin.")
        nutzer = self.get_object()
        nutzer.is_active = True
        nutzer.save(update_fields=["is_active"])
        return Response(self.get_serializer(nutzer).data)


class AufgabeViewSet(SocosViewSet):
    """
    Die Tafel unter „Intern · Aufgaben".

    Keine eigene Berechtigung: sehen darf jeder, schreiben der Bearbeiter,
    entfernen der Admin — die gewöhnliche Regel aus `socos/berechtigung.py`.
    Insbesondere gibt es **keine** Prüfung auf „meine eigene Aufgabe": Die
    Tafel ist gemeinsam, und sich gegenseitig etwas daraufzuschreiben ist ihr
    Zweck.

    `?erledigt=nein` lässt das Abgehakte weg. Ohne Angabe kommt alles — es gibt
    hier so wenig einen stillen Filter wie bei den Zeiträumen.

    Das gilt auch für die Ideenliste: Sie kommt aus **derselben** Antwort und
    wird in `basis/aufgaben.ts` herausgetrennt. Ein `?idee=` daneben wäre ein
    Filter ohne Aufrufer — die Oberfläche lädt die Tafel und die Ideen in
    einem Zug und hat beides ohnehin schon da.
    """

    serializer_class = ser.AufgabeSerializer
    queryset = Aufgabe.objects.prefetch_related("personen")

    def get_queryset(self):
        menge = super().get_queryset()
        if (erledigt := self.request.query_params.get("erledigt")) in ("ja", "nein"):
            menge = menge.filter(erledigt=erledigt == "ja")
        return menge


class RueckmeldungViewSet(SocosViewSet):
    """
    Wünsche und Fehlermeldungen.

    **Anlegen darf jeder Angemeldete** — auch ein Leser; deshalb eine eigene
    Berechtigungsklasse statt der gemeinsamen. Was darüber hinaus gilt, ist
    feldweise und steht im Serializer: Stand, Antwort und Version setzt nur ein
    Admin, seinen eigenen Text schärft der Melder selbst nach.
    """

    serializer_class = ser.RueckmeldungSerializer
    queryset = Rueckmeldung.objects.select_related("melder")
    permission_classes = [berechtigung.RueckmeldungsBerechtigung]

    def perform_update(self, serializer):
        # Fremde Einträge fasst nur ein Admin an. Ohne das könnte jeder den
        # Text einer fremden Meldung umschreiben — die Felder, die den Stand
        # betreffen, sind im Serializer schon abgesichert, der Text nicht.
        eigener = serializer.instance.melder_id == self.request.user.pk
        if not eigener and not berechtigung.darf_rueckmeldung_verwalten(self.request.user):
            raise PermissionDenied("Fremde Meldungen ändert ein Admin.")
        serializer.save()


class ProtokollViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Nur lesen. Ein Änderungsprotokoll, das man ändern kann, beantwortet die
    Frage nicht mehr, für die es da ist.
    """

    serializer_class = ser.ProtokollSerializer
    queryset = Protokolleintrag.objects.select_related("nutzer")
    permission_classes = [berechtigung.SocosBerechtigung]

    def get_queryset(self):
        # Die Eingänge hinter dem Diamanten stehen nirgends sonst (socos/bisher.py)
        # — auch nicht hier, wo jeder Angemeldete alt → neu je Feld liest.
        # Geschrieben wird ihr Protokoll trotzdem: Es steht in der Datenbank,
        # in der Sicherung und im Django-Admin.
        menge = super().get_queryset().exclude(modell=Eingang._meta.label)
        if modell := self.request.query_params.get("modell"):
            menge = menge.filter(modell=modell)
        if objekt := self.request.query_params.get("objekt"):
            menge = menge.filter(objekt_id=objekt)
        return menge


# --- Einzelne Auskünfte -----------------------------------------------------


@api_view(["GET"])
def ich(request):
    """
    Wer bin ich und was darf ich.

    Das Frontend darf hieraus **nichts** ableiten, was es nicht auch ohne
    dürfte: Die Antwort sagt, was anzuzeigen ist — entschieden wird jede
    einzelne Anfrage trotzdem serverseitig neu.
    """
    nutzer = request.user
    return Response(
        {
            "id": nutzer.pk,
            "name": nutzer.name,
            "email": nutzer.email,
            "initialen": nutzer.initialen,
            "farbe": nutzer.farbe,
            "funktion": nutzer.funktion,
            "rolle": berechtigung.rolle(nutzer),
            # Was dieser Nutzer noch nicht gesehen hat — eine Seite je Punkt.
            # Steht hier und nicht hinter einem eigenen Abruf: Das Fenster soll
            # aufgehen, sobald die Oberfläche steht, nicht eine Anfrage später.
            "neuigkeiten": aenderungen.punkte_seit(nutzer.neuigkeiten_bis),
            # Die eigene Übersicht, oder der Vorschlag aus der Nutzung — hier
            # und nicht hinter einem eigenen Abruf, aus demselben Grund.
            "uebersicht": uebersicht.fuer(nutzer),
            "darf": {
                "bearbeiten": berechtigung.darf_bearbeiten(nutzer),
                "loeschen": berechtigung.darf_loeschen(nutzer),
                "finanzen_eintragen": berechtigung.darf_finanzen_eintragen(nutzer),
                "nutzer_verwalten": berechtigung.darf_nutzer_verwalten(nutzer),
                "sichern": berechtigung.darf_sichern(nutzer),
                "rueckmeldungen_verwalten": berechtigung.darf_rueckmeldung_verwalten(nutzer),
            },
        }
    )


@api_view(["GET"])
def aenderungsliste(request):
    """Alle Versionen für die Rubrik „Änderungen" in der Doku."""
    return Response({"neueste": aenderungen.NEUESTE, "versionen": aenderungen.VERSIONEN})


@api_view(["POST"])
def neuigkeiten_gesehen(request):
    """
    „Verstanden" im Neuigkeitenfenster.

    Gesetzt wird die **neueste** Version, nicht die zuletzt angezeigte: Wer das
    Fenster nach der ersten Seite schließt, soll es beim nächsten Anmelden nicht
    wieder vorfinden. Was er übersprungen hat, steht in der Doku.
    """
    nutzer = request.user
    nutzer.neuigkeiten_bis = aenderungen.NEUESTE
    nutzer.save(update_fields=["neuigkeiten_bis"])
    return Response({"neuigkeiten_bis": nutzer.neuigkeiten_bis})


@api_view(["PUT"])
def uebersicht_speichern(request):
    """
    Die eigene Übersicht. Jeder darf seine eigene einrichten, auch ein Leser:
    Sie ändert nichts, was ein anderer sieht. Eine leere Liste heißt „zurück
    zum Vorschlag".
    """
    try:
        bausteine = uebersicht.bereinigt(request.data.get("bausteine"))
    except ValueError as fehler:
        raise ValidationError({"bausteine": str(fehler)})
    nutzer = request.user
    nutzer.uebersicht = bausteine
    nutzer.save(update_fields=["uebersicht"])
    return Response(uebersicht.fuer(nutzer))


@api_view(["GET"])
def kalenderlink(request):
    """
    Der eigene Abo-Link für die Seite „Integrationen".

    Jeder bekommt seinen eigenen, obwohl alle dasselbe sehen: Geht jemand,
    stirbt sein Link mit dem stillgelegten Konto, und die anderen müssen
    nichts neu eintragen.
    """
    if not berechtigung.darf_sehen(request.user):
        raise PermissionDenied()
    return Response({"link": kalender.abo_link(request, request.user)})


@api_view(["POST"])
def kalenderlink_neu(request):
    """Ein neuer Schlüssel. Der alte Link liefert ab sofort nur noch 404."""
    if not berechtigung.darf_sehen(request.user):
        raise PermissionDenied()
    nutzer = request.user
    nutzer.kalenderschluessel = kalender.neuer_schluessel()
    nutzer.save(update_fields=["kalenderschluessel"])
    return Response({"link": kalender.abo_link(request, nutzer)})


@api_view(["GET"])
def assistentschluessel(request):
    """
    Ob ein Schlüssel für den Assistenten ausgegeben ist. Der Schlüssel selbst
    lässt sich nicht wieder anzeigen — gespeichert ist nur sein Hash.

    Diese drei Endpunkte stehen **nicht** auf der Erlaubnisliste des
    Assistenten: Ein Bot, der sich selbst einen neuen Schlüssel ausstellt,
    hätte einen Zugang, den man ihm nicht mehr entziehen kann.
    """
    if not berechtigung.darf_sehen(request.user):
        raise PermissionDenied()
    return Response({"ausgegeben": bool(request.user.assistentschluessel)})


@api_view(["POST"])
def assistentschluessel_neu(request):
    """Ein neuer Schlüssel, einmal im Klartext. Der alte gilt ab sofort nicht mehr."""
    if not berechtigung.darf_sehen(request.user):
        raise PermissionDenied()
    return Response({"ausgegeben": True, "schluessel": assistent.neuer_schluessel(request.user)})


@api_view(["POST"])
def assistentschluessel_entziehen(request):
    if not berechtigung.darf_sehen(request.user):
        raise PermissionDenied()
    assistent.entziehen(request.user)
    return Response({"ausgegeben": False})


@api_view(["GET"])
def zeitnachweis(request):
    """
    Der Zeitnachweis eines Monats als PDF — für eine Person oder fürs Team.

    `?monat=JJJJ-MM` und wahlweise `?person=<id>`. Ohne Monat der laufende.
    """
    from socos.services import zeitnachweis as nachweis

    roh = request.query_params.get("monat")
    if roh:
        try:
            jahr, monat_nr = roh.split("-")
            monat = date(int(jahr), int(monat_nr), 1)
        except (ValueError, TypeError):
            raise ValidationError({"monat": f"„{roh}“ ist kein Monat im Format JJJJ-MM."})
    else:
        monat = timezone.localdate().replace(day=1)

    person = None
    if kennung := request.query_params.get("person"):
        person = Nutzer.objects.filter(pk=kennung).first()
        if person is None:
            raise ValidationError({"person": "Diesen Nutzer gibt es nicht."})

    daten = nachweis.erzeugen(monat, person)
    antwort = HttpResponse(daten, content_type="application/pdf")
    # `attachment`, nicht `inline`: Der Nachweis wird abgelegt und verschickt,
    # nicht überflogen. Ein PDF, das sich im Tab öffnet, muss man erst wieder
    # von Hand speichern.
    #
    # Über Djangos Helfer und nicht als f-String: Der Dateiname enthält den
    # Namen der Person, und ein Anführungszeichen darin bräche den Kopf auf.
    antwort["Content-Disposition"] = content_disposition_header(
        True, nachweis.dateiname(monat, person)
    )
    return antwort


@api_view(["GET"])
def dashboard(request):
    """
    Alles, was das Dashboard braucht — in einem Abruf.

    Ein Dashboard, das acht Ressourcen einzeln zieht, zeigt acht verschiedene
    Ladezustände nebeneinander und ist am Handy langsam.

    Der Zeitraum ist ausdrücklich: `?von=&bis=`. Ohne Angabe die laufende Woche
    — und das steht als `zeitraum` in der Antwort, damit niemand raten muss,
    worauf sich die Zahlen beziehen.
    """
    auswertung.entwuerfe_aus_vergessenen_clockouts()

    von, bis = _datum(request, "von"), _datum(request, "bis")
    if not von and not bis:
        von, bis = zeitdienst.woche_um()

    je_person = auswertung.sekunden_je_person(von, bis)

    team = list(Nutzer.objects.filter(is_active=True))
    laufende = {
        b.person_id: b
        for b in Zeitbuchung.objects.select_related(
            "paket", "paket__phase", "paket__phase__projekt"
        ).filter(ende__isnull=True)
    }
    # Wann jemand zuletzt ausgestempelt hat — für „nicht da (zuletzt …)".
    zuletzt = dict(
        Zeitbuchung.objects.filter(ende__isnull=False)
        .values("person")
        .annotate(bis=Max("ende"))
        .values_list("person", "bis")
    )

    return Response(
        {
            "zeitraum": {"von": von, "bis": bis},
            "finanzen": finanzen.uebersicht(),
            "kontostand_verlauf": ser.KontostandSerializer(
                Kontostand.objects.order_by("datum"), many=True
            ).data,
            "team": [
                {
                    "id": n.pk,
                    "name": n.name,
                    "initialen": n.initialen,
                    "farbe": n.farbe,
                    "sekunden": je_person.get(n.pk, 0),
                    "laeuft_auf": (
                        laufende[n.pk].paket.titel if n.pk in laufende else None
                    ),
                    "laeuft_seit": laufende[n.pk].start if n.pk in laufende else None,
                    "zuletzt_bis": zuletzt.get(n.pk),
                }
                for n in team
            ],
            "team_sekunden": sum(je_person.values()),
            "offene_entwuerfe": ser.ZeitbuchungSerializer(
                auswertung.offene_entwuerfe(request.user), many=True
            ).data,
            "aktivitaet": aktivitaet.letzte(5),
        }
    )


# --- Sicherung --------------------------------------------------------------
#
# Dieselben zwei Vorgänge wie `sicherung_erstellen` und `sicherung_einspielen`,
# nur aus der Oberfläche heraus. Der Mechanismus steht in `socos/sicherung.py`;
# hier stehen Berechtigung, Nachfrage und der Weg der Datei.


@api_view(["GET"])
def sicherung_ausgeben(request):
    """
    Der gesamte Bestand als eine Datei zum Herunterladen.

    Das Archiv geht **im Speicher** hinaus, nicht über eine temporäre Datei:
    Es enthält Passwort-Hashes und Stammdaten des ganzen Teams, und eine Datei
    im Ablagepfad des Servers wäre eine Kopie davon, die niemand mehr aufräumt.
    Bei drei Nutzern und einem Archiv in der Größenordnung eines Megabytes ist
    das der kleinere Weg.
    """
    if not berechtigung.darf_sichern(request.user):
        raise PermissionDenied("Sicherungen darf nur ein Admin ausgeben.")

    with tempfile.TemporaryDirectory() as tmp:
        name = sicherung.archivname(timezone.localtime())
        pfad = sicherung.archiv_schreiben(Path(tmp) / name)
        inhalt = pfad.read_bytes()

    antwort = HttpResponse(inhalt, content_type="application/gzip")
    antwort["Content-Disposition"] = f'attachment; filename="{name}"'
    antwort["Content-Length"] = str(len(inhalt))
    return antwort


@api_view(["POST"])
def sicherung_einspielen(request):
    """
    Ein hochgeladenes Archiv **ersetzt** den Bestand — samt Konten und Rollen.

    Zwei Dinge müssen mitkommen: die Datei als `archiv` und das Wort
    `bestand-ersetzen` als `bestaetigung`. Das entspricht `--ja-bestand-ersetzen`
    auf der Kommandozeile: Ein Klick auf ein Zahnrad soll nicht ausreichen, um
    eine Datenbank zu tauschen.

    Danach wird die Sitzung beendet. Wer weiterarbeitete, hätte einen Ausweis
    aus einem Bestand, den es nicht mehr gibt — im günstigen Fall zeigt er auf
    ein fremdes Konto mit derselben Nummer.
    """
    if not berechtigung.darf_sichern(request.user):
        raise PermissionDenied("Einen Bestand einspielen darf nur ein Admin.")

    datei = request.FILES.get("archiv")
    if datei is None:
        raise ValidationError({"archiv": "Es kam keine Datei an."})

    if request.data.get("bestaetigung") != "bestand-ersetzen":
        raise ValidationError(
            {
                "bestaetigung": "Ohne ausdrückliche Bestätigung wird nichts ersetzt.",
            }
        )

    wer = request.user.email
    with tempfile.TemporaryDirectory() as tmp:
        pfad = Path(tmp) / "hochgeladen.tar.gz"
        with pfad.open("wb") as ziel:
            for stueck in datei.chunks():
                ziel.write(stueck)

        try:
            geleert = sicherung.archiv_einspielen(pfad)
        except sicherung.ArchivFehler as fehler:
            raise ValidationError({"archiv": str(fehler)})

    # Ins Server-Protokoll, nicht ins Änderungsprotokoll: Das eigene Protokoll
    # liegt in der Datenbank, die dieser Vorgang gerade ersetzt hat — ein
    # Eintrag darin wäre eine Sekunde später weg.
    logger.warning("Bestand ersetzt: %s spielte %s ein.", wer, datei.name)

    logout(request._request)
    return Response(
        {
            "eingespielt": datei.name,
            "geleert": {bezeichner: anzahl for bezeichner, anzahl in geleert},
            "hinweis": "Der Bestand wurde ersetzt. Bitte neu anmelden.",
        }
    )


# --- Module: Förderungen ----------------------------------------------------
#
# Die gewöhnliche Regel: sehen alle, anlegen und ändern Admin und Bearbeiter,
# entfernen nur der Admin. Gelesen wird über das Programm — eine Abfrage für
# die ganze Seite; die anderen Wege sind zum Schreiben da.


class FoerdergeberViewSet(SocosViewSet):
    serializer_class = ser.FoerdergeberSerializer
    queryset = Foerdergeber.objects.all()


class FoerderprogrammViewSet(SocosViewSet):
    serializer_class = ser.FoerderprogrammSerializer
    queryset = Foerderprogramm.objects.prefetch_related(
        "fragen", "antraege", "antraege__pakete", "antraege__pakete__stunden__nutzer", "antraege__posten",
        "antraege__abschnitte",
    )


class FoerderfrageViewSet(SocosViewSet):
    serializer_class = ser.FoerderfrageSerializer
    queryset = Foerderfrage.objects.all()


class FoerderantragViewSet(SocosViewSet):
    serializer_class = ser.FoerderantragSerializer
    queryset = Foerderantrag.objects.select_related("programm").prefetch_related(
        "pakete", "pakete__stunden__nutzer", "posten", "abschnitte"
    )

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        """Die Übersicht des Antrags — Eckdaten, Pakete, Kosten, was offen ist."""
        from socos.services import antragsuebersicht

        antrag = self.get_object()
        antwort = HttpResponse(antragsuebersicht.erzeugen(antrag), content_type="application/pdf")
        antwort["Content-Disposition"] = f'attachment; filename="{antragsuebersicht.dateiname(antrag)}"'
        return antwort

    @action(detail=False, methods=["get"], url_path="planung-pdf")
    def planung_pdf(self, request):
        """Die Förderplanung auf einer A4-Seite — Fokus, weitere, vorbei."""
        from socos.services import foerderplanung

        # Kein Filter auf entfernte Programme: Ein Programm, an dem noch ein
        # Antrag hängt, lässt sich gar nicht entfernen (ProtectedError).
        antraege = self.get_queryset().select_related("programm__geber")
        antwort = HttpResponse(foerderplanung.erzeugen(antraege), content_type="application/pdf")
        antwort["Content-Disposition"] = f'attachment; filename="{foerderplanung.dateiname()}"'
        return antwort

    @transaction.atomic
    def perform_destroy(self, antrag):
        """
        Pakete, Posten und Abschnitte gehen mit. Über `on_delete=CASCADE`
        geschähe das nur beim harten Löschen; weich gelöscht blieben sie als
        Waisen stehen.
        """
        for abschnitt in Foerderabschnitt.objects.filter(antrag=antrag):
            abschnitt.delete()
        for posten in Foerderposten.objects.filter(antrag=antrag):
            posten.delete()
        for paket in Foerderpaket.objects.filter(antrag=antrag):
            for stunden in Foerderstunden.objects.filter(paket=paket):
                stunden.delete()
            paket.delete()
        antrag.delete()


class FoerderpaketViewSet(SocosViewSet):
    serializer_class = ser.FoerderpaketSerializer
    queryset = Foerderpaket.objects.select_related("antrag").prefetch_related("stunden__nutzer", "antrag__posten")

    @transaction.atomic
    def perform_destroy(self, paket):
        """
        Die Stunden gehen mit dem Paket. Seine Posten bleiben am Antrag und
        verlieren nur die Zuordnung — das Geld ist ja nicht weg.
        """
        for stunden in Foerderstunden.objects.filter(paket=paket):
            stunden.delete()
        for posten in Foerderposten.objects.filter(paket=paket):
            posten.paket = None
            posten.save()
        paket.delete()


class FoerderstundenViewSet(SocosViewSet):
    serializer_class = ser.FoerderstundenSerializer
    queryset = Foerderstunden.objects.select_related("nutzer")


class FoerderpostenViewSet(SocosViewSet):
    serializer_class = ser.FoerderpostenSerializer
    queryset = Foerderposten.objects.all()


class FoerderabschnittViewSet(SocosViewSet):
    serializer_class = ser.FoerderabschnittSerializer
    queryset = Foerderabschnitt.objects.all()


class FoerderkapazitaetViewSet(SocosViewSet):
    """
    Die Kapazität je Person für die Förderauslastung. Leeren heißt entfernen —
    und das darf, wie jedes Entfernen, nur der Admin.
    """

    serializer_class = ser.FoerderkapazitaetSerializer
    queryset = Foerderkapazitaet.objects.select_related("nutzer")


@api_view(["GET"])
@permission_classes([berechtigung.SocosBerechtigung])
def foerderauslastung(request):
    """
    Alle Anträge in den gewählten Ständen auf einer Kalenderachse, mit den
    Stunden je Monat, Antrag und Person (`services/foerderung.auslastung`).

    `?stand=bewilligt,eingereicht`. **Ohne Angabe alle Stände** — es gibt keine
    stille Vorauswahl, auch keine naheliegende: Wer nur die sicheren Anträge
    sehen will, sagt das.
    """
    erlaubt = [wert for wert, _ in Foerderantrag.Stand.choices]
    roh = request.query_params.get("stand")
    # Fehlt der Parameter, gilt alles; steht er leer da, ist nichts gewählt.
    # Wer auf der Seite alle Stände abwählt, bekommt sonst wieder alle.
    staende = erlaubt if roh is None else [s.strip() for s in roh.split(",") if s.strip()]
    unbekannt = [s for s in staende if s not in erlaubt]
    if unbekannt:
        raise ValidationError({"stand": f"Diesen Stand gibt es nicht: {', '.join(unbekannt)}."})
    return Response(foerderung.auslastung(staende))


@api_view(["POST"])
@permission_classes([berechtigung.SocosBerechtigung])
def bisher_bekommen(request):
    """
    `POST {pin}`: was Sopharmis bisher bekommen hat (`socos/bisher.py`).

    POST, nicht `GET ?pin=`: Ein PIN in der Adresse stünde im Zugriffsprotokoll
    von Caddy und im Verlauf des Browsers. Ein falscher PIN ist eine 400 und
    keine 403 — sonst hielte das Frontend die Sitzung für verwehrt.
    """
    if not bisher.pin_stimmt(request.data.get("pin")):
        raise ValidationError({"pin": "Der PIN stimmt nicht."})
    return Response(bisher.aufstellung())


@api_view(["GET"])
@permission_classes([berechtigung.SocosBerechtigung])
def planung(request, phase):
    """
    Die Planung einer Projektphase: Pakete mit Aufgaben, der Antrag dahinter,
    Soll und Ist, was als Nächstes ansteht (`services/planung.py`). Geändert
    wird über die gewöhnlichen Wege — `/unteraufgaben/`, `/pakete/`,
    `/phasen/`; hier wird nur gelesen.
    """
    from django.shortcuts import get_object_or_404

    gefunden = get_object_or_404(
        Projektphase.objects.select_related("projekt", "foerderantrag__programm__geber"), pk=phase
    )
    return Response(planungsdienst.planung(gefunden))
