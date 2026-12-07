#!/bin/bash
#
# Die Kopie außer Haus: holt eine frische Sicherung vom Server und legt sie in
# Synology Drive ab — von SoCoS und von der SQLite-Datei des Assistenten —,
# und dünnt danach die älteren dort aus. Läuft über launchd alle zwei Stunden
# an, solange der Mac wach ist, und holt bei jedem Lauf.
#
# **Was bleibt** (Bernd, 2026-12-07: dicht am Heute, nach hinten immer
# weniger): von heute und gestern alle, aus dem Rest der ersten Woche eine je
# Tag, aus der zweiten Woche drei, aus der dritten und vierten je eine, dann
# je eine um einen Monat, um zwei Monate, um ein halbes Jahr und ab einem Jahr
# eine je Jahr. Die genauen Fächer stehen in `entbehrlich`.
#
# **Warum alle zwei Stunden statt einmal am Tag zu einer festen Uhrzeit:**
# Ein Laptop ist zu der Uhrzeit oft zu, und launchd holt einen verpassten
# Termin nur nach, wenn der Rechner schlief — nicht, wenn er aus war.
#
# **Warum eine frische Sicherung statt der letzten vom Server:** Die tägliche
# am Server kann seit Tagen scheitern, ohne dass es jemand sieht. Eine, die
# eigens für diese Kopie geschrieben wird, prüft den Weg jedesmal ganz. Am
# Server wird sie nach dem Herunterladen wieder entfernt — dort bleiben nur
# die nächtlichen, sonst lägen nach vier Wochen über 300 Laptop-Kopien da.
#
# Eingerichtet wird das mit `sicherung_einrichten.command`, das dieses Skript
# außerhalb von ~/Documents ablegt — siehe dort, warum.
#
# Aufruf von Hand:
#   sicherung_holen.sh                       holt und dünnt aus
#   sicherung_holen.sh --aufraeumen          dünnt nur aus
#   sicherung_holen.sh --entbehrlich [TAG]   liest Dateinamen von stdin und
#                                            nennt, welche weg dürften; fasst
#                                            nichts an (TAG als JJJJMMTT)
#
# Geschrieben für die bash 3.2 von macOS.

set -euo pipefail

ZIEL="${SOCOS_SICHERUNG_ZIEL:-$HOME/Library/CloudStorage/SynologyDrive-Sopharmis/00_Managment/SoCoS-Sicherungen}"
SERVER="${SOCOS_SICHERUNG_SERVER:-socos}"
ANWENDUNG="cd /opt/socos && docker compose -f betrieb/anwendung.yml exec -T anwendung"
ASSISTENT_ORDNER="/opt/socos-assistent"

# **Warum eine eigene Liste dessen, was im Zielordner liegt:** macOS lässt
# einen Hintergrundauftrag in ~/Library/CloudStorage Dateien schreiben,
# lesen und löschen, deren Namen er kennt — den Ordner auflisten darf er
# nicht („Operation not permitted", ausprobiert am 2026-12-07). Bis dahin
# scheiterte daran still die Frage „ist die letzte Kopie älter als eine
# Woche?", und es wurde alle zwei Stunden geholt. Wer den Ordner doch lesen
# darf (ein Aufruf aus dem Terminal), schreibt die Liste neu; sonst wird
# sie fortgeschrieben. Was nicht in der Liste steht, wird nie angefasst.
BESTAND="${SOCOS_SICHERUNG_BESTAND:-$HOME/Library/Application Support/SoCoS/bestand.txt}"

# Ein Fehler wird höchstens einmal am Tag gemeldet. Ohne Netz scheitert jeder
# Lauf, und alle zwei Stunden dieselbe Meldung wird bald nicht mehr gelesen.
# Aus demselben Grund gibt es für ein gelungenes Holen keinen Hinweis mehr.
MERKER="$HOME/Library/Logs/SoCoS-Sicherung.gemeldet"

zeit()   { date "+%Y-%m-%d %H:%M:%S"; }
notiz()  { printf "%s  %s\n" "$(zeit)" "$*"; }

