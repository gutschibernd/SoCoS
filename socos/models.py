"""
Grundmodelle: Nutzer, weiches Löschen, Änderungsprotokoll.

Fachmodelle (Projekt, Projektphase, Arbeitspaket, Zeitbuchung, Kontakte, Finanzen)
kommen in eigenen Dateien und werden hier importiert.
"""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from socos import aktueller_nutzer


# --- Nutzer -----------------------------------------------------------------


class NutzerVerwaltung(BaseUserManager):
    """
    Legt Konten **ohne** Passwort an. Gesetzt wird es danach in einem eigenen
    Schritt — kein Befehl nimmt ein Passwort als Argument entgegen, das stünde
    sonst in der Shell-Historie und in der Prozessliste des Servers.
    """

    use_in_migrations = True

    def create_user(self, email, name="", **felder):
        if not email:
            raise ValueError("Ein Konto braucht eine E-Mail-Adresse.")
        felder.setdefault("neuigkeiten_bis", self._neueste_version())
        nutzer = self.model(email=self.normalize_email(email), name=name, **felder)
        nutzer.set_unusable_password()
        nutzer.save(using=self._db)
        return nutzer

    @staticmethod
    def _neueste_version():
        """
        Ein neues Konto startet auf dem aktuellen Stand der Änderungen.

        Sonst liefe jemand, der heute dazukommt, beim ersten Anmelden durch die
        Neuigkeiten der Monate davor — für ihn ist nichts davon neu, es ist
        einfach die Anwendung. Was er braucht, ist die Doku.

        Der Import steht hier drin und nicht oben: Der Manager läuft in
        Migrationen (`use_in_migrations`), und ein Modul auf Modulebene, das es
        in einer alten Migration noch nicht gab, wäre dort eine Zeitbombe.
        """
        from socos import aenderungen

        return aenderungen.NEUESTE

    def create_superuser(self, email, name="", password=None, **felder):
        felder.setdefault("is_staff", True)
        felder.setdefault("is_superuser", True)
        felder.setdefault("neuigkeiten_bis", self._neueste_version())
        nutzer = self.model(email=self.normalize_email(email), name=name, **felder)
        if password:
            nutzer.set_password(password)
        else:
            nutzer.set_unusable_password()
        nutzer.save(using=self._db)
        return nutzer


class Nutzer(AbstractBaseUser, PermissionsMixin):
    """
    Ein Konto. Angemeldet wird mit der E-Mail-Adresse.

    **Nutzer werden nicht gelöscht, sondern stillgelegt** (`is_active = False`).
    Das weiche Löschen der Fachmodelle gilt hier bewusst nicht: Django hat mit
    `is_active` bereits genau diesen Schalter, und ein zweiter daneben wäre ein
    zweiter Mechanismus, den man beim nächsten Mal verwechselt.
    """

    email = models.EmailField("E-Mail", unique=True)
    name = models.CharField("Name", max_length=120)
    initialen = models.CharField("Initialen", max_length=4, blank=True)
    farbe = models.CharField("Farbe", max_length=7, default="#BFD9CE")

    # Stammdaten aus dem Profil. Adresse und Geburtsdatum sieht nur der Nutzer
    # selbst und ein Admin — durchgesetzt wird das im Serializer, nicht hier.
    funktion = models.CharField("Funktion", max_length=120, blank=True)
    telefon = models.CharField("Telefon", max_length=40, blank=True)
    strasse = models.CharField("Straße", max_length=160, blank=True)
    ort = models.CharField("Ort", max_length=120, blank=True)
    geburtsdatum = models.DateField("Geburtsdatum", null=True, blank=True)

    is_active = models.BooleanField("aktiv", default=True)
    is_staff = models.BooleanField("Admin-Zugang", default=False)
    beigetreten_am = models.DateTimeField("beigetreten am", default=timezone.now)

    # Bis zu welcher Version die Neuigkeiten gesehen wurden (siehe
    # socos/aenderungen.py). Eine Zeichenkette und kein Zeitstempel: Verglichen
    # wird mit der Version, nicht mit dem Moment des Ansehens — sonst
    # entschiede die Uhr des Servers darüber, ob jemand eine Änderung schon
    # kennt, die vor seinem letzten Besuch veröffentlicht wurde.
    neuigkeiten_bis = models.CharField("Neuigkeiten gesehen bis", max_length=20, blank=True)

    # Der geheime Teil des Kalender-Abos (siehe socos/kalender.py). Er *ist*
    # der Zugang: Eine Kalender-App kann sich nicht anmelden, also steht er in
    # der URL. `null` statt leer, weil `unique` sonst an zwei Nutzern ohne Abo
    # scheitert. Angelegt wird er erst, wenn jemand die Seite „Integrationen"
    # öffnet — ein Schlüssel, den niemand kennt, wäre nur eine offene Tür mehr.
    kalenderschluessel = models.CharField(
        "Kalenderschlüssel", max_length=64, null=True, blank=True, unique=True
    )

    # Der Schlüssel des Assistenten (Telegram-Bot, socos/assistent.py) — nur
    # sein SHA-256, nie er selbst. Anders als beim Kalender: Der Kalender-
    # schlüssel öffnet nur das Lesen von Terminen und muss als Link wieder
    # anzeigbar sein; dieser hier schreibt mit den Rechten des Nutzers. Wer
    # eine Sicherung oder einen Datenbankabzug in die Hand bekommt, soll damit
    # nicht auch den Zugang haben. Angezeigt wird er einmal, beim Erzeugen.
    assistentschluessel = models.CharField(
        "Assistentschlüssel (Hash)", max_length=64, null=True, blank=True, unique=True
    )

    # Die eigene Übersicht: welche Bausteine in welcher Reihenfolge, je
    # `{"baustein": "aufgaben", "breit": false}`. Leer heißt: noch nie
    # angepasst — dann gilt der Vorschlag aus der eigenen Nutzung (siehe
    # socos/services/uebersicht.py). Kein eigenes Modell: Es ist eine
    # Einstellung dieses einen Kontos, und eine Tabelle mit einer Zeile je
    # Baustein bräuchte für jedes Verschieben ein Dutzend Schreibvorgänge.
    uebersicht = models.JSONField("Übersicht", default=list, blank=True)

    # Die Schlüssel stehen nicht im Änderungsprotokoll: Das liest jeder Admin,
    # und ein Schlüssel im Klartext dort wäre ein zweiter Weg an das Abo.
    # Die Übersicht auch nicht — sie ist eine Vorliebe, kein Fachbestand, und
    # jedes Verschieben eines Bausteins stünde sonst als Zeile darin.
    protokoll_ohne = ("kalenderschluessel", "assistentschluessel", "uebersicht")

    objects = NutzerVerwaltung()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    class Meta:
        verbose_name = "Nutzer"
        verbose_name_plural = "Nutzer"
        ordering = ["name"]

    def __str__(self):
        return self.name or self.email

    def save(self, *args, **kwargs):
        if not self.initialen and self.name:
            self.initialen = self.initialen_aus_name(self.name)
        super().save(*args, **kwargs)

    @staticmethod
    def initialen_aus_name(name):
        teile = [t for t in name.strip().split() if t]
        return "".join(t[0] for t in teile[:2]).upper() or "NN"


# --- Weiches Löschen --------------------------------------------------------


class AktiveAbfrage(models.QuerySet):
    def delete(self):
        """
        Auch ein `queryset.delete()` löscht weich. Sonst gäbe es einen zweiten,
        stillen Weg an der Regel vorbei — und genau der wird benutzt, wenn es
        schnell gehen muss.

        Bewusst Zeile für Zeile statt als ein `update()`: Nur so greift die
        Prüfung auf geschützte Verweise. Ein Sammel-Update wäre schneller und
        risse dabei Beziehungen auf, die `on_delete=PROTECT` gerade verhindern
        soll. Bei drei Nutzern ist die Geschwindigkeit den Preis nicht wert.
        """
        anzahl = 0
        for objekt in self:
            objekt.delete()
            anzahl += 1
        return anzahl, {self.model._meta.label: anzahl}

    def hart_loeschen(self):
        """Nur für Tests und den Wiedereinspieler einer Sicherung."""
        return super().delete()


class AktiveVerwaltung(models.Manager.from_queryset(AktiveAbfrage)):
    def get_queryset(self):
        return super().get_queryset().filter(geloescht_am__isnull=True)


class Basismodell(models.Model):
    """
    Gemeinsame Grundlage aller Fachmodelle.

    `objects` zeigt nur, was nicht gelöscht ist. `alle_objekte` zeigt alles —
    gebraucht wird das vom Admin, vom Wiederherstellen und von der Sicherung.

    **Achtung:** Über eine Beziehung (`paket.buchungen.all()`) greift Django auf
    den Basis-Manager zu und sieht auch Gelöschtes. Wo das zählt, wird ausdrücklich
    gefiltert.
    """

    erstellt_am = models.DateTimeField("erstellt am", auto_now_add=True)
    geaendert_am = models.DateTimeField("geändert am", auto_now=True)
    geloescht_am = models.DateTimeField("gelöscht am", null=True, blank=True, db_index=True)

    objects = AktiveVerwaltung()
    alle_objekte = models.Manager.from_queryset(AktiveAbfrage)()

    class Meta:
        abstract = True
        # Damit Beziehungen und der Admin nicht über den gefilterten Manager
        # gehen und dabei Gelöschtes unsichtbar machen, wo es gebraucht wird.
        base_manager_name = "alle_objekte"

    @property
    def ist_geloescht(self):
        return self.geloescht_am is not None

    def geschuetzte_verweise(self):
        """
        Was noch auf dieses Objekt zeigt und mit `on_delete=PROTECT` hängt.

        **Warum das von Hand geprüft wird:** `PROTECT` greift nur beim echten
        Löschen. Weiches Löschen ist für die Datenbank ein `UPDATE` — der
        Schutz läuft dabei ins Leere, und ein Projekt ließe sich entfernen,
        obwohl Zeitbuchungen daran hängen. Die wären danach Waisen: in keiner
        Liste mehr sichtbar, aber weiter in der Datenbank und im Nachweis.
        """
        treffer = []
        for beziehung in self._meta.related_objects:
            if beziehung.on_delete is not models.PROTECT:
                continue
            menge = beziehung.related_model._base_manager.filter(
                **{beziehung.field.name: self}
            )
            if hasattr(beziehung.related_model, "geloescht_am"):
                menge = menge.filter(geloescht_am__isnull=True)
            treffer.extend(menge[:5])
        return treffer

    def delete(self, *args, **kwargs):
        """
        Weiches Löschen. Ein hartes gibt es in dieser Anwendung nicht.

        Wirft `ProtectedError`, wenn noch etwas daran hängt — die zentrale
        Fehlerübersetzung macht daraus eine 409 samt Aufzählung dessen, was
        im Weg steht.
        """
        haengt_dran = self.geschuetzte_verweise()
        if haengt_dran:
            raise models.ProtectedError(
                f"„{self}“ wird noch verwendet.", haengt_dran
            )
        self.geloescht_am = timezone.now()
        self.save(update_fields=["geloescht_am", "geaendert_am"])

    def hart_loeschen(self, *args, **kwargs):
        """Nur für Tests und den Wiedereinspieler einer Sicherung."""
        return super().delete(*args, **kwargs)

    def wiederherstellen(self):
        self.geloescht_am = None
        self.save(update_fields=["geloescht_am", "geaendert_am"])


# --- Änderungsprotokoll -----------------------------------------------------


class Protokolleintrag(models.Model):
    """
    Wer, wann, was, alt → neu.

    Protokolleinträge werden nie gelöscht und nie geändert. Sie erben deshalb
    nicht von `Basismodell` — ein weich gelöschter Protokolleintrag wäre ein
    Widerspruch in sich.
    """

    class Aktion(models.TextChoices):
        ANGELEGT = "angelegt", "angelegt"
        GEAENDERT = "geaendert", "geändert"
        GELOESCHT = "geloescht", "gelöscht"
        WIEDERHERGESTELLT = "wiederhergestellt", "wiederhergestellt"

    zeitpunkt = models.DateTimeField("Zeitpunkt", default=timezone.now, db_index=True)
    nutzer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="Nutzer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="protokolleintraege",
    )
    # Der Name bleibt lesbar, auch wenn das Objekt später verschwindet oder
    # umbenannt wird. Ein Protokoll, das auf ein gelöschtes Objekt zeigt und
    # dessen Namen nicht mehr kennt, beantwortet keine Frage.
    nutzer_text = models.CharField("Nutzer (Text)", max_length=160, blank=True)

    modell = models.CharField("Modell", max_length=80, db_index=True)
    objekt_id = models.CharField("Objekt", max_length=40, db_index=True)
    objekt_text = models.CharField("Objekt (Text)", max_length=250, blank=True)

    aktion = models.CharField("Aktion", max_length=20, choices=Aktion.choices)
    aenderungen = models.JSONField("Änderungen", default=dict, blank=True)

    class Meta:
        verbose_name = "Protokolleintrag"
        verbose_name_plural = "Änderungsprotokoll"
        ordering = ["-zeitpunkt", "-id"]
        indexes = [models.Index(fields=["modell", "objekt_id", "-zeitpunkt"])]

    def __str__(self):
        return f"{self.zeitpunkt:%d.%m.%Y %H:%M} · {self.modell} {self.objekt_id} · {self.aktion}"

    @classmethod
    def schreiben(cls, instanz, aktion, aenderungen=None):
        nutzer = aktueller_nutzer.holen()
        text = str(nutzer) if nutzer else ""
        # Im Text und nicht als eigenes Feld: Gelesen wird das Protokoll als
        # Zeile („Bernd · über Assistent"), gefiltert wird danach nicht. Ein
        # Feld hieße eine Migration und eine Spalte mehr in jeder Ansicht.
        if nutzer and (kanal := aktueller_nutzer.kanal()):
            text = f"{text} · über {kanal}"
        return cls.objects.create(
            nutzer=nutzer,
            nutzer_text=text[:160],
            modell=instanz._meta.label,
            objekt_id=str(instanz.pk),
            objekt_text=str(instanz)[:250],
            aktion=aktion,
            aenderungen=aenderungen or {},
        )


# --- Projektstruktur --------------------------------------------------------
#
# Projekt → Projektphase → Arbeitspaket → Unteraufgabe. Vier Ebenen, mehr nicht.
#
# Die mittlere Ebene hieß bis 2026-09-18 „Bereich". Sie heißt jetzt
# Projektphase, weil sie genau das ist: ein Abschnitt, der einen Anfang, ein
# Ende und ein Stundenpensum hat und auf den der nächste folgt. „Bereich"
# klang nach einem Fach im Regal und ließ offen, ob zwei davon nebeneinander
# oder nacheinander laufen.


class Projekt(Basismodell):
    titel = models.CharField("Titel", max_length=160)
    untertitel = models.CharField("Untertitel", max_length=200, blank=True)
    farbe = models.CharField("Farbe", max_length=7, default="#14595F")
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Projekt"
        verbose_name_plural = "Projekte"
        ordering = ["reihenfolge", "titel"]

    def __str__(self):
        return self.titel


