# Fortschritt Loop 2 – Design momacher

## Fragen an Moritz – beantwortet 2026-12-21: „passt alles voreinstellungsmäßig“, ZIEL gilt; dazu: Lader und
## Bewertung zeigen nur die Auster des Logos **ohne Dampf** (umgesetzt It. 3). Stufe 2 freigegeben.
1. **Ziel** wie in LOOP-2 vorgeschlagen? – Voreinstellung: gilt.
2. **Ecken:** Knöpfe, Felder und Chips werden eckig (4 px) statt rund. Rund bleiben nur Profilbild und der
   Herz-Knopf auf Fotos. – Voreinstellung: so.
3. **Rezeptfotos** in Liste und Rezept: ohne runde Ecken (eckig wie das System). – Voreinstellung: eckig.
4. **Serifenschrift** (kursive Beschreibungen) fällt weg, das System kennt nur Instrument Sans + Plex Mono. –
   Voreinstellung: fällt weg.
5. **Ladeanimation L2:** Sie zeichnet jetzt das neue Zeichen (Auster mit Dampf zeichnet sich in einem Strich, das
   orange Quadrat bleibt stehen) – gleiche Zeiten wie bisher. – Voreinstellung: so (das alte Zeichen gibt es in der
   Homebase nicht mehr).
6. **Menükarte** („Sommerabend“) bleibt ein gestaltetes Papier mit ihren drei Stilen (eigene Farben, Schatten,
   mittig) und ist von der Look-Prüfung ausgenommen. – Voreinstellung: so.
7. **Bewertung** mit Austern: gefüllt in Tinte statt Orange (Orange ist nur Marke/„jetzt“). – Voreinstellung: so.
8. **Ernährung und Schärfe** stehen als Wörter („Vegan · Scharf“) statt Emojis (🌱 🌶️) – Verbotsliste. – Voreinstellung: so.

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| A1 | erledigt | It. 1: Kopie `7377be2`, `check:mos-design` (Quelle angepasst) |
| A2 | erledigt | It. 1: `public/fonts` + OFL-Lizenzen, `@font-face` in `globals.css`, `next/font/google` entfernt |
| A3 | erledigt | It. 1: Rollen → `--m-…`, Tailwind-Skala ersetzt (Größen/Ecken/Schatten/Schrift/Laufweite/Gewicht), Test `tailwindScale` |
| A4 | erledigt | It. 1: `momacher.css` im Layout, `body.m-page` + `data-m-tone="luftig"` |
| A5 | erledigt | It. 2: Kopf, Fuß, Icons (`scripts/make-icons.mjs`, `check:icons` mit oranger Quadrat-Probe, rot gesehen), Mail-Logo; 192/32/16 angesehen |
| A6 | erledigt | It. 1: `check:contrast` löst über `momacher.css` auf, neue Paare; rot gesehen (ink-3 auf band 4,49) |
| B1 | erledigt | It. 1: `tools/check-look.ts` unverändert + `scripts/check-look.mjs` (Klassen, Selbstprobe); rot gesehen |
| B2 | erledigt | It. 1: `npm run check` grün inkl. aller E2E |
| C1 | erledigt | It. 1/5/6: Kopf = Zeichen + Name + Haarlinie (immer), aktiver Reiter orange (Desktop + Handymenü), Fuß mit Wortmarke, ein Rand |
| C2 | erledigt | It. 1/5/6: Liste ohne Karten (Kachel ohne Foto = Bildfläche + Titel darunter), Wörter statt Emojis, Suche/Filter ein Rand, Leer = `.m-empty` |
| C3 | erledigt | It. 3/5/10: `.m-heading`, Zeiten als Wertezeile, Schritte Mono, Bewertung Linien-Auster, Kochmodus-Kopf + Fortschritt (hell/dunkel) |
| C4 | erledigt | It. 4/5/7: Menüs + Sammlungen als `.m-list`, Teilen ohne Kasten, Einkaufsliste: Neue-Liste-Feld, Rückgängig bündig |
| C5 | erledigt | It. 3/6/11: Feldbeschriftungen wie `.m-field`, Knöpfe nach System, Konto-Abschnitte `.m-heading`, Hinweise mit Haarlinie statt Kasten |
| C6 | erledigt | It. 2/11: leer `.m-empty`, lädt = Lader L2 (Auster), Fehler wie `.m-alert` (26 Kästen umgestellt, Regel `kasten` in check-look) |
| D1 | erledigt | Bilder `loop/bilder-2/`, Moritz: „passt“ (2026-12-21) |
| D2 | erledigt | R1 2/12/6 → R2 0/5/7 (Blocker/Mittel/Klein) |
| D3 | erledigt | E2E axe 0 + Überlauf (Ersatzschrift) 390/1280 hell/dunkel grün |
| D4 | offen | Abnahme Moritz am iPhone – Anleitung unten |

