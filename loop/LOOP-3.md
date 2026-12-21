# Loop 3 – Weihnachts-Geschenke: geteilte Sammlung mit QR-Code

Jede Iteration beginnt mit dieser Datei und `loop/PROGRESS-3.md`, nicht mit dem Chat. Methode: Skill
`loop-engineering` (Art **software, UI**: zwei Prüfer).

**Status:** 2026-12-21: Antworten von Moritz eingearbeitet, Bau läuft (Code zuerst). Die Rezepte liefert Moritz nach.

**Nummer:** Zwei andere Branches heißen schon „Loop 2“: `claude/wizardly-noether-z3pzag` (QR-Codes, nicht
gestartet) und `claude/momacher-design` (Design momacher, läuft). Diese Schleife ist deshalb **Loop 3**. Sie nimmt
aus dem QR-Plan nur den Teil, den die Geschenke brauchen. Der Rest des QR-Plans wird danach eine eigene Schleife
(beim Zusammenführen umnummerieren, siehe „Zusammenspiel“).

## Schleifenart
software / UI – zwei Prüfer (UI-Prüfer nur mit Bildern + Spec, Code-Prüfer mit Code + Spec).

## Ziel

„Moritz hängt an jedes Weihnachtsglas (marokkanische Salzzitronen, Crispy Chiliöl, Furikake) einen QR-Code. Wer ihn scannt,
sieht ohne Konto die Sammlung zu diesem Glas: das Rezept des Geschenks, kurz, wie man es verwendet, und Gerichte
damit – jedes Rezept ganz lesbar, auch wenn es sonst privat ist. Die Sammlungen samt Texten und Gerichten entstehen
mit einem Klick aus einer mitgelieferten Paket-Datei; Moritz muss danach nur noch seine bestehenden Rezepte (z. B. Sesame Noodles)
zuordnen, die Etiketten herunterladen und drucken.“

## Die drei Geschenke (Moritz, 2026-12-21)

| Glas | Sammlung | Herkunft der Rezepte |
|---|---|---|
| Marokkanische Salzzitronen | Salzzitronen-Rezept + Gerichte damit, u. a. ein Hühnchen | Moritz gibt die Rezepte (Salzzitronen, Hühnchen) |
| Crispy Chiliöl | Chiliöl-Rezept + Sesame Noodles (schon im Cookbook) + ein Tipp im Rezept | Chiliöl-Rezept „online“ – Moritz sagt, ob es schon im Cookbook ist oder als Link/Text kommt |
| Furikake | nur das Furikake-Rezept, mit Tipps, was man damit macht (über Reis …) | Moritz gibt Rezept und Tipps |

- Tipps gehören ins Feld „Tipps“ des Rezepts. Neue Rezepte bringen sie aus dem Paket mit; bei Rezepten, die schon im
  Cookbook sind, trägt Moritz den Tipp selbst ein (das Paket ändert bestehende Rezepte nie).
- **Sammlung mit genau einem Rezept** (Furikake): `/q/<code>` führt direkt auf die Rezeptseite in der Sammlung
  (`/c/<token>/r/<slug>`), ohne Umweg über eine Kachel-Seite mit einer Kachel.
- Inhalt des Pakets = Moritz’ Rezepte, von mir nur in das Format gebracht, Mengen als Zahl + Maß, ins Englische
  übersetzt (von Moritz gegengelesen). Ich erfinde keine Gerichte dazu.

## Begriffe

| Begriff | Gemeint ist |
|---|---|
| **Geschenk-Sammlung** | Eine normale `Collection`, eine pro Glas. Position 1 = das Rezept des Geschenks. |
| **Lesen über den Link** | Wer den Freigabe-Link einer Sammlung hat, liest jedes Rezept darin ganz. Die eigene Adresse des Rezepts bleibt privat. |
| **Kurze Adresse** | `https://moscookbook.com/q/<code>`: das, was im QR-Code steht (aus dem QR-Plan übernommen). |
| **Etikett** | QR-Code mit Rahmen, „MO’S COOKBOOK“ und Name, als SVG/PNG zum Drucken. |
| **Paket-Datei** | Eine JSON-Datei im Repo (`content/geschenke-2026.json`) mit Titel, Beschreibung (DE/EN) und neuen Rezepten je Sammlung. |