class Phasenart(models.TextChoices):
    DEV = "dev", "Entwicklung"
    FIN = "fin", "Finanzierung"
    ZIEL = "ziel", "Ziele"


class Phasenstand(models.TextChoices):
    """
    Drei Werte, nicht ein Ja/Nein. Bis 2026-09-18 gab es nur `abgeschlossen`;
    ob eine Phase erst ansteht oder gerade läuft, war daraus nicht zu sehen —
    und genau das entscheidet auf der Projektseite, was aufgeklappt ist.
    """

    OFFEN = "offen", "offen"
    LAEUFT = "laeuft", "läuft"
    ABGESCHLOSSEN = "abgeschlossen", "abgeschlossen"


class Projektphase(Basismodell):
    projekt = models.ForeignKey(
        Projekt, verbose_name="Projekt", on_delete=models.PROTECT, related_name="phasen"
    )
    titel = models.CharField("Titel", max_length=160)
    art = models.CharField("Art", max_length=8, choices=Phasenart.choices)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    # Die Laufzeit. Beide Felder dürfen leer bleiben: Eine Phase, die erst in
    # zwei Jahren ansteht, hat noch kein Datum, und ein erfundenes wäre
    # schlimmer als keines — es stünde in jeder Hochrechnung.
    von = models.DateField("Beginn", null=True, blank=True)
    bis = models.DateField("Ende", null=True, blank=True)

    # Eine abgeschlossene Phase nimmt keine Zeit mehr an (siehe
    # `grund_gegen_buchung` am Arbeitspaket).
    #
    # **Warum ein eigenes Merkmal und nicht „bis liegt in der Vergangenheit":**
    # Eine Phase läuft regelmäßig über ihr geplantes Ende hinaus. Wäre das
    # Datum die Sperre, fiele die Uhr an einem willkürlichen Morgen aus, ohne
    # dass jemand etwas entschieden hätte.
    stand = models.CharField(
        "Stand", max_length=14, choices=Phasenstand.choices, default=Phasenstand.OFFEN
    )

    # Der Förderantrag, aus dem diese Phase bezahlt wird — „Laborprototypen
    # entwickeln" aus KWF Umsetzung.F&E&I. Leer heißt: keine Förderung dahinter.
    #
    # **Warum ein Verweis und kein zweiter Plan:** Der eingereichte Plan steht
    # im Antrag (Pakete, Monate, Stunden je Person, Ziel und Ergebnis). In der
    # Planung der Phase steht er neben dem, was tatsächlich getan wird — als
    # Maßstab, nicht als Kopie, die beim nächsten Nachbessern am Antrag
    # auseinanderläuft.
    #
    # PROTECT: Ein Antrag, nach dem eine Phase abgerechnet wird, verschwindet
    # nicht still. Erst die Verbindung lösen, dann entfernen.
    foerderantrag = models.ForeignKey(
        "Foerderantrag",
        verbose_name="Förderantrag",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="phasen",
    )

    @property
    def abgeschlossen(self):
        return self.stand == Phasenstand.ABGESCHLOSSEN

    class Meta(Basismodell.Meta):
        verbose_name = "Projektphase"
        verbose_name_plural = "Projektphasen"
        ordering = ["projekt", "reihenfolge", "titel"]

    def __str__(self):
        return f"{self.projekt.titel} · {self.titel}"


class Paketstatus(models.TextChoices):
    """
    Sieben Werte, nicht fünf. „eingereicht" und „zugesagt" sind bei einem
    Förderantrag die entscheidenden Zwischenzustände — genau die, die man
    wissen will.
    """

    OFFEN = "offen", "offen"
    LAEUFT = "laeuft", "läuft"
    EINGEREICHT = "eingereicht", "eingereicht"
    ZUGESAGT = "zugesagt", "zugesagt"
    FERTIG = "fertig", "fertig"
    VERWORFEN = "verworfen", "verworfen"
    OFFENE_FRAGE = "offene_frage", "offene Frage"


#: Auf diese Stände darf die Uhr laufen.
#:
#: „fertig" und „verworfen" fehlen mit Absicht: Wer ein abgeschlossenes Paket
#: in der Liste sieht, bucht früher oder später darauf — und dann steht die
#: Zeit im Nachweis an einem Paket, das seit Monaten zu ist.
#:
#: **Die Liste stand bis 2026-09-18 nur im Frontend** (`basis/start.ts`). Dort
#: ist sie eine Empfehlung: Sie räumt das Auswahlfeld auf, hält aber nichts
#: auf, was an ihr vorbei kommt — ein `POST /api/zeiten/` mit der Paketnummer
#: ging durch. Die Regel steht jetzt hier und wird serverseitig durchgesetzt;
#: das Frontend liest sie weiter, damit gar nicht erst angeboten wird, was
#: hinterher abgelehnt würde.
BUCHBARE_STAENDE = (
    Paketstatus.OFFEN,
    Paketstatus.LAEUFT,
    Paketstatus.EINGEREICHT,
    Paketstatus.ZUGESAGT,
    Paketstatus.OFFENE_FRAGE,
)