## Wochenkontingent
| Zeitpunkt | seven_day |
|---|---|
| Start 2026-12-21 | 0.24 |
| vor It. 1 E2E | 0.27 |

## Iterationen

### It. 0 – Spec
- Homebase `7377be2` nur lesend geholt; Skill momacher-design v1.2, `momacher.css`, Marks, Lock, check-look gelesen.
- Befund: `check-look.ts` prüft `.css/.svelte/.html` – das Cookbook schreibt fast alles als Tailwind-Klassen in
  `.tsx` (≈ 280× `rounded-`, 17× `shadow`, 36× `text-center`, 775 Schriftgrößen-Klassen). Plan: die Tailwind-Skala
  selbst auf die Stufen legen (wirkt überall), check-look unverändert für CSS, eine kleine Zusatzprüfung für Klassen.

### It. 1 – Stufe 1 Grundlage
- Kontingent vorher 0.27.
- Vendor-Kopie getauscht (`tokens.css`/`marks.js` raus), Schriften selbst gehostet, Rollen-Farben auf `--m-…`
  (`globals.css`), Tailwind-Skala **ersetzt** statt erweitert: jede Klasse landet auf einer Stufe des Systems
  (`text-xs` = small, `sm` = callout dicht, `base` = callout luftig, `lg` = body luftig, `xl` = head, `2xl` = metric,
  `3xl/4xl` = title, `5xl` = hero; alle Ecken `--m-r-control`, Kreis nur `rounded-round`; kein Schatten; Serif → Text).
- Knöpfe nach System: primär orange mit schwarzer Schrift, sekundär Rahmen Tinte, Gefahr rot umrandet, eckig.
- Druck-CSS nach `src/app/print.css` (Papier, ausgenommen).
- Emojis raus (Ernährung/Schärfe als Wörter, Schlüssel-/Kamera-Symbole), Avatar ohne bunte Farbe, Zähler-Abzeichen
  in Tinte, Bewertung in Tinte, 37× `text-center` → linksbündig (5 Zahlen in fester Box mit `look-ok`).
- Lader L2 zeichnet das neue Zeichen (`MarkGrow`/`MarkStill`), Zeiten 300/600 ms jetzt im Test fest (M16 E1).
- Kopf: Zeichen + „Cookbook“ (`Logo` neu, ersetzt das Bild-Logo überall), Höhe aus Systemwerten.
- Gegenproben: check-look Klassen (Selbstprobe + echte Datei) rot, Tailwind-Test rot bei `0.8rem`, Kontrast rot bei
  `--m-band` als Fläche (deshalb Fläche = `--m-surface`).
- E2E-Funde unterwegs: Herz auf der Rezeptseite 6 px über den Rand (Rand 20 statt 16 px) → Abstand kleiner;
  Menükarten-Logo im Dunkeln hell auf Papier (axe) → `inherit`; Lader zeigte bei reduzierter Bewegung die bewegte
  Form (Reihenfolge Tailwind/Modul) → Anzeige nur noch aus dem Modul.
- `npm audit` hatte 4 neue mittlere Meldungen (css-what, semver, seit dem letzten Lauf veröffentlicht) →
  `npm audit fix` (nur Lockfile, keine neue Abhängigkeit).
- `npm run check` grün.

