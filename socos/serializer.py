"""
Übersetzung zwischen Modellen und JSON.

Geld und Zeit gehen als **Zeichenkette** hinaus (`COERCE_DECIMAL_TO_STRING`).
JSON kennt nur Gleitkomma, und dort ist 0.1 + 0.2 nicht 0.3.
"""

from decimal import Decimal

from rest_framework import serializers

from socos import berechtigung
from socos.models import (
    Arbeitspaket,
    Designentscheidung,
    Entscheidungsstand,
    Lageschritt,
    Lagethema,
    Lageverbindung,
    Aufgabe,
    Event,
    Eventanhang,
    Eventziel,
    Fixkosten,
    Foerderantrag,
    Foerdergeber,
    Foerderfrage,
    Foerderpaket,
    Foerderposten,
    Foerderabschnitt,
    Foerderprogramm,
    Foerderkapazitaet,
    Foerderstunden,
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
    Projekt,
    Bauteil,
    Bauteilbestellung,
    Bauteilprodukt,
    Projektkosten,
    Stueckliste,
    Projektphase,
    Protokolleintrag,
    Rueckmeldung,
    Unteraufgabe,
    Verlaufseintrag,
    Zeitbuchung,
)
from socos.services import ausschreibung, auswertung, foerderung, lagekarte, zeit as zeitdienst


class NutzerSerializer(serializers.ModelSerializer):
    """
    Adresse und Geburtsdatum sieht nur man selbst und der Admin. Die
    Entscheidung fällt serverseitig — ein im Frontend verstecktes Feld ist nur
    ein ungenanntes Feld.
    """

    #: Was nur man selbst und der Admin sieht. Das Änderungsprotokoll liest
    #: dieselbe Liste — sonst stünde die neue Adresse dort für alle im Klartext.
    STAMMDATEN = ("strasse", "ort", "geburtsdatum")

    rolle = serializers.SerializerMethodField()

    class Meta:
        model = Nutzer
        fields = [
            "id", "name", "initialen", "farbe", "funktion", "email", "telefon",
            "strasse", "ort", "geburtsdatum", "is_active", "rolle",
        ]
        # is_active und rolle sind hier bewusst nur lesbar. Geändert werden sie
        # über eigene Aktionen — ein PATCH, das nebenbei eine Rolle mitschickt,
        # ist zu leicht versehentlich abzuschicken.
        read_only_fields = ["id", "is_active", "rolle"]

    def get_rolle(self, nutzer):
        return berechtigung.rolle(nutzer)

    def to_representation(self, instanz):
        daten = super().to_representation(instanz)
        anfragender = self.context.get("request").user if self.context.get("request") else None
        if not berechtigung.darf_stammdaten_sehen(anfragender, instanz):
            for feld in self.STAMMDATEN:
                daten.pop(feld, None)
        return daten


# --- Projektstruktur --------------------------------------------------------


class UnteraufgabeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Unteraufgabe
        fields = ["id", "paket", "titel", "erledigt", "reihenfolge", "von", "bis", "stunden", "verantwortlich"]

    def validate_stunden(self, wert):
        if wert is not None and wert < 0:
            raise serializers.ValidationError("Weniger als keine Stunden gibt es nicht.")
        return wert

    def validate(self, daten):
        # Gegen den gespeicherten Stand prüfen: Ein PATCH schickt beim Ziehen
        # beide Daten, beim Eintippen oft nur eines.
        von = daten.get("von", getattr(self.instance, "von", None))
        bis = daten.get("bis", getattr(self.instance, "bis", None))
        if (von is None) != (bis is None):
            raise serializers.ValidationError("Ein Zeitraum braucht Beginn und Ende — oder keines von beiden.")
        if von is not None and bis < von:
            raise serializers.ValidationError({"bis": "Das Ende liegt vor dem Beginn."})
        return daten


class PensumSerializer(serializers.ModelSerializer):
    person_name = serializers.CharField(source="person.name", read_only=True)
    # Was diese Person auf dieses Paket schon gebucht hat — gegen ihr Pensum.
    # Aus dem Kontext (`sekunden_je_paket_und_person`), einmal für alle
    # gerechnet; ohne Kontext steht 0 da.
    gebuchte_sekunden = serializers.SerializerMethodField()

    class Meta:
        model = Pensum
        fields = ["id", "paket", "person", "person_name", "stunden", "strang", "gebuchte_sekunden"]

    def get_gebuchte_sekunden(self, pensum):
        summen = self.context.get("sekunden_je_paket_und_person", {})
        return summen.get((pensum.paket_id, pensum.person_id), 0)


class ArbeitspaketSerializer(serializers.ModelSerializer):
    unteraufgaben = UnteraufgabeSerializer(many=True, read_only=True)
    pensen = serializers.SerializerMethodField()
    # Gebucht, Pensum (Summe über alle Personen, Decimal → Zeichenkette) und
    # der Fortschritt dazwischen. Alles gerechnet, nichts gespeichert.
    gebuchte_sekunden = serializers.SerializerMethodField()
    pensum_stunden = serializers.SerializerMethodField()
    fortschritt = serializers.SerializerMethodField()
    projekt = serializers.IntegerField(source="phase.projekt_id", read_only=True)
    # Ob die Uhr hier laufen darf — und wenn nicht, warum. Der Grund kommt
    # mit, damit die Oberfläche den Satz zeigen kann, statt einen Knopf
    # kommentarlos auszugrauen.
    buchbar = serializers.SerializerMethodField()
    grund_gegen_buchung = serializers.SerializerMethodField()

    class Meta:
        model = Arbeitspaket
        fields = [
            "id", "phase", "projekt", "titel", "beschreibung", "status",
            "reihenfolge", "gebuchte_sekunden", "pensum_stunden", "fortschritt",
            "unteraufgaben", "pensen", "buchbar", "grund_gegen_buchung", "foerderpaket",
        ]

    def validate(self, daten):
        """
        Ein Antragspaket nur aus dem Antrag, den die Phase trägt. Sonst landen
        Stunden bei der Abrechnung in einem Antrag, der diese Phase gar nicht
        bezahlt — und keine Summe zeigte es.

        Zieht das Paket in eine andere Phase, ohne dass ein Antragspaket
        mitgeschickt wird, verliert es seine Zuordnung, wenn sie dort nicht
        mehr passt.
        """
        phase = daten.get("phase", getattr(self.instance, "phase", None))
        if "foerderpaket" in daten:
            foerderpaket = daten["foerderpaket"]
        else:
            foerderpaket = getattr(self.instance, "foerderpaket", None)
            if foerderpaket is not None and "phase" in daten and foerderpaket.antrag_id != phase.foerderantrag_id:
                daten["foerderpaket"] = foerderpaket = None
        if foerderpaket is not None and (phase is None or foerderpaket.antrag_id != phase.foerderantrag_id):
            raise serializers.ValidationError(
                {"foerderpaket": "Dieses Antragspaket gehört nicht zum Förderantrag der Phase."}
            )
        return daten

    def get_pensen(self, paket):
        menge = self._pensen(paket).order_by("person__name")
        return PensumSerializer(menge, many=True, context=self.context).data

    def get_buchbar(self, paket):
        return paket.grund_gegen_buchung() is None

    def get_grund_gegen_buchung(self, paket):
        return paket.grund_gegen_buchung() or ""

    def _pensen(self, paket):
        return paket.pensen.filter(geloescht_am__isnull=True)

    def get_gebuchte_sekunden(self, paket):
        return self.context.get("sekunden_je_paket", {}).get(paket.pk, 0)

    def get_pensum_stunden(self, paket):
        return sum((p.stunden for p in self._pensen(paket)), Decimal("0"))

    def get_fortschritt(self, paket):
        return auswertung.fortschritt(
            self.get_gebuchte_sekunden(paket), self.get_pensum_stunden(paket)
        )


