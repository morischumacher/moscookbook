# UI-Prüfung Cookbook (Runde D2) – Befunde

Stand: 2026-12-07 · Prüfer: frischer Subagent, nur Screenshots + `standard/frontend.md` (F1–F38, E1–E7) + K1–K9
Bilder: 100 PNG in `d2-shots/` (25 Ansichten/Zustände × mobile/desktop × hell/dunkel). Alle Bilder sind genau 390 bzw. 1280 px breit.
Bewusst nicht bewertet: Fake-Daten (ein Rezept, leere Listen), Ganzseiten-Artefakte, Markenname, gemeinsame Farben, Ladeanimation.
Kontrastwerte unten sind aus Bildpixeln geschätzt (Kantenglättung macht dünne Schrift heller). Bitte mit der Token-Prüfung (F2) bestätigen.

## Befunde

| ID | Regel | Schwere | Bild(er) | Was zu sehen ist | Vorschlag |
|---|---|---|---|---|---|
| B1 | F17, K6 | Blocker | `*_visitor__state_login-empty-submit.png` (alle 4) | Leeres Anmeldeformular abgeschickt: Das Bild sieht genauso aus wie `de_login`. Kein Hinweis, kein markiertes Feld, kein Fokus. Höchstens eine Browser-Blase, die die Aufnahme nicht zeigt und die nicht stehen bleibt. | Eigene Meldung am Feld („Bitte E-Mail eingeben“) mit `role="alert"`, das Feld als ungültig markieren und den Fokus dorthin setzen. |
| B2 | F38 (F20, F12) | Blocker | `*_member__state_search-nothing-found.png` (alle 4) | Der Zustand „Suche findet nichts“ ist nicht aufgenommen. Das Bild gleicht der Startseite: leeres Suchfeld, „1 Rezept“, Laab Gai sichtbar. Also gibt es keinen Beleg für einen Leerzustand bei Filtern. | Das Screenshot-Skript tippt den Suchbegriff per URL bzw. Absenden (ohne JS), prüft vor der Aufnahme, dass der Text „nichts gefunden“ da ist, und zeigt danach Satz + „Suche zurücksetzen“. |
| B3 | F38 | Blocker | ganze Matrix | In der Matrix fehlen ganze Ansichten und Zustände: Blog, Kochmodus, Sammlung/Menü mit Inhalt, die Admin-Seiten Zutaten/Sammlungen/Blog/Menschen/Meldungen/Geräte/KI, Erfolgsmeldung + Rückgängig (F15/F16), Formular mit Fehler (Rezept anlegen, Ticket), offener Dialog „Neue Liste“/„Etwas hinzufügen“, Lade- bzw. Wartezustand. | Die Matrix auf alle Nav-Ziele und auf die Zustände Erfolg/Fehler/Laden/Dialog erweitern. Danach Runde 2. |
| B4 | F2 | Blocker | `desktop_light__member__de.png`, `desktop_dark__member__en.png`, `*_admin__de_admin.png`, `*_admin__de_admin_create.png`, `*_member__de_tickets.png` | Zähler in den Filter-Chips („Salat 1“) liegen bei etwa 2,9:1 (hell) und 3,4:1 (dunkel). Platzhalter in Formularfeldern („Rezepte durchsuchen“, „Eigene hinzufügen (Enter)“, „Zum Beispiel: …“, „Minuten“) liegen bei etwa 2,2–2,4:1. Die Platzhalter tragen Anleitungen, z. B. „(Enter)“. Der Platzhalter der Startseiten-Suche erreicht dagegen etwa 5,2:1. | Für Zähler und Platzhalter den gleichen Zweittext-Token wie in der Startseiten-Suche nehmen (≥ 4,5:1) und beide als Paare in die Kontrastprüfung aufnehmen. |
| B5 | F25 / F26 | hoch (Blocker, falls es echter Überlauf ist) | `mobile_*__member__de.png`, `mobile_*__member__state_*.png`, `mobile_*__admin__de.png` | Die Chip-Zeile ist bei 390 px abgeschnitten: „Hauptgerich…“ wird am rechten Rand gekappt, „Salat“ ist gar nicht zu sehen. Die zweite Zeile („Thailändisch“) bricht dagegen um. Es gibt keinen Hinweis, dass man seitlich wischen kann. Die Seite selbst ist 390 px breit, es ist also wohl ein Scroller. | Chips einheitlich umbrechen lassen (flex-wrap), oder einen klar erkennbaren Scroller mit Ausblendkante bauen, der beide Gruppen umfasst. |
| B6 | F26 | hoch | `mobile_*__member__de.png` | Der Platzhalter der Suche wird mitten im Wort gekappt: „… oder Zutaten mit Komm“. Gerade der Hinweis auf die Komma-Syntax geht verloren. | Mobil einen kürzeren Platzhalter verwenden („Rezept oder Zutaten, z. B. Feta, Zucchini“) oder den Hinweis als Hilfetext unter das Feld stellen. |
| B7 | F24 | hoch | `*_member__de_tickets.png`, `*_admin__de_admin_inbox.png`, `*_member__de_account.png`, `*_state_keyboard-focus.png` | Gesperrte Absende-Knöpfe ohne Grund daneben: „Absenden“ (Ticket), „Hinzufügen“ (Eingang), „Mein Konto löschen“. Grau bzw. blassrot, ohne Text, was fehlt. | Neben dem Knopf einen kurzen Satz zeigen („Schreib erst eine Beschreibung“, „Gib dein Passwort ein“), oder den Knopf aktiv lassen und beim Absenden am Feld melden. |
| B8 | F27, K2 | hoch | alle `desktop_*`/`mobile_*` mit Sortier-Select, Textlinks, Icons | Mehrere Trefferflächen sind deutlich unter 44 px hoch: das Sortier-Select (ca. 28 px auf dem Desktop, ca. 32 px mobil), die Textlinks „Ändern“, „Bearbeiten“, „Löschen“, „Sichtbarkeit“, „Teilen“, „Drucken“, „Habe ich gekocht“, die Admin-Filter („Alle“, „Im offenen Web“ …), „+ oder …“, die Bewertungs-Symbole, das „×“ in der Einkaufsliste und der Zieh-Griff „⠿“ beim Zutaten-Editor. | Mindesthöhe 2,75 rem für alle Bedienelemente (Textlinks mit Innenabstand), Icon-Knöpfe 44 × 44 px. |
| B9 | F27 | hoch | `mobile_*__admin__de_admin_create.png` | Die Hauptaktion „Rezept anlegen“ steht erst ganz am Ende einer etwa 4600 px langen Seite. Sie ist nicht in Daumenreichweite und klebt nicht. | Eine klebende Aktionsleiste unten (Rezept anlegen / Als Entwurf) mit `safe-area-inset`. |
| B10 | F28 | hoch | `*_admin__de_admin_drafts`, `_inbox`, `*_member__de_collections`, `_tickets`, `*_visitor__de_register`, `_privacy` vs. `*_member__de_menus`, `*_visitor__de_forgot`, `_account`; `*_recipe_laab-gai`, `*_admin_create`, `*_de_imprint` | Gleiche Rolle, verschiedene Schrift: Der Einleitungstext unter dem h1 ist mal Serif (Entwürfe, Eingang, Sammlungen, Ticket, Konto erstellen) und mal Sans (Menüs, Passwort zurücksetzen). Hilfetexte sind mal ca. 11 px („Schaltet den Portionsrechner frei.“, „Drück drauf, wenn du das kochst …“) und mal ca. 14 px („Enter oder ein Komma fügt …“). Abschnitts-Labels im Impressum sind Serif-Kapitälchen, sonst überall Sans. Die Textarea-Platzhalter sind in Monospace. „1 REZEPT“ (Start) steht neben „1 Rezept“ (Verwaltung). „Habe ich gekocht“ ist ein Serif-Link, alle anderen Links sind Sans. | Je Rolle eine benannte Stufe festlegen (Lead, Hilfetext, Label, Zähler) und überall verwenden. Monospace nur für echten Code. |
| B11 | F20, K8 | hoch | `*_member__de_collections.png`, `*_member__de_menus.png` | Leere Zustände ohne nächsten Schritt: „Noch keine Sammlungen.“ / „Noch keine Menüs.“ Es fehlen eine Aktion und ein Satz, wer Sammlungen anlegt. Eingang, Entwürfe und Einkaufsliste machen es dagegen richtig. | Einen Satz plus Aktion ergänzen („Lege die erste Sammlung an“ bzw. „Sammlungen legt Mo an – merk dir Rezepte mit ♥“). |
| B12 | F21 | hoch | `*_member__de_account.png`, `*_state_keyboard-focus.png` | Unter „DEIN NAME“ steht nichts, obwohl oben „Mia · member@…“ steht. Unter E-Mail steht der Wert. Ein vorhandener Wert wird also leer gezeigt, oder ein fehlender Wert wird nicht benannt. | Den Namen anzeigen bzw. „Noch kein Name“ schreiben. Die doppelte Zeile oben dann weglassen. |
| B13 | F34, K9 | hoch | `desktop_*__member__*`, `desktop_*__admin__*` vs. `desktop_*__visitor__*` | Der Sprachwechsel („EN“) ist nur für Besucher sichtbar. Angemeldet gibt es auf keiner Desktop-Seite einen sichtbaren Sprachwechsel (die `member__en`-Route funktioniert aber). Mobil ist er nicht zu sehen, weil das Menü in keiner Aufnahme offen ist. | DE/EN auch angemeldet anbieten (Kopf, Konto-Seite oder Fuß), auf denselben Pfad. Das offene Mobil-Menü in die Matrix aufnehmen. |
| B14 | F34, F8 | hoch | `*_admin__de_admin.png` (alle 4) | Der Datei-Auswähler beim Import zeigt englischen Browsertext „Choose File / No file chosen“ auf einer deutschen Seite. Er ist außerdem ungestaltet, als einziges Element im Browser-Stil. | Ein verstecktes `input type=file` hinter einem eigenen Knopf mit Label „Datei wählen“ und eigener Statuszeile. |
| B15 | F11 | hoch | `mobile_*__member__de_recipe_laab-gai.png`, `mobile_*__admin__de_recipe_laab-gai.png` | Die Rezept-Detailseite hat mobil keinen sichtbaren Weg zurück zur Liste. Neben dem Logo steht nur das kleine Label „REZEPTE“, und es ist nicht erkennbar, ob es ein Link ist. | Oben einen deutlichen Link „← Rezepte“, der die Filter der Liste behält. |
| B16 | F17 | mittel (abgestuft: der Link „Passwort vergessen?“ steht direkt darunter) | `*_visitor__state_login-error.png` | „E-Mail-Adresse oder Passwort stimmt nicht.“ Die Meldung ist klar und bleibt am Ort, nennt aber keinen nächsten Schritt. Die Felder sind nicht markiert. | Den Satz ergänzen: „… Prüf die Eingabe oder setz dein Passwort zurück.“ mit Link in der Meldung. |
| B17 | E3, K1 | mittel | `*_admin__de_admin.png`, `*_admin__de_admin_create.png` | Zwei Primär-Knöpfe pro Ansicht: „Neues Rezept“ + „Sicherung herunterladen“, sowie „Übernehmen“ + „Rezept anlegen“. | Je Ansicht nur einen gefüllten Knopf. „Sicherung herunterladen“ und „Übernehmen“ sekundär darstellen. |
| B18 | K7 (F16) | mittel | `*_admin__de_admin.png` | „Löschen“ in der Rezeptliste sieht aus wie „Bearbeiten“ (gleicher Textlink, keine Gefahrfarbe). In der Einkaufsliste ist „Liste leeren“ dagegen rot. Ob es Rückgängig gibt, ist an keinem Bild belegt. | „Löschen“ in Gefahrfarbe mit Rückgängig (5 s). Diesen Zustand in die Matrix aufnehmen. |
| B19 | F35 | mittel | `*_admin__de_admin.png`, `*_admin__de_admin_create.png`, `*_visitor__de_register.png` | Interne Begriffe und unklare Texte in der Oberfläche: „sobald CRON_SECRET in Vercel gesetzt ist“, „führe npm run backup … aus“, Präfix „/recipe/“ bei „Link-Adresse“ (englisch, Fachbegriff), Link „+ oder …“ (unklar, was passiert). Die Seite „Konto erstellen“ sagt im h1 „Konto erstellen“, ein Konto kann man dort aber gar nicht erstellen. | Texte für Laien schreiben („Automatische Sicherung ist noch nicht eingerichtet“), Fachdetails in `<details>` legen, „+ oder …“ benennen („+ Alternative Zutat“), h1 „Einladung nötig“. |
| B20 | F35, F7 | mittel | `*_admin__state_shopping-menu-open.png` | Im Listen-Menü haben „Teilen & Personen“ und „Liste als Text senden“ dasselbe Teilen-Symbol, obwohl es zwei verschiedene Aktionen sind. | Für „Personen“ ein eigenes Symbol (Person/Gruppe) oder einen Pfeil „›“ wie bei „Rezepte auf der Liste“. |
| B21 | F28 / F30 (Konsistenz) | mittel | `*_member__de.png` vs. `*_admin__de_admin.png` | Gleiche Funktion, zwei Bedienmuster: Die Suche ist auf der Startseite eine Linie mit Lupe, in der Verwaltung ein Kasten ohne Lupe. Sortieren ist einmal ein natives Select, einmal eine Reihe Textlinks. Ausgewählte Optionen sind meist schwarz gefüllt, bei „Das Rezept ist auf Deutsch/Englisch“ aber nur fett mit Rand. | Eine Such-, eine Sortier- und eine Auswahl-Komponente für beide Bereiche. |
| B22 | F30 | mittel | `desktop_*__*__de_recipe_laab-gai.png`, `mobile_*__de_recipe_laab-gai.png` | Die Zeile Bewertung/Aufrufe ist unausgewogen. Desktop: Der Punkt „•“ hängt in großem Abstand vor „4 Aufrufe“. Mobil: „Noch nicht bewertet“ sitzt höher als die Symbole, „2 Aufrufe“ rutscht in eine eigene Zeile. | Bewertung, Text und Aufrufe auf einer Grundlinie und mit Raster-Abständen. Mobil umbrechen ohne verwaisten Trenner. |
| B23 | F9 | mittel | `mobile_*__admin__*.png` | Die Admin-Unternavigation zeigt mobil nur 4–5 von 10 Einträgen (bis „Zutat…“). Menschen, Meldungen, Geräte und KI liegen ungesehen rechts. Als Hinweis gibt es nur eine schwache Ausblendkante. | Den aktiven Eintrag ins Bild scrollen und einen deutlicheren Hinweis zeigen, oder mobil eine Auswahl „Bereich: Rezepte ▾“. |
| B24 | F2 (abgeleitet) | mittel | `*_member__de_account.png`, `*_state_keyboard-focus.png` | „Mein Konto löschen“ im gesperrten Zustand: Weiß auf Blassrot (hell, ca. 2,4:1) bzw. Schwarz auf Dunkelrot (dunkel, ca. 2,5:1). Die Beschriftung ist schwer lesbar. | Gesperrte Knöpfe lesbar halten (≥ 4,5:1 für den Text) und nur die Fläche zurücknehmen. Zusammen mit B7 lösen. |
| B25 | E1, K5 (nur Hinweis, Ladeanimation nicht Teil der Messung) | – | ganze Matrix | Kein Bild zeigt einen Lade- oder Wartezustand, obwohl es viele Aktionen mit Server- bzw. Netzzeit gibt: Anmelden, Link importieren/Übernehmen, Hinzufügen (Eingang), Bilder hochladen, Sicherung herunterladen/wiederherstellen, Datei-Import, Ticket absenden, „Auf die Einkaufsliste“, Passkey. | Wenn E1 kommt, je Aktion „Verb im Verlauf“ am Knopf zeigen und den Zustand in die Matrix aufnehmen. |