## Eingabe

- **QR-Design** aus dem QR-Plan (Moritz, 2026-12-11, `claude/wizardly-noether-z3pzag:loop/LOOP-2.md`):
  - Module eckig `#141414` (`--m-ink`) auf **Weiß**.
  - Ecken außen `#C73500` (`--m-orange-text`), innen Tinte.
  - Auster (Zeichen `cookbook` der Homebase) in der Mitte, ≤ 22 %, Fehlerkorrektur H.
  - Ruhezone 4 Module, nie invertiert.
  - `#FF4A0E` nie in Modulen oder Ecken, nur als kleines Quadrat und Rahmen.
- **momacher-Design** (Homebase `design/marke/README.md`, `skills/momacher-design/SKILL.md`, Stand `7377be2`):
  - Die Farben oben sind schon die momacher-Farben, das Etikett ist eigenständig (feste Druckfarben, kein Theme).
  - Auf dem Etikett kommt das Zeichen „Auster mit Dampf“ aus `design/marke/cookbook.svg` zum Einsatz, ohne Kachelrand. Das orange Quadrat bleibt oben rechts.
  - Schrift auf dem Etikett: im SVG als Pfad oder System-Sans, damit Druckereien nichts nachladen müssen.
- **Bestehend:**
  - `Collection.shareToken` und `/c/[token]`: zeigt heute nur Kacheln, die ins Leere führen (Kommentar in `src/app/[locale]/c/[token]/page.tsx`).
  - Freigabe anlegen und zurückziehen kann nur ein Admin (`api/collections/[id]/share`).
  - Rezept: `isDraft` und `onlyMe` sind nie teilbar (`lib/recipeVisibility.ts`).
  - Import: `lib/foreignImport.ts` und `lib/recipe*Db.ts` legen Rezepte an.
- **Leitplanken** L1–L5 aus `CLAUDE.md`. Agenten sehen nie die Produktions-Datenbank. Darum entsteht der Inhalt als
  Datei im Repo und wird von Moritz in der App eingespielt. Agenten legen ihn nicht selbst in Produktion an.

## Zugriff

| Fall | `/c/<token>` (Sammlung) | `/c/<token>/r/<slug>` (Rezept darin) |
|---|---|---|
| Rezept privat, in der Sammlung | Kachel **mit Link** | ganzes Rezept, ohne Login |
| Rezept öffentlich, in der Sammlung | Kachel mit Link | ganzes Rezept (gleiche Seite) |
| Rezept nicht (mehr) in der Sammlung | – | 404 |
| Rezept `isDraft` oder `onlyMe` | Kachel **nicht gezeigt** | 404 |
| Token zurückgezogen/ersetzt | 404 | 404 |
| Slug geändert | Link folgt dem neuen Slug | alter Slug 404 (kein Hinweis auf das Rezept) |

„404“ heißt hier: die Seite „Rezept nicht gefunden“. Weil die Seiten unter `[locale]` streamen, kommt sie mit Status 200; die E2E prüft den Inhalt, nicht den Status.

- Die Rezeptseite ist eine Lese-Seite wie das geteilte Einzelrezept (`/r/[token]`): Zutaten, Schritte, Bild,
  Tipps, Portionen umrechnen.
- Nicht auf der Seite: Bewertungen, Koch-Tagebuch, Namen von Personen, Bearbeiten, Favoriten.
- Gesetzt sind `noindex, nofollow` und `Referrer-Policy: no-referrer`, kein Cookie wird gesetzt. Die Seite verlinkt
  „zurück zur Sammlung“, nie auf die eigene Adresse des Rezepts.
- In der Sammlung (eingeloggt, Ansicht und Bearbeiten) steht ein Hinweis, solange ein Freigabe-Link besteht:
  „Per Link geteilt: Alle Rezepte darin sind über den Link lesbar.“