### It. 2 – eine Auster (Wunsch Moritz, 2026-12-21: „die gleiche Auster wie im Logo – bei Bewertungen, Ladesymbol, Nutzerinfo“)
- `Oyster` zeichnet jetzt den Pfad aus `momacher-marks.js` (ohne Kachel/Quadrat): Bewertung, Rezeptkarte, 404.
  `solid` = Schale gefüllt, Ringe ausgespart. Altes `lib/oysterMark` + Vorschau-Skript gelöscht.
- Test `oysterMark`: Glyphe = Zeichen (Teilpfade), keine handgezeichnete zweite Auster in `src` – beide Gegenproben rot.
- App-Icons (Tab, Home-Bildschirm, Manifest) und Mail-Logo aus dem Zeichen erzeugt; Manifest-Farben = Papier.
- Bilder für Moritz: `loop/bilder-2/`. Kleinkorrekturen vorher: Kochmodus-Kopf (Reiter eigene Zeile am Handy),
  Leitsatz Start kleiner, Leer-Zustände linksbündig (`.m-empty`), Kursiv/Serif raus.
- `npm run check` grün.

### It. 3 – Auster ohne Dampf, Stufe 2 Beginn
- Kontingent vorher 0.32.
- Lader (`MarkGrow`/`MarkStill`) und Bewertung (`Oyster`) zeigen nur Schale + Ringe des Logos, kein Dampf, kein
  Quadrat; Logo/Kopf/Icons unverändert. Tests: Lader ohne `STEAM`, Glyphe ohne Dampf – Gegenprobe rot.
- Kennungen systemweit wie `.m-label` (Mono, klein, ohne Fett; 87 Stellen), Abschnittsüberschriften der
  Rezeptseite wie `.m-heading` (statt unterstrichener Großbuchstaben), Zeiten als Wertezeile statt Kästchen,
  Schrittnummern in Mono ohne Kreis, Feldbeschriftungen wie `.m-field label` (klein, halbfett, nicht versal).
- `npm run check` grün.

### It. 4–5 – UI-Prüfer Runde 1 und Korrekturen
- Kontingent vor dem Prüfer 0.38. Prüfer (frisch, nur 31 Bilder + Regeln): **Blocker 2 / Mittel 12 / Klein 6**.
- Blocker 1 (Filterleiste): Rand der Rollleiste 16 statt 20 px → **ein Rand überall** (`px-5`/`-mx-5`), neue Regel in
  `check-look` (Container/Bleed mit 4er-Rand), Selbstprobe rot. Der Pfeil über dem Chip ist das bekannte Roll-Zeichen
  mit Ausblendung – bleibt.
- Blocker 2 (Bewertungszeile): Auster-Glyphe auf ihren eigenen Ausschnitt (größer), Text bricht als Ganzes unter die
  Austern; 44-px-Ziele blieben (E2E Ziele grün).
- Mittel: Positions-Abzeichen weg (Mono-Ziffer am Titel), aktiver Menüpunkt am Handy orange, Seitenkopf-Linie Haarlinie,
  17 Abschnittsköpfe (h2) als `.m-heading`, Sammlungen als `.m-list`, Blog-Doppellinie weg.
- Tailwind-Standardpalette aus der Konfiguration entfernt; `check-look` meldet Palettenklassen (5 Stellen gefunden).
- E2E-Fund: „Hähnchenoberschenkel“ 2 px über 390 px mit Ersatzschrift → Mengenspalte schmaler + Silbentrennung.
- Offen aus R1 (bewusst/klein): Foto-Platzhalter als Fläche (Fake-Daten ohne Fotos), Kennung im Kopf auf Konto/Login,
  Desktop-Bedienzeile Rezept, Einheiten-Umschalter-Rahmen, Admin-Sicherung, Klein 16–20.
- `npm run check` grün.

