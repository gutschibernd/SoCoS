"""Die Schnittstelle unter /api/."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from socos import api

router = DefaultRouter()
router.register("projekte", api.ProjektViewSet, basename="projekt")
router.register("phasen", api.ProjektphaseViewSet, basename="projektphase")
router.register("pensen", api.PensumViewSet, basename="pensum")
router.register("pakete", api.ArbeitspaketViewSet, basename="paket")
router.register("unteraufgaben", api.UnteraufgabeViewSet, basename="unteraufgabe")
router.register("zeiten", api.ZeitbuchungViewSet, basename="zeit")
router.register("organisationen", api.OrganisationViewSet, basename="organisation")
router.register("kontakte", api.KontaktViewSet, basename="kontakt")
router.register("verlauf", api.VerlaufViewSet, basename="verlauf")
router.register("events", api.EventViewSet, basename="event")
router.register("eventziele", api.EventzielViewSet, basename="eventziel")
router.register("meetings", api.MeetingViewSet, basename="meeting")
router.register("meetingabschnitte", api.MeetingabschnittViewSet, basename="meetingabschnitt")
router.register("eventanhaenge", api.EventanhangViewSet, basename="eventanhang")
router.register("meetinganhaenge", api.MeetinganhangViewSet, basename="meetinganhang")
router.register("kontostaende", api.KontostandViewSet, basename="kontostand")
router.register("fixkosten", api.FixkostenViewSet, basename="fixkosten")
router.register("monatskosten", api.MonatskostenViewSet, basename="monatskosten")
router.register("aufgaben", api.AufgabeViewSet, basename="aufgabe")
router.register("praktikumsthemen", api.PraktikumsthemaViewSet, basename="praktikumsthema")
router.register("nebenaufgaben", api.NebenaufgabeViewSet, basename="nebenaufgabe")
router.register("designentscheidungen", api.DesignentscheidungViewSet, basename="designentscheidung")
router.register("foerdergeber", api.FoerdergeberViewSet, basename="foerdergeber")
router.register("foerderprogramme", api.FoerderprogrammViewSet, basename="foerderprogramm")
router.register("foerderfragen", api.FoerderfrageViewSet, basename="foerderfrage")
router.register("foerderantraege", api.FoerderantragViewSet, basename="foerderantrag")
router.register("foerderpakete", api.FoerderpaketViewSet, basename="foerderpaket")
router.register("foerderstunden", api.FoerderstundenViewSet, basename="foerderstunden")
router.register("foerderposten", api.FoerderpostenViewSet, basename="foerderposten")
router.register("foerderabschnitte", api.FoerderabschnittViewSet, basename="foerderabschnitte")
router.register("foerderkapazitaeten", api.FoerderkapazitaetViewSet, basename="foerderkapazitaet")
router.register("lagethemen", api.LagethemaViewSet, basename="lagethema")
router.register("lageschritte", api.LageschrittViewSet, basename="lageschritt")
router.register("lageverbindungen", api.LageverbindungViewSet, basename="lageverbindung")
router.register("nutzer", api.NutzerViewSet, basename="nutzer")
router.register("protokoll", api.ProtokollViewSet, basename="protokoll")
router.register("rueckmeldungen", api.RueckmeldungViewSet, basename="rueckmeldung")
router.register("lieferanten", api.LieferantViewSet, basename="lieferant")
router.register("bestellartikel", api.BestellartikelViewSet, basename="bestellartikel")
router.register("bestellpositionen", api.BestellpositionViewSet, basename="bestellposition")
router.register("lieferantenanhaenge", api.LieferantenanhangViewSet, basename="lieferantenanhang")
router.register("zulieferer", api.ZuliefererViewSet, basename="zulieferer")
router.register("zuliefererbestellungen", api.ZuliefererbestellungViewSet, basename="zuliefererbestellung")
router.register("zuliefereranhaenge", api.ZuliefereranhangViewSet, basename="zuliefereranhang")

urlpatterns = [
    path("ich/", api.ich, name="ich"),
    path("dashboard/", api.dashboard, name="dashboard"),
    path("aenderungen/", api.aenderungsliste, name="aenderungen"),
    path("neuigkeiten/gesehen/", api.neuigkeiten_gesehen, name="neuigkeiten-gesehen"),
    path("ich/uebersicht/", api.uebersicht_speichern, name="uebersicht"),
    path("kalender/", api.kalenderlink, name="kalenderlink"),
    path("kalender/neu/", api.kalenderlink_neu, name="kalenderlink-neu"),
    path("assistent/", api.assistentschluessel, name="assistent"),
    path("assistent/neu/", api.assistentschluessel_neu, name="assistent-neu"),
    path("assistent/entziehen/", api.assistentschluessel_entziehen, name="assistent-entziehen"),
    path("zeitnachweis/", api.zeitnachweis, name="zeitnachweis"),
    path("foerderauslastung/", api.foerderauslastung, name="foerderauslastung"),
    path("bisher/", api.bisher_bekommen, name="bisher"),
    path("artikelvorschlag/", api.artikelvorschlag, name="artikelvorschlag"),
    path("planung/<int:phase>/", api.planung, name="planung"),
    path("runway/", api.runway, name="runway"),
    path("runway/ist/", api.runway_ist, name="runway-ist"),
    # Zwei Pfade und nicht ein GET/POST-Paar: Das Einspielen ersetzt den
    # gesamten Bestand. Dass es einen eigenen, aussprechbaren Pfad hat, ist an
    # dieser Stelle mehr wert als die kürzere Tabelle.
    path("sicherung/", api.sicherung_ausgeben, name="sicherung"),
    path("sicherung/einspielen/", api.sicherung_einspielen, name="sicherung-einspielen"),
    path("", include(router.urls)),
]