class ProjektphaseSerializer(serializers.ModelSerializer):
    pakete = serializers.SerializerMethodField()

    class Meta:
        model = Projektphase
        fields = [
            "id", "projekt", "titel", "art", "reihenfolge",
            "von", "bis", "stand", "foerderantrag", "kostenrahmen", "pakete",
        ]

    def validate(self, daten):
        von = daten.get("von", getattr(self.instance, "von", None))
        bis = daten.get("bis", getattr(self.instance, "bis", None))
        if von is not None and bis is not None and bis < von:
            raise serializers.ValidationError({"bis": "Das Ende liegt vor dem Beginn."})
        if daten.get("kostenrahmen") is not None and daten["kostenrahmen"] < 0:
            raise serializers.ValidationError({"kostenrahmen": "Der Rahmen kann nicht negativ sein."})
        return daten

    def update(self, phase, daten):
        """
        Wechselt der Antrag, verlieren die Pakete ihre Zuordnung zu den
        Antragspaketen des alten — sonst zeigten sie in einen Antrag, der die
        Phase nicht mehr bezahlt. Zeile für Zeile gespeichert, damit es im
        Änderungsprotokoll steht.
        """
        if "foerderantrag" in daten and daten["foerderantrag"] != phase.foerderantrag:
            for paket in phase.pakete.filter(geloescht_am__isnull=True, foerderpaket__isnull=False):
                paket.foerderpaket = None
                paket.save()
        return super().update(phase, daten)

    def get_pakete(self, phase):
        # Nur die nicht gelöschten: über die Beziehung käme sonst auch weich
        # Gelöschtes mit, weil Django dafür den Basis-Manager nimmt.
        menge = phase.pakete.filter(geloescht_am__isnull=True).order_by("reihenfolge", "titel")
        return ArbeitspaketSerializer(menge, many=True, context=self.context).data


class ProjektSerializer(serializers.ModelSerializer):
    phasen = serializers.SerializerMethodField()
    gebuchte_sekunden = serializers.SerializerMethodField()
    # Ob hier das Auffangpaket liegt („Overhead"). Die Projektseite stellt
    # dieses Projekt quer über die anderen — es gehört zu allen. Abgeleitet
    # aus dem Merkmal am Paket, nicht aus dem Titel: Der wird umbenannt.
    ist_auffang = serializers.SerializerMethodField()

    class Meta:
        model = Projekt
        fields = [
            "id", "titel", "untertitel", "farbe", "reihenfolge",
            "phasen", "gebuchte_sekunden", "ist_auffang",
        ]

    def get_ist_auffang(self, projekt):
        return Arbeitspaket.objects.filter(phase__projekt=projekt, ist_auffang=True).exists()

    def get_phasen(self, projekt):
        menge = projekt.phasen.filter(geloescht_am__isnull=True).order_by(
            "reihenfolge", "titel"
        )
        return ProjektphaseSerializer(menge, many=True, context=self.context).data

    def get_gebuchte_sekunden(self, projekt):
        return self.context.get("sekunden_je_projekt", {}).get(projekt.pk, 0)


# --- Zeit -------------------------------------------------------------------


class ZeitbuchungSerializer(serializers.ModelSerializer):
    # Ohne Angabe bucht man **für sich selbst** — die Person setzt
    # `perform_create` aus der Sitzung. Als Pflichtfeld (so kommt es aus dem
    # Modell) hat sie jedes Nachtragen mit 400 abgewiesen, und die Meldung
    # nannte ein Feld, das im Formular gar nicht vorkommt.
    person = serializers.PrimaryKeyRelatedField(queryset=Nutzer.objects.all(), required=False)
    sekunden = serializers.SerializerMethodField()
    laeuft = serializers.BooleanField(read_only=True)
    paket_titel = serializers.CharField(source="paket.titel", read_only=True)
    projekt_titel = serializers.CharField(source="paket.phase.projekt.titel", read_only=True)
    projekt = serializers.IntegerField(source="paket.phase.projekt_id", read_only=True)
    person_name = serializers.CharField(source="person.name", read_only=True)

    class Meta:
        model = Zeitbuchung
        fields = [
            "id", "person", "person_name", "paket", "paket_titel", "projekt",
            "projekt_titel", "start", "ende", "notiz", "ist_entwurf",
            "sekunden", "laeuft",
        ]
        read_only_fields = ["ist_entwurf"]

    def get_sekunden(self, buchung):
        # Ungerundet. Gerundet wird in der Auswertung, nicht an der Einzelzeile
        # — sonst summieren sich die Rundungsfehler.
        bis = buchung.ende or zeitdienst.timezone.now()
        return max(0, int((bis - buchung.start).total_seconds()))

    def validate(self, daten):
        start = daten.get("start", getattr(self.instance, "start", None))
        ende = daten.get("ende", getattr(self.instance, "ende", None))
        if start and ende and ende <= start:
            raise serializers.ValidationError({"ende": "Das Ende muss nach dem Start liegen."})

        # Nur ein **neu gewähltes** Ziel wird geprüft. Eine Buchung, deren
        # Phase inzwischen abgeschlossen ist, muss weiter änderbar bleiben:
        # Sonst wäre ein Tippfehler in der Uhrzeit für immer eingefroren, und
        # der einzige Ausweg wäre das Löschen der Zeit.
        paket = daten.get("paket")
        if paket is not None and paket != getattr(self.instance, "paket", None):
            if grund := paket.grund_gegen_buchung():
                raise serializers.ValidationError({"paket": grund})
        return daten


# --- Kontakte ---------------------------------------------------------------


class VerlaufseintragSerializer(serializers.ModelSerializer):
    wer_name = serializers.CharField(source="wer.name", read_only=True, default="")
    # Die Kontakteseite bekommt den Verlauf verschachtelt und weiß deshalb
    # selbst, an wem ein Eintrag hängt. Die Eventseite bekommt ihn flach — dort
    # steht ohne diese Namen nur eine Nummer.
    kontakt_name = serializers.CharField(source="kontakt.name", read_only=True, default="")
    organisation_name = serializers.CharField(
        source="organisation.name", read_only=True, default=""
    )
    event_titel = serializers.CharField(source="event.titel", read_only=True, default="")

    class Meta:
        model = Verlaufseintrag
        fields = [
            "id", "kontakt", "kontakt_name", "organisation", "organisation_name",
            "event", "event_titel", "datum", "art", "titel", "text",
            "wer", "wer_name",
        ]
        read_only_fields = ["wer"]

    def validate(self, daten):
        kontakt = daten.get("kontakt", getattr(self.instance, "kontakt", None))
        org = daten.get("organisation", getattr(self.instance, "organisation", None))
        if bool(kontakt) == bool(org):
            raise serializers.ValidationError(
                "Ein Verlaufseintrag gehört zu genau einem — einem Kontakt oder "
                "einer Organisation."
            )
        return daten


class KontaktSerializer(serializers.ModelSerializer):
    organisation_name = serializers.CharField(
        source="organisation.name", read_only=True, default=""
    )
    # Der Titel des Events, auf dem die Person kennengelernt wurde. Ohne ihn
    # stünde in der Kachel eine Zahl, und der Frontend müsste die Eventliste
    # laden, nur um einen Namen anzuzeigen.
    kennengelernt_auf_titel = serializers.CharField(
        source="kennengelernt_auf.titel", read_only=True, default=""
    )
    letzter_kontakt = serializers.SerializerMethodField()
    verlauf = serializers.SerializerMethodField()
    meetings = serializers.SerializerMethodField()

    class Meta:
        model = Kontakt
        fields = [
            "id", "name", "anrede", "funktion", "email", "telefon",
            "organisation", "organisation_name",
            "kennengelernt_auf", "kennengelernt_auf_titel",
            "ball", "offener_punkt", "hintergrund", "anknuepfen", "meiden",
            "letzter_kontakt", "verlauf", "meetings",
        ]

    def get_letzter_kontakt(self, kontakt):
        """
        Wann zuletzt etwas mit dieser Person war — **Verlauf und Meetings**.

        Ein Meeting ist der deutlichste Kontakt, den es gibt; es hier zu
        übergehen ließe eine Person als „seit Monaten nichts" dastehen, obwohl
        man vorige Woche eine Stunde mit ihr geredet hat.
        """
        letzter = kontakt.verlauf.filter(geloescht_am__isnull=True).order_by("-datum").first()
        treffen = kontakt.meetings.filter(geloescht_am__isnull=True).order_by("-datum").first()
        datumsangaben = [x.datum for x in (letzter, treffen) if x]
        return max(datumsangaben) if datumsangaben else None

    def get_verlauf(self, kontakt):
        menge = kontakt.verlauf.filter(geloescht_am__isnull=True).order_by("-datum", "-id")
        return VerlaufseintragSerializer(menge, many=True, context=self.context).data

    def get_meetings(self, kontakt):
        return meetingzeilen(kontakt.meetings)