### It. 6 – Runde 2 und Korrekturen
- R2: 0 Blocker (Ziel „0 Blocker“ erreicht, D2). Behoben aus R2: Rand im Rezeptkopf und im Handymenü (20 px),
  Kopf-Haarlinie immer sichtbar (vorher erst beim Rollen), Konto „Geräte“/„Konto löschen“ als `.m-heading`, Kachel
  ohne Foto = leere Bildfläche mit Auster, Titel darunter wie bei Fotos (keine Karte mehr).
- Offen (klein, bewusst nicht mehr angefasst): Austern-Abstand lesend vs. bewertbar (44-px-Ziele), Rückgängig-Link
  eingerückt, Blog ohne Titellinie, Tinten-Linie über Listen (`.m-list` des Systems), Bild der Sammlungsliste 16 px
  tiefer, Platzhalter im Dialog „Neue Liste“ abgeschnitten.
- `npm run check` grün. Keine dritte Prüfer-Runde nötig (0 Blocker); Rest = Abnahme Moritz (D4).

### It. 7 – Kleinigkeiten (Moritz, 2026-12-21), Branch `claude/momacher-feinschliff`
- „Wieder entfernen“ eingerückt: Ursache `BusyLabel` (reserviert Platz für den Lader und zentriert) → `align="start"`
  für Text-Knöpfe in einer Zeile (4 Stellen). Dialog „Neue Liste“: Feld am Handy volle Breite, Platzhalter ganz.
  Blog-Titel mit Haarlinie wie die anderen Übersichten; Bild der Sammlungsliste oben bündig.
- `npm run check` grün.

### It. 8 – `main` hereingemergt (Konflikte in #108)
- `main` hatte 12 neue Commits (Loop 3 Weihnachtsgeschenke/QR). Konflikte: erzeugte Interaktionskarte (neu erzeugt),
  `loop/LOOP-3.md` doppelt ⇒ die Rezept-Verlinkung heißt jetzt **Loop 4** (`loop/LOOP-4.md`).
- Neuer Code von `main` an die Design-Regeln angepasst: `bg-white` am QR (Klasse gibt es nicht mehr ⇒ wäre im Dunkeln
  nicht weiß gewesen) → `bg-on-scrim`; zwei zentrierte Texte; Druckfenster mit `look-ok`.
- Test „keine zweite Auster“ fand den abgeschriebenen Pfad in `src/lib/qrSvg.ts` → liest jetzt `momacher-marks.js`.
- **Bestehende QR-Codes bleiben gültig** (Moritz): Kurzadresse, Weiterleitung, Datenbank unverändert; QR-Bild und
  Matrix in 12 Vergleichen byte-gleich mit `main`; `check:qr` (30 Varianten) und e2e-gifts (13) grün.
- `npm run check` grün.

### It. 9 – Name „moscookbook“ (Moritz, 2026-12-22) und letzte alte Logos
- `APP_NAME = 'moscookbook'` (klein, ein Wort, wie die Adresse) – ersetzt PLAN E13 („Cookbook“) für diese App: Kopf,
  Titel, Manifest, Passkey-Anzeige, Mails (Betreff + Text über `APP_NAME`), Texte DE/EN, Offline-Seite, QR-Etikett
  (Überschrift; die Codes selbst unverändert, gedruckte bleiben gültig).
- `check:name` verbietet jetzt „Cookbook“ als Name und die alten Schreibweisen; war rot (2 übersehene Stellen).
- Link-Vorschaubild (`og-default.png`) und Mail-Logo neu aus Zeichen + Name (`scripts/make-icons.mjs`); alte Bilder
  `public/logo.png`, `public/brand/profile-1024.png` gelöscht (nirgends verwendet).
- Drucke/PDFs (Rezept, Menükarte, Blog, geteilte Sammlung) nutzen `Logo` ⇒ neues Zeichen + Name; nur im Code geprüft.
- **Für die Homebase:** `apps.json` nennt die App noch „Cookbook“ (Moritz entscheidet dort).
- `npm run check` grün.

### It. 10 – Bewertung als Linien-Auster (Moritz, 2026-12-22: „kein Fehler, nur unglücklich“)
- Die volle Bewertung füllte die Schale – ohne Dampf sah das wie ein abgeschnittener Kreis aus. Jetzt überall die
  Linien-Auster des Logos: voll = Tinte, leer = Grau (Kachel, Rezeptseite, alle Größen). Variante `solid` entfernt.
