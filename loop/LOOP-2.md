# Loop 2 – Cookbook nutzt das Design momacher

Jede Iteration beginnt mit dieser Datei und `loop/PROGRESS-2.md`, nicht mit dem Chat. Methode: Skill
`loop-engineering` (Art **software, UI** – `references/arten/software.md`: zwei Prüfer, Bilder selbst ansehen).
Anwendung des Designs: Skill `momacher-design` (Homebase `skills/momacher-design/SKILL.md`, v1.2), Abschnitt 8.

**Status:** Spec im Tandem. ZIEL ist ein Vorschlag (Moritz bestätigt oder ändert – Voreinstellung: gilt).

## Schleifenart
software / UI – `references/arten/software.md` gelesen: ja.

## Ziel (Vorschlag, Voreinstellung: gilt)

„Cookbook nutzt das Design momacher (Skill momacher-design) auf allen Seiten, `check-look` grün, axe 0 und kein
Überlauf hell/dunkel bei 390 und 1280 px, 0 Blocker im frischen UI-Prüfer (max. 3 Runden, nach Schwere gezählt),
Abnahme Moritz am iPhone.“

**Auslegung „nutzt das Design“:** Farben, Schrift, Stufen, Ecken, Linien und Zeichen kommen aus
`vendor/mos-design/momacher.css` bzw. `momacher-marks.js` (Homebase-Kopie, Lock); Seiten zeigen Haarlinien statt
Karten/Schatten; Kopf = Zeichen „Auster mit Dampf“ (weiße Kachel, `sensitive: false`) + Name, Wortmarke klein im Fuß;
`data-m-tone="luftig"`. „Alle Seiten“ = alle Routen unter `src/app/[locale]`; Admin-Seiten nur so weit, wie
`check-look` oder der UI-Prüfer anschlägt (Auftrag).

## Eingabe
- Homebase (nur lesen, `/home/user/mos-homebase`, Stand `7377be2`): `vendor/momacher.css`, `vendor/momacher-marks.js`,
  `vendor/mos-design.lock`, `design/marke/README.md`, `design/system.html`, `src/site.css` (Schriften),
  `static/fonts/` (woff2 + OFL-Lizenzen), `tools/check-look.ts`, `standard/frontend.md` (M16), `apps.json`
  (Cookbook: `sensitive: false`, `tone: luftig`, Zeichen `cookbook`).
- Cookbook: Next 16 + Tailwind 3 (189 `.tsx`), Farben schon nach Rolle benannt (`tailwind.config.ts` → Variablen in
  `src/app/globals.css`), alte Design-Kopie `vendor/mos-design/` (`tokens.css`, `marks.js`), gemeinsame Formen in
  `src/lib/ui.ts`, Ladeanimation L2 (`OysterGrow`, `check:loader`, `e2e-loader`).
- Umgebung: Cloud-Container, Postgres 16 lokal (`cookbook_e2e`), Chromium + Playwright 1.63, `gh` nur REST.
- Fake-Daten nur aus `scripts/mobile-seed.ts` (Laab Gai, Thai-Abend, Sommerabend).

## Definition of Done (Prüfsignal)

**A – Grundlage (Stufe 1, wirkt überall)**
- [ ] A1 `vendor/mos-design/` = Homebase-Kopie `momacher.css`, `momacher-marks.js`, `mos-design.lock`;
      `check:mos-design` prüft sie (Quelle `mos-homebase@7377be2`), rot bei einer geänderten Datei.
- [ ] A2 Schriften Instrument Sans + IBM Plex Mono selbst gehostet (`public/fonts`, Lizenzen daneben), `@font-face`
      wie Homebase; keine Anfrage an Google Fonts (E2E/Leck-Scan im Build sieht keine `fonts.g…`-Adresse).