- **Kurze Adresse `/q/<code>`**: Tabelle `QrLink` (code ≥ 8 Zeichen Base62, `kind = collection`, `targetId`,
  `mode = share`, `shareTokenAtCreation`, `createdAt`).
  - `/q/<code>` antwortet mit 307 auf `/c/<shareTokenAtCreation>`, wenn der Token noch gilt, sonst kommt „Dieser Code gilt nicht mehr“ (404).
  - Ein **neuer** Token macht alte Codes nicht wieder gültig.
  - Kein Cookie. Sprache aus `Accept-Language`, sonst DE.
  - Derselbe Gegenstand mit derselben Art und demselben Token ⇒ derselbe Code.
- In dieser Schleife nur `kind = collection` mit `mode = share` (das andere aus dem QR-Plan folgt später; die
  Tabelle ist so gebaut, dass es ohne neue Migration dazukommt).

## Funktionen

1. **Rezepte in geteilten Sammlungen lesbar**: Route `/[locale]/c/[token]/r/[slug]`, Kacheln auf `/c/[token]` verlinken.
2. **QR-Etikett für eine Sammlung** (nur Admin, Knopf „QR-Code“ in der Sammlung, sichtbar nur mit Freigabe-Link):
   - Vorschau, Form Etikett | blanker Code, Text darunter = Titel der Sammlung (änderbar, ≤ 40 Zeichen).
   - Größe 3 | 5 | 8 cm.
   - Herunterladen als SVG und PNG (≥ 1200 px) und eine Druckseite in echten mm.
   - Warnsatz: „Wer den Code hat, sieht die Sammlung mit allen Rezepten. ‚Link zurückziehen‘ oder ‚neu erzeugen‘ macht alle gedruckten Codes ungültig.“
   - Der Knopf „Link neu erzeugen“ bekommt denselben Warnsatz, sobald es Codes gibt.
3. **Geschenk-Paket einspielen** (Admin-Seite „Paket einspielen“, generisch, auch für nächstes Jahr). Ablauf:
   1. Datei wählen und Vorschau ansehen.
   2. Je Sammlung das eigene Geschenk-Rezept aus einer Suche wählen (Position 1). Ohne Auswahl bleibt Position 1 leer und es gibt einen Hinweis.
   3. „Anlegen“ legt in einem Schritt an:
      - die Sammlung mit Beschreibung,
      - die neuen Rezepte aus der Datei (fertig, privat, nicht `onlyMe`, mit Kennzeichen `source = paket:<name>`),
      - die Reihenfolge,
      - den Freigabe-Link,
      - den QR-Code.
   4. Danach Liste mit den Sammlungen und je „Etikett herunterladen“.
   - Ein zweites Einspielen derselben Datei legt nichts doppelt an (Abgleich über Paketname und Schlüssel je Eintrag) und sagt das.
   - Bestehende Rezepte werden **nie** verändert, nur in die Sammlung gelegt.
4. **Inhalt** `content/geschenke-2026.json`: drei Sammlungen (siehe „Die drei Geschenke“), je mit:
   - Beschreibung DE+EN: kurzer Gruß, was im Glas ist, Haltbarkeit/Lagerung (Platzhalter, bis Moritz es sagt).
   - den neuen Rezepten von Moritz (siehe oben), DE und EN, Mengen nach `lib/amount.ts`.

## Definition of Done (Prüfsignal)

Jeder Punkt in PROGRESS abgehakt mit Beleg. Jeder neue Test einmal rot gesehen (Gegenprobe).

- [ ] **G1 Lesen über den Link**:
  - Funktion `recipeViaCollectionToken(token, slug)` mit Unit-Test über die Zugriffstabelle (jede Zeile, Gegenprobe je Zeile).
  - E2E mit Fake-Daten (Thai-Abend teilen, Laab Gai privat): ohne Login ganze Seite; Entwurf und `onlyMe` 404; aus der Sammlung entfernt ⇒ 404; Token zurückgezogen ⇒ 404; kein `Set-Cookie`; `noindex` im Kopf; keine Bewertungen/Namen im HTML.