melden() {
  # $1 = Titel, $2 = Text. Ein Hinweis in der Mitteilungszentrale.
  # Doppelte Anführungszeichen im Text (etwa aus einer Meldung des Servers)
  # beendeten die AppleScript-Zeichenkette — der Hinweis bliebe dann einfach aus.
  local einfach="'"
  local text="${2//\"/$einfach}"
  osascript -e "display notification \"$text\" with title \"$1\"" >/dev/null 2>&1 || true
}

fehler() {
  notiz "FEHLER: $*"
  if [ "$(cat "$MERKER" 2>/dev/null || true)" != "$(date +%F)" ]; then
    melden "SoCoS-Sicherung gescheitert" "$*"
    date +%F > "$MERKER"
  fi
  exit 1
}

# --- Was weg darf -------------------------------------------------------------

# Liest Dateinamen von stdin, $1 ist der heutige Tag (JJJJMMTT), und gibt die
# Namen aus, die weg dürfen. Fasst nichts an.
#
# Das Alter kommt aus dem **Dateinamen**, in ganzen Kalendertagen — wie am
# Server (`alte_archive_entfernen`): Kopieren setzt das Änderungsdatum neu.
#
# Je Art (socos, assistent) und Fach bleibt die **älteste**. Mit der
# neuesten je Fach käme keine je über den Anfang ihres Fachs hinaus: Morgen
# rückt eine neuere nach und verdrängt sie. Mit der ältesten wandert eine
# durch alle Fächer, bis im nächsten schon eine ältere sitzt.
#
# **Die neueste je Art bleibt immer**, auch wenn sie in einem vollen Fach
# liegt. Ist der Laptop wochenlang nicht online, altern alle zusammen, und
# ohne diese Regel fiele genau die mit dem letzten Stand weg.
#
# Was nicht genau `socos-JJJJMMTT-HHMMSS.tar.gz` oder
# `assistent-JJJJMMTT-HHMMSS.sqlite3` heißt, wird übergangen.
entbehrlich() {
  LC_ALL=C sort -u | awk -v heute="$1" '
    function tagnr(s,   y, m, d) {
      y = substr(s, 1, 4) + 0; m = substr(s, 5, 2) + 0; d = substr(s, 7, 2) + 0
      if (m <= 2) { y--; m += 12 }
      return 365 * y + int(y / 4) - int(y / 100) + int(y / 400) + int((153 * (m - 3) + 2) / 5) + d
    }
    # Die Fächer, nach Alter in Tagen. Leer heißt: alle behalten.
    function fach(t) {
      if (t <= 1)   return ""            # heute und gestern
      if (t <= 6)   return "tag" t       # Rest der ersten Woche: eine je Tag
      if (t <= 8)   return "woche2a"     # zweite Woche: drei
      if (t <= 10)  return "woche2b"
      if (t <= 13)  return "woche2c"
      if (t <= 20)  return "woche3"      # dritte und vierte: je eine
      if (t <= 27)  return "woche4"
      if (t <= 59)  return "monat1"      # um einen Monat
      if (t <= 179) return "monat2"      # um zwei Monate
      if (t <= 364) return "monat6"      # um ein halbes Jahr
      return "jahr" int(t / 365)         # ab einem Jahr: eine je Jahr
    }
    {
      if ($0 ~ /^socos-[0-9]+-[0-9]+\.tar\.gz$/) art = "socos"
      else if ($0 ~ /^assistent-[0-9]+-[0-9]+\.sqlite3$/) art = "assistent"
      else next
      split(substr($0, length(art) + 2), teil, /[-.]/)
      if (length(teil[1]) != 8 || length(teil[2]) != 6) next

      neueste[art] = $0                  # sortiert: die letzte ist die neueste
      f = fach(tagnr(heute) - tagnr(teil[1]))
      if (f == "") next
      if ((art, f) in belegt) weg[++n] = $0
      else belegt[art, f] = 1
    }
    END {
      for (i = 1; i <= n; i++)
        if (weg[i] != neueste["socos"] && weg[i] != neueste["assistent"]) print weg[i]
    }
  '
}

