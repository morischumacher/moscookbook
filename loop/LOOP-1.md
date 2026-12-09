# Loop 1 – Cookbook in die Homebase aufnehmen (Homebase: PLAN §7 Schleife 3)

Diese Datei steuert die Schleife. Jede Iteration beginnt damit, diese Datei und `loop/PROGRESS-1.md` zu lesen –
nicht das Chat-Gedächtnis. Die Schleife arbeitet in **zwei Repos**: `moscookbook` (diese Spec) und `mos-homebase`
(dort `loop/LOOP-3.md` als Verweis hierher). Inventar und Lücken: `docs/homebase/inventar-luecken.md`.

**Status:** Spec im Tandem. ZIEL von Moritz (2026-12-07, vom Agenten zu einem Satz verdichtet, Moritz bestätigt
noch den Wortlaut – Voreinstellung: gilt). PRÜFSIGNAL: „passt sonst alles“ + Frontend-Block D (Moritz) + Antworten
zu Fragen 1–4 eingearbeitet.

## Schleifenart
software – `references/arten/software.md` gelesen: ja (+ UI: zwei Prüfer).

## Ziel

„Cookbook erreicht in Backend und Frontend die Qualität von Finances – im Frontend besonders Usability, Interaktion
und Optik –, nutzt die Ladeanimation L2 überall einheitlich, ist nach Prüfung und Verbesserung des bestehenden Codes
und Interaktionsdesigns auf Mo’s Standard (M1–M16) und läuft unter moscookbook.com, wohin `cookbook.momacher.com`
weiterleitet, während momacher.com mit Impressum und Datenschutz online ist.“

*Moritz' Worte (Quelle):* Standard von Finances im Backend und Frontend; besonders Usability, Interaction, Visuals
gleichgestellt mit Finances; Ladeanimation umgesetzt und überall kohärent; Checks, die den bisherigen Code und das
Interaction Design prüfen und verbessern. Adresse: moscookbook.com bleibt die echte, die andere leitet dorthin.

## Eingabe
- `mos-homebase/docs/PLAN.md` §0–§9, v. a. §1 (Domain, E8), §3 (L-1…L-7, Cookbook-Umzug), §4 (Startseite,
  Impressum), §5 (Design), §7 Zeile 3, §9 E8/E14.
- `mos-homebase/standard/README.md` (M1–M15) + `standard/vorlagen/`; `mos-homebase/skills/neue-app-aufnehmen/SKILL.md`.
- `docs/homebase/inventar-luecken.md` (dieses Repo) – Lücken 1–17.
- Homebase Loop 2, Restrisiken (`mos-homebase/loop/PROGRESS-2.md`): kein frischer UI-/Code-Prüfer über die
  Startseite, Header auf Vercel ungeprüft, Impressum nur Platzhalter.
- **Referenz Finances** (E15, M16): `morischumacher/my_finances` **nur lesen** (Code, UI-Regeln, Tests; mit
  Fake-Daten starten) – nie Schreibrecht in dieser Sitzung (R8), nie echte Daten.
- Umgebung: Cloud-Container, kein Docker-Daemon (Postgres nur in CI), Chromium + Playwright 1.63 vorinstalliert,
  `gh api` nur REST. Schreibrecht: `moscookbook`, `mos-homebase`, Branch `claude/trusting-fermat-hzoorz`. Kein
  Zugriff auf `my_finances` in dieser Sitzung (R8). Termin: online **spätestens Januar 2027** (E14),
  moscookbook.com läuft **2027-02-21** ab (E8).

## Definition of Done (Prüfsignal)

Von Moritz bestätigt (2026-12-07), Block D auf seinen Wunsch ergänzt. Abgeleitet aus der Lückenliste (PLAN
§7-Regel: alle ✗/~/? der Cookbook-Spalte).