- [ ] **G2 Hinweis** „per Link geteilt“ in Sammlung und Bearbeiten, solange `shareToken` gesetzt ist (E2E an/aus).
- [ ] **G3 QR-Erzeuger** `src/lib/qrSvg.ts` (rein): URL + Optionen ⇒ SVG. Unit-Tests: Farben, Auster ≤ 22 %,
  Ruhezone 4, Fehlerkorrektur H, deterministisch.
- [ ] **G4 Rücklesen** `check:qr` in `npm run check`:
  - Jede Form × Größe mit jsQR zurückgelesen = erwartete Adresse.
  - Härtetest (verkleinert, Kontrast halbiert, verrauscht, 8 feste Seeds) **≥ 7/8** in der kleinsten Größe. Die Schwelle steht vorher fest.
  - Gegenprobe: Module in `#FF4A0E` ⇒ rot.
- [ ] **G5 Kurze Adresse** `/q/[code]` + additive Migration `QrLink`. E2E:
  - gültig ⇒ 307 auf `/c/<token>`;
  - zurückgezogen ⇒ „gilt nicht mehr“;
  - neu freigegeben ⇒ alter Code ungültig;
  - unbekannt ⇒ gleiche 404;
  - kein Cookie;
  - Ziel immer `moscookbook.com`.
- [ ] **G6 Etikett-Dialog** in der Sammlung (nur Admin): SVG und PNG laden, G4 liest beide zurück. Die Druckseite misst die gewählte Größe ± 0,5 mm. Der Warnsatz steht im Dialog und bei „Link neu erzeugen“. Rechte: Nicht-Admin sieht den Knopf nicht, die API antwortet 401 (wie alle Admin-Routen, `requireAdmin`); Herkunft-Prüfung wie alle Schreibrouten.
- [ ] **G7 Paket einspielen**:
  - Parser mit Schema-Prüfung (Unit-Tests: gültig, kaputt, fehlende Sprache, Menge ohne Maß).
  - E2E mit einer **Fake-Paketdatei** (`tests/fixtures/paket-fake.json`, Thai-Themen, keine echten Geschenke): Vorschau ⇒ Zuordnen von Laab Gai ⇒ Anlegen ⇒ Sammlung, Rezepte, Reihenfolge, Freigabe-Link, QR vorhanden; zweites Einspielen legt nichts doppelt an; das zugeordnete Rezept bleibt Byte für Byte unverändert.
- [ ] **G8 Inhalt** `content/geschenke-2026.json`:
  - besteht G7-Parser und `check:messages`-artige Prüfung (DE+EN vollständig);
  - Mengen nach `lib/amount.ts` lesbar;
  - ich lese jedes Rezept einmal ganz gegen: Ist es kochbar, stimmen die Mengen zu den Portionen?
  - Moritz liest die englischen Fassungen gegen.
- [ ] **G9 Oberfläche**:
  - Texte DE+EN;
  - axe 0 Verstöße;
  - 390 px ohne seitliches Scrollen (geteilte Sammlung, Rezept darüber, Dialog, Paket-Seite);
  - Dark Mode: QR auf weißer Fläche;
  - nur bestehende Bausteine/Rollen-Farben (kein eigener Stil, damit der Design-Branch nichts doppelt umbauen muss).
- [ ] **G10 Logs** nur über `log.ts`: keine Codes, Tokens, Titel (Test mit Gegenprobe).
- [ ] **G11** `npm run check` grün. Screenshots der Gast-Ansicht (Handy hell/dunkel), des Etiketts und der Paket-Seite selbst angesehen. UI-Prüfer und Code-Prüfer je max. 2 Runden.
  - Sicherheitsfrage: Kommt man über `/c/<token>/r/…` oder `/q/…` an ein Rezept außerhalb der Sammlung, an `onlyMe`/Entwürfe, oder erfährt man, dass ein privates Rezept existiert?
- [ ] **G12 Moritz** spielt nach dem Deploy das Paket ein, ordnet seine bestehenden Rezepte zu und scannt ein gedrucktes Etikett mit dem iPhone. Die Anleitung dafür (10 Schritte, eine Seite) liegt in `docs/geschenke-2026.md`.

## Grenzen