class OrganisationSerializer(serializers.ModelSerializer):
    kontakte = serializers.SerializerMethodField()
    verlauf = serializers.SerializerMethodField()
    meetings = serializers.SerializerMethodField()

    class Meta:
        model = Organisation
        fields = [
            "id", "name", "kurz", "typ", "stufe", "prioritaet", "nutzen",
            "kontakte", "verlauf", "meetings",
        ]

    def get_kontakte(self, org):
        menge = org.kontakte.filter(geloescht_am__isnull=True).order_by("name")
        return KontaktSerializer(menge, many=True, context=self.context).data

    def get_verlauf(self, org):
        menge = org.verlauf.filter(geloescht_am__isnull=True).order_by("-datum", "-id")
        return VerlaufseintragSerializer(menge, many=True, context=self.context).data

    def get_meetings(self, org):
        """Nur die Meetings, die am Haus selbst hängen.

        Die Meetings der Personen darin kommen über deren eigene Liste mit —
        zusammengeführt wird beim Anzeigen, so wie beim Verlauf auch (siehe
        `frontend/src/basis/kontakte.ts`). Hier beides zu mischen hieße, eine
        Besprechung, bei der das Haus *und* eine Person eingetragen sind,
        zweimal auszuliefern.
        """
        return meetingzeilen(org.meetings)


# --- Events -----------------------------------------------------------------


class EventzielSerializer(serializers.ModelSerializer):
    """Eine Zeile der Hitlist. Sie zeigt auf genau eines von beiden."""

    organisation_name = serializers.CharField(
        source="organisation.name", read_only=True, default=""
    )
    kontakt_name = serializers.CharField(source="kontakt.name", read_only=True, default="")
    # Zu wem die Person gehört. Auf einer Hitlist stehen zehn Namen, und ohne
    # das Haus daneben weiß niemand mehr, wen er da ansprechen wollte.
    kontakt_organisation = serializers.CharField(
        source="kontakt.organisation.name", read_only=True, default=""
    )

    class Meta:
        model = Eventziel
        fields = [
            "id", "event", "organisation", "organisation_name", "kontakt",
            "kontakt_name", "kontakt_organisation", "anliegen", "stand",
            "reihenfolge",
        ]

    def validate(self, daten):
        kontakt = daten.get("kontakt", getattr(self.instance, "kontakt", None))
        org = daten.get("organisation", getattr(self.instance, "organisation", None))
        if bool(kontakt) == bool(org):
            raise serializers.ValidationError(
                "Eine Zeile der Hitlist zeigt auf genau eines — eine Organisation "
                "oder eine Person."
            )
        return daten

    def create(self, daten):
        """
        Steht der Eintrag schon auf der Liste, wird er zurückgegeben statt
        angelegt.

        **Warum kein Fehler:** Zweimal dieselbe Organisation einzutragen ist ein
        Doppelklick, kein Vorhaben. Ein roter Kasten dafür erklärt nichts, was
        die Liste nicht schon zeigt. Die Datenbank weist es trotzdem ab — sie
        ist die Absicherung, nicht die Fehlermeldung.
        """
        vorhanden = Eventziel.objects.filter(
            event=daten["event"],
            organisation=daten.get("organisation"),
            kontakt=daten.get("kontakt"),
        ).first()
        return vorhanden or super().create(daten)


class EventanhangSerializer(serializers.ModelSerializer):
    """Nur lesend, bis auf das Event — siehe `MeetinganhangSerializer`."""

    class Meta:
        model = Eventanhang
        fields = ["id", "event", "name", "groesse", "art", "text", "erstellt_am"]
        read_only_fields = ["name", "groesse", "art", "text", "erstellt_am"]


class EventSerializer(serializers.ModelSerializer):
    ziele = serializers.SerializerMethodField()
    anhaenge = serializers.SerializerMethodField()
    verlauf = serializers.SerializerMethodField()
    teilnehmer_namen = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            "id", "titel", "ort", "von", "bis", "beginn", "ende", "notiz", "teilnehmer",
            "teilnehmer_namen", "ziele", "verlauf", "anhaenge",
        ]

    def get_ziele(self, event):
        # Nur die nicht gelöschten: über die Beziehung käme sonst auch weich
        # Gelöschtes mit, weil Django dafür den Basis-Manager nimmt.
        menge = event.ziele.filter(geloescht_am__isnull=True).order_by("reihenfolge", "id")
        return EventzielSerializer(menge, many=True, context=self.context).data

    def get_anhaenge(self, event):
        menge = event.anhaenge.filter(geloescht_am__isnull=True)
        return EventanhangSerializer(menge, many=True, context=self.context).data

    def get_verlauf(self, event):
        menge = event.verlauf.filter(geloescht_am__isnull=True).order_by("-datum", "-id")
        return VerlaufseintragSerializer(menge, many=True, context=self.context).data

    def get_teilnehmer_namen(self, event):
        return [n.name for n in event.teilnehmer.all()]

    def validate(self, daten):
        von = daten.get("von", getattr(self.instance, "von", None))
        bis = daten.get("bis", getattr(self.instance, "bis", None))
        if von and bis and bis < von:
            raise serializers.ValidationError({"bis": "Das Ende liegt vor dem Anfang."})
        beginn = daten.get("beginn", getattr(self.instance, "beginn", None))
        ende = daten.get("ende", getattr(self.instance, "ende", None))
        if ende and not beginn:
            raise serializers.ValidationError({"ende": "Ein Ende braucht einen Beginn."})
        # Nur am selben Tag zu prüfen: Über mehrere Tage darf 10:00 am letzten
        # vor 18:00 am ersten liegen.
        if beginn and ende and (not bis or bis == von) and ende <= beginn:
            raise serializers.ValidationError({"ende": "Das Ende liegt vor dem Beginn."})
        return daten


# --- Meetings ---------------------------------------------------------------


def meetingzeilen(menge):
    """
    Meetings in der kurzen Form, wie sie im Verlauf einer Person oder eines
    Hauses stehen: Datum, Titel, und ob schon ein Protokoll da ist.

    **Ohne die Texte.** Auf der Kontakteseite steht das Meeting als Zeile mit
    einem Knopf daneben; die Mitschrift dort mitzuliefern hieße, den Verlauf
    einer Organisation mit zwanzig Protokollen zu laden, um zwanzig
    Überschriften anzuzeigen.
    """
    treffer = menge.filter(geloescht_am__isnull=True).order_by("-datum", "-id")
    return [
        {
            "id": m.id,
            "titel": m.titel,
            "datum": m.datum,
            "hat_protokoll": m.abschnitte.filter(geloescht_am__isnull=True).exists(),
        }
        for m in treffer
    ]


class MeetingabschnittSerializer(serializers.ModelSerializer):
    class Meta:
        model = Meetingabschnitt
        fields = ["id", "meeting", "ueberschrift", "text", "reihenfolge"]


class MeetinganhangSerializer(serializers.ModelSerializer):
    """
    Nur lesend, bis auf das Meeting. Name, Größe, Art und Text setzt das
    Hochladen selbst (siehe `MeetinganhangViewSet.create`) — sie beschreiben
    die Datei, und die kommt nicht als JSON.
    """

    class Meta:
        model = Meetinganhang
        fields = ["id", "meeting", "name", "groesse", "art", "text", "erstellt_am"]
        read_only_fields = ["name", "groesse", "art", "text", "erstellt_am"]