**A – Cookbook-Repo auf Standard** (in Risiko-Reihenfolge)
- [x] A1 M6: 24 `console.*` geprüft; Ergebnis (Logger mit Feld-Allowlist + Unit-Test + Lint-Regel, oder Befund „ok“ mit Beleg) in PROGRESS.
- [x] A2 M4: gitleaks gepinnt (Version + SHA-256) in `.tools/`, Pre-Commit-Hook, `check:secrets` rot bei Fake-Schlüssel.
- [x] A3 M5: Leck-Scan über Repo **und** Build-Ausgabe (Lücke 2), rot je eingebautem Leck, auch in abgeleiteter Form.
- [x] A4 M2: `npm run check` hart verkettet in der Standard-Reihenfolge; jede Stufe einmal rot gesehen.
- [x] A5 M3/M13: CI ruft `npm run check` (+ die Postgres-Schritte), `permissions: contents: read`, `npm audit`; grün auf dem letzten Commit. Branch-Schutz: Checkliste für Moritz.
- [x] A6 M10 L-3: Cookie `__Host-…`; Test prüft Attribute (Secure, Path=/, kein Domain, HttpOnly, Lax).
- [x] A7 M10 L-5: Origin exakt gegen den konfigurierten Host; fehlende Origin bei Schreibzugriff abgelehnt; Test je Fall (fremde Subdomain, keine Origin, gleiche Origin).
- [x] A8 M10 L-7: Sperre nach Fehlversuchen, Mail bei neuem Passkey, Passwort je Konto abschaltbar, Wiederherstellung per Neu-Einladung – je ein Test.
- [x] A9 M7: E2E gegen den Build mit axe, 0 Verstöße, 390×844 + 1280×800, hell + dunkel, Überlauf mit Ersatzschrift – auf den öffentlichen Seiten und den wichtigsten privaten. Seiten: Start, Rezept, Login, Sammlung, Menü, Konto, Einkaufsliste (Voreinstellung bestätigt).
- [x] A10 M8: `vendor/mos-design/` aus der Homebase kopiert, Lock + Prüfung (`check:mos-design`, alter `check:design` umbenannt). Lader: siehe D5.
- [x] A11 M1/M11/M12: `CLAUDE.md` mit Daten-Leitplanken, `AGENTS.md` verweist darauf; Loop-Dateien.
- [x] A12 Name „Cookbook“ statt „mo'scookbook“ in Titel, Manifest, `RP_NAME`; Marke „momacher“ nicht übersetzt (E13).

**B – Adressen und Login** (E8: moscookbook.com bleibt kanonisch)
- [x] B1 Kanonisch `https://moscookbook.com` fest in der Konfiguration; RP-ID bleibt `moscookbook.com` (L-1, L-2) –
      Test: ein Request mit Host `cookbook.momacher.com` oder einem fremden Host ändert die RP-ID nicht; bestehende
      Passkeys gelten weiter, **kein Hinweis, keine Mail** (Frage 4 entfällt).
- [x] B2 `cookbook.momacher.com` leitet per 308 auf denselben Pfad + Query unter moscookbook.com; dort gibt es nie ein
      Login, Cookie oder eine Antwort außer der Weiterleitung – Test.
- [x] B3 M15-Ausnahme mit Begründung in `CLAUDE.md` (E8); moscookbook.com: Auto-Verlängerung + Registrar-Sperre an
      (Checkliste Moritz, RDAP-Beleg des neuen Ablaufdatums).
- [x] B4 Fuß verlinkt `https://momacher.com/imprint` und `/privacy`; die alten Cookbook-Seiten leiten dorthin weiter,
      sobald die Startseite gefüllt ist (Frage 2).
- [x] B5 Moritz' Passkey-Checkliste (R5/E12): Vercel-, Neon-, united-domains-, IONOS-, GitHub-Konto auf Passkey, zweiter Faktor in
      Apple Passwörter, nie 1Password – abgehakt von Moritz.

**C – Online (momacher.com + Cookbook)**
- [x] C1 Von außen geprüft (Vorschlag bestätigt), je als Test (curl/Playwright gegen die echten Adressen):
  `https://momacher.com/` und `/de` = Startseite 200; `/imprint`, `/privacy` gefüllt (keine Platzhalter); kanonische
  Cookbook `https://moscookbook.com` 200; `cookbook.momacher.com` 308 dorthin; `http://` ⇒ `https://`; Kachel Cookbook verlinkt (`live: true`).
