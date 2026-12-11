# Loop 2 – QR-Codes für Rezepte, Sammlungen und Zutaten

Diese Datei steuert die Schleife. Jede Iteration beginnt damit, diese Datei und `loop/PROGRESS-2.md` zu lesen –
nicht das Chat-Gedächtnis.

**Status:** Entwurf zum Anschauen (2026-12-11), **noch nicht gestartet**. Moritz liest, beantwortet die offenen
Fragen (unten, jede mit Voreinstellung) und gibt frei. Ziel und Wortlaut der DoD bestätigt Moritz.

## Schleifenart
software – `references/arten/software.md` gelesen: ja (UI ⇒ zwei Prüfer: UI-Prüfer und Code-Prüfer).

## Ziel

„Zu jedem Rezept, jeder Sammlung und jeder Zutat lässt sich ein QR-Code mit Mo’s-Cookbook-Gestaltung erzeugen –
als Etikett mit Namen oder als blanker Code zum Aufkleben, mit einstellbarem Text darunter, als Datei zum
Herunterladen und wahlweise mit auf dem Ausdruck/PDF –, der eine kurze, dauerhafte Adresse enthält und nur so viel
öffnet, wie beim Erzeugen gewählt wurde (nur mit Login oder per Freigabe-Link).“

## Begriffe (zurückgespiegelt)

| Begriff | Gemeint ist |
|---|---|
| **Etikett** | Orange Karte wie das Logo: oben „MO’S COOKBOOK“, weiße Fläche mit dem Code, darunter Typ, Name, Zugriff. |
| **Blanker Code** | Nur der Code: weißes Quadrat mit Ruhezone, Auster in der Mitte (abschaltbar), sonst nichts – zum Aufkleben. |
| **Text darunter** | Beim Erzeugen wählbar, für Etikett und blanken Code (siehe D5). |
| **Export** | Datei herunterladen (SVG, PNG) oder über den Druckdialog des Browsers drucken/als PDF sichern. |
| **Ausdruck/PDF** | Die bestehende Druckansicht (Rezept: `PrintSheet`, Knopf „Drucken“ = Browser-Druck, dort liegt auch „Als PDF sichern“). Es gibt keinen eigenen PDF-Erzeuger; das bleibt so. |
| **Kurze Adresse** | `https://moscookbook.com/q/<code>` – das, was im QR-Code steht. |

## Eingabe

- **Design-Entscheidung aus dem Chat (2026-12-11, Moritz):** „einfach einen normalen“ – Variante B + Etikett.
  Belegt durch gerenderte und zurückgelesene Muster (jsQR, 8× verkleinert/kontrastarm/verrauscht):
  - Module eckig `#111` auf **Weiß** (Weiß schlug Creme), Ecken außen `#C73500`, innen `#111`, abgerundet.
  - `#ff4a0e` **nie** in Modulen oder Ecken (Ecken in `#ff4a0e`: 0/8 unter schweren Bedingungen, in `#C73500`: 4/8);
    `#ff4a0e` nur für Rahmen und Schrift des Etiketts.
  - Auster (`public/brand/oyster-icon.svg`) in der Mitte, ≤ 22 % der Breite, Fehlerkorrektur **H**.
  - Ruhezone 4 Module, immer helle Fläche – auch im Dark Mode (kein Invertieren).
  - **Kurze Adresse schlägt jedes Design:** dasselbe Etikett mit langer Adresse 1/8, mit `/q/T4b` 6/8.
  - Verworfen (vertagt): Punkte-Module, Halftone-/Kunst-Code, runde Deko-Ringe, eigenes Code-Format.
- **Bestehend im Code:**
  - Sichtbarkeit: `Recipe.isPublic`, `Collection.isPublic`; Freigabe-Links `shareToken` (`/r/[token]`,
    `/c/[token]`, `/m/[token]`), anlegen/zurückziehen **nur Admin** (`api/recipes/[id]/share`,
    `api/collections/[id]/share`).
  - Nicht teilbar: `Recipe.isDraft` (nirgends angeboten), `Recipe.onlyMe` (nur Admins, nie Freigabe).
  - Zutaten: Katalog `IngredientItem` (de/en/Aliase), Zeilen `Ingredient.itemId`. Eine Seite „alle Rezepte mit
    Zutat X“ gibt es **nicht**; die Startseite filtert per Text (`?have=`, `?search=`).
  - Druck: `components/recipe/PrintSheet.tsx` (A4, `print-root`, hat schon `url`), `components/menu/PrintButton.tsx`.
    Sammlungen haben keine Druckansicht.
  - Kanonische Adresse fest in `src/lib/siteUrl.ts` (`CANONICAL_SITE_URL`), nie `cookbook.momacher.com` im Code.