class MeetingSerializer(serializers.ModelSerializer):
    """
    Ein Meeting samt Protokoll und den Namen der Beteiligten.

    Die Namen kommen mit, weil die Liste sonst Nummern zeigte und für jede
    Zeile die Kontakte nachladen müsste. Geschrieben wird über `kontakte`,
    `organisationen` und `teilnehmer` — die Namenlisten sind nur lesbar.
    """

    abschnitte = serializers.SerializerMethodField()
    anhaenge = serializers.SerializerMethodField()
    personen = serializers.SerializerMethodField()
    haeuser = serializers.SerializerMethodField()
    teilnehmer_namen = serializers.SerializerMethodField()

    class Meta:
        model = Meeting
        fields = [
            "id", "titel", "datum", "uhrzeit", "ort",
            "kontakte", "personen", "organisationen", "haeuser",
            "teilnehmer", "teilnehmer_namen",
            "vorbereitung", "mitschrift", "abschnitte", "anhaenge",
        ]
        # Ohne Uhrzeit kein Kalendereintrag mit Uhrzeit. Pflicht beim Anlegen,
        # und beim Ändern darf sie nicht geleert werden. Ein PATCH, das nur die
        # Mitschrift schickt, geht bei einem alten Meeting ohne Uhrzeit
        # trotzdem durch — sonst ließe es sich nicht mehr weiterschreiben.
        extra_kwargs = {"uhrzeit": {"required": True, "allow_null": False}}

    def get_abschnitte(self, meeting):
        # Nur die nicht gelöschten: über die Beziehung käme sonst auch weich
        # Gelöschtes mit, weil Django dafür den Basis-Manager nimmt.
        menge = meeting.abschnitte.filter(geloescht_am__isnull=True).order_by(
            "reihenfolge", "id"
        )
        return MeetingabschnittSerializer(menge, many=True, context=self.context).data

    def get_anhaenge(self, meeting):
        menge = meeting.anhaenge.filter(geloescht_am__isnull=True)
        return MeetinganhangSerializer(menge, many=True, context=self.context).data

    def get_personen(self, meeting):
        return [
            {
                "id": k.id,
                "name": k.name,
                # Die Rolle geht in den Auftrag an das LLM: „Julia (Steuer-
                # beraterin)" ordnet einen Satz im Transkript anders ein als
                # bloß „Julia".
                "funktion": k.funktion,
                # Das Haus dahinter — ohne es steht in der Zeile ein Name, den
                # ein halbes Jahr später niemand mehr einordnet.
                "organisation_name": k.organisation.name if k.organisation else "",
            }
            for k in meeting.kontakte.all()
        ]

    def get_haeuser(self, meeting):
        return [{"id": o.id, "name": o.name} for o in meeting.organisationen.all()]

    def get_teilnehmer_namen(self, meeting):
        return [n.name for n in meeting.teilnehmer.all()]


# --- Finanzen ---------------------------------------------------------------


class KontostandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Kontostand
        fields = ["id", "datum", "betrag"]


class FixkostenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Fixkosten
        fields = ["id", "gueltig_ab", "betrag"]


class MonatskostenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Monatskosten
        fields = ["id", "monat", "betrag"]


# --- Protokoll --------------------------------------------------------------


class ProtokollSerializer(serializers.ModelSerializer):
    class Meta:
        model = Protokolleintrag
        fields = [
            "id", "zeitpunkt", "nutzer_text", "modell", "objekt_id",
            "objekt_text", "aktion", "aenderungen",
        ]

    def to_representation(self, eintrag):
        """
        Das Protokoll hält jede Änderung am Nutzer mit alt → neu fest — auch
        Adresse und Geburtsdatum. Gelesen werden darf es von allen; die
        Stammdaten darin nur, wer sie auch am Nutzer selbst sähe.
        """
        daten = super().to_representation(eintrag)
        if eintrag.modell != Nutzer._meta.label or not daten.get("aenderungen"):
            return daten
        anfrage = self.context.get("request")
        betroffen = Nutzer(pk=int(eintrag.objekt_id))
        if not berechtigung.darf_stammdaten_sehen(anfrage.user if anfrage else None, betroffen):
            daten["aenderungen"] = {
                feld: wert
                for feld, wert in daten["aenderungen"].items()
                if feld not in NutzerSerializer.STAMMDATEN
            }
        return daten


# --- Wünsche und Fehler -----------------------------------------------------


class RueckmeldungSerializer(serializers.ModelSerializer):
    """
    Melden darf jeder; Stand, Antwort und Version setzt nur ein Admin.

    Die Prüfung steht **hier** und nicht nur im ViewSet, weil sie feldweise ist:
    Ein Melder darf seinen eigenen Eintrag noch nachschärfen, aber nicht
    nebenbei auf „erledigt" setzen. Wer was darf, kommt aus
    `socos/berechtigung.py` — hier steht nur, auf welche Felder es sich bezieht.
    """

    #: Was nur ein Admin schreiben darf. Als Liste und nicht dreimal in einer
    #: Bedingung: Beim vierten Feld wird die Bedingung vergessen.
    ADMINFELDER = ("stand", "antwort", "erledigt_in")

    melder_name = serializers.CharField(source="melder.name", read_only=True, default="")
    melder_initialen = serializers.CharField(
        source="melder.initialen", read_only=True, default=""
    )
    melder_farbe = serializers.CharField(source="melder.farbe", read_only=True, default="")

    class Meta:
        model = Rueckmeldung
        fields = [
            "id", "art", "titel", "text", "stand", "antwort", "erledigt_in",
            "melder", "melder_name", "melder_initialen", "melder_farbe",
            "erstellt_am", "geaendert_am",
        ]
        # Der Melder ist, wer schickt — nicht, wen das Formular mitschickt.
        read_only_fields = ["id", "melder", "erstellt_am", "geaendert_am"]

    def _nutzer(self):
        anfrage = self.context.get("request")
        return anfrage.user if anfrage else None

    def validate(self, daten):
        gesetzt = [f for f in self.ADMINFELDER if f in daten]
        if gesetzt and not berechtigung.darf_rueckmeldung_verwalten(self._nutzer()):
            raise serializers.ValidationError(
                {gesetzt[0]: "Den Stand einer Rückmeldung setzt ein Admin."}
            )
        return daten

    def create(self, daten):
        daten["melder"] = self._nutzer()
        return super().create(daten)


