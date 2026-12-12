/**
 * Die Befehle, die ein Admin an der Konsole des Servers tippt — zum Kopieren.
 *
 * **Warum SoCoS einen Befehl kopiert, statt das Passwort selbst zu setzen:**
 * Konten entstehen nur über `nutzer_anlegen`, Passwörter nur über
 * `nutzer_passwort`, das interaktiv fragt (siehe socos/management/commands/).
 * Ein Passwortfeld im Browser schriebe das Passwort in den Verlauf, in den
 * Passwortspeicher und in jedes Server-Protokoll dazwischen. Der kopierte
 * Befehl spart nur das Abtippen von Pfad und Adresse — das Passwort fragt
 * weiter die Konsole.
 *
 * Der Vorspann ist derselbe wie in betrieb/LIESMICH.md. Zieht die Anwendung
 * je um, ändert er sich dort und hier.
 */

const AM_SERVER = "cd /opt/socos && docker compose -f betrieb/anwendung.yml exec anwendung python manage.py";

/**
 * Ein Argument so, dass die Shell es als ein einziges Wort liest und nichts
 * darin ausführt.
 *
 * **Warum das nötig ist:** Der Befehl landet in der Konsole des Servers, und
 * die Adresse darin hat ein Nutzer selbst eingetragen. Ohne Quotes wäre
 * `a|curl${IFS}…|sh|b@x.at` — für Django eine gültige Adresse — eine Pipe in
 * der Shell des Admins, außerhalb des Containers.
 *
 * **Warum einfache Quotes und immer:** In `'…'` hat für die Shell kein Zeichen
 * eine Bedeutung, auch `$`, `` ` `` und `\` nicht — in `"…"` schon. Das eine
 * Zeichen, das nicht hineinpasst, ist `'` selbst; es wird als `'\''` gesetzt
 * (Quote zu, ein maskiertes `'`, Quote auf). Eine Liste „harmloser" Zeichen,
 * bei denen man die Quotes weglässt, wäre die Stelle, an der beim nächsten
 * Mal eines fehlt.
 *
 * Der Server lässt solche Adressen seit 2026-12-12 gar nicht mehr zu
 * (`EINFACHE_ADRESSE` in socos/models.py). Gequotet wird trotzdem: Was hier
 * ankommt, kann älter sein als die Prüfung oder aus einer eingespielten
 * Sicherung stammen.
 *
 * **Steuerzeichen fallen ganz weg.** Gegen sie helfen Quotes nicht: Ein
 * eingefügtes Strg-C oder ein Zeilenumbruch wird vom Terminal gelesen, bevor
 * die Shell überhaupt Quotes zählt — die Zeile bräche ab, und der Rest liefe
 * als eigener Befehl.
 */
export const shellWort = (wert: string) =>
  `'${wert.replace(/[\u0000-\u001f\u007f]/g, "").replaceAll("'", "'\\''")}'`;

export const passwortBefehl = (email: string) =>
  `${AM_SERVER} nutzer_passwort ${shellWort(email)}`;

/** Mit Platzhaltern: Adresse, Name und Rolle stehen erst an der Konsole fest. */
export const anlegeBefehl = () =>
  `${AM_SERVER} nutzer_anlegen 'vorname@sopharmis.com' 'Vorname Nachname' --rolle bearbeiter`;

/**
 * Ob es geklappt hat — ohne HTTPS oder ohne Erlaubnis gibt es keine
 * Zwischenablage, und dann muss der Befehl sichtbar werden, statt dass der
 * Knopf still nichts tut.
 */
export async function inZwischenablage(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