- Warum niemand es sah: die Fake-Daten hatten keine Bewertung ⇒ keine Bildmatrix, kein Prüfer zeigte je eine volle
  Auster. Seed bekommt eine Fake-Bewertung (4, vom Fake-Admin); Test „Glyphe füllt nie“ (erste Fassung zu weich,
  Gegenprobe nachgeschärft, dann rot). Bild: `loop/bilder-2/bewertung-linie.png`.
- `npm run check` grün.

## Vorschläge für die Homebase
- check-look kennt keine Tailwind-/JSX-Klassen (Cookbook: `scripts/check-look.mjs`).
- `--m-ink-3` auf `--m-band` = 4,49:1 (knapp unter 4,5) – Kennungen auf Band-Fläche nicht lesbar genug.
- Kein Token für Lader-Zeiten (300/600 ms, M16 E1), für Abdunklung über Fotos (Scrim) und für Zustände
  „erledigt/entscheiden/neu“ (Cookbook: Tinte bzw. Orange-Text + Worte).

## Prüfer-Runden
| Runde | Blocker | Mittel | Klein | Frage |
|---|---|---|---|---|
| 1 | 2 | 12 | 6 | alles (Verbotsliste, M16) auf 31 Bildern |
| 2 | **0** | 5 | 7 | nur Blocker, Folgefehler, Widersprüche (31 Bilder, frischer Prüfer) |

## Restrisiko
- Echte Rezeptfotos nie gesehen (Fake-Daten ohne Bilder): Bewertungsabzeichen, Herz auf Fotos und Galerie nur im Code
  geprüft (Kontrast-Rechnung, axe), nicht auf echten Bildern.
- Admin-Seiten nur so weit umgestellt, wie die Prüfung anschlug (Auftrag).
- Mail-Logo nur als Bild angesehen, keine echte Mail verschickt.
- WebKit/echtes iPhone: Lader (SMIL) und Schriften nur in Chromium gesehen.

## Abnahme am iPhone (D4) – für Moritz
1. Den Vercel-Vorschau-Link des Branches `claude/momacher-design` öffnen (aus dem Pull Request, sobald du einen
   möchtest, oder in Vercel unter Deployments) – oder nach dem Mergen moscookbook.com.
2. Anschauen: Start, ein Rezept (Bewertung, Kochmodus), Einkaufsliste, Konto, abmelden und Login; einmal im
   Dunkelmodus (Kontrollzentrum).
3. Zum Home-Bildschirm hinzufügen: das neue Icon (weiße Kachel, Auster mit Dampf, oranges Quadrat).
4. Erfolg: alles liest sich, nichts läuft seitlich über, die Austern in Bewertung und Lader sind ohne Dampf.

### It. 11 – C-Punkte nachgeprüft und abgeschlossen (Moritz: „warum sind C1–C6 noch offen?“)
- Die Tabelle war seit It. 3 nicht nachgezogen. Beim Nachprüfen gegen den Code fehlte wirklich noch C6/C5:
  Fehler standen in rosa Kästen, Hinweise in umrandeten Karten. Jetzt `.m-alert`-Form (rote Linie oben, Text) bzw.
  Haarlinie; neue Regel `kasten` in `check-look` (Selbstprobe rot/grün), Ausnahmen: Dialoge, Code-Blöcke,
  Umschalter, schwebende Menüs, Editor-Vorschauen. Admin mit umgestellt, weil die Regel dort anschlug.
- Login-Fehler, Konto, Registrieren als Bild angesehen.

### It. 12 – Filterleisten brechen um (Moritz am iPhone, 2026-12-22)
- Der Pfeil-Knopf lag über dem halb abgeschnittenen nächsten Chip. Moritz wählte: Umbruch, keine Pfeile.
- `ScrollRail` mit `wrap` (Filter auf der Startseite, Admin-Filter) bricht jetzt auf jeder Breite um – kein seitliches
  Rollen, keine Pfeile, keine Ausblendung. Reiter (`wrap={false}`: Einkaufslisten, Admin-Navigation) rollen weiter.