if [ "${1:-}" = "--entbehrlich" ]; then
  entbehrlich "${2:-$(date +%Y%m%d)}"
  exit 0
fi

# --- Die Liste dessen, was im Ziel liegt ------------------------------------

bestand_auffrischen() {
  mkdir -p "$(dirname "$BESTAND")"
  touch "$BESTAND"
  local liste
  if liste="$(ls -1 "$ZIEL" 2>/dev/null)"; then
    printf '%s\n' "$liste" | grep -E '^(socos-.*\.tar\.gz|assistent-.*\.sqlite3)$' > "$BESTAND.neu" || true
  else
    # Nicht lesbar: die gemerkten, soweit es sie noch gibt. Ein Name lässt
    # sich prüfen, ohne den Ordner aufzulisten.
    : > "$BESTAND.neu"
    local name
    while IFS= read -r name; do
      if [ -n "$name" ] && [ -e "$ZIEL/$name" ]; then
        printf '%s\n' "$name" >> "$BESTAND.neu"
      fi
    done < "$BESTAND"
  fi
  mv "$BESTAND.neu" "$BESTAND"
}

aufraeumen() {
  bestand_auffrischen
  local weg name anzahl=0
  weg="$(entbehrlich "$(date +%Y%m%d)" < "$BESTAND")"
  if [ -n "$weg" ]; then
    while IFS= read -r name; do
      rm -f "$ZIEL/$name" || fehler "$name ließ sich nicht entfernen."
      anzahl=$((anzahl + 1))
    done <<< "$weg"
    bestand_auffrischen
  fi
  notiz "Ausgedünnt: $anzahl entfernt, $(wc -l < "$BESTAND" | tr -d ' ') bleiben."
}

# --- Vorbedingungen ---------------------------------------------------------

# Fehlt der Ordner darüber, ist Synology Drive nicht eingebunden. Dann wird
# nichts angelegt: Ein Ordner, den Synology nicht kennt, sähe aus wie eine
# Kopie außer Haus und läge doch nur auf dieser Platte.
[ -d "$(dirname "$ZIEL")" ] || fehler "Synology Drive ist nicht eingebunden ($(dirname "$ZIEL") fehlt)."
mkdir -p "$ZIEL"

if [ "${1:-}" = "--aufraeumen" ]; then
  if ! ls "$ZIEL" >/dev/null 2>&1; then
    notiz "Der Ordner lässt sich hier nicht auflisten — ausgedünnt wird nur, was in $BESTAND steht."
  fi
  aufraeumen
  exit 0
fi

