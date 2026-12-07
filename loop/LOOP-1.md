# Loop 1 – Cookbook in die Homebase aufnehmen (Homebase: PLAN §7 Schleife 3)

Diese Datei steuert die Schleife. Jede Iteration beginnt damit, diese Datei und `loop/PROGRESS-1.md` zu lesen –
nicht das Chat-Gedächtnis. Die Schleife arbeitet in **zwei Repos**: `moscookbook` (diese Spec) und `mos-homebase`
(dort `loop/LOOP-3.md` als Verweis hierher). Inventar und Lücken: `docs/homebase/inventar-luecken.md`.

**Status: Spec im Tandem – ZIEL und PRÜFSIGNAL formuliert Moritz.** Unten steht je ein *Vorschlag* des Agenten
und jede Stelle, die nur Moritz füllen kann, als **⟨Moritz: …⟩**. Nicht still gefüllt. Ohne Antwort gilt der
Vorschlag als Voreinstellung (Skill neue-app-aufnehmen Schritt 7) – aber die Schleife startet erst nach Moritz' Blick.

## Schleifenart
software – `references/arten/software.md` gelesen: ja (+ UI: zwei Prüfer).

## Ziel

**⟨Moritz: dein Satz.⟩** Ein Satz, konkret: Was existiert danach, und woran sieht man es von außen?

*Vorschlag:* „Cookbook erfüllt Mo’s Standard und ist unter `cookbook.momacher.com` **und** `moscookbook.com`
erreichbar (einer kanonisch, der andere leitet per 308 weiter); `momacher.com` ist mit der Startseite online, und
Cookbook verlinkt deren gemeinsames Impressum und den Datenschutz.“

*Hilfe zum Formulieren:* Gute Ziele nennen etwas, das man im Browser nachsehen kann. „Ist online“ ist erst
prüfbar, wenn klar ist, *welche* Adresse *was* antwortet – das ist der erste Platzhalter im Prüfsignal.

## Eingabe
- `mos-homebase/docs/PLAN.md` §0–§9, v. a. §1 (Domain, E8), §3 (L-1…L-7, Cookbook-Umzug), §4 (Startseite,
  Impressum), §5 (Design), §7 Zeile 3, §9 E8/E14.
- `mos-homebase/standard/README.md` (M1–M15) + `standard/vorlagen/`; `mos-homebase/skills/neue-app-aufnehmen/SKILL.md`.
- `docs/homebase/inventar-luecken.md` (dieses Repo) – Lücken 1–17.
- Homebase Loop 2, Restrisiken (`mos-homebase/loop/PROGRESS-2.md`): kein frischer UI-/Code-Prüfer über die
  Startseite, Header auf Vercel ungeprüft, Impressum nur Platzhalter.
- Umgebung: Cloud-Container, kein Docker-Daemon (Postgres nur in CI), Chromium + Playwright 1.63 vorinstalliert,
  `gh api` nur REST. Schreibrecht: `moscookbook`, `mos-homebase`, Branch `claude/trusting-fermat-hzoorz`. Kein
  Zugriff auf `my_finances` in dieser Sitzung (R8). Termin: online **spätestens Januar 2027** (E14),
  moscookbook.com läuft **2027-02-21** ab (E8).

## Definition of Done (Prüfsignal)

**⟨Moritz: streichen, ergänzen, umformulieren – besonders die mit ⟨…⟩ markierten Punkte.⟩** Der Agent hat die
Liste mechanisch aus der Lückenliste abgeleitet (PLAN §7-Regel: alle ✗/~/? der Cookbook-Spalte). Was „online“
heißt (Block C), kann nur Moritz festlegen.