class AufgabeSerializer(serializers.ModelSerializer):
    """
    Die Tafel. Leere `personen` heißen „Allgemein" — ein gewöhnlicher,
    schreibbarer Wert, kein Sonderfall.

    Anders als beim Melder einer Rückmeldung sind die Personen hier **nicht**
    der Absender: Eine Aufgabe schreibt man dem anderen auf die Tafel, das ist
    der ganze Zweck. Wer sie angelegt hat, steht im Änderungsprotokoll.

    `ist_idee` ist ein gewöhnliches schreibbares Feld — „das machen wir" ist
    genau ein PATCH darauf. Keine eigene Aktion `/uebernehmen/` daneben: Sie
    täte dasselbe und wäre ein zweiter Weg zum selben Zustand.

    Namen und Kürzel liefert die Aufgabe nicht mit: Die Oberfläche hat das
    Team ohnehin geladen und schlägt dort nach.

    **Meeting und Kontakte dagegen schon** (`meeting_zeile`,
    `kontakte_zeilen`): Die hat die Tafel nicht geladen, und es wären bei
    jeder Aufgabe zwei Abfragen mehr, um eine Überschrift und zwei Namen zu
    zeigen. Geschrieben wird über `meeting` und `kontakte`.

    Was weich gelöscht ist, taucht in beiden nicht mehr auf — die Zuordnung
    bleibt aber in der Datenbank stehen und ist mit dem Wiederherstellen
    wieder da.
    """

    # Ausdrücklich über `objects`, also nur Aktives: Ein gelöschtes Meeting
    # oder ein gelöschter Kontakt wird abgelehnt, statt still angehängt zu
    # werden und danach unsichtbar zu sein.
    meeting = serializers.PrimaryKeyRelatedField(
        queryset=Meeting.objects.all(), allow_null=True, required=False
    )
    kontakte = serializers.PrimaryKeyRelatedField(
        queryset=Kontakt.objects.all(), many=True, required=False
    )
    meeting_zeile = serializers.SerializerMethodField()
    kontakte_zeilen = serializers.SerializerMethodField()

    class Meta:
        model = Aufgabe
        fields = [
            "id", "text", "personen", "prioritaet", "erledigt",
            "frist", "ist_idee", "meeting", "meeting_zeile",
            "kontakte", "kontakte_zeilen", "erstellt_am", "geaendert_am",
        ]
        read_only_fields = ["id", "erstellt_am", "geaendert_am"]

    def _aktives_meeting(self, aufgabe):
        # Der Vorwärtsverweis geht über den Basis-Manager und liefert auch ein
        # weich gelöschtes Meeting — deshalb hier die Prüfung.
        meeting = aufgabe.meeting
        return meeting if meeting is not None and not meeting.ist_geloescht else None

    def _aktive_kontakte(self, aufgabe):
        # Über `.all()` und nicht `.filter(...)`, damit das `prefetch_related`
        # im ViewSet greift; gefiltert wird hier in Python.
        return [k for k in aufgabe.kontakte.all() if not k.ist_geloescht]

    def to_representation(self, aufgabe):
        daten = super().to_representation(aufgabe)
        # Sonst stünde in `meeting` noch die Nummer eines gelöschten Meetings,
        # während `meeting_zeile` schon leer ist — und wer die Aufgabe so
        # zurückschickt, wie er sie bekommen hat, bekäme eine 400.
        if self._aktives_meeting(aufgabe) is None:
            daten["meeting"] = None
        daten["kontakte"] = [k.id for k in self._aktive_kontakte(aufgabe)]
        return daten

    def get_meeting_zeile(self, aufgabe):
        meeting = self._aktives_meeting(aufgabe)
        if meeting is None:
            return None
        return {"id": meeting.id, "titel": meeting.titel, "datum": meeting.datum.isoformat()}

    def get_kontakte_zeilen(self, aufgabe):
        return [
            {
                "id": k.id,
                "name": k.name,
                "organisation": k.organisation.name if k.organisation else "",
            }
            for k in sorted(self._aktive_kontakte(aufgabe), key=lambda k: k.name.casefold())
        ]

    @staticmethod
    def _kontaktstand(aufgabe):
        # Verglichen wird über die Nummer, ins Protokoll geht der Name: Zwei
        # Kontakte gleichen Namens gegeneinander zu tauschen ist auch eine
        # Änderung.
        return sorted(
            ((k.name, k.pk) for k in aufgabe.kontakte.filter(geloescht_am__isnull=True)),
            key=lambda paar: (paar[0].casefold(), paar[1]),
        )

    def update(self, aufgabe, daten):
        """
        Wer die Personen oder Kontakte geändert hat, schreibt das Protokoll
        hier selbst.

        **Warum nicht über die Signale in `protokoll.py`:** Die sehen nur die
        Spalten der Tabelle, und eine Menge ist keine. Ein allgemeines
        `m2m_changed` wäre der breitere Weg, feuert aber auch beim Einspielen
        einer Sicherung — ohne ein `raw`, an dem man das erkennen könnte — und
        schriebe dann für jede Zuordnung einen Eintrag, den niemand gemacht hat.

        Das Meeting braucht das nicht: Es ist eine Spalte und läuft über die
        Signale mit.

        **Die Kontakte mit Namen, nicht mit Nummern:** Wer das Protokoll liest,
        hat keine Liste daneben, in der er eine Kontaktnummer nachschlagen
        könnte — und ist der Kontakt später gelöscht, fände er ihn auch nicht
        mehr.
        """
        vorher = sorted(aufgabe.personen.values_list("pk", flat=True))
        kontakte_vorher = self._kontaktstand(aufgabe)
        aufgabe = super().update(aufgabe, daten)
        nachher = sorted(aufgabe.personen.values_list("pk", flat=True))
        kontakte_nachher = self._kontaktstand(aufgabe)

        aenderungen = {}
        if vorher != nachher:
            aenderungen["personen"] = {"alt": vorher, "neu": nachher}
        if kontakte_vorher != kontakte_nachher:
            aenderungen["kontakte"] = {
                "alt": [name for name, _ in kontakte_vorher],
                "neu": [name for name, _ in kontakte_nachher],
            }
        if aenderungen:
            Protokolleintrag.schreiben(aufgabe, Protokolleintrag.Aktion.GEAENDERT, aenderungen)
        return aufgabe

    def validate_text(self, text):
        """
        Eine leere Zeile ist keine Aufgabe. Geprüft hier und nicht erst in der
        Ansicht: Ein Enter auf einem leeren Feld darf keinen Zettel erzeugen,
        den danach niemand mehr findet, weil er nichts anzeigt.
        """
        text = text.strip()
        if not text:
            raise serializers.ValidationError("Ohne Text ist es keine Aufgabe.")
        return text


# --- Module: Praktikantenstellen ---------------------------------------------


class PraktikumsthemaSerializer(serializers.ModelSerializer):
    """
    Ein Praktikumsthema samt dem Auftrag an das LLM.

    Der Auftrag kommt fertig mit, statt auf Knopfdruck geholt zu werden:
    Safari lässt in die Zwischenablage nur schreiben, solange der Klick noch
    „frisch" ist — nach einer Anfrage an den Server ist er das nicht mehr.
    """

    auftrag = serializers.SerializerMethodField()

    class Meta:
        model = Praktikumsthema
        fields = [
            "id", "titel", "kurzbeschreibung", "punkte", "ausschreibung", "auftrag", "archiviert_am",
            "geaendert_am",
        ]
        read_only_fields = ["geaendert_am"]

    def get_auftrag(self, thema):
        return ausschreibung.auftrag(thema)

    def validate_ausschreibung(self, text):
        """
        Abgewiesen wird hier und nicht erst beim PDF: Beim Speichern sitzt man
        vor dem Text und kann kürzen. Beim PDF stünde man mit einem Aushang da,
        der nicht auf die Seite passt.
        """
        if len(text) > ausschreibung.HOECHSTENS:
            raise serializers.ValidationError(
                f"Das sind über {ausschreibung.HOECHSTENS} Zeichen — für einen Aushang viel zu lang."
            )
        if not ausschreibung.passt(text):
            raise serializers.ValidationError(
                "Die Ausschreibung passt auch in kleinerer Schrift nicht auf eine Seite. "
                "Kürze sie — oder bitte das LLM darum."
            )
        return text


class NebenaufgabeSerializer(serializers.ModelSerializer):
    """Ein To-Do für Praktikanten — Titel, ein paar Sätze, wie groß es ist."""

    class Meta:
        model = Nebenaufgabe
        fields = ["id", "titel", "beschreibung", "umfang", "erledigt_am", "geaendert_am"]
        read_only_fields = ["geaendert_am"]


# --- Module: Designentscheidungen ---------------------------------------------------