- L1–L5: nur Fake-Daten in Tests, keine Produktions-DB, Texte DE+EN, Logs nur `log.ts`.
- Migration nur additiv (`QrLink`, ggf. `Recipe.source` nur, wenn es das Feld noch nicht gibt – vorher prüfen).
- Bestehende Rezepte werden durch das Paket nie geändert. Bestehende Freigabe-Logik wird **erweitert** (Rezepte über den Sammlungs-Token), nicht umgebaut: Anlegen, Zurückziehen und `/r/[token]` bleiben, wie sie sind.
- `vendor/mos-design/` unverändert; neue Oberfläche nur aus bestehenden Bausteinen (siehe Zusammenspiel).
- Abhängigkeiten nur `qrcode@1.5.4` und `jsqr@1.4.0` (dev), exakt gepinnt, Begründung in PROGRESS.
- Rezepte im Paket selbst geschrieben, keine Texte oder Bilder von fremden Seiten. Bilder: keine. Moritz ergänzt
  eigene Fotos, wenn er will.
- Vertagt: QR für Rezepte und Zutaten, Art „Normal“, QR auf dem Ausdruck, Zutaten-Seite, Etiketten-Bogen (Rest des
  QR-Plans).

## Zusammenspiel mit den anderen Sitzungen

- **Design (`claude/momacher-design`)**:
  - Diese Schleife baut von `main` aus und fasst Stile kaum an. Neue Seiten nutzen die vorhandenen Bausteine aus `src/lib/ui.ts` und die Rollen-Farben, die der Design-Branch ohnehin umstellt.
  - Das Etikett hat feste Druckfarben und ist vom Theme unabhängig.
  - Wer zuerst nach `main` kommt, ist egal: Der Konflikt beschränkt sich auf wenige Zeilen in den Sammlungs-Seiten. Die Datei `loop/LOOP-2.md` gibt es auf zwei Branches, beim Zusammenführen bekommt eine davon eine neue Nummer.
- **QR-Plan (`claude/wizardly-noether-z3pzag`)**: Diese Schleife setzt dessen D1, D2, D5 (für Sammlungen) und einen Teil von D6/D7 um. Danach wird der QR-Plan auf den Rest gekürzt und als Loop 4 neu nummeriert.

## Abbruch

- Inhalt (G8) wartet auf Moritz’ Rezepte; der Code (G1–G7) wird vorher fertig und mit der Fake-Paketdatei geprüft.
- Fertig, wenn G1–G11 abgehakt sind; G12 ist Moritz’ Abnahme.
- **Zeit:** Bis 22.12. abends gepusht, damit Moritz am 23.12. mergen, deployen, einspielen und drucken kann.
  - Wird es knapp, gilt diese Reihenfolge: G1 → G3–G5 → G6 → G8 → G7.
  - Fällt G7 (Paket einspielen) aus, kommt der Inhalt als Cooklang-ZIP für den bestehenden Import, dazu eine Checkliste in `docs/geschenke-2026.md`. Das bedeutet mehr Klicks für Moritz und muss in PROGRESS stehen.
- G4 erreicht ≥ 7/8 nicht ⇒ anhalten und fragen.
- Max. 8 Iterationen; je Prüfer max. 2 Runden.

## Offene Fragen (Voreinstellung in Klammern)

| Frage | Voreinstellung |
|---|---|
| Chiliöl-Rezept: schon im Cookbook oder kommt es von außen? | Kommt mit den anderen Rezepten; ist es schon drin, wird es zugeordnet. |
| Ein QR pro Glas | Ja, drei Sammlungen, drei Codes. |
| Sprache der Seite für Gäste | Nach Browser (DE/EN). |
| Haltbarkeit/Lagerung je Glas in der Beschreibung | Platzhalter, bis Moritz es sagt. |
| Neue Rezepte nach Weihnachten | Bleiben fertig und privat in deinem Kochbuch. |

## Ablauf je Iteration
1. LOOP + PROGRESS lesen.
2. Nächsten offenen Punkt nach der Reihenfolge unter „Abbruch“ wählen.
3. Test zuerst, einmal rot sehen, dann bauen.
4. Prüfen, abhaken mit Beleg.
5. `npm run check`, committen, pushen auf `claude/eager-cray-qqr36t`.