**A – Cookbook-Repo auf Standard** (in Risiko-Reihenfolge)
- [ ] A1 M6: 24 `console.*` geprüft; Ergebnis (Logger mit Feld-Allowlist + Unit-Test + Lint-Regel, oder Befund „ok“ mit Beleg) in PROGRESS.
- [ ] A2 M4: gitleaks gepinnt (Version + SHA-256) in `.tools/`, Pre-Commit-Hook, `check:secrets` rot bei Fake-Schlüssel.
- [ ] A3 M5: Leck-Scan über Repo **und** Build-Ausgabe (Lücke 2), rot je eingebautem Leck, auch in abgeleiteter Form.
- [ ] A4 M2: `npm run check` hart verkettet in der Standard-Reihenfolge; jede Stufe einmal rot gesehen.
- [ ] A5 M3/M13: CI ruft `npm run check` (+ die Postgres-Schritte), `permissions: contents: read`, `npm audit`; grün auf dem letzten Commit. Branch-Schutz: Checkliste für Moritz.
- [ ] A6 M10 L-3: Cookie `__Host-…`; Test prüft Attribute (Secure, Path=/, kein Domain, HttpOnly, Lax).
- [ ] A7 M10 L-5: Origin exakt gegen den konfigurierten Host; fehlende Origin bei Schreibzugriff abgelehnt; Test je Fall (fremde Subdomain, keine Origin, gleiche Origin).
- [ ] A8 M10 L-7: Sperre nach Fehlversuchen, Mail bei neuem Passkey, Passwort je Konto abschaltbar, Wiederherstellung per Neu-Einladung – je ein Test.
- [ ] A9 M7: E2E gegen den Build mit axe, 0 Verstöße, 390×844 + 1280×800, hell + dunkel, Überlauf mit Ersatzschrift – auf den öffentlichen Seiten und den wichtigsten privaten. **⟨Moritz: welche Seiten mindestens?⟩** Voreinstellung: Start, Rezept, Login, Sammlung, Menü, Konto.
- [ ] A10 M8: `vendor/mos-design/` aus der Homebase kopiert, Lock + Prüfung (`check:mos-design`, alter `check:design` umbenannt); Lader L2 „Wachsen“ mit der Auster (300/600 ms, `role="status"`, steht bei reduzierter Bewegung still) – E2E.
- [ ] A11 M1/M11/M12: `CLAUDE.md` mit Daten-Leitplanken, `AGENTS.md` verweist darauf; Loop-Dateien.
- [ ] A12 Name „Cookbook“ statt „mo'scookbook“ in Titel, Manifest, `RP_NAME`; Marke „momacher“ nicht übersetzt (E13).

**B – Umzug und Login**
- [ ] B1 Kanonische Adresse nach Moritz' Wahl (Frage 1) fest in der Konfiguration; RP-ID = deren voller Hostname (L-1, L-2); Test, dass ein Request-Host die RP-ID nicht ändert.
- [ ] B2 Die andere Adresse leitet per 308 auf denselben Pfad der kanonischen (inkl. Query); Test.
- [ ] B3 Passkey-Umzug: Hinweis im Login (EN/DE), Anmelden per Passwort, neuer Passkey – E2E mit virtuellem Authenticator.
- [ ] B4 Fuß verlinkt `https://momacher.com/imprint` und `/privacy`; die alten Cookbook-Seiten leiten dorthin weiter, sobald die Startseite gefüllt ist (Frage 2).
- [ ] B5 Moritz' Passkey-Checkliste (R5/E12): Vercel-, Neon-, Porkbun-, GitHub-Konto auf Passkey, zweiter Faktor in Apple Passwörter, nie 1Password – abgehakt von Moritz.

**C – Online (momacher.com + Cookbook)**
- [ ] C1 **⟨Moritz: was muss von außen antworten?⟩** Vorschlag, je als Test von außen (curl/Playwright gegen die echten Adressen):
  `https://momacher.com/` und `/de` = Startseite 200; `/imprint`, `/privacy` gefüllt (keine Platzhalter); kanonische
  Cookbook-Adresse 200; die andere 308; `http://` ⇒ `https://`; Kachel Cookbook verlinkt (`live: true`).
- [ ] C2 Header auf Vercel gemessen: Startseite CSP ohne `unsafe-*`, HSTS, keine Cookies, keine fremden Requests; Cookbook HSTS.
- [ ] C3 R9: tägliche Prüfung (Homebase-CI), dass `finances.momacher.com` / `*.finances.momacher.com` keine A/AAAA/CNAME/HTTPS/SVCB haben; einmal rot gesehen (mit Testname). DNS bleibt bei Porkbun, kein Wildcard (R5).
- [ ] C4 Frischer **UI-Prüfer** (nur Screenshots + Design-Vorgaben) und **Code-Prüfer** über Startseite und Cookbook-Änderungen; 0 Blocker offen.
- [ ] C5 `apps.json`: Cookbook `live: true` erst, nachdem C1 grün ist; Homebase `npm run check` + CI grün.
- [ ] C6 DNS-/Vercel-/Registrar-Schritte als nummerierte Liste für Moritz' Gerät, von ihm ausgeführt; moscookbook.com verlängert (E8) – Ablaufdatum per RDAP belegt.