## Stand nach D6 (Loop 1, It. 16–17)

Jeder Befund ist behoben und hat eine Prüfung, die ihn künftig verhindert. Jede Prüfung war gegen den alten Code
einmal rot (Gegenprobe). Die Bilder dazu entstehen in der nächsten Prüfer-Runde neu.

| ID | Behoben | Prüfung |
|---|---|---|
| B1 | Fehler am Feld bei leerem/ungültigem Absenden (`useFieldCheck`), 19 Formulare | `check:forms`, E2E „Formular unvollständig“ |
| B2 | Zustand „Suche findet nichts“ in der Matrix, jeder Zustand wird vor dem Bild geprüft | `shots.mjs` bricht ab, wenn ein Zustand fehlt |
| B3 | Matrix mit allen Ansichten und 14 Zuständen | `shots.mjs` + `INDEX.md` |
| B4 | Zähler 80 % statt 60 %, Platzhalter mit Text-Token | `check:contrast` (berechnet), E2E „Platzhalter lesbar“ |
| B5 | `ScrollRail`: Ausblendkante nur, wo mehr liegt, mobil Pfeile | E2E „Leisten mit Pfeil“ |
| B6 | Suchplatzhalter kürzer, passt bei 390 px | E2E „Platzhalter ganz“ |
| B7 | Kein Knopf grau ohne Grund (Absenden und alle anderen) | `check:forms` (alle Knöpfe) |
| B8 | 44-px-Tippflächen überall | E2E `e2e-targets` (447 Ziele, 16 Seiten) |
| B9 | Klebende Aktionsleiste im Rezeptformular, `overflow-x: clip` | E2E `e2e-targets` (Knopf im Bild) |
| B10 | Stufen `lead`, `hint`, `countLine` in `lib/ui.ts` | `check:ui-rules` (Lead unter h1, Hilfe nicht text-xs) |
| B11 | `EmptyState` mit nächstem Schritt | `check:ui-rules` |
| B12 | Name im Konto, keine Doppelzeile | E2E „Wege und Werte“ |
| B13 | Sprache mobil sichtbar | E2E „Wege und Werte“ |
| B14 | Dateiwahl als eigener Knopf mit Dateiname | `check:ui-rules` |
| B15 | „Zurück zur Liste“ mit Suche und Filtern | Unit `listMemory`, E2E „Wege und Werte“ |
| B16 | Login-Fehler mit Link „Passwort zurücksetzen“ | E2E „Formular unvollständig“ |
| B17 | Ein gefüllter Knopf je Seite | E2E `e2e-targets` (zählt gefüllte Knöpfe) |
| B18 | Was entfernt, ist rot – nicht erst beim Hover | `check:ui-rules` |
| B19 | Laien-Texte, Fachdetails eingeklappt, „+ Alternative Zutat“, „Einladung nötig“ | Durchsicht (Text) |
| B20 | „Teilen & Personen“ mit ›, Teilen-Symbol nur für Senden | Durchsicht (Bild) |
| B21 | `SearchField`, `SortSelect`, `chip()` für jede Auswahl | `check:ui-rules` (kein eigenes Suchfeld) |
| B22 | Bewertungszeile ohne verwaisten Punkt | Durchsicht (Bild) |
| B23 | Admin-Unternavigation scrollt den aktiven Eintrag ins Bild, mit Pfeil | E2E „Leisten mit Pfeil“ |
| B24 | Gesperrte Knöpfe lesbar (nur die Fläche tritt zurück) | `check:contrast` (kein `disabled:opacity`, gemessen) |
| B25 | Wartezustand „busy-sending“ in der Matrix | `shots.mjs` |