class DesignentscheidungSerializer(serializers.ModelSerializer):
    """
    Ein Entwurf darf halb leer sein — an ihm wird gedacht. **Was als
    entschieden gilt, muss sich selbst tragen**: das Datum, die Entscheidung,
    ihre Begründung und ein Satz zur Sicherheit. Das ist genau, wonach ein
    Auditor fragt, und eine Lücke hier fiele erst im Audit auf.

    Zur Sicherheit wird ein Satz verlangt, auch wenn er „keine Auswirkung"
    lautet: Ein leeres Feld lässt offen, ob jemand darüber nachgedacht hat.

    **`fehlt` geht mit hinaus**, damit die Seite vor dem Umstellen zeigen
    kann, was noch fehlt — aus derselben Liste, mit der hier abgewiesen wird.
    Eine zweite Liste im Frontend liefe beim nächsten Pflichtfeld auseinander.
    """

    PFLICHT_WENN_ENTSCHIEDEN = {
        "entschieden_am": "Wann wurde entschieden?",
        "entscheidung": "Was wurde entschieden?",
        "begruendung": "Warum so? Ohne Begründung ist es keine nachvollziehbare Entscheidung.",
        "sicherheit": "Was bedeutet das für die Sicherheit? Auch „keine Auswirkung, weil …“ ist eine Antwort.",
    }

    kennung = serializers.CharField(read_only=True)
    fehlt = serializers.SerializerMethodField()

    class Meta:
        model = Designentscheidung
        fields = [
            "id", "nummer", "kennung", "titel", "stand", "entschieden_am", "entschieden_von",
            "ausgangslage", "alternativen", "entscheidung", "begruendung", "sicherheit", "verweise",
            "fehlt", "geaendert_am",
        ]
        read_only_fields = ["nummer", "geaendert_am"]

    @classmethod
    def _fehlende(cls, wert):
        """Die Pflichtfelder, die für „entschieden" leer sind. `wert(feld)` liefert den Stand."""
        return {
            feld: meldung
            for feld, meldung in cls.PFLICHT_WENN_ENTSCHIEDEN.items()
            if not (str(wert(feld)).strip() if wert(feld) is not None else "")
        }

    def get_fehlt(self, entscheidung):
        return list(self._fehlende(lambda feld: getattr(entscheidung, feld)))

    def validate(self, daten):
        # Bei einem PATCH steht nur das Geschickte in `daten`; geprüft wird
        # der Stand, der danach gespeichert wäre.
        def wert(feld):
            if feld in daten:
                return daten[feld]
            return getattr(self.instance, feld, None) if self.instance else None

        if wert("stand") in (None, Entscheidungsstand.ENTWURF):
            return daten
        if fehler := self._fehlende(wert):
            raise serializers.ValidationError(fehler)
        return daten


# --- Module: Thoughts (die Lagekarte) ------------------------------------------------------


class LagethemaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lagethema
        fields = ["id", "name", "farbe", "x", "y", "abgeschlossen_am"]

    def validate_abgeschlossen_am(self, wert):
        # Abschließen nimmt das Thema mit allen Schritten von der Karte. Ein
        # offener Schritt verschwände dabei mit, und niemand sähe ihn wieder.
        if wert and self.instance and Lageschritt.objects.filter(thema=self.instance, status="offen").exists():
            raise serializers.ValidationError("Erst alle Schritte erledigen — sonst verschwände Offenes mit.")
        return wert


class LageschrittSerializer(serializers.ModelSerializer):
    """
    Ein Schritt. `haengt_an` gibt es nur beim Anlegen: „Nächster Schritt"
    legt den Schritt **und** die Verbindung zum Vorgänger an — in einem Zug,
    damit nie ein neuer Schritt ohne seinen Pfeil dasteht, weil die zweite
    Anfrage gescheitert ist.
    """

    haengt_an = serializers.PrimaryKeyRelatedField(
        queryset=Lageschritt.objects.all(), write_only=True, required=False, allow_null=True
    )

    class Meta:
        model = Lageschritt
        fields = ["id", "thema", "titel", "art", "status", "frist", "notiz", "x", "y", "haengt_an"]

    def create(self, daten):
        vorgaenger = daten.pop("haengt_an", None)
        schritt = super().create(daten)
        if vorgaenger is not None:
            Lageverbindung.objects.create(von=vorgaenger, nach=schritt)
        return schritt

    def update(self, schritt, daten):
        daten.pop("haengt_an", None)
        return super().update(schritt, daten)


class LageverbindungSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lageverbindung
        fields = ["id", "von", "nach", "text"]
        # Die Einschränkung am Modell gilt nur unter den lebenden; DRF liest
        # daraus sonst einen Prüfer, der auch gelöste Verbindungen mitzählt.
        validators = []

    def validate(self, daten):
        alt = self.instance
        von = daten.get("von", alt.von if alt else None)
        nach = daten.get("nach", alt.nach if alt else None)
        if von == nach:
            raise serializers.ValidationError("Ein Schritt kann nicht an sich selbst hängen.")
        doppelt = Lageverbindung.objects.filter(von=von, nach=nach)
        if alt:
            doppelt = doppelt.exclude(pk=alt.pk)
        if doppelt.exists():
            raise serializers.ValidationError("Diese Verbindung gibt es schon.")
        if lagekarte.ergaebe_kreis(von.pk, nach.pk, ohne_id=alt.pk if alt else None):
            raise serializers.ValidationError("Das ergäbe einen Kreis — dann wartet alles aufeinander.")
        return daten


# --- Module: Förderungen ----------------------------------------------------


def _geld(werte: dict) -> dict:
    """Decimal als Zeichenkette, wie alles Geld in der Schnittstelle."""
    return {k: str(v) for k, v in werte.items()}


class FoerderstundenSerializer(serializers.ModelSerializer):
    # Initialen des Nutzers oder der Name — damit die Seite nicht selbst
    # entscheidet, welches von beiden gilt.
    name = serializers.CharField(read_only=True)

    class Meta:
        model = Foerderstunden
        fields = ["id", "paket", "nutzer", "person", "name", "stunden"]
        # Sonst prüfte DRF den Namen als Pflichtfeld, bevor `validate` sagen
        # kann, dass ein Nutzer genügt.
        extra_kwargs = {"person": {"required": False}}

    def validate_stunden(self, wert):
        if wert < 0:
            raise serializers.ValidationError("Stunden sind nicht negativ.")
        return wert

    def validate(self, daten):
        nutzer = daten.get("nutzer", self.instance.nutzer if self.instance else None)
        person = daten.get("person", self.instance.person if self.instance else "").strip()
        # Wer einen Nutzer wählt, löscht damit den Namen — und umgekehrt. Sonst
        # müsste die Seite beim Umstellen immer beide Felder mitschicken.
        if "nutzer" in daten and nutzer is not None:
            person = ""
        elif "person" in daten and person:
            nutzer = None
        if (nutzer is None) == (not person):
            raise serializers.ValidationError({"person": "Entweder ein Nutzer oder ein Name."})
        daten["nutzer"], daten["person"] = nutzer, person
        return daten


class FoerderkapazitaetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foerderkapazitaet
        fields = ["id", "nutzer", "stunden_je_monat"]

    def validate_stunden_je_monat(self, wert):
        if wert < 0:
            raise serializers.ValidationError("Stunden sind nicht negativ.")
        return wert

    def validate_nutzer(self, nutzer):
        # Hier und nicht erst in der Datenbank: Deren Einschränkung käme als
        # 500 zurück, nicht als Satz.
        andere = Foerderkapazitaet.objects.filter(nutzer=nutzer)
        if self.instance is not None:
            andere = andere.exclude(pk=self.instance.pk)
        if andere.exists():
            raise serializers.ValidationError(f"Für {nutzer.name} steht schon eine Kapazität.")
        return nutzer


class ProjektkostenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Projektkosten
        fields = ["id", "phase", "text", "betrag", "erstellt_am"]
        read_only_fields = ["erstellt_am"]

    def update(self, kosten, daten):
        # Die Phase steht mit dem Anlegen fest; eine umgehängte Rechnung
        # verschwände aus der einen Summe und tauchte still in einer anderen auf.
        daten.pop("phase", None)
        return super().update(kosten, daten)


class FoerderpostenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foerderposten
        fields = ["id", "antrag", "paket", "bezeichnung", "betrag", "reihenfolge"]

    def validate(self, daten):
        antrag = daten.get("antrag", self.instance.antrag if self.instance else None)
        paket = daten.get("paket", self.instance.paket if self.instance else None)
        if paket is not None and paket.antrag_id != antrag.id:
            raise serializers.ValidationError({"paket": "Das Paket gehört zu einem anderen Antrag."})
        if daten.get("betrag") is not None and daten["betrag"] < 0:
            raise serializers.ValidationError({"betrag": "Ein Betrag ist nicht negativ."})
        return daten


class FoerderabschnittSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foerderabschnitt
        fields = ["id", "antrag", "titel", "text", "reihenfolge"]