- [x] C2 Header auf Vercel gemessen: Startseite CSP ohne `unsafe-*`, HSTS, keine Cookies, keine fremden Requests; Cookbook HSTS.
- [x] C3 R9: tägliche Prüfung (Homebase-CI), dass `finances.momacher.com` / `*.finances.momacher.com` keine A/AAAA/CNAME/HTTPS/SVCB haben; einmal rot gesehen (mit Testname). DNS bleibt beim Registrar (united-domains), kein Wildcard (R5).
- [x] C4 Frischer **UI-Prüfer** (nur Screenshots + Design-Vorgaben) und **Code-Prüfer** über die Startseite; 0 Blocker offen.
- [x] C5 `apps.json`: Cookbook `live: true` erst, nachdem C1 grün ist; Homebase `npm run check` + CI grün.
- [ ] C6 DNS-/Vercel-/Registrar-Schritte als nummerierte Liste für Moritz' Gerät, von ihm ausgeführt; moscookbook.com verlängert (E8) – Ablaufdatum per RDAP belegt.

**D – Frontend und Bestand auf Finances-Niveau** (Moritz, E15, M16)
- [x] D1 **Referenz-Checkliste:** ein frischer Subagent liest nur `my_finances` (nicht das Cookbook) und schreibt
      `mos-homebase/standard/frontend.md`: prüfbare Regeln zu Usability, Interaktion, Rückmeldung, Optik, mit den
      Tests, die Finances dafür hat (Grundlage K1–K9). Regeln **aussehensneutral** (Frage 5): Qualität, nicht
      Finances' Look – „eine Typo-Skala, konsequent“ ja, „iOS-Blau“ nein; Prüfer-Frage: gilt die Regel für jede App? Commit **vor** der ersten Messung. **Moritz bestätigt** die
      Liste – danach ändert sie nur er.
- [x] D2 **Erste Messung (ehrliche Zahl):** frischer UI-Prüfer bekommt Screenshots aller Hauptabläufe (390×844 +
      1280×800, hell + dunkel, Fake-Daten) und die Checkliste, kein Code ⇒ Befundliste mit Schwere in PROGRESS.
- [x] D3 **Bestand prüfen:** frischer Code-Prüfer über den **bestehenden** Code (nicht nur den Diff) – Backend
      (API, Datenzugriff, Fehlerwege) und Frontend (Zustände, Rückmeldung); kritische und hohe Befunde behoben, je
      ein Regressionstest, der ohne Fix rot ist.
- [x] D4 **Abläufe:** E2E gegen den Build je Hauptablauf – Anmelden, Rezept finden, Rezept anlegen/importieren,
      Kochmodus, Einkaufsliste, Menü, Teilen – inkl. Rückmeldung K5 (Lädt-Zustand, kein Doppelauslösen), K6
      (Erfolg leise, Fehler am Ort), K7 (Rückgängig/Bestätigung), K8 (leere Zustände).
- [x] D5 **Lader L2 überall:** eine Lader-Komponente mit der Auster (300 ms Verzögerung, 600 ms Mindestzeit,
      `role="status"` mit Text, still bei reduzierter Bewegung); Prüfung im `check`: kein anderer Spinner/Lader,
      jedes `loading.tsx`/Suspense/Lädt-Knopf nutzt sie – Gegenprobe mit einem fremden Spinner; E2E für die Zeiten.
- [x] D6 **Nachmessung:** neuer UI-Prüfer je Runde (max. 3), Befundzahl sinkt, 0 Blocker; Optik-Befunde aus der
      Checkliste behoben (der Umbau auf die Homebase-Tokens bleibt Schleife 5, Frage 5).
- [x] D7 **Abnahme Moritz** am iPhone mit der Checkliste: „gleichauf mit Finances“ – nur er hakt ab.

## Grenzen
- **G1 – nur Moritz klickt** (Agent liefert Anleitung): neues Vercel-Projekt für die Startseite; Domains
  `momacher.com` und `cookbook.momacher.com` in Vercel; DNS-Einträge bei united-domains (keine Vercel-Nameserver, kein
  Wildcard, R5); CAA; `NEXT_PUBLIC_SITE_URL` in Vercel; Verlängerung moscookbook.com; Branch-Schutz `main`.
