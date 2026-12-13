# bestbpmn

BPMN-Modellierer im Browser auf Basis von [bpmn-js](https://bpmn.io), erweitert um
Prozessstatus über dataStates, RACI/DEMI-Zuständigkeiten und Prüfregeln.

Modelle werden lokal angelegt und bearbeitet und als BPMN-XML gespeichert. Die
Zusatzangaben stehen in eigenen XML-Namensräumen: `raci` (`urn:bestadd:raci:1.0`)
und `bestadd` (`urn:bestadd:schema:1.0`). Jedes
Werkzeug, das BPMN 2.0 versteht, kann die Modelle weiterhin öffnen.

## Starten

```sh
npm install
npm run dev -w @bestbpmn/web   # öffnet http://localhost:5173
```

Voraussetzung ist Node.js 22 (siehe `.nvmrc`). Entwickelt wird unter Ubuntu.

## Auslieferung

Es gibt zwei Fassungen, beide ohne Installation und ohne Zugriffe ins Netz:

- **`bestbpmn.html`**: die ganze App in einer Datei. Doppelklick öffnet sie im Browser,
  ohne Server, unter Windows wie unter Linux. Den Arbeitsordner gibt es in Edge und Chrome
  (unter Linux Google Chrome oder Chromium; das Snap-Paket erreicht Ordner außerhalb des
  Home-Verzeichnisses nur mit Zusatzfreigabe). In Firefox laufen Öffnen und Speichern über
  Hoch- und Herunterladen.
- **Web-App für einen internen Webserver (PWA)**: lässt sich in Edge und Chrome „als App
  installieren“, startet dann aus dem Startmenü, läuft auch ohne Verbindung zum Server und
  öffnet `.bpmn`-Dateien per Doppelklick. Eine neue Version kündigt sich mit „Neu laden“ an.
  Für IIS liegt eine `web.config` bei.

Dateinamen sind unter Windows immer gültig (keine verbotenen Zeichen, kein Punkt am Ende,
keine reservierten Namen wie `CON`).

```sh
npm run build                          # dist/web (PWA) und dist/single/bestbpmn.html
npm run release -w @bestbpmn/web       # zusätzlich dist/release/bestbpmn-<Version>.zip
```

Das ZIP enthält `bestbpmn.html`, den Ordner `webserver` mit `web.config` und die
Kurzanleitung `LIESMICH.txt`. Jeder CI-Lauf legt `bestbpmn.html` als Artefakt ab (GitHub
packt Artefakte immer als ZIP). Zum Verteilen auf GitHub unter „Releases“ ein neues Release mit
einem Tag wie `v0.2.0` veröffentlichen: Der Workflow hängt dann `bestbpmn.html` und das ZIP
direkt an. Die Version kommt aus `apps/web/package.json` und sollte vorher dazu passen.

## Arbeitsordner und Sperren

In Edge und Chrome lässt sich unter „Dateien“ ein Arbeitsordner wählen, auch auf einem
Netzlaufwerk. „Speichern“ (oder Strg+S) schreibt dann direkt in die Datei; neue Modelle
bekommen beim ersten Speichern einen Dateinamen. Der Browser merkt sich den Ordner, fragt
aber nach jedem Neustart einmal nach, ob bestbpmn ihn verwenden darf.

- **Sperrdatei.** Wer eine Datei öffnet, legt daneben `Name.bpmn.lock` an, mit Namen und
  Uhrzeit. Andere sehen die Datei dann als „gesperrt“, können sie ansehen, aber nicht im
  Ordner überschreiben, nur unter anderem Namen oder als Download speichern.
- **Lebenszeichen.** Ein offenes Fenster erneuert seine Sperre jede Minute. Kommt zehn Minuten
  lang keines (z. B. nach einem Absturz), gilt die Sperre als verwaist und lässt sich per Klick
  aufheben. Beim Schließen oder beim Wechsel der Datei wird die Sperre freigegeben.
- **Fremde Änderung.** Hat jemand die Datei seit dem Öffnen trotzdem geändert, fragt
  „Speichern“ vor dem Überschreiben nach.
- **Grenzen.** Ein Browser kann eine Datei nicht wirklich exklusiv sperren. Öffnen zwei
  Personen dieselbe Datei im selben Augenblick, gewinnt die zuletzt geschriebene Sperre; die
  App liest ihre Sperre deshalb kurz nach dem Schreiben noch einmal nach.

Firefox kann keinen Ordner freigeben. Dort laufen Öffnen und Speichern über Hochladen und
Herunterladen; ein Windows-Programm, das auch ohne Edge oder Chrome mit dem Arbeitsordner
arbeitet, ist als Etappe 5 geplant. In allen Browsern lässt sich eine `.bpmn`-Datei auf das
Fenster ziehen, und „Exportieren“ bietet BPMN, SVG und PNG an. Modelle mit Erweiterungen
anderer Werkzeuge (z. B. `camunda:`, `zeebe:`) behalten diese beim Speichern.

## Bedienung

- **Ungespeicherte Änderungen** färben den Button „Speichern“ dezent rot. Macht man alles
  wieder rückgängig, ist er wieder normal.
- **Rückgängig und Wiederherstellen** über die Pfeile neben „Speichern“ oder mit Strg+Z und
  Strg+Y (auch Strg+Umschalt+Z). In Eingabefeldern gilt das Rückgängig des Feldes.
- **Modellname.** Hat eine geöffnete Datei keinen Modellnamen, gilt der Dateiname ohne Endung.
- **IDs** vergibt bestbpmn selbst; das Eigenschaftenpanel zeigt sie nur an.
- **DEMI-Matrix.** Sie bleibt immer eine Tabelle mit einer Spalte je Rolle oder Einheit, auch bei
  mehreren Pools. Ein Pool ohne Swimlanes wirkt wie eine Swimlane: Seine Rolle oder Einheit,
  sonst sein Name, ist D für alle Aktivitäten darin. Hat der Pool Lanes, gilt seine Zuordnung für
  die Aufgaben in Lanes ohne eigene (gemischte Lanes). Dieses D ist kursiv und lässt sich an der
  Aufgabe nicht entfernen; Multi-Instanz-Aufgaben dürfen weitere D haben. Die Aktivitäten stehen
  in derselben Reihenfolge wie in der Elementtabelle des Gesamtdokuments.
- **Hintergrundfarbe.** Das Pinselsymbol am Element (neben dem Schraubenschlüssel) bietet fünf
  Farben und „Keine Farbe“. Gespeichert wird nach „BPMN in Color“; auch bpmn.io und der Camunda
  Modeler zeigen die Farben. Mehrere markierte Elemente lassen sich gemeinsam einfärben.
- **Blättern.** Die kleinen Pfeile ‹ › oben rechts im Eigenschaftenbereich wählen das vorherige
  bzw. nächste Element derselben Art aus (Aktivitäten, Ereignisse, Gateways, Daten, Pools und
  Lanes, Textanmerkungen), in Modellierungsreihenfolge: bei waagrechten Prozessen von links nach
  rechts, bei senkrechten von oben nach unten; Pools und Lanes quer dazu.
- **Bedingungen an Wegen.** Wählt man einen Sequenzfluss nach einem exklusiven oder
  inklusiven Gateway oder direkt nach einer Aufgabe, zeigt die Gruppe „Bedingung“ die Ergebnisse
  der Aufgabe davor (die Status ihrer Outputs auf „Prozess“). Die Auswahl schreibt
  `${result == 'schlüssel'}` als Standard-BPMN-Bedingung; ein namenloser Weg bekommt den Namen
  des Ergebnisses. Für Feldwerte lässt sich ein eigener Ausdruck eintragen, z. B.
  `${betrag > 10000}`. Ältere Modelle mit einem anderen Namen der Ergebnisvariable werden ebenso erkannt.
  Am Gateway zeigt 👤, dass eine Person über ihr Ergebnis entscheidet, ☑ eine Wahl des
  Bearbeiters und ⚙ eine Entscheidung nach Feldwerten.
- **Wahl des Bearbeiters.** Hat die Benutzeraufgabe vor einem exklusiven Gateway keine
  alternativen Ergebnisse, bietet die Bedingung „(Wahl des Bearbeiters)“ an: Der Bearbeiter
  wählt beim Abschluss einen Weg, ohne dass sich der Status ändert. Gespeichert wird
  `${choice == '<ID des Wegs>'}`; der Name des Wegs ist der Text der Auswahl und lässt sich unter
  „Übersetzungen“ übersetzen. Ältere Modelle mit `praxiqChoice` werden ebenso erkannt.
- **Text in der Auswahl.** Wählt man eine Output-Verknüpfung auf „Prozess“, lässt sich unter
  „Status“ ein eigener Text für die Auswahl beim Abschluss eintragen, z. B. „Zurückweisen“ statt
  „Abgelehnt“ (`bestadd:resultLabel`). Die Bedingung am Weg zeigt dann „Zurückweisen · Abgelehnt“.
- **Dynamische Lanes.** Im Suchfeld einer Lane oder eines Pools lässt sich statt einer Rolle oder
  Einheit auch `field(coach)`, `ref_role(affected_service, owner)`, `partner(acme)`,
  `firstOf(field(coach), field(responsible_person))` oder `approvalChain(field(responsible_person))`
  tippen; der Name der Lane bleibt dann frei.
- **Rollen und Organisationseinheiten.** Zuständig sind `role(…)`, `unit(…)` oder `unit(…, unter)`
  (Einheit samt Untereinheiten) und `partner(…)`. Personen und Gruppen stehen nie im Modell:
  `user(…)`, `group(…)` und `orgRole(…)` meldet die Prüfung als Fehler.
- **Eingangsstatus.** Eine Eingabe „Prozess [x]“ an der ersten Aktivität nach einem Startereignis
  setzt x, sobald die Aktivität beginnt; die Status-Ansicht zeigt „(beim Beginn)“.
- **Fälligkeit und Startkanal.** Zeitgeber können bis zur Fälligkeit des Records oder der Aktivität
  warten (`bestadd:dueDate`), Startereignisse tragen einen Startkanal wie Portal oder Mail
  (`bestadd:channel`). bestbpmn speichert und prüft beides; wirksam wird es erst beim Ausführen.
- **Planwerte** (standardmäßig aus). Der Schalter „Planwerte“ in der Kopfzeile blendet an
  Aufgaben, wartenden Ereignissen und Wegen die Gruppe „Planwerte“ ein: Aufwand von D, E und M
  je Ausführung, Dauer, Anzahl Instanzen und Wahrscheinlichkeiten (`bestadd:timing`,
  `bestadd:probability`). Eingaben wie `30`, `45m`, `1,5h`, `1h30m` oder `2d` (Arbeitstage)
  werden als ISO-8601-Dauer gespeichert. Am Prozess steht dann die „Rechnung aus den
  Planwerten“: Durchlaufzeit (Mittel, Median, 85 %, 95 % aus 2000 simulierten Durchläufen),
  Aufwand je Durchlauf und Zuständigem, kritischer Pfad und fehlende Angaben. Die Werte
  beschreiben nur und steuern nichts; ausgeschaltet bleiben sie im Modell erhalten.
- **Wertschöpfungsanalyse** (bei eingeschalteten Planwerten). Unter „Planwerte“ bekommt jede
  Aufgabe eine Bewertung: wertschöpfend, unterstützend oder nicht wertschöpfend
  (`bestadd:timing valueClass`). Am Prozess zeigt der Bereich „Wertschöpfungsanalyse“ für jeden
  möglichen Weg (höchstens 200) die Aufgabenfolge, die Anteile nach Anzahl und nach
  Bearbeitungszeit, Durchlauf-, Bearbeitungs- und Liegezeit und die Flussrate, darüber den mit
  der Wahrscheinlichkeit gewichteten Mittelwert. Bearbeitungszeit ist der Aufwand von D und E,
  Liegezeit die Dauer minus die Bearbeitungszeit.
- **Jährliches Vorkommen und Personalbedarf** (bei eingeschalteten Planwerten). Unter
  „Planwerte“ am Prozess steht, wie oft er im Jahr durchlaufen wird (`bestadd:annualOccurrence`,
  z. B. `1200` oder `0,5`; an einer Kollaboration für alle Pools). Daraus rechnet der Bericht
  „Personalbedarf“ je Durchführungsverantwortung Aufwand des D je Ausführung mal Ausführungen
  im Jahr, in Stunden und VZÄ (1 VZÄ = 38,5 h × 220 ÷ 5 = 1694 Stunden).
- **Unterlagen.** Arbeitsanweisungen, Vorlagen oder Wiki-Seiten sind Datenobjekte mit Eingabe an
  der Aufgabe. Die Gruppe „Unterlage“ am Datenobjekt nimmt die Web-Adresse auf (`bestadd:href`);
  ein Dokument-Record aus einem anderen Werkzeug (`bestadd:documentRef`) bleibt erhalten. Links im
  früheren Attribut „Weiterführende Dokumentation“ werden beim Öffnen zu solchen Datenobjekten.
- **Prozess- und Schnittstellensymbole.** In der Palette und im Kontextmenü von Start- und
  Endereignissen gibt es die „Prozessschnittstelle“ (Prozesspfeil, vor- oder nachgelagerter
  Prozess, mit freier Kennung) und die „Schnittstelle“ (Rechteck mit Typzeichen: Dokument,
  Datensatz, Ereignis/Nachricht, Daten aus IT-System, Material, Sonstiges). Verbunden wird nur
  in Flussrichtung: Prozess → Schnittstelle → Startereignis, Endereignis → Schnittstelle →
  Prozess oder Kunde. Am Endereignis gibt es zusätzlich den „Kunden des Prozesses“ (Figur, mit
  seiner Erwartung an den Prozess), direkt am Ende oder hinter einem Output. Gespeichert werden
  sie als Textanmerkung mit `bestadd:symbol` und gerichteter Assoziation; andere BPMN-Werkzeuge
  zeigen eine gewöhnliche Textanmerkung.
- **Regeln an Aktivitäten.** Die Gruppe „Regeln“ kennzeichnet, ob es beim Übergang eine
  Bedingung, Prüfung, Maske, Start- oder Folgeaktion gibt, und beschreibt sie in Worten.
  Aufgaben, die niemand abschließt (z. B. Service- oder Skriptaufgaben), haben nur Start- und
  Folgeaktionen. Im Diagramm steht dann „§ n“ an der Aktivität, im Gesamtdokument ein Absatz
  „Regeln (…)“ beim Schritt. Regeln, die nur bei einem Ergebnis gelten, stehen an der
  Output-Verknüpfung auf „Prozess“ („Regeln für dieses Ergebnis“, ohne Startaktion).
- **Eigenschaften ausblenden.** Die schmale Leiste links vom Eigenschaftenbereich klappt ihn
  auf und zu, damit das Diagramm auf kleinen Bildschirmen mehr Platz hat.

## Berichte

Welche Elemente und Felder du pflegen musst, damit jeder Abschnitt der Berichte gefüllt
ist, steht in der [Modellierungsanleitung](docs/modellierungsanleitung.md).

Unter „Bericht“ gibt es das Modell in zwei Fassungen, bei eingeschalteten Planwerten dazu den
Personalbedarf, jeweils als HTML-Datei (eine Datei,
Grafik und Stil eingebettet, zum Ablegen und Verschicken) oder über den Druckdialog des
Browsers, dort auch „Als PDF speichern“:

- **Steckbrief** (ohne Grafik): Name, Zweck und Beschreibung, Auslöser (Startereignisse),
  Endzustand (Endereignisse), erste und letzte Aktivität, vor- und nachgelagerte Prozesse,
  Schnittstellen (Input vor Startereignissen, Output hinter Endereignissen, jeweils mit Typ,
  Partnerprozess und Ereignis), Kunden mit ihrer Erwartung und Ressourcen: Personell (Rollen und Einheiten
  aus der DEMI-Matrix), Dokumente (Datenobjekte, die in Aktivitäten eingehen; Unterlagen als Link),
  Systeme (IT-Services).
- **Gesamtdokument**: Prozessinformationen (mit vor- und nachgelagerten Prozessen, Inputs,
  Outputs und Kunden), Prozessablaufdiagramm, Beschreibung der
  Prozessschritte als Tabelle, Status und Statuswechsel (nur, wenn ein Status modelliert ist)
  und DEMI-Matrix. Die Elementtabelle hat die Spalten
  Nr, Objekt, Typ, Name, System, Input, Output, Beschreibung und Unterlagen. Input und Output sind die Datenobjekte an den Verknüpfungen, beim Start- und
  Endereignis auch die Schnittstellen. Nummeriert wird in Ablaufreihenfolge; geht es nicht mit der nächsten Nummer
  weiter, steht es unter der Beschreibung, z. B. „Ja: weiter bei 6“ oder „zurück zu 3“.
  Am Schluss steht immer das Endereignis des Hauptwegs; Seitenzweige wie Abbrüche, Rücksprünge
  und angeheftete Ereignisse kommen davor. Regel-Kennzeichen stehen als Absatz unter der
  Beschreibung.
- **Personalbedarf** (nur mit Planwerten): jährliches Vorkommen je Prozess mit Stunden und VZÄ,
  je Durchführungsverantwortung eine Zwischensumme mit ihren Aufgaben in der Reihenfolge der
  Prozessschritte (Aufwand D je Ausführung, Ausführungen je Jahr, Stunden, VZÄ), Summe und
  fehlende Angaben.

Alles kommt aus dem Modell; das Datenobjekt „Prozess“ trägt nur den Status und zählt nicht
als Schnittstelle oder Dokument. In den Spalten Input und Output der Elementtabelle steht es mit
seinem Status, z. B. „Prozess [In Arbeit]“. Datenobjekte an Start- und Endereignissen zählen
nicht als Schnittstelle; die Prüfung weist darauf hin. Gedruckt wird auf A4; Grafik und Elementtabelle stehen im
Querformat.

## Status, Rollen und Prüfregeln

- **Freitext ist der Normalfall.** Status, Rollen und Einheiten werden im Eigenschaftenpanel
  einfach eingetippt. Was im Modell schon vorkommt, wird beim nächsten Mal vorgeschlagen.
- **Eigener Katalog, freiwillig.** Unter „Einstellungen“ lassen sich Status, Rollen/Einheiten
  und IT-Services als Tabellen pflegen, als `bestbpmn-katalog.json` exportieren und
  importieren. Der Katalog liegt nur im Browser des jeweiligen PCs.
- **Prüfregeln als Profil.** „Dokumentieren“ (Standard) verlangt kein D an jeder Aufgabe,
  keine Rolle an jeder Lane, keinen IT-Service an Benutzer- und Serviceaufgaben, keine
  Bedingung an jedem Weg nach einer Verzweigung, nur ein leeres Startereignis und keine Aktion
  an automatischen Aufgaben, passend für Diagramme aus bpmn.io. „Vollständig“ prüft alles.
  Hinweise zu Planwerten gibt es nur bei eingeschalteten Planwerten.
  Jede Regel lässt sich auch einzeln ab- oder zuschalten.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `apps/web` | Die Web-App: Werkzeugleiste, Reiter für Status und RACI/DEMI |
| `packages/bpmn-js-extension` | bpmn-js-Module: Datenobjekt „Prozess“, Eigenschaftenpanel, Rollen-Suchfeld, Live-Prüfung |
| `packages/model` | Namensräume, Statusableitung aus dataStates, RACI/DEMI-Matrix, Prüfregeln (ohne Oberfläche) |
| `packages/i18n` | Texte auf Deutsch und Englisch |
| `templates` | Beispielprozesse und Beispielkatalog (Status, Rollen/Einheiten, IT-Services) |

## Prüfen

```sh
npm run build
npm run typecheck
npm test        # Browser-Tests brauchen Chromium: npx playwright install chromium
```

Die Prüfung nach OWASP ASVS Level 2 (Content Security Policy, Maskierung in Berichten,
Größengrenze, Abhängigkeiten) steht in [docs/sicherheit.md](docs/sicherheit.md).

## Etappen

0. Start: leeres Repository mit README und Lizenz
1. **Gerüst:** Modellierer mit Status, RACI/DEMI und Prüfregeln
2. Freitext für Status und Rollen, optionaler eigener Katalog, Regelprofile
3. Arbeiten mit Dateien: Arbeitsordner mit Sperrdateien, Drag & Drop, Export als SVG/PNG, leeres Diagramm
   - 3b. **Druckbare Berichte:** Steckbrief und Gesamtdokument als HTML und PDF
4. Auslieferung als einzelne HTML-Datei zum Doppelklicken, optional als installierbare Web-App (PWA)
5. Windows-Programm (Tauri) mit Arbeitsordner auch für Firefox-Nutzer

## Lizenz

[Apache-2.0](LICENSE). bpmn-js steht unter der
[bpmn.io-Lizenz](https://bpmn.io/license/): Das bpmn.io-Wasserzeichen muss sichtbar bleiben.