# BatchMode: Fragt ssh nach etwas (Passwort, unbekannter Schlüssel), soll der
# Lauf scheitern statt im Hintergrund ewig zu warten.
ssh_() { ssh -o BatchMode=yes -o ConnectTimeout=20 "$SERVER" "$@"; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

bestand_auffrischen

# Erst unter einem Zwischennamen in den Ordner, dann umbenennen: Ein
# Umbenennen ist ein Schritt, ein Kopieren nicht. Synology soll nie eine halb
# geschriebene Datei als Sicherung hochladen.
ablegen() {
  cp "$tmp/$1" "$ZIEL/.$1.teil" || fehler "Ablegen in $ZIEL gescheitert."
  mv "$ZIEL/.$1.teil" "$ZIEL/$1"
  printf '%s\n' "$1" >> "$BESTAND"
}

socos_holen() {
  notiz "Hole eine frische Sicherung von $SERVER …"

  # --- Am Server schreiben --------------------------------------------------

  ausgabe="$(ssh_ "$ANWENDUNG python manage.py sicherung_erstellen --no-color" 2>&1)" \
    || fehler "Der Server hat keine Sicherung geschrieben: $(printf '%s' "$ausgabe" | tail -1)"

  # Erste Zeile: "<pfad>  (<größe> kB)"
  pfad="$(printf '%s\n' "$ausgabe" | head -1 | awk '{print $1}')"
  case "$pfad" in
    /anwendung/sicherungen/socos-*.tar.gz) ;;
    *) fehler "Unerwartete Antwort vom Server: $(printf '%s' "$ausgabe" | head -1)" ;;
  esac
  name="$(basename "$pfad")"

  # --- Herunterholen und prüfen ---------------------------------------------

  ssh_ "$ANWENDUNG cat '$pfad'" > "$tmp/$name" \
    || fehler "Das Archiv ließ sich nicht herunterladen."

  soll="$(ssh_ "$ANWENDUNG sha256sum '$pfad'" | awk '{print $1}')" \
    || fehler "Die Prüfsumme am Server ließ sich nicht lesen."
  ist="$(shasum -a 256 "$tmp/$name" | awk '{print $1}')"
  [ -n "$soll" ] && [ "$soll" = "$ist" ] \
    || fehler "Das heruntergeladene Archiv weicht vom Original ab (Prüfsumme)."

  # Dieselbe Prüfung wie beim Einspielen: Ohne datenbank.json ist es keins.
  tar -tzf "$tmp/$name" 2>/dev/null | grep -qx 'datenbank.json' \
    || fehler "Das Archiv enthält kein datenbank.json."

  # --- Ablegen --------------------------------------------------------------

  ablegen "$name"
  groesse="$(du -h "$ZIEL/$name" | awk '{print $1}')"
  notiz "Abgelegt: $ZIEL/$name ($groesse)"

  # Erst jetzt am Server entfernen, wenn die Kopie geprüft hier liegt. Ein
  # Scheitern dabei ist kein Fehler der Sicherung: Die nächtliche
  # Aufräumrunde am Server nimmt sie nach 28 Tagen mit.
  ssh_ "$ANWENDUNG rm -f '$pfad'" >/dev/null 2>&1 \
    || notiz "Am Server blieb $name liegen (wird nach 28 Tagen entfernt)."
}

assistent_holen() {
  # Solange der Assistent am Server nicht eingerichtet ist, gibt es nichts zu
  # holen — das ist kein Fehler. Sobald es ihn gibt, ist jedes Scheitern einer.
  if ! ssh_ "test -f $ASSISTENT_ORDNER/betrieb/assistent.yml" 2>/dev/null; then
    return 0
  fi
  notiz "Hole eine frische Sicherung des Assistenten von $SERVER …"

  # Frisch geschrieben und gleich gestreamt, aus demselben Grund wie oben: Die
  # tägliche am Server kann seit Tagen scheitern, ohne dass es jemand sieht.
  # `sichern -` prüft die Datei im Container (integrity_check), bevor sie
  # hinausgeht.
  name="assistent-$(date -u +%Y%m%d-%H%M%S).sqlite3"
  ssh_ "cd $ASSISTENT_ORDNER && docker compose -f betrieb/assistent.yml exec -T assistent python -m assistent sichern -" \
    > "$tmp/$name" 2> "$tmp/fehler.txt" \
    || fehler "Der Assistent hat keine Sicherung geschrieben: $(tail -1 "$tmp/fehler.txt")"

  # Und hier noch einmal: Eine unterwegs abgerissene Datei ist keine Sicherung.
  [ "$(head -c 15 "$tmp/$name")" = "SQLite format 3" ] \
    || fehler "Die Sicherung des Assistenten ist keine SQLite-Datei."
  [ "$(sqlite3 "$tmp/$name" 'PRAGMA integrity_check' 2>&1)" = "ok" ] \
    || fehler "Die Sicherung des Assistenten ist beschädigt (integrity_check)."

  ablegen "$name"
  groesse="$(du -h "$ZIEL/$name" | awk '{print $1}')"
  notiz "Abgelegt: $ZIEL/$name ($groesse)"
}

# Ausgedünnt wird nur nach einem gelungenen Holen: Scheitert es, endet der
# Lauf in `fehler`, und es bleibt alles, wie es war.
socos_holen
assistent_holen
aufraeumen
rm -f "$MERKER"