- Leitplanken L1–L5 und Login-Regeln aus `CLAUDE.md`; Detailregeln `.agents/rules/cookbook-rules.md`.
- Umgebung: Cloud-Container, lokales Postgres 16 (`cookbook_e2e`), Chromium + Playwright 1.63, `npm run check`.
- Neue Abhängigkeiten (Begründung in PROGRESS, exakt gepinnt): `qrcode@1.5.4` (Kodierung; selbst schreiben wäre
  Reed-Solomon + Masken = mehr Fehlerquellen als Nutzen), `jsqr@1.4.0` nur als devDependency (Rücklesen in Tests).

## Zugriff – der Plan (öffentlich / nicht öffentlich)

Der QR-Code enthält **nie** die Seite oder den Token selbst, sondern die kurze Adresse `/q/<code>`. Der Server
entscheidet beim Scannen, wohin es geht. Dadurch überlebt ein Ausdruck Umbenennungen (neuer Slug), und
Zurückziehen wirkt sofort.

Beim Erzeugen wählt man **eine** Art; sie steht auf dem Etikett (Plakette) und ist im Code gespeichert:

| Art | Für wen | `/q/<code>` führt … | Voreinstellung |
|---|---|---|---|
| **Normal** | Haushalt (und alle, wenn öffentlich) | … zur normalen Seite. Öffentlich ⇒ geht ohne Konto. Nicht öffentlich ⇒ Login, danach zur Seite. | **ja** |
| **Freigabe-Link** | Gäste ohne Konto | … zum Freigabe-Link, der **beim Erzeugen** galt. Ist er zurückgezogen oder ersetzt ⇒ Seite „Dieser Code gilt nicht mehr“ + Login-Knopf. Ein **neuer** Freigabe-Link macht alte Ausdrucke **nicht** wieder gültig. | nur bewusst wählbar, mit Warnhinweis |

Plakette auf dem Etikett: „Öffentlich“ (Art Normal + gerade öffentlich), „Nur mit Login“ (Art Normal + nicht
öffentlich), „Freigabe-Link“. Hinweis im Dialog: Die Plakette zeigt den Stand beim Erzeugen; wird ein Rezept später
privat, gilt der Login.

Regeln je Fall (werden 1:1 eine Tabelle im Unit-Test, `lib/qrAccess.ts`):

| Fall | Normal | Freigabe-Link |
|---|---|---|
| Rezept öffentlich | Seite ohne Login | Freigabe-Seite |
| Rezept privat | Login → Seite | Freigabe-Seite |
| Rezept `onlyMe` | nur Admin erzeugt; Login → Seite (andere: wie heute „nicht gefunden“) | **nicht anbietbar** |
| Rezept Entwurf | **kein QR-Code** (Knopf fehlt, API 404) | **kein QR-Code** |
| Sammlung öffentlich/privat | wie Rezept | wie Rezept (`/c/[token]`) |
| Zutat | Login → Zutaten-Liste; ohne Login nur, wenn es öffentliche Rezepte damit gibt: dann nur diese | **nicht anbietbar** (keine Freigabe für Zutaten) |
| Gegenstand gelöscht | Seite „Dieser Code gilt nicht mehr“ (404) | dito |
| Unbekannter Code | 404, gleich aussehend wie „gelöscht“ | dito |

- Codes: zufällig, ≥ 8 Zeichen Base62 (nicht ratbar, nicht aufzählbar), `@unique`. Der Name des Gegenstands steht
  nie in der Adresse.
- `/q/<code>` antwortet mit 307 auf die Zielseite (gleiche Herkunft `moscookbook.com`), setzt **kein** Cookie,
  Sprache: eingeloggte Person ⇒ ihre Sprache, sonst `Accept-Language`, sonst DE.
- Wer erzeugen darf: alle Eingeloggten für das, was sie sehen dürfen (Art Normal); Art Freigabe-Link nur, wer
  heute Freigabe-Links anlegen darf (Admin). Ein Code für denselben Gegenstand + dieselbe Art wird
  **wiederverwendet**, nicht jedes Mal neu erzeugt (sonst druckt man verschiedene Codes für dasselbe).
- Neue Tabelle `QrLink` (code, kind, targetId, mode, shareTokenAtCreation?, createdById, createdAt) – **neue,
  additive Migration** (L4). Keine bestehende Spalte ändert sich.

## Funktionen