- [ ] A3 Rollen-Farben (`tailwind.config.ts`/`globals.css`) liegen auf `--m-…`; Schriftgrößen, Ecken, Schatten,
      Schrift und Laufweite der Tailwind-Skala auf die Stufen des Systems; keine Schatten, keine Karten als Standard.
- [ ] A4 `momacher.css` global geladen, `data-m-tone="luftig"` am Seitenrahmen, Seite `m-page`.
- [ ] A5 Zeichen „Auster mit Dampf“ aus `momacher-marks.js` (weiße Kachel) im Kopf; Favicon/App-Icon daraus;
      Wortmarke klein im Fuß. Zeichen bei 192/32/16 px gerendert und angesehen.
- [ ] A6 Kontrastprüfung (`check:contrast`) mit den neuen Paaren hell/dunkel, einmal rot gesehen.

**B – Prüfungen**
- [ ] B1 `tools/check-look.ts` unverändert übernommen und in `npm run check` über `src` (CSS); dazu eine Prüfung für
      Tailwind-Klassen in `.tsx` (Schatten, Verlauf, `text-center`, freie Werte `[…]` mit Farbe/Länge, Emojis) –
      beide je einmal rot gesehen. Ausnahme nur mit `look-ok: Grund`.
- [ ] B2 Bestehende E2E grün (Cookie, Herkunft, Handy, Login-Rückfall, axe + Überlauf, Lader L2, Hauptabläufe).

**C – Bausteine (Stufe 2)**
- [ ] C1 Kopf/Fuß (`.m-head`, `.m-nav`, Wortmarke).
- [ ] C2 Start/Liste/Suche (`.m-list`/`.m-item` bzw. Raster ohne Karten-Look).
- [ ] C3 Rezeptseite + Kochmodus.
- [ ] C4 Einkaufsliste, Sammlung, Menü.
- [ ] C5 Login/Registrieren/Konto (`.m-field`, `.m-btn`, `.m-alert`).
- [ ] C6 Zustände leer/lädt/Fehler aus `.m-empty`/`.m-loading`/`.m-alert` (Lader L2 bleibt).

**D – Ansehen und Abnahme**
- [ ] D1 Bildmatrix `E2E_SHOTS=1` (390/1280, hell/dunkel) selbst angesehen; Moritz die wichtigsten Seiten als Bilder
      gezeigt, **bevor** Stufe 2 breit ausgerollt wird.
- [ ] D2 Frischer UI-Prüfer nur auf Bildern (Verbotsliste + M16), max. 3 Runden, Befunde nach Schwere; 0 Blocker.
- [ ] D3 axe 0 und kein Überlauf hell/dunkel bei 390 und 1280 px (bestehende E2E, Ersatzschrift).
- [ ] D4 Abnahme Moritz am iPhone (Anleitung in PROGRESS).

## Grenzen
- L1–L5 aus `CLAUDE.md`; keine Migrationen; nur Fake-Daten; keine Klicks bei Anbietern.
- `vendor/mos-design/` nie bearbeiten; Homebase nur lesen. Fehlt ein Baustein: als Vorschlag für die Homebase in
  PROGRESS notieren, nicht im Cookbook nachbauen.
- Prettier nur auf Dateien aus `.prettier-files`; nie `prettier --write .`.
- Logik, Routen, Texte bleiben – nur Oberfläche. Neue Texte DE + EN.
- Keine neue Abhängigkeit (Schriften sind Dateien, kein Paket).

## Abbruch
- DoD erfüllt, oder 3 UI-Prüfer-Runden ohne 0 Blocker ⇒ Restrisiko notieren, Moritz fragen.
- Wochenkontingent ≥ 0,85 (`rate_limit_event`, vor jeder Iteration und vor teuren Schritten): grün committen,
  „Angehalten: Wochenkontingent 85 %“ in PROGRESS, Moritz Bescheid.
- Geschmacksfragen (Ecken an Fotos, Lader-Form …) gehen an Moritz; bis zur Antwort gilt die Voreinstellung.