- Keine echten Daten ansehen, migrieren oder löschen; keine Migration, die Daten ändert, ohne Moritz. Tests nur mit
  Fake-Daten (`@example.test`).
- **Keine persönlichen Daten** ins Homebase-Impressum/-Datenschutz (Homebase CLAUDE.md) – Moritz trägt ein (Frage 2).
- `my_finances` nur lesen, nie Schreibrecht, nie echte Daten (R8); keine Finances-Namen/-Links unter momacher.com (R9, Leck-Scan).
- Neue Abhängigkeiten nur mit Begründung in PROGRESS.
- Rangfolge: PLAN §0 + S1-Schutzregeln → Cookbook-Leitplanken (CLAUDE.md, dürfen nur verschärfen) → M1–M15.

## Abbruch
- Fertig, wenn alle DoD-Punkte abgehakt sind.
- Sofort fragen bei Kauf/DNS/Hosting (G1), Daten, Geschmack (Lader, Login-Hinweis-Text).
- Max. 3 Prüfer-Runden je Prüfer-Art; max. 20 Iterationen; danach Rest als offene Punkte.
- Termin-Bremse: Ist A+B bis **2027-01-15** nicht fertig, gehen C1–C3 und C6 trotzdem vor (Startseite + Weiterleitung
  online, Impressum gefüllt), Rest (v. a. Block D) läuft danach weiter.

## Offene Fragen
| # | Frage | Antwort / Voreinstellung |
|---|---|---|
| 1 | Echte Adresse fürs Cookbook? | **Moritz:** moscookbook.com, `cookbook.momacher.com` leitet weiter |
| 2 | Impressum auf momacher.com: selbst eintragen oder Cookbook-Text kopieren? | **Moritz:** wie vorgeschlagen – er trägt selbst ein |
| 3 | Datenschutz mit Abschnitt je öffentlicher App? | **Moritz:** ja |
| 4 | Mail an Nutzer zum Passkey-Umzug? | **entfällt:** Passkeys bleiben gültig (B1) |
| 5 | „Optik gleichauf mit Finances“ – gleich aussehen oder gleiche Qualität? | **Moritz:** gleiche Qualität, nicht gleiches Aussehen – gleicher Maßstab für Optik und Usability, Mängel genauso beheben. Umstellung auf die gemeinsamen Farben bleibt eigene Schleife (PLAN §7 Nr. 5) |
| 6 | Zielsatz so richtig verdichtet? | gilt, bis Moritz ändert |

## Auslegungen (Agent, begründet)
- A1 **Format-Stufe:** Prettier über das ganze Repo würde ~alle Dateien umformen (Diff-Rauschen). Vorschlag: Prettier
  nur mit `--check` auf Dateien dieser Schleife (Liste in `.prettierignore` invertiert) – oder M2-Format „gilt nicht“
  mit Begründung in CLAUDE.md (ESLint deckt Stil). Entscheidung in It. 1, notiert in PROGRESS.
- A2 Die Homebase-Arbeit (C2–C5) wird im Homebase-Repo committet, Verweis in dessen `loop/LOOP-3.md`.
- A3 Design-Übernahme der UI (Tokens statt eigener Farben) ist **vertagt** (PLAN §7 Schleife 5, Frage 5); hier Kopie + Lock + Lader + Optik-Befunde.
- A4 Kachel auf momacher.com verlinkt `cookbook.momacher.com` (Schema: `subdomain`) – ein Sprung über die 308. Kein
  neues Schemafeld, solange Moritz nichts anderes will.
- A5 Reihenfolge: A1–A5 (Risiko) → B → C (Termin Januar) → D; D1+D2 (Checkliste, erste Messung) früh, damit die
  ehrliche Zahl vor allen UI-Änderungen steht.

## Ablauf je Iteration
1. LOOP + PROGRESS lesen.
2. Nächsten offenen DoD-Punkt wählen (Reihenfolge A → B → C, Termin-Bremse beachten).
3. Test zuerst, dann bauen.
4. Gegenprobe (vorher committen oder `git stash`), abhaken mit Beleg oder Grund notieren.
5. `npm run check && git commit` (nie `;`, nie Pipe), pushen, CI-Status abfragen.