1. **QR-Dialog** auf Rezept, Sammlung und Zutat (Knopf „QR-Code“ neben Teilen/Drucken):
   - Vorschau live; **Form:** Etikett | blanker Code.
   - **Text darunter:** Name (Voreinstellung) | eigener Text (≤ 40 Zeichen) | nichts; dazu Schalter „Typ zeigen“
     (Rezept/Sammlung/„Alles mit“) und „Zugriff zeigen“ (Plakette). Beim blanken Code sind Typ/Zugriff aus.
   - **Auster in der Mitte:** an (Voreinstellung) | aus.
   - **Art:** Normal | Freigabe-Link (nur wenn erlaubt, mit Satz „Wer den Code hat, sieht das Rezept – auch in
     einem Jahr. Zurückziehen macht alle Ausdrucke ungültig.“).
   - **Größe zum Drucken:** 3 cm | 5 cm | 8 cm (blanker Code ab 2,5 cm; darunter nicht anbieten).
   - **Herunterladen:** SVG, PNG (≥ 1200 px, für Druckereien); **Drucken:** eigene Druckseite in echten mm, über den
     Browser-Dialog auch als PDF.
2. **Ausdruck/PDF mit oder ohne QR:** Neben „Drucken“ ein Schalter „QR-Code auf dem Ausdruck“. An ⇒ kleiner Code
   (2,5 cm) oben rechts im `PrintSheet` mit „Online ansehen“. Die Wahl wird im Browser gemerkt. Auf einer
   Freigabe-Seite (`/r/…`) enthält der gedruckte Code die Art Freigabe-Link (die Person hat ihn ja schon).
3. **Zutaten-Liste** als Ziel: „Alle Rezepte mit Limette“ = Startseite gefiltert nach Katalog-Zutat
   (`IngredientItem`), Gäste nur öffentliche Rezepte.

## Definition of Done (Prüfsignal)

Jeder Punkt wird in PROGRESS abgehakt – mit Verweis/Beleg. Jeder neue Test einmal rot gesehen (Gegenprobe).

- [ ] **D1 Erzeuger** `src/lib/qrSvg.ts` (rein, ohne DB/DOM): URL + Optionen ⇒ SVG. Unit-Tests: Farben, Ecken,
  Auster ≤ 22 %, Ruhezone 4, Fehlerkorrektur H, deterministisch (gleiche Eingabe ⇒ gleiches SVG).
- [ ] **D2 Rücklesen** `check:qr` (in `npm run check`): jede Kombination aus Form × Text × Auster × Größe wird
  gerendert und mit jsQR zurückgelesen = erwartete Adresse; zusätzlich der Härtetest (verkleinert, Kontrast halbiert,
  verrauscht, 8 feste Seeds) **≥ 7/8** für jede Kombination in der kleinsten angebotenen Größe – Schwelle vor der
  Messung festgelegt, nicht senken. Gegenprobe: Module in `#ff4a0e` ⇒ rot; Ruhezone 0 ⇒ rot.
- [ ] **D3 Kontrast** der Modul- und Eckfarben gegen Weiß als Regel in der Prüfung (Grenzwert vorab festlegen),
  Gegenprobe mit `#ff4a0e`.
- [ ] **D4 Zugriff** `src/lib/qrAccess.ts`: die Tabelle oben als Unit-Test, jede Zeile × jede Art; Gegenprobe je
  Zeile. Freigabe-Art prüft den Token **beim Erzeugen** gegen den aktuellen; neuer Token ⇒ alter Code ungültig.
- [ ] **D5 Kurze Adresse** `/q/[code]` + Migration `QrLink` (additiv). E2E gegen den Build mit Fake-Daten
  (Laab Gai, Thai-Abend, `@mobile.test`): öffentlich ohne Login ⇒ Seite; privat ohne Login ⇒ Login ⇒ Seite;
  Freigabe ⇒ Freigabe-Seite; zurückgezogen ⇒ „gilt nicht mehr“; neu freigegeben ⇒ alter Code bleibt ungültig;
  Entwurf ⇒ 404; unbekannt ⇒ 404 gleich aussehend; Antwort ohne `Set-Cookie`; Ziel immer `moscookbook.com`;
  Umbenennen (neuer Slug) ⇒ Code geht weiter.
- [ ] **D6 API** zum Erzeugen/Wiederverwenden: Herkunft-Prüfung wie alle Schreibrouten (`accessRules.ts`), Rechte
  (Freigabe-Art nur Admin, `onlyMe` nur Admin, Entwurf nie), Rate-Limit wie vergleichbare Routen; je Regel ein Test.
- [ ] **D7 Dialog** auf Rezept, Sammlung, Zutat mit allen Optionen aus „Funktionen 1“; Herunterladen SVG + PNG
  liefert Dateien, die D2 zurückliest; Druckseite hat die gewählte Größe in mm (± 0,5 mm, gemessen im
  Druck-Rendering).
- [ ] **D8 Ausdruck mit/ohne QR**: E2E mit `emulateMedia('print')`: Schalter an ⇒ Code im `PrintSheet` und
  zurücklesbar; aus ⇒ kein Code; Wahl übersteht Neuladen; auf `/r/…` enthält er die Freigabe-Art. Rezept bleibt
  eine A4-Seite (bestehender Test grün).