class Arbeitspaket(Basismodell):
    phase = models.ForeignKey(
        Projektphase, verbose_name="Projektphase", on_delete=models.PROTECT, related_name="pakete"
    )
    titel = models.CharField("Titel", max_length=250)
    # Hieß bis 2026-09-18 „notiz". Umbenannt, weil das Feld inzwischen den
    # Absatz trägt, der das Paket erklärt — was darin steht, ist die Sache
    # selbst und keine Randbemerkung dazu.
    beschreibung = models.TextField("Beschreibung", blank=True)
    status = models.CharField(
        "Status", max_length=14, choices=Paketstatus.choices, default=Paketstatus.OFFEN
    )
    # Bis 2026-09-18 trug das Paket eine Stufenleiste (Konzept · Umsetzung ·
    # Test · Abschluss, mit Monaten je Stufe), aus der ein Fortschritt
    # gerechnet wurde. Weg, weil sie nichts gemessen hat: Der Stand war eine
    # Schätzung per Klick, und die Monate stammten aus einer Vorlage, die für
    # kein Paket je gestimmt hat. Der Fortschritt kommt jetzt aus den
    # gebuchten Stunden gegen das Pensum (siehe `Pensum` und
    # `auswertung.fortschritt`) — das wird gerechnet, nicht geschätzt.
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    # Hier landet Zeit, die ohne Paketwahl gestartet wurde (siehe
    # `auffangpaket()` unter dieser Klasse). Genau ein Paket trägt das Merkmal.
    #
    # **Warum ein Merkmal am Paket und nicht ein Blick auf den Titel
    # „Overhead":** Ein Titel wird umbenannt, und danach legte der nächste
    # Klick still ein zweites Overhead-Projekt an — zwei Töpfe mit demselben
    # Namen, und in keiner Auswertung fiele das auf. Das Merkmal überlebt jede
    # Umbenennung.
    ist_auffang = models.BooleanField("Auffangpaket", default=False)

    # Das Paket des Antrags, in das die Stunden dieses Pakets bei der
    # Förderabrechnung gehören. Nur ein Paket desselben Antrags, den die Phase
    # trägt (geprüft im Serializer).
    #
    # **Gebucht wird weiter aufs Arbeitspaket.** Die Aufgaben darunter dürfen
    # vom Antrag abweichen, die Stunden nicht: Was hier gebucht ist, ist das,
    # was im Antragspaket abgerechnet wird.
    foerderpaket = models.ForeignKey(
        "Foerderpaket",
        verbose_name="Paket im Förderantrag",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="arbeitspakete",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Arbeitspaket"
        verbose_name_plural = "Arbeitspakete"
        ordering = ["phase", "reihenfolge", "titel"]

    def __str__(self):
        return self.titel

    def grund_gegen_buchung(self):
        """
        Warum auf dieses Paket keine Zeit laufen darf — oder `None`.

        Ein Satz und kein Wahrheitswert: Die Antwort wird dem Nutzer gezeigt,
        und „nicht buchbar" sagt ihm nicht, was er stattdessen tun soll.
        Gerufen wird das überall dort, wo ein Paket als **Ziel** gewählt
        wird — nicht beim Beenden einer laufenden Buchung: Wird eine Phase
        geschlossen, während die Uhr läuft, muss man sie noch stoppen können.
        """
        if self.geloescht_am is not None:
            return "Dieses Arbeitspaket gibt es nicht mehr."
        if self.phase.abgeschlossen:
            return (
                f"Die Projektphase „{self.phase.titel}“ ist abgeschlossen. "
                "Auf ihre Arbeitspakete wird keine Zeit mehr gebucht."
            )
        if self.status not in BUCHBARE_STAENDE:
            return (
                f"Das Arbeitspaket „{self.titel}“ steht auf "
                f"„{self.get_status_display()}“ und nimmt keine Zeit mehr an."
            )
        return None

#: Wie das Projekt heißt, das beim ersten Start ohne Paketwahl entsteht.
AUFFANG_PROJEKT = "Overhead"
# Was hineinfällt, steht im Untertitel — damit niemand ein eigenes Paket
# „Networking" anlegt, das dann neben dem Auffangpaket steht.
AUFFANG_UNTERTITEL = "Networking, Meetings, Gespräche — alles, was zu keinem Paket gehört"
AUFFANG_PHASE = "Laufendes"
AUFFANG_PAKET = "Allgemein"


def auffangpaket():
    """
    Das Paket, auf das die Uhr läuft, wenn niemand ein Paket gewählt hat.

    **Warum es überhaupt eines gibt:** Zeit soll sich aufzeichnen lassen, bevor
    man weiß, wohin sie gehört. Der naheliegende Weg wäre eine Buchung ohne
    Paket (`paket = null`) — genau den gibt es nicht: Dann gäbe es zwei Arten
    von Buchungen, und jede Auswertung, jeder Nachweis und jede Summe müsste
    beide kennen. Stattdessen landet solche Zeit auf einem ganz normalen Paket
    in einem ganz normalen Projekt; beim Clock-out oder später in der Zeitliste
    wird sie umgebucht, wenn sie woanders hingehört.

    **Warum es angelegt wird und nicht eingerichtet werden muss:** Ein Knopf,
    der erst funktioniert, nachdem jemand in der Projektansicht ein Paket
    angelegt und irgendwo als Auffang markiert hat, ist kein Knopf, sondern
    eine Fehlermeldung. Angelegt wird beim ersten Griff, nicht in einer
    Migration — eine Migration legte es auch dort an, wo nie jemand den Knopf
    drückt.

    Gibt es schon ein Projekt „Overhead", wird das benutzt statt ein zweites
    daneben zu stellen.
    """
    paket = Arbeitspaket.objects.filter(ist_auffang=True).order_by("pk").first()
    if paket is not None:
        return paket

    projekt = Projekt.objects.filter(titel__iexact=AUFFANG_PROJEKT).order_by("pk").first()
    if projekt is None:
        projekt = Projekt.objects.create(
            titel=AUFFANG_PROJEKT,
            untertitel=AUFFANG_UNTERTITEL,
            # Hinten in den Auswahllisten: Overhead ist das, was nebenher
            # läuft. Die Projektseite stellt es trotzdem nach oben — quer über
            # die Projekte, weil es zu allen gehört (`ist_auffang` am Projekt).
            reihenfolge=900,
        )
    phase = projekt.phasen.filter(geloescht_am__isnull=True).order_by("pk").first()
    if phase is None:
        phase = Projektphase.objects.create(
            projekt=projekt, titel=AUFFANG_PHASE, art=Phasenart.DEV
        )
    return Arbeitspaket.objects.create(
        phase=phase,
        titel=AUFFANG_PAKET,
        status=Paketstatus.LAEUFT,
        ist_auffang=True,
    )


class Pensum(Basismodell):
    """
    Wie viele Stunden **eine bestimmte Person** für **ein Paket** vorgesehen
    sind. Im Arbeitsplan steht das so: AP02 — BG 270 h, FD 140 h.

    **Warum je Person und nicht eine Zahl am Paket:** „410 Stunden für AP02"
    beantwortet nicht die Frage, die jemand am Morgen wirklich hat — nämlich
    wie viel davon *er selbst* noch offen hat. Eine Gesamtzahl ließe sich
    zwar durch die Zahl der Beteiligten teilen, aber genau das stimmt hier
    nie: Der eine trägt 270 Stunden, der andere 140.

    **Warum ein eigenes Modell und keine JSON-Liste am Paket:** Die Zahl wird
    gegen die gebuchte Zeit derselben Person gerechnet. Das ist eine
    Verknüpfung zum Nutzer, und die gehört in einen Fremdschlüssel — eine
    Nummer in einem JSON-Feld hält niemand davon ab, auf ein gelöschtes Konto
    zu zeigen.

    Es gibt **höchstens einen** Eintrag je Paket und Person. Zwei wären zwei
    Pensen für dieselbe Arbeit, und keine Anzeige könnte entscheiden, welches
    gilt.

    **`strang` macht aus dem Pensum einen Strang eines Praktikanten** (seit
    2026-11-19): Hauptstrang — damit beschäftigt er sich —, oder Nebenstrang.
    Leer heißt: ein gewöhnliches Pensum. Ein eigenes Modell „Strang" wäre
    noch einmal Person × Paket × Stunden gewesen, also dieses hier ein
    zweites Mal; und gebucht wird ohnehin aufs Paket. Das Ziel ist die
    Beschreibung des Pakets, die To-Dos sind seine Unteraufgaben.

    **Wer Praktikant ist, wird daraus gerechnet** — wer mindestens einen
    Strang hat —, nicht an einem Schalter am Konto gesetzt. Ein Schalter
    stünde nach dem Praktikum noch da, und die Liste „Wessen Aufgaben?"
    zeigte jemanden ohne eine einzige Aufgabe.
    """

    class Strang(models.TextChoices):
        KEINER = "", "kein Strang"
        HAUPT = "haupt", "Hauptstrang"
        NEBEN = "neben", "Nebenstrang"

    paket = models.ForeignKey(
        Arbeitspaket,
        verbose_name="Arbeitspaket",
        on_delete=models.PROTECT,
        related_name="pensen",
    )
    person = models.ForeignKey(
        "Nutzer", verbose_name="Person", on_delete=models.PROTECT, related_name="pensen"
    )
    # Decimal, nicht Float: Stunden werden über ein Projekt summiert, und in
    # Gleitkomma ist 0.1 + 0.2 nicht 0.3 (CLAUDE.md). Eine Viertelstunde ist
    # die kleinste Einheit, die im Arbeitsplan vorkommt — zwei Nachkommastellen
    # tragen sie.
    stunden = models.DecimalField("Stunden", max_digits=7, decimal_places=2)
    strang = models.CharField("Strang", max_length=5, choices=Strang.choices, default="", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Pensum"
        verbose_name_plural = "Pensen"
        ordering = ["paket", "person"]
        constraints = [
            models.UniqueConstraint(
                fields=["paket", "person"],
                condition=models.Q(geloescht_am__isnull=True),
                name="ein_pensum_je_paket_und_person",
            )
        ]

    def __str__(self):
        return f"{self.paket.titel} · {self.person.name}: {self.stunden} h"


class Unteraufgabe(Basismodell):
    """
    Eine Ebene unter dem Paket. **Ohne eigene Zeitbuchungen** — gebucht wird
    aufs Paket, sonst zerfällt jede Auswertung in zwei Töpfe.

    Seit 2026-10-13 trägt sie einen Zeitraum, geplante Stunden und wer sie
    macht — für die Planung einer Phase im Gantt. **Die Stunden sind ein
    Plan, kein Pensum:** Gegen sie wird nichts gebucht. Sie sagen, wie sich
    das Paket auf seine Aufgaben aufteilen soll, und ob die Aufgaben zusammen
    zum Pensum oder zum Antrag passen.
    """

    paket = models.ForeignKey(
        Arbeitspaket,
        verbose_name="Arbeitspaket",
        on_delete=models.PROTECT,
        related_name="unteraufgaben",
    )
    titel = models.CharField("Titel", max_length=250)
    erledigt = models.BooleanField("erledigt", default=False)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)
    # Beide oder keines — ein Balken braucht Anfang und Ende. Ohne Zeitraum
    # steht die Aufgabe trotzdem in der Planung, nur nicht im Gantt.
    von = models.DateField("Beginn", null=True, blank=True)
    bis = models.DateField("Ende", null=True, blank=True)
    stunden = models.DecimalField("geplante Stunden", max_digits=7, decimal_places=2, null=True, blank=True)
    verantwortlich = models.ForeignKey(
        "Nutzer",
        verbose_name="Verantwortlich",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="unteraufgaben",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Unteraufgabe"
        verbose_name_plural = "Unteraufgaben"
        ordering = ["paket", "reihenfolge", "titel"]
        constraints = [
            models.CheckConstraint(
                condition=(models.Q(von__isnull=True) & models.Q(bis__isnull=True))
                | (models.Q(von__isnull=False) & models.Q(bis__gte=models.F("von"))),
                name="unteraufgabe_zeitraum_vollstaendig",
            ),
        ]

    def __str__(self):
        return self.titel


# --- Zeit -------------------------------------------------------------------


class Zeitbuchung(Basismodell):
    """
    Eine gebuchte Zeitspanne auf einem Arbeitspaket.

    Start und Ende werden **sekundengenau** gespeichert. Gerundet wird erst in
    der Auswertung (`socos/services/zeit.py`) — wer beim Erfassen rundet, kann
    die Rundung nicht mehr zurücknehmen, wenn die Regel sich ändert.

    `ende is None` heißt: läuft gerade. Je Person kann höchstens eine laufen;
    dafür sorgt die Bedingung unten in der Datenbank, nicht nur der Code.
    """

    person = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="Person",
        on_delete=models.PROTECT,
        related_name="zeitbuchungen",
    )
    paket = models.ForeignKey(
        Arbeitspaket,
        verbose_name="Arbeitspaket",
        on_delete=models.PROTECT,
        related_name="zeitbuchungen",
    )
    start = models.DateTimeField("Start")
    ende = models.DateTimeField("Ende", null=True, blank=True)
    notiz = models.TextField("Notiz", blank=True)

    # Gesetzt, wenn die Buchung nicht sauber beendet wurde, sondern am
    # Tagesende abgeschnitten werden musste. Sie zählt dann in **keiner**
    # Auswertung mit, bis jemand sie bestätigt hat.
    #
    # Warum sichtbar unfertig statt still korrigiert: Eine 14-Stunden-Buchung,
    # die echt aussieht, fällt niemandem auf.
    ist_entwurf = models.BooleanField("Entwurf", default=False)

    class Meta(Basismodell.Meta):
        verbose_name = "Zeitbuchung"
        verbose_name_plural = "Zeitbuchungen"
        ordering = ["-start"]
        constraints = [
            models.UniqueConstraint(
                fields=["person"],
                condition=models.Q(ende__isnull=True, geloescht_am__isnull=True),
                name="hoechstens_eine_laufende_buchung_je_person",
            ),
            models.CheckConstraint(
                condition=models.Q(ende__isnull=True) | models.Q(ende__gt=models.F("start")),
                name="ende_liegt_nach_start",
            ),
        ]
        indexes = [models.Index(fields=["person", "-start"])]

    def __str__(self):
        return f"{self.person} · {self.paket} · {self.start:%d.%m.%Y %H:%M}"

    @property
    def laeuft(self):
        return self.ende is None

    @property
    def sekunden(self):
        """Dauer in Sekunden. Eine laufende Buchung zählt bis jetzt."""
        bis = self.ende or timezone.now()
        return max(0, int((bis - self.start).total_seconds()))


# --- Kontakte ---------------------------------------------------------------


class Organisationsstufe(models.TextChoices):
    """
    Wie nah wir einer Organisation sind — eine Leiter, keine Schubladen.

    Vorher standen hier drei Kategorien, und eine davon (`antrag`) war ein
    Vorgang, kein Verhältnis: Ein Haus, das man gut kennt und mit dem gerade
    kein Antrag läuft, fiel damit auf „Erstkontakt" zurück. Jetzt beschreiben
    alle Stufen dasselbe — wie weit die Beziehung ist —, und dadurch ist
    „weiter oben" eine Aussage.

    **Die Reihenfolge ist die Skala.** Wer eine Stufe einschiebt, schiebt sie
    an die Stelle, an die sie gehört; die Anzeige zählt die Punkte davor.
    """

    ERSTKONTAKT = "erstkontakt", "Erstkontakt"
    KENNENGELERNT = "kennengelernt", "Kennengelernt"
    AUSTAUSCH = "austausch", "Im Austausch"
    ANGEBAHNT = "angebahnt", "Angebahnt"
    PARTNER = "partner", "Partner"


class Prioritaet(models.TextChoices):
    """
    Was für uns drinsteckt — das Verwertungspotential einer Organisation.

    **Nicht dasselbe wie die Stufe.** Die Stufe sagt, wie nah wir uns sind;
    die Priorität, wie viel es bringt, näher zu kommen. Eine Förderstelle, mit
    der wir noch nie geredet haben, kann das Wichtigste auf der Liste sein —
    und ein alter Partner, an dem nichts mehr hängt, das Unwichtigste. Wären
    es Stufen derselben Leiter, ließe sich genau das nicht mehr sagen.

    `OFFEN` ist die Vorgabe und ein eigener Wert, kein leeres Feld: „noch
    nicht eingeschätzt" ist eine Auskunft, „" wäre keine. In der Sortierung
    steht es hinter `GERING` — was niemand angesehen hat, gehört nicht nach
    oben.
    """

    HOCH = "hoch", "Hoch"
    MITTEL = "mittel", "Mittel"
    GERING = "gering", "Gering"
    OFFEN = "offen", "Noch offen"


class Organisation(Basismodell):
    name = models.CharField("Name", max_length=200)
    kurz = models.CharField("Kürzel", max_length=8, blank=True)
    typ = models.CharField("Typ", max_length=80, blank=True)
    stufe = models.CharField(
        "Stufe",
        max_length=14,
        choices=Organisationsstufe.choices,
        default=Organisationsstufe.ERSTKONTAKT,
    )
    prioritaet = models.CharField(
        "Priorität",
        max_length=6,
        choices=Prioritaet.choices,
        default=Prioritaet.OFFEN,
    )
    nutzen = models.TextField("Nutzen und Interesse", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Organisation"
        verbose_name_plural = "Organisationen"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.kurz and self.name:
            self.kurz = self.name.split()[0][:3].upper()
        super().save(*args, **kwargs)


class Ball(models.TextChoices):
    """
    Wer am Zug ist. `uns` heißt: wir schulden etwas.

    `nichts` ist der dritte Fall: Der Kontakt läuft, aber gerade steht nichts
    an — kein Rückstand bei uns, und wir warten auch auf nichts. Ohne ihn
    landeten diese Personen unter „bei ihnen", und der Filter „Wir warten"
    zeigte Leute, auf die niemand wartet. Der Wert ist absichtlich kein
    Weglassen (leer): Er ist eine Aussage, und ein leeres Feld wäre von
    „noch nie eingetragen" nicht zu unterscheiden.
    """

    UNS = "uns", "bei uns"
    IHNEN = "ihnen", "bei ihnen"
    NICHTS = "nichts", "nichts offen"


class Anrede(models.TextChoices):
    """
    Wie eine Person in einem Brief angesprochen wird.

    **Warum ein Feld und nicht aus dem Vornamen geraten:** Eine Liste von
    Vornamen trifft bei Kurzformen, bei Namen aus anderen Sprachen und bei
    allen, die in keine der beiden Schubladen passen, das Falsche — und zwar
    in der Anrede einer Mail, also genau dort, wo es auffällt und beleidigt.
    Lieber leer lassen als raten.

    Leer ist deshalb ein gültiger Zustand und kein halb ausgefülltes Feld:
    Der Mailentwurf beginnt dann mit „Guten Tag Anna Muster," — richtig für
    jede Person, nur weniger förmlich.
    """

    HERR = "herr", "Herr"
    FRAU = "frau", "Frau"


class Kontakt(Basismodell):
    """Eine Person außerhalb des Teams. Ohne Organisation ist sie ein loser Kontakt."""

    organisation = models.ForeignKey(
        Organisation,
        verbose_name="Organisation",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="kontakte",
    )
    name = models.CharField("Name", max_length=160)
    anrede = models.CharField("Anrede", max_length=4, choices=Anrede.choices, blank=True)
    funktion = models.CharField("Rolle", max_length=160, blank=True)
    email = models.EmailField("E-Mail", blank=True)
    # Als Text und nicht zerlegt in Vorwahl und Nummer: Was auf einer
    # Visitenkarte steht, ist mal „+43 664 …", mal „0664 …", mal eine
    # Durchwahl mit Klammer. Ein Format zu erzwingen hieße, dass jemand die
    # Nummer gar nicht einträgt.
    telefon = models.CharField("Telefon", max_length=60, blank=True)
    ball = models.CharField("Am Zug", max_length=6, choices=Ball.choices, default=Ball.UNS)
    offener_punkt = models.CharField("Offener Punkt", max_length=250, blank=True)
    # Was man über die Person wissen sollte, bevor man sie anspricht.
    #
    # **Warum drei Felder und nicht eine Notiz:** Ein freies Notizfeld füllt
    # sich mit dem Werdegang, und „worüber besser nicht reden" steht dann im
    # vierten Absatz — genau der Satz, den man vor dem Gespräch nicht
    # überlesen darf. Getrennt hat er seinen eigenen Platz.
    hintergrund = models.TextField("Hintergrund", blank=True)
    anknuepfen = models.TextField("Gemeinsame Themen", blank=True)
    meiden = models.TextField("Lieber nicht ansprechen", blank=True)
    # Wo diese Person hergekommen ist.
    #
    # **Warum ein Feld und nicht aus dem Verlauf gerechnet:** Der früheste
    # Verlaufseintrag mit einem Event wäre die naheliegende Ableitung — und
    # sie ist falsch, sobald man jemanden, den man längst kennt, auf einer
    # Tagung wiedertrifft. Dann stünde bei einem Kontakt aus dem Jahr davor
    # plötzlich „kennengelernt auf dem FFG Forum". Woher jemand kommt, ist
    # eine Tatsache und keine Rechnung; sie wird beim Anlegen festgehalten.
    #
    # Leer heißt: nicht auf einem Event kennengelernt (oder von Hand angelegt,
    # bevor es das Feld gab). Kein Ersatzwert, der beides vermischt.
    kennengelernt_auf = models.ForeignKey(
        "Event",
        verbose_name="Kennengelernt auf",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="kennengelernte",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Kontakt"
        verbose_name_plural = "Kontakte"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Verlaufsart(models.TextChoices):
    MEETING = "meeting", "Meeting"
    MAIL = "mail", "Mail"
    CALL = "call", "Call"
    EVENT = "event", "Event"


class Verlaufseintrag(Basismodell):
    """
    Ein Eintrag im Verlauf — an einem Kontakt **oder** an einer Organisation.

    Beides zugleich wäre möglich, ist aber nie gemeint: Ein Gespräch führt man
    mit einer Person; eine Notiz zur Organisation gehört an die Organisation.
    """

    kontakt = models.ForeignKey(
        Kontakt,
        verbose_name="Kontakt",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="verlauf",
    )
    organisation = models.ForeignKey(
        Organisation,
        verbose_name="Organisation",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="verlauf",
    )
    # Auf welchem Event der Eintrag entstanden ist. Nullbar: Die meisten
    # Gespräche gehören zu keinem Event, und ein Eintrag darf nicht davon
    # abhängen, dass vorher jemand ein Event angelegt hat.
    #
    # **Warum ein Feld und keine zweite Verlaufssorte:** Ein Gespräch auf einer
    # Tagung ist dasselbe Ereignis wie ein Gespräch am Telefon — nur an einem
    # anderen Ort. Zwei Listen nebeneinander liefen beim Lesen des Verlaufs
    # auseinander, und die Frage „was ist mit diesem Haus zuletzt passiert?"
    # hätte wieder zwei Antworten.
    event = models.ForeignKey(
        "Event",
        verbose_name="Event",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="verlauf",
    )
    datum = models.DateField("Datum", default=timezone.localdate)
    art = models.CharField("Art", max_length=10, choices=Verlaufsart.choices)
    titel = models.CharField("Titel", max_length=200)
    text = models.TextField("Text", blank=True)
    wer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="Wer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verlaufseintraege",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Verlaufseintrag"
        verbose_name_plural = "Verlauf"
        ordering = ["-datum", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(kontakt__isnull=False, organisation__isnull=True)
                    | models.Q(kontakt__isnull=True, organisation__isnull=False)
                ),
                name="verlauf_haengt_an_genau_einem",
            )
        ]

    def __str__(self):
        return f"{self.datum:%d.%m.%Y} · {self.titel}"


# --- Events -----------------------------------------------------------------


class Event(Basismodell):
    """
    Eine Tagung, ein Kongress, ein Messetag — ein Anlass, bei dem man Leute
    trifft.

    Im Kern geht es um die Vorbereitung (wen wollen wir dort ansprechen) und
    das Ergebnis (mit wem haben wir geredet, was kam dabei heraus). Seit dem
    Kalender-Abo hat es auch Uhrzeiten — beide freiwillig: Ein Messetag ist
    oft einfach der ganze Tag, und so steht er dann auch im Kalender.

    `beginn` gilt am ersten Tag, `ende` am letzten. Ein Ende ohne Beginn gibt
    es nicht; fehlt das Ende, rechnet der Kalender eine Stunde (siehe
    socos/kalender.py).
    """

    titel = models.CharField("Titel", max_length=200)
    ort = models.CharField("Ort", max_length=160, blank=True)
    von = models.DateField("Von")
    # Leer heißt eintägig. Ein zweites Datum, das beim eintägigen Event
    # dasselbe wie `von` enthielte, müsste man beim Verschieben doppelt
    # pflegen — und genau das vergisst man.
    bis = models.DateField("Bis", null=True, blank=True)
    beginn = models.TimeField("Beginn", null=True, blank=True)
    ende = models.TimeField("Ende", null=True, blank=True)
    notiz = models.TextField("Notiz", blank=True)
    # Wer von uns hinfährt. Ohne `through`: An der Zuordnung selbst hängt
    # nichts weiter — kein Datum, keine Rolle, kein Status.
    teilnehmer = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        verbose_name="Teilnehmer",
        blank=True,
        related_name="events",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Event"
        verbose_name_plural = "Events"
        # Das nächste zuerst — und Vergangenes rutscht von selbst nach unten.
        ordering = ["-von", "titel"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(bis__isnull=True) | models.Q(bis__gte=models.F("von")),
                name="event_endet_nicht_vor_seinem_anfang",
            ),
            models.CheckConstraint(
                condition=models.Q(ende__isnull=True) | models.Q(beginn__isnull=False),
                name="event_ende_nur_mit_beginn",
            ),
        ]

    def __str__(self):
        return self.titel

    @property
    def letzter_tag(self):
        """Der Tag, an dem das Event vorbei ist — bei eintägigen `von`."""
        return self.bis or self.von