## Grenzen
- **G1 – nur Moritz klickt** (Agent liefert Anleitung): neues Vercel-Projekt für die Startseite; Domains
  `momacher.com` und `cookbook.momacher.com` in Vercel; DNS-Einträge bei Porkbun (keine Vercel-Nameserver, kein
  Wildcard, R5); CAA; `NEXT_PUBLIC_SITE_URL` in Vercel; Verlängerung moscookbook.com; Branch-Schutz `main`.
- Keine echten Daten ansehen, migrieren oder löschen; keine Migration, die Daten ändert, ohne Moritz. Tests nur mit
  Fake-Daten (`@example.test`).
- **Keine persönlichen Daten** ins Homebase-Impressum/-Datenschutz (Homebase CLAUDE.md) – Moritz trägt ein (Frage 2).
- Kein Schreibrecht auf `my_finances`; keine Finances-Namen/-Links unter momacher.com (R9, Leck-Scan).
- Neue Abhängigkeiten nur mit Begründung in PROGRESS.
- Rangfolge: PLAN §0 + S1-Schutzregeln → Cookbook-Leitplanken (CLAUDE.md, dürfen nur verschärfen) → M1–M15.

## Abbruch
- Fertig, wenn alle DoD-Punkte abgehakt sind.
- Sofort fragen bei Kauf/DNS/Hosting (G1), Daten, Geschmack (Lader, Login-Hinweis-Text).
- Max. 3 Prüfer-Runden je Prüfer-Art; max. 12 Iterationen; danach Rest als offene Punkte.
- Termin-Bremse: Ist A+B bis **2027-01-15** nicht fertig, gehen C1–C3 und C6 trotzdem vor (Startseite + Weiterleitung
  online, Impressum gefüllt), Rest in eine Folgeschleife.

## Offene Fragen (Voreinstellung, falls keine Antwort)
| # | Frage | Voreinstellung |
|---|---|---|
| 1 | Welche Adresse ist die „echte“ fürs Cookbook – `cookbook.momacher.com` oder weiter `moscookbook.com`? Die andere leitet weiter. Bei `cookbook.momacher.com` müssen alle einmal per Passwort rein und einen neuen Passkey anlegen. | `cookbook.momacher.com` (Schema für alle Apps, PLAN §1) |
| 2 | Das Cookbook-Impressum hat schon Name, Wohnort und Kontakt-Adresse. Trägst du das selbst auf momacher.com ein, oder soll ich genau diesen Text dorthin kopieren? Und bleibt die Cookbook-Gmail-Adresse der Kontakt für alles? | Du trägst selbst ein; bis dahin bleiben die Cookbook-Seiten, wie sie sind |
| 3 | Datenschutz auf momacher.com: ein Abschnitt je öffentlicher App (Startseite, Cookbook)? | ja |
| 4 | Wer außer dir hat ein Cookbook-Konto, und dürfen sie per Mail über den Passkey-Umzug informiert werden? | Hinweis nur im Login, keine Mail |

## Auslegungen (Agent, begründet)
- A1 **Format-Stufe:** Prettier über das ganze Repo würde ~alle Dateien umformen (Diff-Rauschen). Vorschlag: Prettier
  nur mit `--check` auf Dateien dieser Schleife (Liste in `.prettierignore` invertiert) – oder M2-Format „gilt nicht“
  mit Begründung in CLAUDE.md (ESLint deckt Stil). Entscheidung in It. 1, notiert in PROGRESS.
- A2 Die Homebase-Arbeit (C2–C5) wird im Homebase-Repo committet, Verweis in dessen `loop/LOOP-3.md`.
- A3 Design-Übernahme der UI (Tokens statt eigener Farben) ist **vertagt** (PLAN §7 Schleife 5); hier nur Kopie + Lock + Lader.

## Ablauf je Iteration
1. LOOP + PROGRESS lesen.
2. Nächsten offenen DoD-Punkt wählen (Reihenfolge A → B → C, Termin-Bremse beachten).
3. Test zuerst, dann bauen.
4. Gegenprobe (vorher committen oder `git stash`), abhaken mit Beleg oder Grund notieren.
5. `npm run check && git commit` (nie `;`, nie Pipe), pushen, CI-Status abfragen.