- E2E „Filter umbrechen“ ersetzt „Leisten mit Pfeil“: keine Leiste rollt, kein Chip über dem Rand, kein Pfeil, und
  mindestens eine Leiste bricht wirklich um (sonst bewiese der Test nichts). Gegenprobe mit alter Leiste rot.

## Retro (Entwurf, 2026-12-22 – Moritz ergänzt)
- **Wo musste geraten werden?** (1) Wie das Design in Tailwind/TSX gilt – der Skill kennt nur CSS/Svelte ⇒ Skala im
  Tailwind-Config ersetzt + eigene Klassen-Prüfung. (2) „Gleiche Auster wie im Logo“: erst mit Dampf, dann ohne, dann
  ohne Füllung – drei Runden für eine Geschmacksfrage, die ein Bild **im echten Kontext** (bewertete Kachel) früh
  geklärt hätte. (3) Name: Loop 1 hatte „Cookbook“ entschieden, Moritz will „moscookbook“ – alte Entscheidung nicht
  noch einmal gezeigt.
- **Was fand das Prüfsignal?** Kontrast (ink-3 auf band 4,49), Überlauf mit Ersatzschrift (2×), axe im Dunkeln
  (Menükarten-Logo), Lader-Reihenfolge, Namensreste (2), handgezeichnete Auster im QR-Code, `bg-white` aus neuem Code.
  Die UI-Prüfer fanden Rand, Hierarchie, Karten-Look – nichts davon fand eine automatische Prüfung.
- **Was fand es nicht?** Die gefüllte Bewertungs-Auster: die Fake-Daten hatten keine Bewertung, also kein Bild davon.
  ⇒ Bildmatrix braucht jeden sichtbaren Zustand in den Fake-Daten (jetzt: Bewertung im Seed).
- **Runden:** UI-Prüfer R1 2/12/6 → R2 0/5/7 (Blocker/Mittel/Klein); Abbruch nach R2 mit 0 Blockern.
- **Prozess:** Gegenprobe per `git stash` auf unsauberem Stand ⇒ Konflikt, Arbeit fast verloren (Lektion schon im
  Skill – trotzdem passiert). Ein PR wurde gemergt, während noch gepusht wurde ⇒ Nachtrag-PR #110.

## Nächste Schleife (Vorschlag)
- Abnahme am iPhone (D4) + was dabei auffällt; dann `apps.json`-Name in der Homebase und die Vorschläge oben
  (check-look für TSX, Lader-Zeiten-Token, ink-3 auf band) als Homebase-Schleife.

## Lektionen für den Skill `loop-engineering` (Push aus dieser Sitzung verweigert – zum Übernehmen)
- `[software]` **Bildmatrix braucht jeden sichtbaren Zustand in den Fake-Daten** (Bewertung, Fotos, leere Listen):
  was der Seed nicht hat, sieht kein Prüfer (Cookbook Loop 2: gefüllte Bewertungs-Auster erst Moritz aufgefallen).
- `[alle]` **Alte Entscheidungen bei einer Design-/Marken-Schleife noch einmal zeigen** (Name, Zeichen): Loop 1 hatte
  „Cookbook“ entschieden, Moritz wollte „moscookbook“ – erst nach dem Merge bemerkt.
- `[software]` **Ein Design-System für CSS gilt in Tailwind nur, wenn die Skala ersetzt wird** (nicht erweitert) und
  eine Klassen-Prüfung Palette, freie Werte und Schatten sperrt; dann fängt die Prüfung auch neuen Code anderer
  Schleifen (`bg-white` im QR-Code nach dem Merge).
- `[software]` **Gegenprobe auf sauberem Stand** – wiederholt verletzt (Stash-Konflikt); vor der Gegenprobe committen.
- `[alle]` **Vor dem Push prüfen, ob der PR noch offen ist** – sonst landet ein Commit nach dem Merge und braucht einen
  Nachtrag-PR.