## Erfüllt (mit Bild)

- **F3/K4 Fokus sichtbar:** deutlicher Ring um „Rezepte“ bzw. das Menü-Icon, hell (dunkel) und dunkel (weiß). Bilder: `*_member__state_keyboard-focus.png`. Fokus im Passwortfeld nach Fehler: `*_state_login-error.png`.
- **F5 nicht nur Farbe:** Auswahl über Füllung und Kontrastumkehr (Chips, g/ml, „Nicht scharf“, „Idee“), Schärfe über die Anzahl der Chilis, Gefahraktion mit Text („Liste leeren“). Bilder: `*_member__de.png`, `*_admin_create.png`, `*_shopping-menu-open.png`.
- **F9 Navigation:** Einträge heißen nach dem Inhalt (Rezepte, Sammlungen, Menüs, Blog, Einkaufsliste, Verwaltung). Aktiver Eintrag unterstrichen, mobil Bereichsname neben dem Logo. Bilder: `desktop_*__member__de.png`, `desktop_*__admin__de_admin.png`, `mobile_*__member__de_shopping.png`.
- **F10 ein sichtbares h1 je Seite** mit passendem Namen (Anmelden, Dein Konto, Einkaufsliste, Neues Rezept …). Bilder: alle außer der Startseite, dort trägt der Claim die Rolle.
- **F13 (sichtbarer Teil):** Das Listen-Menü ist eine eigene Ebene mit Titel, ×, abgedunkeltem Hintergrund und mobil als Sheet mit Griff. Bild: `*_state_shopping-menu-open.png`.
- **F17 Fehler am Ort:** Die Login-Meldung steht über dem Formular, in Alltagssprache, und bleibt stehen. Bild: `*_state_login-error.png`. Einschränkung siehe B16.
- **F20 gute Leerzustände:** Eingang („Nichts da. Teile etwas vom Handy …“), Entwürfe (Satz + Weg), Einkaufsliste (Satz + 2 Aktionen). Bilder: `*_admin_inbox.png`, `*_admin_drafts.png`, `*_member__de_shopping.png`.
- **F22 sichtbare Labels** an allen Feldern (Login, Passwort zurücksetzen, Rezept anlegen, Ticket, Konto löschen). Bilder: `*_de_login.png`, `*_admin_create.png`, `*_de_tickets.png`.
- **F24 Grund bei Sperre (teilweise):** KI-Funktionen gesperrt mit „Die KI ist ausgeschaltet. Einschalten unter Verwaltung → KI.“ Bild: `*_admin_create.png`.
- **F25 Seitenbreite:** Alle 50 mobilen Aufnahmen sind genau 390 px breit, die Seite scrollt also nicht seitlich. Bilder: alle `mobile_*` (Ausnahme im Element siehe B5).
- **F26 Umbruch:** Lange Zutaten und Schritte brechen sauber um („Hähnchenoberschenkel, gehackt“, „Kaffirlimettenblätter (optional)“), Zahl und Einheit bleiben zusammen („800 g“, „1 Bund“). Bild: `mobile_*_recipe_laab-gai.png`.
- **F29 Zahlen:** Mengen stehen in einer eigenen, linksbündigen Spalte, die Zeitangaben einheitlich („30 Min.“, „1 Std.“). Bild: `*_recipe_laab-gai.png`.
- **F30 Zeilenlänge:** Der Inhalt ist auf dem Desktop auf ca. 700 px begrenzt, auch in Datenschutz und Rezept. Bilder: `desktop_*__de_privacy.png`, `desktop_*_recipe_laab-gai.png`.
- **F34/K9 EN vollständig:** Die englischen Seiten sind durchgehend übersetzt (Kopf, Chips, Fuß). Bilder: `*_member__en.png`, `*_visitor__en_login.png`.
- **K7 Gefahrfarbe** bei „Liste leeren“ und „Konto löschen“ (roter Trenner). Bilder: `*_shopping-menu-open.png`, `desktop_*__member__de_account.png`.
- **Dunkelmodus** auf allen Ansichten durchgängig, ohne helle Inseln. Bilder: alle `*_dark_*`.

## Nicht an Bildern prüfbar

F1 (axe), F4 (Tastatur bis zur Wirkung, Geste ↔ Knopf beim Zutaten-Ziehen), F6 (keine Diagramme gesehen), F7 (Namen/`aria-pressed` von Herz, ×, ⋯, Menü-Icon), F8 (`lang`), F10 (`<title>`, Überschriften-Reihenfolge), F12 (URL-Zustand, 404), F13 (`inert`, `aria-modal`), F14 (Fokus im Dialog, Esc), F15 und F16 (keine Erfolgs-/Rückgängig-Aufnahme), F18, F19, F21 (Datenstand bei Kennzahlen; außer B12), F22 (`aria-describedby`/`aria-invalid`/`inputmode`), F23 (Zahl/Datum-Eingabe ohne Fehlerbild), F31, F32, F33, F36, F37, E2, E4, E5, E6, E7.