class Anhangart(models.TextChoices):
    EMAIL = "email", "E-Mail"
    DATEI = "datei", "Datei"


class Eventanhang(Basismodell):
    """
    Eine Datei am Event — das Programm als PDF, ein Foto vom Stand, die Mail
    mit der Einladung.

    Gebaut wie `Meetinganhang` und hochgeladen über denselben Weg
    (`AnhangViewSet`): Die Datei liegt unter `MEDIA_ROOT` und wandert damit in
    die Sicherung, ausgeliefert wird sie nur hinter der Anmeldung und immer
    als Download, und bei einer E-Mail steht ihr Text in `text`.

    Ein eigenes Modell statt eines gemeinsamen „Anhang" mit zwei nullbaren
    Fremdschlüsseln: Dort hätte jede Zeile eine Bedingung „genau einer von
    beiden" gebraucht, und jedes Filtern nach „Anhänge dieses Meetings" hätte
    die andere Hälfte mitgeschleppt.
    """

    event = models.ForeignKey(
        Event, verbose_name="Event", on_delete=models.CASCADE, related_name="anhaenge"
    )
    datei = models.FileField("Datei", upload_to="events/%Y/%m/", max_length=300)
    # Der Name, unter dem die Datei hochkam — siehe `Meetinganhang.name`.
    name = models.CharField("Name", max_length=255)
    groesse = models.PositiveBigIntegerField("Größe in Byte", default=0)
    art = models.CharField("Art", max_length=10, choices=Anhangart.choices, default=Anhangart.DATEI)
    text = models.TextField("Ausgelesener Text", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Eventanhang"
        verbose_name_plural = "Eventanhänge"
        ordering = ["event", "erstellt_am", "id"]

    def __str__(self):
        return self.name


class Zielstand(models.TextChoices):
    """
    Drei Werte, nicht fünf. Vor dem Event ist alles offen; danach ist die
    einzige Frage, ob man die Person erwischt hat.
    """

    OFFEN = "offen", "offen"
    GETROFFEN = "getroffen", "getroffen"
    VERPASST = "verpasst", "verpasst"


class Eventziel(Basismodell):
    """
    Eine Zeile auf der Hitlist: wen wollen wir auf diesem Event ansprechen.

    Sie zeigt auf **genau eines** — eine Organisation oder eine Person. Dieselbe
    Regel wie beim Verlaufseintrag, und aus demselben Grund: „Mit dem Institut
    reden, egal mit wem" und „mit Frau Berger reden" sind zwei verschiedene
    Vorhaben. Beides zugleich einzutragen hieße, dass beim Abhaken niemand
    weiß, was nun erledigt ist.

    Was auf dem Event tatsächlich besprochen wurde, steht **nicht** hier,
    sondern als Verlaufseintrag mit `event` — sonst gäbe es zwei Orte für
    dieselbe Auskunft.
    """

    event = models.ForeignKey(
        Event, verbose_name="Event", on_delete=models.PROTECT, related_name="ziele"
    )
    organisation = models.ForeignKey(
        Organisation,
        verbose_name="Organisation",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="eventziele",
    )
    kontakt = models.ForeignKey(
        Kontakt,
        verbose_name="Kontakt",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="eventziele",
    )
    anliegen = models.CharField("Anliegen", max_length=250, blank=True)
    stand = models.CharField(
        "Stand", max_length=10, choices=Zielstand.choices, default=Zielstand.OFFEN
    )
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Eventziel"
        verbose_name_plural = "Hitlist"
        ordering = ["event", "reihenfolge", "id"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(kontakt__isnull=False, organisation__isnull=True)
                    | models.Q(kontakt__isnull=True, organisation__isnull=False)
                ),
                name="eventziel_zeigt_auf_genau_eines",
            ),
            # Zweimal dieselbe Organisation auf einer Liste ist kein zweites
            # Vorhaben, sondern ein Doppelklick. Dass die Datenbank das abweist
            # und nicht nur die Oberfläche, ist der Punkt: Die Oberfläche ist
            # nicht der einzige Weg herein.
            models.UniqueConstraint(
                fields=["event", "organisation"],
                condition=models.Q(organisation__isnull=False, geloescht_am__isnull=True),
                name="eine_organisation_nur_einmal_je_event",
            ),
            models.UniqueConstraint(
                fields=["event", "kontakt"],
                condition=models.Q(kontakt__isnull=False, geloescht_am__isnull=True),
                name="eine_person_nur_einmal_je_event",
            ),
        ]

    def __str__(self):
        return f"{self.event.titel} · {self.wen}"

    @property
    def wen(self):
        return str(self.kontakt or self.organisation)


# --- Meetings ---------------------------------------------------------------


class Meeting(Basismodell):
    """
    Eine Besprechung: vorher geplant, während des Termins mitgeschrieben,
    danach als Protokoll gegliedert.

    **Ein Meeting hängt an nichts.** Es lässt sich anlegen, bevor feststeht,
    wer dabei ist — genau so entsteht es ja: zuerst der Termin, dann die
    Namen. Personen und Häuser sind deshalb beide optional und beide als Menge
    angehängt; keines von beiden ist der Besitzer. *Nachgetragen* gehören sie
    trotzdem, sonst findet das Meeting später niemand mehr über den Kontakt —
    danach fragt die Oberfläche, nicht die Datenbank.

    Drei Texte mit drei verschiedenen Leben:

    - `vorbereitung`   vorher, in Ruhe: was wir aus dem Termin holen wollen.
    - `mitschrift`     währenddessen, schnell: Stichworte, halbe Sätze.
    - die Abschnitte   danach: das lesbare Protokoll (`Meetingabschnitt`).

    **Warum die Mitschrift nicht einfach das Protokoll ist:** Wer mitschreibt,
    hat keine Hand frei zum Gliedern. Und wer danach gliedert, will das Rohe
    danebenliegen haben statt es überschrieben zu bekommen — es ist die einzige
    Stelle, an der nachzulesen wäre, ob beim Aufräumen etwas verrutscht ist.
    """

    titel = models.CharField("Titel", max_length=200)
    datum = models.DateField("Datum", default=timezone.localdate)
    # Pflicht beim Anlegen und Ändern — durchgesetzt im Serializer, nicht
    # hier: Meetings aus der Zeit davor haben keine, und eine erfundene
    # Uhrzeit wäre schlimmer als keine. Die stehen im Kalender ganztägig.
    # Eine Dauer gibt es nicht; der Kalender rechnet pauschal eine Stunde.
    uhrzeit = models.TimeField("Uhrzeit", null=True, blank=True)
    ort = models.CharField("Ort", max_length=160, blank=True)

    # Wer von außen dabei war und aus welchen Häusern. Beide als Menge und
    # beide leer erlaubt: Ein Termin mit einem Haus, dessen Ansprechpartner
    # noch niemand kennt, ist der Normalfall der ersten Runde.
    #
    # **Kein `through`:** An der Zuordnung hängt nichts weiter — keine Rolle,
    # kein Status, kein Datum. Und kein PROTECT-Schutz, weil ein M2M keinen
    # kennt: Wird eine Person weich gelöscht, bleibt sie im Protokoll des
    # Meetings stehen, an dem sie teilgenommen hat. Das ist richtig so — sie
    # war dort, und ein Protokoll, das seine Teilnehmer im Nachhinein
    # verliert, ist keines mehr.
    kontakte = models.ManyToManyField(
        "Kontakt", verbose_name="Personen", blank=True, related_name="meetings"
    )
    organisationen = models.ManyToManyField(
        "Organisation", verbose_name="Organisationen", blank=True, related_name="meetings"
    )
    teilnehmer = models.ManyToManyField(
        settings.AUTH_USER_MODEL, verbose_name="Von uns", blank=True, related_name="meetings"
    )

    vorbereitung = models.TextField("Vorbereitung", blank=True)
    mitschrift = models.TextField("Mitschrift", blank=True)

    # **Diese beiden Felder stehen nicht im Änderungsprotokoll.** Sie speichern
    # sich beim Tippen von selbst; jede Pause von zwei Sekunden schriebe sonst
    # einen Eintrag mit dem alten *und* dem neuen Text nebeneinander. Nach
    # einer Stunde Mitschreiben wären das hunderte Einträge, in denen jeder
    # echte Vorgang untergeht — und das Protokoll ist dafür da, gelesen zu
    # werden. Was nachträglich am *Protokoll* geändert wird, steht vollständig
    # drin: Das sind die Abschnitte, und die schreibt niemand im Sekundentakt.
    protokoll_ohne = ("vorbereitung", "mitschrift")

    class Meta(Basismodell.Meta):
        verbose_name = "Meeting"
        verbose_name_plural = "Meetings"
        # Das Jüngste zuerst, und am selben Tag das spätere oben. Ein Meeting
        # ohne Uhrzeit steht hinter denen mit — sonst stünde „irgendwann am
        # Dienstag" über „Dienstag 16:00".
        ordering = ["-datum", models.F("uhrzeit").desc(nulls_last=True), "titel"]

    def __str__(self):
        return f"{self.datum:%d.%m.%Y} · {self.titel}"

    def delete(self, *args, **kwargs):
        """
        Abschnitte und Anhänge gehen mit.

        **Warum das hier von Hand steht:** Weiches Löschen ist für die
        Datenbank ein UPDATE — `on_delete=CASCADE` löst dabei nie aus. Ohne
        diese Zeilen bliebe das Protokoll eines entfernten Meetings als Satz
        Abschnitte zurück, die auf nichts Sichtbares mehr zeigen.

        Erst das Meeting, dann was daran hängt: Wehrt sich das Meeting gegen
        das Löschen, bleibt alles unangetastet. Die Dateien der Anhänge bleiben
        auf der Platte — weich gelöscht heißt wiederherstellbar.
        """
        super().delete(*args, **kwargs)
        for abschnitt in self.abschnitte.filter(geloescht_am__isnull=True):
            abschnitt.delete()
        for anhang in self.anhaenge.filter(geloescht_am__isnull=True):
            anhang.delete()


class Meetingabschnitt(Basismodell):
    """
    Ein Stück Protokoll: eine Überschrift und ein Text.

    **Warum das Protokoll zerlegt ist und nicht in einem Feld steht:** Nach dem
    Termin wird nachgebessert — ein Name richtiggestellt, ein Ergebnis
    präzisiert. In einem einzigen langen Feld heißt das, den ganzen Text
    aufzumachen; hier ändert man den einen Absatz, um den es geht. Und das
    Änderungsprotokoll sagt dann auch, welcher Absatz es war.

    `CASCADE` und nicht `PROTECT` wie sonst überall: Ein Abschnitt hat außerhalb
    seines Meetings kein Leben. Ein Meeting, das sich nicht entfernen ließe,
    solange sein Protokoll daran hängt, wäre die falsche Nachfrage — das
    Protokoll ist der Inhalt, nicht ein fremder Verweis darauf. Beim weichen
    Löschen greift CASCADE ohnehin nicht; das erledigt `Meeting.delete()`.
    """

    meeting = models.ForeignKey(
        Meeting, verbose_name="Meeting", on_delete=models.CASCADE, related_name="abschnitte"
    )
    ueberschrift = models.CharField("Überschrift", max_length=200, blank=True)
    text = models.TextField("Text", blank=True)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Protokollabschnitt"
        verbose_name_plural = "Protokollabschnitte"
        ordering = ["meeting", "reihenfolge", "id"]

    def __str__(self):
        return self.ueberschrift or (self.text[:40] or "Abschnitt")