- [ ] **D9 Zutaten-Liste** nach `IngredientItem`: eingeloggt alle, Gast nur öffentliche; leer für Gast ⇒ 404 statt
  leerer Seite (verrät nichts). E2E.
- [ ] **D10 Texte** DE + EN (`check:messages`), Dark Mode (Code auf heller Karte), axe ohne Verstöße, mobil kein
  seitliches Scrollen (Dialog und Druckseite), reduzierte Bewegung.
- [ ] **D11 Logs** nur über `src/lib/log.ts`: Labels und Zahlen, nie Code, Name oder Adresse (Test mit Gegenprobe).
- [ ] **D12** `npm run check` grün; Screenshots (hell/dunkel, Handy/Desktop, Etikett/blank, Ausdruck) selbst
  angesehen; **UI-Prüfer** (nur Bilder + diese Spec) und **Code-Prüfer** (Code + diese Spec, Sicherheitsfrage:
  Kann man über `/q/` herausfinden, dass es ein privates Rezept gibt? Kommt man an mehr als gewählt?), je max.
  2 Runden, Befunde nach Schwere in PROGRESS.
- [ ] **D13 Moritz scannt** die Musterdatei (`docs/qr-muster.pdf` o. ä., Fake-Daten) mit iPhone-Kamera und einem
  Android-Gerät, falls zur Hand: alle lesbar. Voreinstellung bis dahin: offen, Restrisiko in PROGRESS.

## Grenzen

- L1–L5 aus `CLAUDE.md`: nur Fake-Daten, keine Produktions-DB, keine Vercel-Logs, Texte DE+EN, Logs nur `log.ts`.
- Migration nur **additiv** (neue Tabelle). Bestehende Freigabe-Logik (`shareToken`, `/r/`, `/c/`) wird nicht
  geändert, nur gelesen.
- Adresse im Code immer aus `CANONICAL_SITE_URL`, nie `cookbook.momacher.com`.
- Keine Cloud-KI beteiligt. Keine fremden Dienste zum Erzeugen (kein QR-Webdienst) – alles in der App.
- `vendor/mos-design/` unverändert. `#ff4a0e` nie in Modulen/Ecken.
- Keine weiteren Abhängigkeiten außer den zwei genannten.
- Vertagt (nicht in dieser Schleife): Kunst-/Halftone-Code, Punkte, runde Ringe, NFC-Sticker, Etiketten-Bogen
  (mehrere auf A4), Druckansicht für Sammlungen, QR für Menüs und Einkaufslisten.

## Abbruch

- Fertig, wenn alle DoD-Punkte abgehakt sind (D13 darf mit Restrisiko offen bleiben).
- Sofort fragen bei Entscheidungen, die nur Moritz treffen kann; sonst Frage + Voreinstellung in PROGRESS.
- D2 erreicht ≥ 7/8 nicht mit dem Design aus „Eingabe“ ⇒ **anhalten und fragen** (nicht still die Farben ändern).
- Max. 12 Iterationen; je Prüfer max. 2 Runden; danach Rest als offene Punkte.

## Offene Fragen (vor dem Start)

| Frage | Voreinstellung, falls keine Antwort |
|---|---|
| Darf jeder im Haushalt QR-Codes erzeugen, oder nur du? | Jeder Eingeloggte (Art Normal); Freigabe-Art nur du/Admins – wie heute beim Freigabe-Link. |
| Soll der QR-Code auf dem Ausdruck standardmäßig an oder aus sein? | Aus; die Wahl wird gemerkt. |
| Ein Zutaten-Code führt zu „Alle Rezepte mit Limette“ – Gäste sehen da nur öffentliche Rezepte. Passt? | Ja. |
| Etiketten-Bogen (z. B. 12 Aufkleber auf A4) gleich mit? | Nein, erst einzeln; Bogen in einer späteren Schleife. |
| Menüs haben schon eine Druckansicht – QR dort auch gleich mit? | Nein, später (du hattest Rezepte, Sammlungen, Zutaten genannt). |
| Sammlungen drucken gibt es noch nicht – brauchst du das, oder reicht der QR-Export? | QR-Export reicht. |
| Welche Größen zum Drucken? | 3 / 5 / 8 cm. |
| Eigener Text unter dem Code: wie lang höchstens? | 40 Zeichen. |

## Ablauf je Iteration
1. LOOP + PROGRESS lesen.
2. Nächsten offenen DoD-Punkt wählen (Reihenfolge-Vorschlag: D1 → D2/D3 → D4 → D5/D6 → D7 → D8 → D9 → D10/D11 →
   D12 → D13).
3. Test zuerst, einmal rot sehen, dann bauen.
4. Gegen das Kriterium prüfen; abhaken mit Beleg oder Grund notieren.
5. `npm run check` hart verkettet, dann committen und pushen; CI-Status abfragen.