class FoerderpaketSerializer(serializers.ModelSerializer):
    stunden = serializers.SerializerMethodField()
    kosten = serializers.SerializerMethodField()

    class Meta:
        model = Foerderpaket
        fields = ["id", "antrag", "titel", "ziel", "ergebnis", "von", "bis", "betrag", "reihenfolge", "stunden", "kosten"]

    def get_stunden(self, paket):
        stunden = sorted(foerderung.lebende_stunden(paket), key=lambda s: (s.name, s.id))
        return FoerderstundenSerializer(stunden, many=True).data

    def get_kosten(self, paket):
        # Der Antrag kommt aus dem Kontext, wenn das Paket mit ihm geholt
        # wird — sonst zöge jedes Paket ihn einzeln nach.
        antrag = self.context.get("antrag") or paket.antrag
        return _geld(foerderung.paketkosten(paket, antrag))

    def validate(self, daten):
        # Hier und nicht erst in der Datenbank: Deren Einschränkung käme als
        # 500 zurück, nicht als Satz, der sagt, was falsch ist.
        von = daten.get("von", self.instance.von if self.instance else 1)
        bis = daten.get("bis", self.instance.bis if self.instance else von)
        if bis < von:
            raise serializers.ValidationError({"bis": "Das Paket endet, bevor es anfängt."})
        if daten.get("betrag") is not None and daten["betrag"] < 0:
            raise serializers.ValidationError({"betrag": "Ein Betrag ist nicht negativ."})
        return daten


# Wie die Planungsdaten in einer Fehlermeldung heißen — „Die Entscheidung
# liegt vor der Einreichung."
_PLANNAMEN = {
    "schreiben_ab": ("Der Schreibbeginn", "dem Schreibbeginn"),
    "einreichung": ("Die Einreichung", "der Einreichung"),
    "entscheidung": ("Die Entscheidung", "der Entscheidung"),
}


class FoerderantragSerializer(serializers.ModelSerializer):
    """
    Ein Antrag samt Paketen und dem, was daraus gerechnet wird — Summe,
    Laufzeit, Reife. `zeichen` sagt der Seite, was das Formular höchstens nimmt,
    damit die Zahl nur in `services/foerderung.py` steht.
    """

    abschnitte = serializers.SerializerMethodField()
    pakete = serializers.SerializerMethodField()
    posten = serializers.SerializerMethodField()
    kosten = serializers.SerializerMethodField()
    summe = serializers.SerializerMethodField()
    laufzeit = serializers.SerializerMethodField()
    # Wie viele Monate der Förderzeitraum hat und wo das letzte Paket endet —
    # gerechnet hier, damit die Seite die Monate nicht ein zweites Mal zählt.
    rahmen = serializers.SerializerMethodField()
    paketende = serializers.SerializerMethodField()
    reife = serializers.SerializerMethodField()
    zeichen = serializers.SerializerMethodField()
    # Ob die Stunden Geld sind. Die Regel steht in `services/foerderung.py`;
    # die Seite liest sie, statt die Rolle selbst zu deuten.
    stunden_sind_geld = serializers.SerializerMethodField()

    class Meta:
        model = Foerderantrag
        fields = [
            "id", "programm", "nummer", "titel", "stand", "foerderwerber", "rolle", "beginn", "ende",
            "schreiben_ab", "einreichung", "entscheidung", "prioritaet", "vermerk",
            "beschreibung", "datenbedarf",
            "stundensatz", "gemeinkosten", "foerderquote",
            "abschnitte", "pakete", "posten", "kosten", "summe", "laufzeit", "rahmen", "paketende", "reife", "zeichen", "stunden_sind_geld",
            "geaendert_am",
        ]
        read_only_fields = ["geaendert_am"]

    def get_abschnitte(self, antrag):
        return FoerderabschnittSerializer(foerderung.lebende_abschnitte(antrag), many=True).data

    def get_pakete(self, antrag):
        pakete = sorted(foerderung.lebende_pakete(antrag), key=lambda p: (p.reihenfolge, p.id))
        return FoerderpaketSerializer(pakete, many=True, context={**self.context, "antrag": antrag}).data

    def get_posten(self, antrag):
        posten = sorted(foerderung.lebende_posten(antrag), key=lambda p: (p.reihenfolge, p.id))
        return FoerderpostenSerializer(posten, many=True).data

    def get_kosten(self, antrag):
        return _geld(foerderung.kosten(antrag))

    def get_stunden_sind_geld(self, antrag):
        return foerderung.stunden_kosten_geld(antrag)

    def validate(self, daten):
        for feld in ("stundensatz", "gemeinkosten", "foerderquote"):
            if daten.get(feld) is not None and daten[feld] < 0:
                raise serializers.ValidationError({feld: "Der Wert ist nicht negativ."})
        if daten.get("foerderquote") is not None and daten["foerderquote"] > 100:
            raise serializers.ValidationError({"foerderquote": "Mehr als 100 % gibt es nicht."})
        beginn = daten.get("beginn", getattr(self.instance, "beginn", None))
        ende = daten.get("ende", getattr(self.instance, "ende", None))
        if ende is not None and beginn is None:
            raise serializers.ValidationError({"ende": "Ohne Beginn gibt es kein Ende."})
        if ende is not None and ende < beginn:
            raise serializers.ValidationError({"ende": "Das Ende liegt vor dem Beginn."})
        # Zehn Jahre sind kein Förderzeitraum, sondern ein Tippfehler im Jahr —
        # und die Achse bekäme 120 Spalten.
        if ende is not None and ende >= foerderung.monate_dazu(beginn, 120):
            raise serializers.ValidationError({"ende": "Ein Förderzeitraum dauert höchstens zehn Jahre."})
        # Schreiben, Einreichen, Entscheiden folgen aufeinander. Die Laufzeit
        # prüft nicht dagegen: Manche Programme lassen ab der Einreichung
        # beginnen, und wer auf eigenes Risiko früher anfängt, plant das so.
        reihe = [
            (feld, daten.get(feld, getattr(self.instance, feld, None)))
            for feld in ("schreiben_ab", "einreichung", "entscheidung")
        ]
        gesetzt = [(feld, tag) for feld, tag in reihe if tag is not None]
        for (feld_vor, vor), (feld, tag) in zip(gesetzt, gesetzt[1:]):
            if tag < vor:
                raise serializers.ValidationError({feld: f"{_PLANNAMEN[feld][0]} liegt vor {_PLANNAMEN[feld_vor][1]}."})
        return daten

    def get_summe(self, antrag):
        return str(foerderung.summe(antrag))

    def get_laufzeit(self, antrag):
        return foerderung.laufzeit(antrag)

    def get_rahmen(self, antrag):
        return foerderung.rahmen(antrag)

    def get_paketende(self, antrag):
        return foerderung.paketende(antrag)

    def get_reife(self, antrag):
        return foerderung.reife(antrag)

    def get_zeichen(self, antrag):
        return foerderung.ZEICHEN


class FoerderfrageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foerderfrage
        fields = ["id", "programm", "frage", "antwort", "beantwortet", "quelle", "reihenfolge", "geaendert_am"]
        read_only_fields = ["geaendert_am"]


class FoerdergeberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foerdergeber
        fields = ["id", "name", "kurz", "link", "beschreibung", "organisation"]


class FoerderprogrammSerializer(serializers.ModelSerializer):
    """
    Das Programm mit allem, was darunter hängt — eine Abfrage für die ganze
    Seite. Geschrieben wird je Teil über dessen eigenen Weg.
    """

    fragen = serializers.SerializerMethodField()
    antraege = serializers.SerializerMethodField()

    class Meta:
        model = Foerderprogramm
        fields = [
            "id", "geber", "name", "stelle", "link", "max_foerderung", "max_monate", "steckbrief",
            "fragen", "antraege",
        ]

    def get_fragen(self, programm):
        fragen = [f for f in programm.fragen.all() if f.geloescht_am is None]
        return FoerderfrageSerializer(sorted(fragen, key=lambda f: (f.reihenfolge, f.id)), many=True).data

    def get_antraege(self, programm):
        antraege = [a for a in programm.antraege.all() if a.geloescht_am is None]
        return FoerderantragSerializer(sorted(antraege, key=lambda a: (a.nummer, a.id)), many=True).data


# --- Module: Stückliste --------------------------------------------------------------