class Meetinganhang(Basismodell):
    """
    Eine Datei am Meeting — meist die E-Mail, die zum Termin geführt hat.

    **Die Datei liegt unter `MEDIA_ROOT`** und wandert damit in die Sicherung.
    Ausgeliefert wird sie nur über `/api/meetinganhaenge/<id>/datei/`, hinter
    der Anmeldung: `/medien/` bedient am Server niemand, und das soll so
    bleiben — in einer Mail an den Steuerberater hängen Ausweiskopien.

    **Bei einer E-Mail steht ihr Text daneben** (`text`: Absender, Datum,
    Betreff, Inhalt, die Namen ihrer Anhänge). Ausgelesen wird einmal beim
    Hochladen, nicht bei jedem Anzeigen: Der Text geht in den Auftrag an das
    LLM und in die Suche, und beides läuft über die Liste aller Meetings. Eine
    Mail je Meeting bei jedem Laden neu zu zerlegen, hieße, für eine Liste
    Anhänge von zwanzig Megabyte zu lesen, um drei Zeilen zu zeigen.

    Andere Dateien (PDF, Bilder) werden nur abgelegt. Ihren Text auszulesen
    bräuchte eine Bibliothek je Format; das kommt, wenn es jemand vermisst.
    """

    meeting = models.ForeignKey(
        Meeting, verbose_name="Meeting", on_delete=models.CASCADE, related_name="anhaenge"
    )
    datei = models.FileField("Datei", upload_to="meetings/%Y/%m/", max_length=300)
    # Der Name, unter dem die Datei hochkam. Der Dateiname auf der Platte ist
    # davon abgeleitet, aber nicht derselbe: Django hängt bei Gleichnamigem
    # Zeichen an, und die will beim Herunterladen niemand sehen.
    name = models.CharField("Name", max_length=255)
    groesse = models.PositiveBigIntegerField("Größe in Byte", default=0)
    art = models.CharField("Art", max_length=10, choices=Anhangart.choices, default=Anhangart.DATEI)
    text = models.TextField("Ausgelesener Text", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Meetinganhang"
        verbose_name_plural = "Meetinganhänge"
        ordering = ["meeting", "erstellt_am", "id"]

    def __str__(self):
        return self.name


# --- Finanzen ---------------------------------------------------------------
#
# Geld ist Decimal, immer. JSON kennt nur Gleitkomma, und dort ist 0.1 + 0.2
# nicht 0.3. In der API gehen diese Werte als Zeichenkette hinaus.


class Kontostand(Basismodell):
    """Ein Stichtagswert. Beliebig viele; jeder gehört über sein Datum zu einem Monat."""

    datum = models.DateField("Stichtag", unique=True)
    betrag = models.DecimalField("Kontostand", max_digits=12, decimal_places=2)

    class Meta(Basismodell.Meta):
        verbose_name = "Kontostand"
        verbose_name_plural = "Kontostände"
        ordering = ["-datum"]

    def __str__(self):
        return f"{self.datum:%d.%m.%Y}: {self.betrag} €"


class Fixkosten(Basismodell):
    """Der wiederkehrende Monatsbetrag. Gilt ab einem Datum bis zum nächsten Eintrag."""

    gueltig_ab = models.DateField("gültig ab", unique=True)
    betrag = models.DecimalField("Betrag je Monat", max_digits=12, decimal_places=2)

    class Meta(Basismodell.Meta):
        verbose_name = "Fixkosten"
        verbose_name_plural = "Fixkosten"
        ordering = ["-gueltig_ab"]

    def __str__(self):
        return f"ab {self.gueltig_ab:%d.%m.%Y}: {self.betrag} €/Monat"


class Monatskosten(Basismodell):
    """Was in einem Monat tatsächlich angefallen ist — inklusive Einmaligem."""

    monat = models.DateField("Monat", unique=True, help_text="Der Erste des Monats.")
    betrag = models.DecimalField("Betrag", max_digits=12, decimal_places=2)

    class Meta(Basismodell.Meta):
        verbose_name = "Monatskosten"
        verbose_name_plural = "Monatskosten"
        ordering = ["-monat"]

    def __str__(self):
        return f"{self.monat:%m/%Y}: {self.betrag} €"

    def save(self, *args, **kwargs):
        # Immer auf den Ersten normieren. Sonst gäbe es denselben Monat
        # mehrfach, und `unique` fiele nicht darüber.
        if self.monat:
            self.monat = self.monat.replace(day=1)
        super().save(*args, **kwargs)


# --- Runway-Planung (Modul) --------------------------------------------------


class Runwayplan(Basismodell):
    """
    Die Runway-Planung — **ein Dokument**, genau so aufgebaut wie der Plan des
    eigenständigen Runway-Planers (`daten`, Format „runway-planer" v2), aus dem
    das Modul hervorgegangen ist.

    **Warum ein Dokument und keine Zeilen je Posten** (Bernd, 2026-10-14: „1:1
    wie im HTML"): Der Planer speichert beim Tippen, macht ein Löschen mit
    „Rückgängig" ungeschehen und lädt einen ganzen Plan aus einer Datei. Alle
    drei sind mit einem Dokument ein Schreibvorgang; mit Zeilen je Posten wären
    es Dutzende, und ein halb geschriebenes „Rückgängig" ließe einen Plan
    zurück, den es nie gab. Ein erster Anlauf mit Zeilen (Migration 0051) ist
    mit 0052 hierher übergegangen.

    **Das Protokoll bleibt Feld für Feld.** `daten` steht in `protokoll_ohne`,
    sonst stünde bei jedem Speichern der ganze Plan zweimal im Protokoll. Den
    Unterschied schreibt `services/runway.unterschiede` — Pfad, alt, neu —
    beim Speichern über die API.

    Es gibt genau einen Plan. Ist-Kontostände stehen **nicht** hier, sondern
    als `Kontostand` — dieselben, die das Dashboard zeigt.
    """

    protokoll_ohne = ("daten",)

    daten = models.JSONField("Plan", default=dict)

    class Meta(Basismodell.Meta):
        verbose_name = "Runway-Plan"
        verbose_name_plural = "Runway-Plan"

    def __str__(self):
        return "Runway-Plan"


# --- Wünsche und Fehlermeldungen --------------------------------------------


class Rueckmeldungsart(models.TextChoices):
    WUNSCH = "wunsch", "Wunsch"
    FEHLER = "fehler", "Fehler"


class Rueckmeldungsstand(models.TextChoices):
    """
    Der Weg einer Rückmeldung. Bewusst kurz: fünf Stände, und jeder sagt einem
    Melder etwas anderes darüber, ob er noch etwas tun muss.

    „abgelehnt" steht neben „erledigt", weil beides ein Ende ist. Ein Wunsch,
    der nicht kommt, muss das sagen dürfen — sonst steht er für immer auf
    „neu", und niemand traut der Liste mehr.
    """

    NEU = "neu", "neu"
    ANGENOMMEN = "angenommen", "angenommen"
    IN_ARBEIT = "in_arbeit", "in Arbeit"
    ERLEDIGT = "erledigt", "erledigt"
    ABGELEHNT = "abgelehnt", "abgelehnt"


class Rueckmeldung(Basismodell):
    """
    Ein Wunsch oder ein Fehler, gemeldet aus der Anwendung heraus.

    **Melden darf jeder, den Stand setzt nur ein Admin** — durchgesetzt in
    `socos/berechtigung.py`, nicht hier. Hier steht nur, was eine Rückmeldung
    ist.

    `erledigt_in` trägt die Version aus `socos/aenderungen.py`, in der die Sache
    drin ist. **Warum eine Zeichenkette und kein Verweis:** Die Versionen stehen
    im Quelltext, nicht in der Datenbank — ein Fremdschlüssel bräuchte eine
    zweite Liste daneben, und die liefe beim nächsten Eintrag auseinander. Wer
    hier eine Version liest, findet sie in der Doku unter „Änderungen" wieder.
    """

    art = models.CharField(
        "Art", max_length=10, choices=Rueckmeldungsart.choices, default=Rueckmeldungsart.WUNSCH
    )
    titel = models.CharField("Titel", max_length=200)
    text = models.TextField("Beschreibung", blank=True)

    melder = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="Gemeldet von",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rueckmeldungen",
    )

    stand = models.CharField(
        "Stand", max_length=12, choices=Rueckmeldungsstand.choices,
        default=Rueckmeldungsstand.NEU, db_index=True,
    )
    # Die Antwort des Admins — warum abgelehnt, was stattdessen, ab wann.
    # Ein Feld und kein Kommentarfaden: Bei drei Nutzern ist die Rückfrage ein
    # Zuruf über den Tisch, und ein Faden wäre eine zweite Anwendung im Fenster.
    antwort = models.TextField("Antwort", blank=True)
    erledigt_in = models.CharField("Erledigt in Version", max_length=20, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Rückmeldung"
        verbose_name_plural = "Wünsche und Fehler"
        # Offenes zuerst wäre eine Sortierung mit eingebauter Meinung; die
        # Ansicht gruppiert selbst. Hier gilt: das Neueste oben.
        ordering = ["-erstellt_am", "-id"]

    def __str__(self):
        return f"{self.get_art_display()}: {self.titel}"


# --- Aufgaben ---------------------------------------------------------------


class Aufgabenprioritaet(models.TextChoices):
    """
    Drei Stufen, nicht vier: Die Priorität wird hier **mit einem Klick**
    weitergedreht, und ein Rundlauf über vier Werte ist einer zu viel, um ihn
    im Vorbeigehen zu treffen.

    Deshalb gibt es hier auch kein „offen" wie bei der Organisation: Wer eine
    Aufgabe aufschreibt, hat sie schon eingeschätzt — im Zweifel als „mittel",
    und genau das ist die Vorgabe.
    """

    HOCH = "hoch", "hoch"
    MITTEL = "mittel", "mittel"
    GERING = "gering", "gering"


class Aufgabe(Basismodell):
    """
    Ein Punkt auf der Tafel unter „Intern · Aufgaben". Eine Zeile Text, eine
    Priorität, ein Haken — mehr ist es nicht, und mehr soll es nicht werden.

    **Nicht zu verwechseln mit `Unteraufgabe`.** Die hängt an einem
    Arbeitspaket und beschreibt ein Stück Projektarbeit. Eine `Aufgabe` hängt
    an niemandem und an nichts: Sie ist der Zettel, der sonst am Bildschirmrand
    klebt. Es gibt bewusst **keinen** Verweis auf ein Paket — sonst wäre es die
    dritte Stelle, an der Projektarbeit steht, und die Tafel wäre keine Tafel
    mehr, sondern eine zweite Projektansicht.

    **Keine Person heißt „Allgemein"** — das, was niemandem gehört. Ein
    eigenes Feld „ist_allgemein" daneben wäre ein zweiter Zustand für
    dieselbe Auskunft, und beide könnten sich widersprechen. Eine Aufgabe kann
    mehreren gehören; sie steht dann bei jedem davon.

    Beschreibung, Anhänge, wer es abgehakt hat: alles bewusst nicht. Wer wann
    was geändert hat, steht ohnehin im Änderungsprotokoll — dafür braucht die
    Tafel kein eigenes Feld.

    **Die Frist ist freiwillig und die Ausnahme.** Sie kam mit den Abgaben
    des Business Plan Lite: Ein Termin, den ein Dritter setzt, gehört auf die
    Tafel, und ohne Datum stünde dort „Version 1 abgeben" neben „Version 2
    abgeben", und keiner sähe, welche drängt. Die meisten Zettel haben keine.

    **`ist_idee` macht aus derselben Zeile einen Punkt der Ideenliste.** Kein
    eigenes Modell `Idee` daneben: Eine Idee ist genau das, was eine Aufgabe
    ist, solange niemand entschieden hat, dass sie getan wird — Text,
    Einschätzung, ein Haken. Mit einem zweiten Modell wäre „das machen wir"
    ein Löschen samt Abtippen, mit dem Kennzeichen ist es ein Klick. Und die
    Sicherung, das Änderungsprotokoll und die Berechtigung gelten ohne Zutun
    weiter — ein neues Modell müsste in allen dreien nachgetragen werden.
    """

    text = models.CharField("Aufgabe", max_length=250)
    # Eine Menge und kein einzelner Verweis (seit 2026-09-28): Manches machen
    # zwei gemeinsam, und eine Aufgabe, die zweimal abgetippt in zwei Spalten
    # steht, wird einmal abgehakt und einmal vergessen. Ohne `through` — an
    # der Zuordnung hängt nichts weiter.
    personen = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        verbose_name="Für",
        blank=True,
        related_name="aufgaben",
        help_text="Leer heißt: allgemein, für niemanden bestimmten.",
    )
    prioritaet = models.CharField(
        "Priorität",
        max_length=8,
        choices=Aufgabenprioritaet.choices,
        default=Aufgabenprioritaet.MITTEL,
    )
    erledigt = models.BooleanField("erledigt", default=False)
    frist = models.DateField("Frist", null=True, blank=True)
    ist_idee = models.BooleanField(
        "Idee",
        default=False,
        help_text="Steht auf der Ideenliste statt auf der Tafel — noch nicht entschieden.",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Aufgabe"
        verbose_name_plural = "Aufgaben"
        # Das Neueste oben. **Nicht nach Priorität**: In der Datenbank wären
        # „gering", „hoch", „mittel" alphabetisch sortiert, und das ist genau
        # die falsche Reihenfolge. Sortiert wird in `basis/aufgaben.ts`, wo
        # der Rang der Stufen steht und geprüft ist.
        ordering = ["-erstellt_am", "-id"]

    def __str__(self):
        return self.text


# --- Module -----------------------------------------------------------------
#
# Zusätzliche Werkzeuge, die mit Projekt und Zeit nichts zu tun haben und
# deshalb unter „Intern · Module" stehen statt in einer eigenen Rubrik. Sie
# werden selten gebraucht — die Leiste klappt sie nur auf, wenn man drin ist.


# --- Module: Praktikantenstellen ---------------------------------------------


class Praktikumsthema(Basismodell):
    """
    Ein Thema, das wir als Praktikum vergeben wollen — eine der
    „Haupt-Aufgabenstellungen".

    **Die Punkte sind ein Text, eine Zeile je Punkt, und kein eigenes Modell.**
    Die Punkte sind Rohstoff für den
    Auftrag an das LLM; was am Ende zählt, ist die Ausschreibung. Ein Modell
    dafür hieße Sicherung, Abgleich und Fenster für ein paar Zeilen Notiz.

    **`ausschreibung` ist der Text, der vom LLM zurückkommt** — so, wie er
    eingefügt wurde, mit seinen `#`-Überschriften. Zerlegt wird er erst beim
    Zeichnen des PDF (`services/ausschreibung.py`), am selben Ort, an dem der
    Auftrag steht, der dieses Format verlangt. Gespeichert wird er, weil er
    nachgebessert wird: ein Wort hier, ein Punkt weniger dort, ohne jedes Mal
    das LLM zu fragen.

    **Die „sonstigen Ideen" gibt es seit 2026-11-19 nicht mehr** (Bernd: „das
    fällt jetzt unter To-Do-Ideen"). Bis dahin trug das Thema ein Feld `art`;
    die Ideen sind beim Umbau als To-Dos (`Nebenaufgabe`) umgezogen
    (Migration 0063), das Feld ist weg.

    **Archiviert ist ein Datum, kein eigener Ort**, wie `abgeschlossen_am` in
    Thoughts: Eine besetzte oder abgelaufene Stelle ist nicht falsch, bloß nicht
    mehr dran. Sie verschwindet aus der Liste und aus dem Sammel-Download,
    bleibt aber samt Ausschreibung da, falls sie wiederkommt.
    """

    titel = models.CharField("Titel", max_length=160)
    kurzbeschreibung = models.TextField("Kurzbeschreibung", blank=True)
    punkte = models.TextField("Punkte", blank=True, help_text="Ein Punkt je Zeile.")
    ausschreibung = models.TextField("Ausschreibung", blank=True)
    archiviert_am = models.DateField("archiviert am", null=True, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Praktikumsthema"
        verbose_name_plural = "Praktikumsthemen"
        ordering = ["titel", "id"]

    def __str__(self):
        return self.titel


class Nebenaufgabe(Basismodell):
    """
    Ein kleines Arbeitspaket, das wir jetzt aufschreiben, damit Praktikanten
    sich später eines heraussuchen können, wenn ihre Hauptaufgabe ruht oder
    fertig ist — „LinkedIn-Seite anlegen", „Spender wieder aufnehmen".

    **Ein eigenes Modell und keine dritte `art` am Praktikumsthema** (Bernd,
    2026-11-09: „die Hauptaufgabenstellungen sollen getrennt bleiben"). Ein
    Thema hat eine Ausschreibung, einen Auftrag an das LLM und ein PDF; ein
    To-Do hat nichts davon, dafür einen Umfang. Eine dritte Art hätte jedes
    dieser Felder um ein „gilt hier nicht" ergänzt.

    **Der Umfang ist eine grobe Stufe, keine Stundenzahl.** Wer ein To-Do
    aufschreibt, weiß, ob es ein Vormittag oder eine Woche ist — nicht, ob es
    sechs oder neun Stunden sind. Und wer eines heraussucht, sucht nach der
    Zeit, die er hat.

    **Erledigt ist ein Datum**, wie `archiviert_am` am Thema: Ein erledigtes
    To-Do verschwindet aus der Liste, bleibt aber nachzulesen.
    """

    class Umfang(models.TextChoices):
        # Die Reihenfolge ist die Skala — die Liste sortiert danach.
        VORMITTAG = "vormittag", "Ein Vormittag"
        TAG = "tag", "Ein Tag"
        WOCHE = "woche", "Eine Woche"
        GROSS = "gross", "Größer"

    titel = models.CharField("Titel", max_length=160)
    beschreibung = models.TextField("Beschreibung", blank=True)
    umfang = models.CharField("Umfang", max_length=10, choices=Umfang.choices)
    erledigt_am = models.DateField("erledigt am", null=True, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Nebenaufgabe"
        verbose_name_plural = "Nebenaufgaben"
        ordering = ["titel", "id"]

    def __str__(self):
        return self.titel


# --- Module: Thoughts (die Lagekarte) -------------------------------------------------------
#
# Die Karte, auf der steht, was in welchem Themenfeld gerade ansteht und
# worauf gewartet wird. Drei Modelle: Themen, Schritte, Verbindungen.
#
# **Gespeichert wird nur, was jemand hingestellt hat** — Titel, Status, wer an
# wem hängt, und wo eine Kachel auf der Sternkarte liegt. Ob ein Schritt
# „wartet" oder „als Nächstes frei" ist, wie die Stränge angeordnet sind und
# wie ein Pfeil läuft, wird gerechnet (`frontend/src/basis/lagekarte.ts`).
# Ein gespeichertes „wartet" wäre nach dem ersten Abhaken eines Vorgängers
# falsch, und niemand würde es merken.
#
# **Die Lage auf der Karte (`x`, `y`) steht nicht im Änderungsprotokoll.** Jedes
# Verschieben schriebe sonst einen Eintrag, und die Frage „wer hat hier etwas
# geändert" ginge zwischen hundert Mausbewegungen unter.


class Lagethema(Basismodell):
    """
    Ein Themenfeld — Gründung, Praktikantinnen, Pilotpatient …

    **Abgeschlossen** heißt: fertig und von der Karte genommen, mit allen
    Schritten. Es steht dann in der Seitenspalte und lässt sich wieder
    aufnehmen. Kein Löschen und kein zweiter Status für Schritte — das Thema
    trägt das Datum, die Schritte bleiben, wie sie sind.
    """

    protokoll_ohne = ("x", "y")

    name = models.CharField("Name", max_length=80)
    # Einer der acht Thementöne aus farben.css (--f1…--f8, --t1…--t8).
    farbe = models.PositiveSmallIntegerField(
        "Farbe", default=1, validators=[MinValueValidator(1), MaxValueValidator(8)]
    )
    x = models.IntegerField("x", default=0)
    y = models.IntegerField("y", default=0)
    abgeschlossen_am = models.DateField("abgeschlossen am", null=True, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Thema in Thoughts"
        verbose_name_plural = "Themen in Thoughts"
        ordering = ["id"]

    def __str__(self):
        return self.name


class Lageschritt(Basismodell):
    """
    Ein Schritt, ein Gedanke, eine Entscheidung. Ohne Thema ist er ein loser
    Gedanke, der um die Mitte kreist, bis ihn jemand zuordnet.

    **Nur zwei Status: offen und erledigt.** „Läuft" und „wartet" gab es im
    Entwurf und sind mit Absicht weg (Rückmeldung 2026-09-28): „wartet" folgt
    aus offenen Vorgängern, und was von außen kommt, hat die Art „Warten".
    """

    class Status(models.TextChoices):
        OFFEN = "offen", "offen"
        ERLEDIGT = "erledigt", "erledigt"

    class Art(models.TextChoices):
        SCHRITT = "schritt", "Schritt"
        WARTEN = "warten", "Warten auf"
        ENTSCHEIDUNG = "entscheidung", "Entscheidung"
        TERMIN = "termin", "Termin"

    protokoll_ohne = ("x", "y")

    thema = models.ForeignKey(
        Lagethema,
        verbose_name="Thema",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="schritte",
    )
    titel = models.CharField("Titel", max_length=160)
    art = models.CharField("Art", max_length=16, choices=Art.choices, default=Art.SCHRITT)
    status = models.CharField("Status", max_length=12, choices=Status.choices, default=Status.OFFEN)
    frist = models.DateField("Frist", null=True, blank=True)
    notiz = models.TextField("Notiz", blank=True)
    x = models.IntegerField("x", default=0)
    y = models.IntegerField("y", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Schritt in Thoughts"
        verbose_name_plural = "Schritte in Thoughts"
        ordering = ["id"]

    def __str__(self):
        return self.titel


class Lageverbindung(Basismodell):
    """
    „`nach` hängt an `von`" — erst wenn `von` erledigt ist, ist `nach` frei.

    Kreise werden abgewiesen (`services/lagekarte.py`): In einem Kreis wartet
    alles aufeinander, und nichts würde je frei.
    """

    von = models.ForeignKey(
        Lageschritt, verbose_name="von", on_delete=models.CASCADE, related_name="ausgaenge"
    )
    nach = models.ForeignKey(
        Lageschritt, verbose_name="nach", on_delete=models.CASCADE, related_name="eingaenge"
    )
    text = models.CharField("Beschriftung", max_length=40, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Verbindung in Thoughts"
        verbose_name_plural = "Verbindungen in Thoughts"
        ordering = ["id"]
        constraints = [
            # Nur unter den lebenden: Eine gelöste Verbindung darf neu gezogen werden.
            models.UniqueConstraint(
                fields=["von", "nach"],
                condition=models.Q(geloescht_am__isnull=True),
                name="lageverbindung_einmal",
            ),
            models.CheckConstraint(condition=~models.Q(von=models.F("nach")), name="lageverbindung_nicht_auf_sich"),
        ]

    def __str__(self):
        return f"{self.von} → {self.nach}"


# --- Module: Förderungen -------------------------------------------------------
#
# Fördergeber → Programm → Antrag → Arbeitspaket, dazu die Fragen an die
# Förderstelle am Programm. Der Fördergeber kam als Ebene darüber dazu
# (2026-10-05), als neben dem Land NÖ auch FFG, aws und KWF eingetragen wurden.
#
# **Die Arbeitspakete eines Antrags sind keine Arbeitspakete eines Projekts.**
# Vor der Förderzusage bucht niemand darauf, und ein SoCoS-Projekt je Antrag
# füllte die Projektliste mit Einträgen, die vielleicht nie bewilligt werden
# (Entscheidung 2026-10-05). Wird ein Antrag bewilligt, entsteht das Projekt
# dann von Hand.
#
# **Die Laufzeit steht in Projektmonaten (M1, M2 …), nicht in Daten.** Der Beginn
# hängt an der Förderzusage, und die kennt beim Schreiben niemand; mit Daten
# müsste jedes Paket verschoben werden, sobald sie kommt. Ein `beginn` am Antrag
# rechnet die Monate in Kalendermonate um, wenn er bekannt ist.
#
# **Summen werden gerechnet** (`services/foerderung.py`), ebenso die Antragsreife.


class Foerdergeber(Basismodell):
    """Wer fördert — FFG, aws, KWF, ein Land. Unter ihm stehen seine Programme."""

    name = models.CharField("Name", max_length=160)
    kurz = models.CharField("Kürzel", max_length=12, blank=True)
    link = models.URLField("Link", blank=True)
    beschreibung = models.TextField("Beschreibung", blank=True)
    # Dasselbe Haus unter Kontakte — dort stehen die Personen und der Verlauf.
    #
    # **Warum ein Verweis und kein zweites Adressbuch:** Wer bei der
    # Förderstelle anruft, ist ein Kontakt wie jeder andere. Personen am
    # Fördergeber zu führen hieße, dass dasselbe Telefonat an zwei Stellen
    # steht — oder an einer davon fehlt.
    organisation = models.ForeignKey(
        Organisation,
        verbose_name="Organisation",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="foerdergeber",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Fördergeber"
        verbose_name_plural = "Fördergeber"
        ordering = ["name", "id"]

    def __str__(self):
        return self.name


class Foerderprogramm(Basismodell):
    """
    Ein Förderprogramm — „Pflegeinnovation NÖ".

    Die Obergrenzen stehen als Zahl am Programm und nicht im Steckbrief-Text,
    weil gegen sie gerechnet wird: Summe gegen `max_foerderung`, Laufzeit gegen
    `max_monate`. Alles andere aus der Richtlinie ist Text — eine Zeile je
    Punkt, „Begriff: Erklärung".
    """

    geber = models.ForeignKey(
        Foerdergeber, verbose_name="Fördergeber", on_delete=models.PROTECT, related_name="programme"
    )
    name = models.CharField("Name", max_length=160)
    stelle = models.CharField("Förderstelle", max_length=250, blank=True)
    link = models.URLField("Link", blank=True)
    max_foerderung = models.DecimalField(
        "Höchstförderung je Antrag", max_digits=12, decimal_places=2, null=True, blank=True
    )
    max_monate = models.PositiveSmallIntegerField("Höchstlaufzeit in Monaten", null=True, blank=True)
    steckbrief = models.TextField(
        "Richtlinie in Kürze", blank=True, help_text="Eine Zeile je Punkt: „Begriff: Erklärung“."
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Förderprogramm"
        verbose_name_plural = "Förderprogramme"
        ordering = ["name", "id"]

    def __str__(self):
        return self.name


class Foerderfrage(Basismodell):
    """
    Eine Frage an die Förderstelle.

    **Beantwortet ist ein eigener Haken**, nicht „eine Antwort steht da"
    (Rückmeldung Bernd, 2026-10-05): Man will abhaken können, und zu einer noch
    offenen Frage steht oft schon ein halber Satz — was man bisher weiß.
    """

    programm = models.ForeignKey(
        Foerderprogramm, verbose_name="Programm", on_delete=models.PROTECT, related_name="fragen"
    )
    frage = models.TextField("Frage")
    antwort = models.TextField("Antwort", blank=True)
    beantwortet = models.BooleanField("beantwortet", default=False)
    # Wer es gesagt hat oder wo es steht: „Richtlinie V.4", „Telefonat GS5".
    quelle = models.CharField("Quelle", max_length=200, blank=True)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Frage an die Förderstelle"
        verbose_name_plural = "Fragen an die Förderstelle"
        ordering = ["reihenfolge", "id"]

    def __str__(self):
        return self.frage[:80]


class Foerderantrag(Basismodell):
    """
    Ein Antrag in einem Programm.

    Die langen Texte stehen als `Foerderabschnitt` daneben, nicht als Felder:
    Jedes Programm verlangt andere (Land NÖ: Nutzen, Mehrwert, Wirkung,
    Regelbetrieb; KWF: nichts davon). Hier bleibt nur, was jedes Formular
    fragt — Kurzbezeichnung und Beschreibung.
    """

    class Stand(models.TextChoices):
        ENTWURF = "entwurf", "Entwurf"
        EINGEREICHT = "eingereicht", "eingereicht"
        BEWILLIGT = "bewilligt", "bewilligt"
        ABGELEHNT = "abgelehnt", "abgelehnt"
        # Fertig oder halb fertig, aber nie eingereicht — die Ausschreibung
        # schloss vorher (FFG ALS 24/26, 2026-11-05). Kein „abgelehnt": Es hat
        # niemand Nein gesagt, und der Text taugt für die nächste Gelegenheit.
        VERFALLEN = "verfallen", "nicht eingereicht"

    class Rolle(models.TextChoices):
        """
        Was wir im Antrag sind. Beim Drittleister fördert das Programm einen
        anderen, und wir liefern ihm zu (Land NÖ, Förderwerber ein Pflegeheim).

        **Warum ein Feld und kein Blick auf den Förderwerber:** Am Förderwerber
        hängt ein Name, und „Sopharmis GmbH" gegen „SOPHARMIS" zu vergleichen,
        damit eine Rechnung stimmt, wäre ein stiller Fehler beim ersten Tippfehler.
        Die Migration hat den Namen genau einmal gelesen (0045), danach gilt das Feld.
        """

        FOERDERWERBER = "foerderwerber", "Förderwerber"
        DRITTLEISTER = "drittleister", "Drittleister"

    # Die langen Texte speichern sich beim Tippen selbst (wie die Mitschrift
    # eines Meetings). Jede Schreibpause schriebe sonst einen Eintrag mit dem
    # ganzen alten und dem ganzen neuen Text, und das Protokoll des Antrags
    # bestünde nach einer Stunde Schreiben nur noch aus Absätzen.
    protokoll_ohne = ("beschreibung",)

    programm = models.ForeignKey(
        Foerderprogramm, verbose_name="Programm", on_delete=models.PROTECT, related_name="antraege"
    )
    nummer = models.PositiveSmallIntegerField("Nummer", default=1)
    # Die „Kurzbezeichnung des Projekts" im Formular nimmt 200 Zeichen.
    titel = models.CharField("Kurzbezeichnung", max_length=200)
    stand = models.CharField("Stand", max_length=12, choices=Stand.choices, default=Stand.ENTWURF)
    foerderwerber = models.CharField("Förderwerber", max_length=200, blank=True)
    # Beim Drittleister sind die Stunden der Pakete **unser geschätzter
    # Aufwand**, keine Kalkulation: Sie zählen in der Auslastung, aber nie als
    # Geld und nie in der Reife (`services/foerderung.stunden_kosten_geld`).
    rolle = models.CharField("Unsere Rolle", max_length=14, choices=Rolle.choices, default=Rolle.FOERDERWERBER)
    beginn = models.DateField("Geplanter Beginn", null=True, blank=True)
    # Beginn und Ende sind der Förderzeitraum: der Rahmen des Zeitplans, und
    # in ihm liegen die Projektmonate (`services/foerderung.projektmonat`).
    # Leer heißt: noch offen — dann zeigt der Zeitplan so viele Monate, wie
    # das Programm höchstens erlaubt. Bis 2026-10-21 stand hier statt des
    # Endes eine Monatszahl für die Achse (`zeitachse`, Migration 0055);
    # zwei Stellen, die beide sagen, wie lang der Antrag läuft, liefen
    # auseinander.
    ende = models.DateField("Geplantes Ende", null=True, blank=True)
    # Das Formular nimmt 500 Zeichen. **Nicht** hart begrenzt: Beim Schreiben
    # ist ein Satz zu viel normal; die Seite zählt mit und sagt es.
    beschreibung = models.TextField("Beschreibung des Vorhabens", blank=True)
    datenbedarf = models.TextField(
        "Was wir noch brauchen", blank=True, help_text="Eine Zeile je Punkt; „✓ “ davor heißt: ist da."
    )
    # Die Kalkulation, wie Programme mit Kostenleitfaden (KWF, FFG) sie
    # verlangen. Leer heißt: nicht gefragt — dann ist die Fördersumme die
    # Summe der Paketbeträge, wie beim Land NÖ.
    stundensatz = models.DecimalField("Stundensatz", max_digits=8, decimal_places=2, null=True, blank=True)
    gemeinkosten = models.DecimalField(
        "Gemeinkostenpauschale in %", max_digits=5, decimal_places=2, null=True, blank=True
    )
    foerderquote = models.DecimalField("Förderquote in %", max_digits=5, decimal_places=2, null=True, blank=True)

    # --- Die Förderplanung (seit 2026-11-06) ---------------------------------
    #
    # Was die Folie „Förderübersicht" je Zeile zeigte: wann wir schreiben,
    # wann eingereicht wird, wann entschieden wird — und davor, wie wichtig
    # der Antrag gerade ist. Die Laufzeit danach sind `beginn` und `ende`.
    #
    # **Am Antrag und nicht in einem eigenen Planungsmodell:** Eine Zeile der
    # Planung ist ein Antrag, auch einer, von dem es erst den Namen gibt.
    # Eine zweite Tabelle „geplante Förderung" daneben hätte beim Schreiben
    # des Antrags ein zweites Ende und einen zweiten Stand, und welcher gilt,
    # wüsste niemand.
    #
    # Die Daten heißen nach dem Ereignis, nicht nach „geplant" oder
    # „tatsächlich": Vor der Einreichung ist `einreichung` die Frist, danach
    # der Tag. Zwei Felder je Ereignis hätten immer eins, das veraltet ist.
    schreiben_ab = models.DateField("Antrag schreiben ab", null=True, blank=True)
    einreichung = models.DateField("Einreichung", null=True, blank=True)
    entscheidung = models.DateField("Entscheidung", null=True, blank=True)
    # Leer heißt: nicht im Fokus. 1 ist das Wichtigste. Gereiht wird auf der
    # Planungsseite; dass zwei dieselbe Zahl haben, ist kein Fehler — dann
    # entscheidet die Einreichung.
    prioritaet = models.PositiveSmallIntegerField("Priorität", null=True, blank=True)
    # Ein Satz neben dem Balken: „abgelehnt: kein Vollzeitengagement",
    # „Stichtag 31.12.". Lange Begründungen gehören in einen Textabschnitt.
    vermerk = models.CharField("Vermerk", max_length=250, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Förderantrag"
        verbose_name_plural = "Förderanträge"
        ordering = ["programm", "nummer", "id"]

    def __str__(self):
        return self.titel


class Foerderabschnitt(Basismodell):
    """
    Ein Textabschnitt eines Antrags — „Kostenprognose Regelbetrieb",
    „Mehrwert gegenüber Bestehendem".

    **Je Antrag frei, nicht als Felder am Antrag** (Rückmeldung Bernd,
    2026-10-07): Die vier festen Texte der NÖ-Richtlinie standen auch im
    KWF-Antrag und dort in der Reife als „fehlt", obwohl das KWF sie nicht
    verlangt. Ein Abschnitt zählt in der Reife, sobald es ihn gibt — leer
    heißt dann: noch zu schreiben.
    """

    # Der Text speichert sich beim Tippen selbst — siehe Foerderantrag.
    protokoll_ohne = ("text",)

    antrag = models.ForeignKey(
        Foerderantrag, verbose_name="Antrag", on_delete=models.CASCADE, related_name="abschnitte"
    )
    titel = models.CharField("Überschrift", max_length=200)
    text = models.TextField("Text", blank=True)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Textabschnitt eines Antrags"
        verbose_name_plural = "Textabschnitte eines Antrags"
        ordering = ["reihenfolge", "id"]

    def __str__(self):
        return self.titel


class Foerderpaket(Basismodell):
    """
    Ein Arbeitspaket eines Antrags.

    `betrag` ist der Pauschalbetrag eines Pakets — für Programme, die nur eine
    Summe je Paket wollen (Land NÖ, Entscheidung 2026-10-05). Wo ein
    Kostenleitfaden Stunden und Sachkosten verlangt (KWF, 2026-10-06), stehen
    die als `Foerderstunden` und `Foerderposten` daneben, und der Betrag
    bleibt leer. Gezählt wird beides — ein Paket hat dann eben beides.
    """

    antrag = models.ForeignKey(
        Foerderantrag, verbose_name="Antrag", on_delete=models.CASCADE, related_name="pakete"
    )
    titel = models.CharField("Titel", max_length=200)
    ziel = models.TextField("Ziel und Inhalt", blank=True)
    ergebnis = models.CharField("Ergebnis", max_length=250, blank=True)
    von = models.PositiveSmallIntegerField("von Monat", default=1, validators=[MinValueValidator(1)])
    bis = models.PositiveSmallIntegerField("bis Monat", default=1, validators=[MinValueValidator(1)])
    betrag = models.DecimalField("Betrag", max_digits=12, decimal_places=2, null=True, blank=True)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Arbeitspaket eines Antrags"
        verbose_name_plural = "Arbeitspakete eines Antrags"
        ordering = ["reihenfolge", "id"]
        constraints = [
            models.CheckConstraint(condition=models.Q(bis__gte=models.F("von")), name="foerderpaket_bis_nach_von"),
        ]

    def __str__(self):
        return self.titel


class Foerderstunden(Basismodell):
    """
    Wie viele Stunden eine Person in einem Paket eines Antrags plant — „AP02:
    BG 270 h, FD 140 h".

    **Entweder ein Nutzer oder ein Name.** Bis 2026-10-07 war die Person nur
    ein Name. Für die Förderauslastung müssen die Stunden derselben Person aus
    allen Anträgen zusammenkommen, und mit Freitext ist „BG" im einen Antrag
    und „B. G." im anderen zwei Leute — ohne dass es jemand merkt. Der Name
    bleibt für die, die es noch nicht gibt („N. N.").

    Gegen diese Stunden wird nichts gebucht (die Pakete eines Antrags sind
    keine Projektpakete) — deshalb ist das kein `Pensum`.
    """

    paket = models.ForeignKey(
        Foerderpaket, verbose_name="Arbeitspaket", on_delete=models.CASCADE, related_name="stunden"
    )
    nutzer = models.ForeignKey(
        "Nutzer",
        verbose_name="Nutzer",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="foerderstunden",
    )
    # Nur ohne Nutzer. Stünde der Name zusätzlich da, liefe er beim ersten
    # umbenannten Nutzer auseinander.
    person = models.CharField("Person ohne Konto", max_length=80, blank=True)
    stunden = models.DecimalField("Stunden", max_digits=7, decimal_places=2)

    class Meta(Basismodell.Meta):
        verbose_name = "Stunden in einem Antragspaket"
        verbose_name_plural = "Stunden in Antragspaketen"
        ordering = ["paket", "person", "id"]
        constraints = [
            models.CheckConstraint(
                condition=(models.Q(nutzer__isnull=False) & models.Q(person=""))
                | (models.Q(nutzer__isnull=True) & ~models.Q(person="")),
                name="foerderstunden_nutzer_oder_name",
            ),
        ]

    @property
    def name(self):
        """Wie die Person in Listen heißt: Initialen des Nutzers oder der Name."""
        if self.nutzer_id is None:
            return self.person
        return self.nutzer.initialen or self.nutzer.name

    def __str__(self):
        return f"{self.paket.titel} · {self.name}: {self.stunden} h"


class Foerderposten(Basismodell):
    """
    Eine Sach- oder Materialposition eines Antrags — „3D-Druck: Filament und
    Zubehör, 900 €".

    **Am Antrag, nicht am Paket**, weil ein Kostenplan Posten führt, die
    keinem Paket gehören. Die Zuordnung zu einem Paket ist freiwillig.
    """

    antrag = models.ForeignKey(
        Foerderantrag, verbose_name="Antrag", on_delete=models.CASCADE, related_name="posten"
    )
    paket = models.ForeignKey(
        Foerderpaket,
        verbose_name="Arbeitspaket",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="posten",
    )
    bezeichnung = models.CharField("Bezeichnung", max_length=250)
    betrag = models.DecimalField("Betrag", max_digits=12, decimal_places=2)
    reihenfolge = models.IntegerField("Reihenfolge", default=0)

    class Meta(Basismodell.Meta):
        verbose_name = "Kostenposten eines Antrags"
        verbose_name_plural = "Kostenposten eines Antrags"
        ordering = ["reihenfolge", "id"]

    def __str__(self):
        return self.bezeichnung


class Foerderkapazitaet(Basismodell):
    """
    Wie viele Stunden eine Person im Monat für Förderprojekte hat — der
    Maßstab, gegen den die Förderauslastung rechnet.

    **Nicht am Nutzer** (Wunsch Bernd, 2026-10-07): Die Zahl gehört zur
    Förderplanung und wird dort hinter dem Zahnrad eingestellt. Am Nutzer
    stünde sie zwischen Telefon und Geburtsdatum, wo sie niemand sucht — und
    sie sähe aus wie eine Arbeitszeit, die sie nicht ist.

    Höchstens eine Zeile je Person. Fehlt sie, gibt es keinen Maßstab, und die
    Seite zeigt nur den Bedarf.
    """

    nutzer = models.ForeignKey(
        "Nutzer", verbose_name="Nutzer", on_delete=models.PROTECT, related_name="foerderkapazitaeten"
    )
    stunden_je_monat = models.DecimalField("Stunden je Monat", max_digits=6, decimal_places=2)

    class Meta(Basismodell.Meta):
        verbose_name = "Förderkapazität"
        verbose_name_plural = "Förderkapazitäten"
        ordering = ["nutzer", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["nutzer"],
                condition=models.Q(geloescht_am__isnull=True),
                name="eine_foerderkapazitaet_je_nutzer",
            ),
        ]

    def __str__(self):
        return f"{self.nutzer.name}: {self.stunden_je_monat} h je Monat"


class Eingang(Basismodell):
    """
    Was Sopharmis bisher bekommen hat — eine Zeile auf der Seite hinter dem
    Diamanten (Förderungen, `foerderungen/bisher`), erst nach dem PIN.

    **Steht nirgends sonst** — keine Auswertung, keine Runway-Rechnung, keine
    Förderplanung, kein PDF (Bernd, 2026-11-08). Aber in der Sicherung und im
    Export (Bernd, 2026-11-09). Siehe `socos/bisher.py`.

    Eingespielt aus `daten/bisher.json` (`bisher_einspielen`), weil die
    Beträge nicht ins Repository gehören — eine Datenmigration stünde für
    immer in der Versionsgeschichte.
    """

    von = models.CharField("von", max_length=120)
    wofuer = models.CharField("wofür", max_length=200, blank=True)
    betrag = models.DecimalField("Betrag", max_digits=12, decimal_places=2)
    # Die Reihenfolge der Datei. An ihr erkennt das Einspielen dieselbe Zeile
    # wieder — und das Protokoll zeigt dann alt → neu statt „gelöscht, angelegt".
    reihenfolge = models.PositiveIntegerField("Reihenfolge")

    class Meta(Basismodell.Meta):
        verbose_name = "Eingang"
        verbose_name_plural = "Eingänge"
        ordering = ["reihenfolge", "id"]

    def __str__(self):
        return f"{self.von}: {self.betrag} €"


# --- Module: Designentscheidungen ------------------------------------------------------


class Entscheidungsstand(models.TextChoices):
    ENTWURF = "entwurf", "Entwurf"
    ENTSCHIEDEN = "entschieden", "Entschieden"
    ERSETZT = "ersetzt", "Ersetzt"


class Designentscheidung(Basismodell):
    """
    Eine begründete Designentscheidung — der Rohstoff der technischen
    Dokumentation nach ISO 13485 (Designlenkung, 7.3): was entschieden wurde,
    welche Wege es noch gab, warum dieser, und **warum das Produkt damit
    sicherer ist**.

    **Die Nummer wird vergeben, nicht gerechnet, und nie wieder vergeben.**
    Auf „DE-007" verweisen Risikoakte, Prüfberichte und die Akte selbst. Eine
    Nummer aus der Reihenfolge der Liste verschöbe sich beim ersten Entfernen,
    und eine wiederverwendete zeigte in einem alten Dokument still auf die
    falsche Entscheidung. Deshalb zählt `save()` auch weich Entfernte mit.

    **Ersetzt wird nicht überschrieben.** Ändert sich eine Entscheidung, bleibt
    die alte mit Stand „ersetzt" stehen und die neue bekommt eine eigene
    Nummer — welche die alte ablöst, steht unter den Verweisen. Ein eigenes
    Feld dafür gibt es nicht, solange ein Satz genügt.

    Was zu einem „entschieden" mindestens dastehen muss, prüft der Serializer
    (`DesignentscheidungSerializer.validate`) — dort, wo auch die Meldung an
    den Nutzer entsteht.
    """

    nummer = models.PositiveIntegerField("Nummer", unique=True, editable=False)
    titel = models.CharField("Titel", max_length=200)
    stand = models.CharField(
        "Stand", max_length=12, choices=Entscheidungsstand.choices, default=Entscheidungsstand.ENTWURF
    )
    entschieden_am = models.DateField("entschieden am", null=True, blank=True)
    # Text und kein Verweis auf Nutzer: Mitentscheiden kann auch, wer kein
    # Konto hat — die QM-Beratung, ein Arzt aus dem Pilotprojekt.
    entschieden_von = models.CharField("entschieden von", max_length=200, blank=True)

    ausgangslage = models.TextField("Ausgangslage", blank=True)
    alternativen = models.TextField("Betrachtete Alternativen", blank=True)
    entscheidung = models.TextField("Entscheidung", blank=True)
    begruendung = models.TextField("Begründung", blank=True)
    sicherheit = models.TextField("Auswirkung auf die Sicherheit", blank=True)
    verweise = models.TextField(
        "Verweise", blank=True, help_text="Anforderungen, Risiken, Normen, Dokumente — einer je Zeile."
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Designentscheidung"
        verbose_name_plural = "Designentscheidungen"
        ordering = ["nummer"]

    def __str__(self):
        return f"{self.kennung} {self.titel}"

    @property
    def kennung(self):
        return f"DE-{self.nummer:03d}" if self.nummer else "DE-neu"

    def save(self, *args, **kwargs):
        if not self.nummer:
            hoechste = Designentscheidung.alle_objekte.aggregate(n=models.Max("nummer"))["n"]
            self.nummer = (hoechste or 0) + 1
        super().save(*args, **kwargs)


# --- Module: Bestellungen -----------------------------------------------------------
#
# Sammelbestellungen je Lieferant: Was gebraucht wird, landet über die Wochen
# im Korb, und bestellt wird einmal für alle. Bernd, 2026-11-12: „es soll
# wirklich kein komplexes Programm sein" — deshalb ohne Preise, ohne Lager
# und ohne Freigabe. Wer bearbeiten darf, legt hinein.


class Bestellweg(models.TextChoices):
    """
    Wie bei einem Lieferanten bestellt wird — und damit, was der Knopf
    „Zusammenfassung" daraus macht: eine Liste für den Warenkorb, eine für
    eine Plattform, auf der man einen Teil erst anfragen muss, oder den Text
    einer Angebotsanfrage.

    **Kein Vorgabewert.** Die Art entscheidet über den Text, der hinausgeht;
    eine vorgewählte bliebe beim schnellen Anlegen einfach stehen.
    """

    SHOP = "shop", "Onlineshop"
    PLATTFORM = "plattform", "Plattform mit Anfragen"
    HAENDLER = "haendler", "Direkthändler mit Angebot"


class Lieferant(Basismodell):
    """
    Wo bestellt wird: Bambu Lab, Amazon, eine Plattform wie Alibaba, der
    Pumpenhersteller, bei dem man ein Angebot anfragt.

    **Keine Organisation aus den Kontakten.** Dort hat jede eine Stufe und
    eine Priorität — Amazon stünde dann auf „Erstkontakt". Wer einen
    Ansprechpartner hat, schreibt ihn in die Notiz; den Mailverlauf tragen
    die Anhänge (`Lieferantenanhang`).
    """

    name = models.CharField("Name", max_length=120)
    art = models.CharField("Bestellweg", max_length=10, choices=Bestellweg.choices)
    link = models.URLField("Link", max_length=500, blank=True)
    notiz = models.TextField("Notiz", blank=True)
    # Mengenrabatt in Stufen, wie bei Bambu Lab: `[{"ab": 4, "prozent": "25"}, …]`
    # — ab so vielen Stück im Korb so viel Prozent weniger auf den Listenpreis
    # jedes Artikels, der zur Staffel zählt (`Bestellartikel.in_staffel`).
    # Prozent und nicht Preis je Stufe: Bei Bambu gilt dieselbe Staffel für
    # PLA Basic, Matte und Pure, die verschiedene Listenpreise haben; ein
    # fester Stufenpreis müsste je Artikel stehen. Gerechnet wird in
    # `services/bestellung.rechnung`; leer heißt: keine Staffel.
    staffel = models.JSONField("Staffel", default=list, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Lieferant"
        verbose_name_plural = "Lieferanten"
        ordering = ["name", "id"]

    def __str__(self):
        return self.name

    def delete(self, *args, **kwargs):
        """
        Nimmt Sortiment, Korb und Anhänge weich mit — wie das Meeting seine
        Abschnitte. Hat er schon Bestellungen im Archiv, hält `PROTECT`
        dagegen, und alles bleibt, wie es war: Ein Lieferant mit Geschichte
        verschwindet nicht.
        """
        from django.db import transaction

        with transaction.atomic():
            for artikel in self.artikel.filter(geloescht_am__isnull=True):
                artikel.delete()
            for anhang in self.anhaenge.filter(geloescht_am__isnull=True):
                anhang.delete()
            super().delete(*args, **kwargs)


class Bestellartikel(Basismodell):
    """
    Ein Artikel im Sortiment eines Lieferanten. Er entsteht, wenn jemand einen
    Link in den Korb legt, und **bleibt** — das Filament von Bambu Lab wird
    jeden Monat wieder bestellt, und dann ist es ein Klick.

    `beschreibung` trägt, was der Link nicht sagt: Farbe, Größe, Variante.
    Ein eigenes Feld je Merkmal hätte bei der Pumpe andere Merkmale als beim
    Filament.
    """

    lieferant = models.ForeignKey(
        Lieferant, verbose_name="Lieferant", on_delete=models.PROTECT, related_name="artikel"
    )
    name = models.CharField("Name", max_length=200)
    # 2000 und nicht 200: Ein Link von Amazon mit allem, was beim Kopieren
    # mitkommt, ist schnell 600 Zeichen lang.
    link = models.URLField("Link", max_length=2000, blank=True)
    beschreibung = models.CharField("Beschreibung", max_length=300, blank=True)
    # Der Listenpreis je Stück — ein Richtwert zum Rechnen des Korbs, **kein
    # Beleg**. Das Archiv zeigt deshalb keine Beträge: Änderte sich der Preis,
    # änderte sich sonst rückwirkend, was eine alte Bestellung gekostet hätte.
    preis = models.DecimalField("Listenpreis", max_digits=10, decimal_places=2, null=True, blank=True)
    in_staffel = models.BooleanField("Zählt zur Staffel", default=False)

    class Meta(Basismodell.Meta):
        verbose_name = "Bestellartikel"
        verbose_name_plural = "Bestellartikel"
        ordering = ["name", "id"]

    def __str__(self):
        return self.name

    def delete(self, *args, **kwargs):
        """Was davon noch im Korb liegt, fällt mit heraus. Das Archiv bleibt."""
        for position in self.positionen.filter(geloescht_am__isnull=True, bestellung__isnull=True):
            position.delete()
        super().delete(*args, **kwargs)


class Bestellung(Basismodell):
    """
    Eine abgeschickte Sammelbestellung — das Archiv. Sie entsteht mit
    „Als bestellt markieren" und nimmt alles mit, was in diesem Moment im
    Korb des Lieferanten lag.

    **Der Korb ist kein Modell**: Er ist die Menge der Positionen ohne
    Bestellung. Ein eigener Korb hätte einen Zustand gebraucht („offen",
    „bestellt") und eine Regel, dass es je Lieferant genau einen offenen gibt.
    """

    lieferant = models.ForeignKey(
        Lieferant, verbose_name="Lieferant", on_delete=models.PROTECT, related_name="bestellungen"
    )
    bestellt_am = models.DateField("bestellt am")
    von = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="bestellt von",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
    )
    notiz = models.CharField("Notiz", max_length=300, blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Bestellung"
        verbose_name_plural = "Bestellungen"
        ordering = ["-bestellt_am", "-id"]

    def __str__(self):
        return f"{self.lieferant} · {self.bestellt_am:%d.%m.%Y}"


class Bestellposition(Basismodell):
    """
    Eine Zeile im Korb — oder, sobald `bestellung` gesetzt ist, im Archiv.

    `von` hält fest, wer es hineingelegt hat, damit man beim Bestellen
    nachfragen kann. Legt dieselbe Person denselben Artikel noch einmal
    hinein, wächst die Menge der vorhandenen Zeile (`services/bestellung`).

    **Am Artikel mit `CASCADE`, nicht `PROTECT`:** Ein Artikel, der aus dem
    Sortiment genommen wird, soll im Archiv weiter dastehen. Weich gelöscht
    bleibt er in der Datenbank, und die Position zeigt weiter auf ihn; mit
    `PROTECT` ließe er sich nach der ersten Bestellung nie mehr entfernen.
    """

    artikel = models.ForeignKey(
        Bestellartikel, verbose_name="Artikel", on_delete=models.CASCADE, related_name="positionen"
    )
    menge = models.PositiveIntegerField("Menge", default=1, validators=[MinValueValidator(1)])
    von = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="hineingelegt von",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
    )
    bestellung = models.ForeignKey(
        Bestellung,
        verbose_name="Bestellung",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="positionen",
    )

    class Meta(Basismodell.Meta):
        verbose_name = "Bestellposition"
        verbose_name_plural = "Bestellpositionen"
        ordering = ["erstellt_am", "id"]

    def __str__(self):
        return f"{self.menge} × {self.artikel}"


class Lieferantenanhang(Basismodell):
    """
    Eine Datei am Lieferanten — meist eine Mail (.eml) aus dem Verlauf mit
    dem Hersteller: Anfrage, Angebot, Rückfrage, Auftragsbestätigung. So
    steht der Stand der Dinge dort, wo bestellt wird.

    Gebaut wie `Eventanhang` und hochgeladen über denselben Weg
    (`AnhangViewSet`): Die Datei liegt unter `MEDIA_ROOT` und wandert damit
    in die Sicherung, ausgeliefert wird sie nur hinter der Anmeldung und
    immer als Download, und bei einer E-Mail steht ihr Text in `text`.
    """

    lieferant = models.ForeignKey(
        Lieferant, verbose_name="Lieferant", on_delete=models.CASCADE, related_name="anhaenge"
    )
    datei = models.FileField("Datei", upload_to="lieferanten/%Y/%m/", max_length=300)
    name = models.CharField("Name", max_length=255)
    groesse = models.PositiveBigIntegerField("Größe in Byte", default=0)
    art = models.CharField("Art", max_length=10, choices=Anhangart.choices, default=Anhangart.DATEI)
    text = models.TextField("Ausgelesener Text", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Lieferantenanhang"
        verbose_name_plural = "Lieferantenanhänge"
        ordering = ["lieferant", "erstellt_am", "id"]

    def __str__(self):
        return self.name


# --- Module: Bestellungen · Zulieferer ----------------------------------------
#
# Woher die Bauteile der Prototypen kommen: der Barcodescanner von Alibaba,
# die Platine vom Fertiger. Eine Übersicht zum Nachschlagen — wen fragt man,
# was hat man dort schon bestellt, wo liegt die Rechnung.
#
# **Bewusst nicht mit `Lieferant` verknüpft** (Bernd, 2026-11-23). Der
# Lieferant ist der Weg zum Sammelkorb; der Zulieferer ist die Bezugsquelle
# eines Bauteils. Dieselbe Firma darf in beiden stehen, ohne dass das eine
# das andere mitändert — eine gemeinsame Tabelle hätte jedem Korb-Händler
# Kontaktfelder und jedem Zulieferer einen Bestellweg aufgezwungen.


class Zuliefererkategorie(models.TextChoices):
    """
    Fest im Code und nicht als eigenes Modell: Es gibt keinen zweiten Fall,
    der eine pflegbare Liste bräuchte. Kommt eine Kategorie dazu, ist das
    eine Zeile hier und eine Migration.
    """

    ELEKTRONIK = "elektronik", "Elektronik"
    MECHANIK = "mechanik", "Mechanik"
    FERTIGUNG = "fertigung", "Fertigung"
    VERPACKUNG = "verpackung", "Verpackung"
    SONSTIGES = "sonstiges", "Sonstiges"


class Waehrung(models.TextChoices):
    """
    In der Währung, in der die Rechnung kam. Umgerechnet wird nicht: Ein Kurs
    vom Tag der Abfrage machte aus einer alten Rechnung eine neue Zahl.
    """

    EUR = "EUR", "EUR"
    USD = "USD", "USD"
    CNY = "CNY", "CNY"


class Zulieferer(Basismodell):
    """
    Eine Bezugsquelle für Prototyp-Bauteile.

    **Hier stehen Kontaktfelder, beim `Lieferant` bewusst nicht.** Dort ist
    der Kontakt Nebensache — bestellt wird über den Shop. Hier ist er der
    Zweck: Wer in einem halben Jahr den Scanner nachbestellen will, braucht
    die Person, die Mail und die WhatsApp-Nummer, nicht nur den Firmennamen.
    """

    name = models.CharField("Name", max_length=200)
    kategorie = models.CharField(
        "Kategorie", max_length=12, choices=Zuliefererkategorie.choices, default=Zuliefererkategorie.SONSTIGES
    )
    liefert = models.CharField("Liefert", max_length=300, blank=True)
    bezogen_ueber = models.CharField("Bezogen über", max_length=100, blank=True)
    ansprechperson = models.CharField("Ansprechperson", max_length=200, blank=True)
    email = models.EmailField("E-Mail", blank=True)
    telefon = models.CharField("Telefon", max_length=50, blank=True)
    whatsapp = models.CharField("WhatsApp", max_length=50, blank=True)
    anschrift = models.TextField("Anschrift", blank=True)
    link = models.URLField("Link", max_length=500, blank=True)
    notiz = models.TextField("Notiz", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Zulieferer"
        verbose_name_plural = "Zulieferer"
        ordering = ["name", "id"]

    def __str__(self):
        return self.name

    def delete(self, *args, **kwargs):
        """
        Nimmt Bestellhistorie und Rechnungen weich mit — wie der Lieferant
        sein Sortiment. Anders als dort hält nichts dagegen: Die Historie ist
        ein Merkzettel, kein Archiv, auf das sich ein anderes Modul stützt.
        """
        from django.db import transaction

        with transaction.atomic():
            for bestellung in self.bestellungen.filter(geloescht_am__isnull=True):
                bestellung.delete()
            for anhang in self.anhaenge.filter(geloescht_am__isnull=True):
                anhang.delete()
            super().delete(*args, **kwargs)


class Zuliefererbestellung(Basismodell):
    """
    Eine Zeile der Bestellhistorie: wann, was, wie viel.

    Von Hand nachgetragen, ohne Positionen und ohne Korb — die Frage ist
    „wann haben wir dort zuletzt bestellt und was hat es gekostet", nicht
    die Abwicklung. Der Betrag ist leer erlaubt, weil er bei einer Bestellung
    über eine Plattform oft erst mit der Rechnung feststeht.
    """

    zulieferer = models.ForeignKey(
        Zulieferer, verbose_name="Zulieferer", on_delete=models.CASCADE, related_name="bestellungen"
    )
    datum = models.DateField("Datum")
    was = models.CharField("Was", max_length=300)
    betrag = models.DecimalField("Betrag", max_digits=12, decimal_places=2, null=True, blank=True)
    waehrung = models.CharField("Währung", max_length=3, choices=Waehrung.choices, default=Waehrung.EUR)
    notiz = models.TextField("Notiz", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Bestellung beim Zulieferer"
        verbose_name_plural = "Bestellungen bei Zulieferern"
        ordering = ["-datum", "-id"]

    def __str__(self):
        return f"{self.zulieferer} · {self.datum:%d.%m.%Y}"

    def delete(self, *args, **kwargs):
        """Nimmt ihre Rechnungen weich mit — wie der Zulieferer seine Historie."""
        from django.db import transaction

        with transaction.atomic():
            for anhang in self.anhaenge.filter(geloescht_am__isnull=True):
                anhang.delete()
            super().delete(*args, **kwargs)


class Zuliefereranhang(Basismodell):
    """
    Eine Datei am Zulieferer — meist eine Rechnung, sonst ein Angebot oder
    eine Mail. Gebaut wie `Lieferantenanhang`, hochgeladen über denselben Weg
    (`AnhangViewSet`), liegt unter `MEDIA_ROOT` und wandert damit in die
    Sicherung.

    **Die Rechnung hängt an ihrer Bestellung** (`bestellung`), seit Bernd am
    2026-11-23 „heute 15 Stück bestellt" in einem Griff samt Rechnung
    eintragen will. Ohne Bestellung bleibt ein Anhang eine allgemeine
    Unterlage des Zulieferers (Preisliste, Datenblatt). `zulieferer` steht
    trotzdem immer da — auch wenn es aus der Bestellung folgt: So bleibt der
    Upload-Weg derselbe wie an Meeting und Lieferant, und der Zulieferer
    findet alle seine Dateien mit einem Filter. Dass beide zusammenpassen,
    prüft der Upload (`ZuliefereranhangViewSet`); ändern lässt sich ein
    Anhang nicht.
    """

    zulieferer = models.ForeignKey(
        Zulieferer, verbose_name="Zulieferer", on_delete=models.CASCADE, related_name="anhaenge"
    )
    bestellung = models.ForeignKey(
        Zuliefererbestellung,
        verbose_name="Bestellung",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="anhaenge",
    )
    datei = models.FileField("Datei", upload_to="zulieferer/%Y/%m/", max_length=300)
    name = models.CharField("Name", max_length=255)
    groesse = models.PositiveBigIntegerField("Größe in Byte", default=0)
    art = models.CharField("Art", max_length=10, choices=Anhangart.choices, default=Anhangart.DATEI)
    text = models.TextField("Ausgelesener Text", blank=True)

    class Meta(Basismodell.Meta):
        verbose_name = "Zuliefereranhang"
        verbose_name_plural = "Zuliefereranhänge"
        ordering = ["zulieferer", "erstellt_am", "id"]

    def __str__(self):
        return self.name