class BauteilbestellungSerializer(serializers.ModelSerializer):
    bauteil_name = serializers.CharField(source="bauteil.name", read_only=True)

    class Meta:
        model = Bauteilbestellung
        fields = ["id", "bauteil", "bauteil_name", "bestellt_am", "menge", "geliefert_am", "notiz"]

    def update(self, bestellung, daten):
        # Das Bauteil steht mit dem Anlegen fest — eine umgehängte Bestellung
        # zöge ihre Lieferung still aus dem einen Lager ins andere.
        daten.pop("bauteil", None)
        return super().update(bestellung, daten)

    def validate(self, daten):
        bestellt = daten.get("bestellt_am", getattr(self.instance, "bestellt_am", None))
        geliefert = daten.get("geliefert_am", getattr(self.instance, "geliefert_am", None))
        if bestellt and geliefert and geliefert < bestellt:
            raise serializers.ValidationError({"geliefert_am": "Geliefert vor der Bestellung?"})
        return daten


class BauteilproduktSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bauteilprodukt
        fields = ["id", "bauteil", "name", "hersteller", "link", "preis", "staffeln", "notiz", "gewaehlt"]
        # Gewählt wird über `waehlen/`, das das bisherige im selben Schritt abwählt.
        read_only_fields = ["gewaehlt"]

    def validate_staffeln(self, staffeln):
        """
        [{"ab": 100, "preis": "57.00"}] — „ab" eine ganze Zahl ab 2 (ab 1 ist
        der Grundpreis), jede nur einmal; der Preis als Zeichenkette mit zwei
        Stellen, wie jedes Geld in dieser Anwendung. Sortiert nach „ab".
        """
        from decimal import Decimal, InvalidOperation

        if not isinstance(staffeln, list):
            raise serializers.ValidationError("Eine Liste von Staffeln.")
        sauber = []
        for st in staffeln:
            ab = st.get("ab") if isinstance(st, dict) else None
            if not isinstance(ab, int) or isinstance(ab, bool) or ab < 2:
                raise serializers.ValidationError("„ab“ ist eine ganze Zahl ab 2 — ab 1 gilt der Grundpreis.")
            try:
                preis = Decimal(str(st.get("preis"))).quantize(Decimal("0.01"))
            except (InvalidOperation, TypeError, ValueError):
                raise serializers.ValidationError(f"Der Preis ab {ab} Stück ist kein Betrag.")
            if not preis.is_finite() or preis < 0:
                raise serializers.ValidationError(f"Der Preis ab {ab} Stück ist kein Betrag.")
            sauber.append({"ab": ab, "preis": str(preis)})
        if len({st["ab"] for st in sauber}) != len(sauber):
            raise serializers.ValidationError("Jede Staffel nur einmal.")
        return sorted(sauber, key=lambda st: st["ab"])

    def update(self, produkt, daten):
        daten.pop("bauteil", None)
        return super().update(produkt, daten)


class BauteilSerializer(serializers.ModelSerializer):
    """
    Ein Bauteil mit Bedarf, Unterwegs und Fehlt (`services/stueckliste.zahlen`)
    und dem gewählten Produkt samt Preis je Gerät. Die Geräte der Stückliste
    kommen über den Kontext, sonst wird je Zeile nachgefragt.
    """

    bedarf = serializers.SerializerMethodField()
    unterwegs = serializers.SerializerMethodField()
    fehlt = serializers.SerializerMethodField()
    letzte_bestellung = serializers.SerializerMethodField()
    produkt = serializers.SerializerMethodField()
    preis_je_geraet = serializers.SerializerMethodField()

    class Meta:
        model = Bauteil
        fields = [
            "id", "stueckliste", "schluessel", "baugruppe", "name", "art", "menge", "im_cad", "notiz",
            "bestandteile", "verfolgt", "lager",
            "bedarf", "unterwegs", "fehlt", "letzte_bestellung", "produkt", "preis_je_geraet",
        ]
        read_only_fields = ["schluessel", "im_cad", "bestandteile"]

    def _geraete(self, bauteil):
        return self.context.get("geraete") or bauteil.stueckliste.geraete

    def get_produkt(self, bauteil):
        """Das gewählte Produkt mit dem Stückpreis, der beim Bedarf gilt."""
        from socos.services import stueckliste as dienst

        p = dienst.gewaehltes(bauteil)
        if p is None:
            return None
        return {"id": p.id, "name": p.name, "preis": dienst.preis_fuer(p, bauteil.menge * self._geraete(bauteil))}

    def get_preis_je_geraet(self, bauteil):
        from socos.services import stueckliste as dienst

        return dienst.preis_je_geraet(bauteil, self._geraete(bauteil))

    def update(self, bauteil, daten):
        daten.pop("stueckliste", None)
        return super().update(bauteil, daten)

    def _zahlen(self, bauteil):
        from socos.services import stueckliste as dienst

        if not hasattr(bauteil, "_zahlen"):
            bauteil._zahlen = dienst.zahlen(bauteil, self._geraete(bauteil))
        return bauteil._zahlen

    def get_bedarf(self, bauteil):
        return self._zahlen(bauteil)["bedarf"]

    def get_unterwegs(self, bauteil):
        return self._zahlen(bauteil)["unterwegs"]

    def get_fehlt(self, bauteil):
        return self._zahlen(bauteil)["fehlt"]

    def get_letzte_bestellung(self, bauteil):
        from socos.services import stueckliste as dienst

        daten = [b.bestellt_am for b in dienst.lebende_bestellungen(bauteil)]
        return max(daten) if daten else None


class BauteilDetailSerializer(BauteilSerializer):
    """Die Seite eines Bauteils: dazu seine Produkte und Bestellungen, neueste zuerst."""

    bestellungen = serializers.SerializerMethodField()
    produkte = serializers.SerializerMethodField()

    class Meta(BauteilSerializer.Meta):
        fields = BauteilSerializer.Meta.fields + ["bestellungen", "produkte"]

    def get_produkte(self, bauteil):
        from socos.services import stueckliste as dienst

        return BauteilproduktSerializer(dienst.lebende_produkte(bauteil), many=True).data

    def get_bestellungen(self, bauteil):
        from socos.services import stueckliste as dienst

        return BauteilbestellungSerializer(dienst.lebende_bestellungen(bauteil), many=True).data


class StuecklisteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stueckliste
        fields = ["id", "name", "geraete", "quelle", "abgeglichen_am"]
        read_only_fields = ["quelle", "abgeglichen_am"]


class StuecklisteDetailSerializer(StuecklisteSerializer):
    """
    Die ganze Stückliste in einer Antwort: Teile und — für den Reiter
    „Bestellungen" — alle Bestellungen über alle Teile, neueste zuerst.
    """

    bauteile = serializers.SerializerMethodField()
    verlauf = serializers.SerializerMethodField()
    kosten = serializers.SerializerMethodField()

    class Meta(StuecklisteSerializer.Meta):
        fields = StuecklisteSerializer.Meta.fields + ["bauteile", "verlauf", "kosten"]

    def _bauteile(self, liste):
        if not hasattr(liste, "_bauteile"):
            liste._bauteile = list(
                liste.bauteile.filter(geloescht_am__isnull=True).prefetch_related("bestellungen", "produkte")
            )
        return liste._bauteile

    def get_kosten(self, liste):
        """Was ein Gerät kostet — `services/stueckliste.geraetekosten`."""
        from socos.services import stueckliste as dienst

        return dienst.geraetekosten(self._bauteile(liste), liste.geraete)

    def get_bauteile(self, liste):
        return BauteilSerializer(self._bauteile(liste), many=True, context={"geraete": liste.geraete}).data

    def get_verlauf(self, liste):
        from socos.services import stueckliste as dienst

        alle = [
            {
                "id": b.id, "bauteil": t.id, "bauteil_name": t.name, "bestellt_am": b.bestellt_am,
                "menge": b.menge, "geliefert_am": b.geliefert_am, "notiz": b.notiz,
            }
            for t in self._bauteile(liste)
            for b in dienst.lebende_bestellungen(t)
        ]
        return sorted(alle, key=lambda z: (z["bestellt_am"], z["id"]), reverse=True)
