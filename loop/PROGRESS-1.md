# Fortschritt Loop 1 – Cookbook aufnehmen

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| Spec | ZIEL + PRÜFSIGNAL von Moritz (2026-12-07); Wortlaut ZIEL und Frage 5 mit Voreinstellung | `LOOP-1.md` |
| A1 M6 Logs | **erfüllt** | `src/lib/log.ts`, `tests/log.test.ts`, `eslint.config.mjs` (no-console) |
| A2 M4 Secrets | **erfüllt** (CI-Lauf ausstehend) | `scripts/install-gitleaks.sh`, `.gitleaks.toml`, `.githooks/pre-commit`, `check:secrets` |
| A3 M5 Leck-Scan | **erfüllt** (Build-Gegenprobe s. It.3) | `scripts/check-leaks.mjs`, `check:leaks`, `check:leaks:build`, `vercel-build` |
| A4 M2 Prüfbefehl | **erfüllt** | `npm run check`, `scripts/e2e.sh`, `scripts/check-build.sh` |
| A5 M3/M13 CI + Audit | **erfüllt** (CI grün auf 4c25d3b); Branch-Schutz = Checkliste Moritz | `.github/workflows/ci.yml` |
| A6 M10 L-3 Cookie | **erfüllt** | `src/lib/session.ts`, `scripts/e2e-cookie.mjs` |
| A7 M10 L-5 Origin | **erfüllt** | `src/lib/accessRules.ts` (`allowedOrigins`, `isCrossSiteWrite`), `tests/access.test.ts`, `scripts/e2e-cookie.mjs` |
| A8–A12, B1–B5, C1–C6, D2–D7 | offen | |
| D1 | Entwurf fertig, **wartet auf Moritz' Bestätigung** | `mos-homebase/standard/frontend.md` |

## Iterationen

### It. 0 – Aufnahme vorbereitet (2026-12-07)
- Skill neue-app-aufnehmen Schritte 1–6: Inventar + Lückenliste `docs/homebase/inventar-luecken.md`.
- Einstufung nicht sensibel (E10), Name „Cookbook“, Zeichen Auster und Farbe stehen schon in der Homebase ⇒ keine
  Wahl nötig; `apps.json` hat den Eintrag (`live: false`).
- Befunde beim Lesen: RP-ID kommt schon aus der Konfiguration (L-2 ✓); Origin-Prüfung lässt fehlende Origin durch
  und vergleicht mit dem Request-Host (Lücke 8); Cookie ohne `__Host-` (Lücke 7); `check:design` existiert schon mit
  anderer Bedeutung (Namenskollision, Lücke 13); Cookbook-Impressum enthält schon echte Angaben (Frage 2).
- Spec-Gerüst im Tandem, Platzhalter ⟨Moritz⟩ für ZIEL, C1 und A9.

### It. 0b – Antworten Moritz eingearbeitet (2026-12-07)
- moscookbook.com bleibt kanonisch, `cookbook.momacher.com` leitet weiter ⇒ Passkeys bleiben, keine Mail (PLAN E8,
  §1, §3 angepasst); B neu geschnitten.
- Standard gilt auch fürs Frontend (E15) ⇒ M16 in `mos-homebase/standard/README.md`, Block D (Finances als Maßstab).
- ZIEL aus Moritz' Worten zu einem Satz verdichtet; Iterationen 12 → 20 wegen Block D.

### It. 1 – A1 Logs (M6)
- Befund: 24 `console.*`; 20 davon gaben das ganze Fehlerobjekt aus, `failed()` (53 Aufrufer) ebenso. Prisma-Fehler
  zitieren die Argumente des Aufrufs (E-Mail, Name), Mail-Fehler den Empfänger ⇒ landete im Vercel-Log. Zwei Meldungen
  enthielten eine Nutzer-ID bzw. eine Zahl im Text.
- Umsetzung: `src/lib/log.ts` als einzige Stelle mit `console` – Ausgabe JSON mit konstantem Label (Allowlist-Muster,
  keine Ziffern/@/Anführungszeichen), Fehler nur als Klasse + Code (`P2002`, `ECONNREFUSED`), Felder nur `count`,
  `status`, `ms` (Zahlen) und `kind` (Code-Bezeichner). Alle 24 Stellen + `failed()` umgestellt; ESLint
  `no-console: error` in `src/` außer `log.ts`. Alle 120 Label-Konstanten erfüllen das Muster (Skript-Prüfung).
- Auslegung: Das **Fehlerprotokoll in der DB** (`reportServerError`, nur Admin) behält Meldung + Stack (Query-Secrets
  entfernt) – es liegt in den eigenen Daten der App, M6 zielt auf das fremde Plattform-Log. Prüfer darf das anfechten.
- Test zuerst (`tests/log.test.ts`, 20 Prüfungen, Fake-Daten `@example.test`); Gegenproben: Meldung in die Ausgabe
  eingebaut ⇒ 4 rot (richtiger Grund: E-Mail/Name/Meldung/IP sichtbar); `console.log` in `amount.ts` ⇒ Lint rot.
  `npm run verify` grün (2900 Prüfungen).
- Umgebung: `my_finances` nur lesend geklont, Push-URL gesperrt (`NO_PUSH_R8`), nicht als Arbeits-Repo registriert.

### It. 2 – A2 Secrets (M4)
- gitleaks 8.24.2 gepinnt mit SHA-256 (Skript 1:1 aus der Homebase), Konfiguration nach Vorlage + `.next/`,
  `mobile-shots/`. Erster Lauf: 7 Treffer – alle erfundene Testwerte (CI-Platzhalter, Testsecrets); einzeln per
  Regex freigegeben, nie ganze Dateien. Ganze Historie (438 Commits): 0 Treffer.
- Hook ohne neue Abhängigkeit: `.githooks/pre-commit`, `prepare` setzt `core.hooksPath`.
- Namenskollision: altes `check:secrets` (KI-Schlüssel an einer Stelle) heißt jetzt `check:ai-keys`; CI-Schritt
  „Secrets (gitleaks)“ ergänzt.
- Gegenproben: Fake-GitHub-Token gestagt ⇒ Hook blockiert den Commit (Exit 1); `check:secrets` ⇒ „leaks found: 1“.
  `npm run verify` grün.

### Nebenbei – D1 Referenz-Checkliste
- Frischer Prüfer (las nur `my_finances` @ e3f9ffd + K1–K9, nicht das Cookbook): 45 Regeln (38 mit Finances-Beleg,
  7 Empfehlungen), 14 Blocker / 22 hoch / 9 mittel. Nicht ausgeführt, nur gelesen; Finances hat selbst keinen Lader
  und nur DE. Liegt als Entwurf in der Homebase, gemessen wird erst nach Moritz' Bestätigung.

### It. 3 – A3 Leck-Scan (M5)
- `scripts/check-leaks.mjs`: Repo-Dateien (`git ls-files`) und mit `--build` auch `.next/`. Regeln: E-Mail außerhalb
  der Beispiel-Domains und der öffentlichen Kontaktadresse (auch groß geschrieben, `%40`), Blob-Token, DB-URL mit
  Passwort außer localhost/Beispiel-Host, Session-Secret; im Build zusätzlich die Werte der Secret-Variablen in
  abgeleiteter Form (klein, base64, URL-kodiert). Fakes einzeln benannt. Meldet Datei, Zeile, Regel – nie den Wert.
- **Eingebauter Selbsttest** bei jedem Lauf (6 Lecks müssen gefunden, 4 Fakes durchgelassen werden).
- **Fund:** `tests/workItems.test.ts` enthielt Moritz' **echte private E-Mail-Adresse** (dazu zwei echte Domains in
  Testdaten) ⇒ durch `@example.test` ersetzt, Tests grün. Die Adresse steht weiter in der **Git-Historie** (Frage 7).
- Gegenproben: echte Adresse in eine Testdatei ⇒ rot (Datei:Zeile); Domain-Regel ausgeschaltet ⇒ Selbsttest rot (3).
- Build-Modus (`next build` mit CI-Platzhaltern): erster Lauf **60 Fehlalarme** – Autoren-Adressen in Bibliotheken
  (`.next/node_modules`, Source-Maps). Wäre das ungeprüft in `vercel-build` gegangen, hätte es jedes Deployment
  gestoppt. Adress-Regel dort aus, Secret-Regel bleibt überall; Selbsttest um 3 Fälle erweitert. Gegenproben im Build:
  Secret-Wert (base64, klein) in einen Client-Chunk ⇒ rot; Adresse in eine App-HTML ⇒ rot; sauber ⇒ grün.
- In `verify` und CI (vor und nach dem Build) eingehängt.
- `vercel-build` ruft `--only-build` nach `next build` (auf Vercel gibt es kein git): ein Leck stoppt das
  Deployment, statt ausgeliefert zu werden. Auslegung, bitte prüfen – ein Fehlalarm würde ein Deployment anhalten.
- Eigener Fehler: Der Pre-Commit-Hook blockierte zweimal meinen Commit (Fake-Werte im Selbsttest – richtig erkannt), die
  Kette lief mit `;` weiter. Nichts verloren (Datei war gestagt), Regel bestätigt: Gegenprobe nur nach geglücktem
  Commit, Kette mit `&&`.

### It. 4 – A4 Prüfbefehl (M2) + A5 CI/Audit (M3, M13)
- `npm run check` = Format → Lint → Typen → Testregister → Unit → Eigenprüfungen (11) → Leck-Scan → gitleaks →
  `npm audit` → Build → Leck-Scan Build → E2E, hart verkettet. `verify` bleibt als schneller Teil (AGENTS.md).
  Auslegung: billige Stufen zuerst statt der Reihenfolge in M2 – alle Stufen vorhanden.
- **Format (Auslegung A1 entschieden):** Prettier 3.8.1 gepinnt, prüft nur Dateien aus `.prettier-files` (neue und
  überarbeitete). Grund: der Bestand würde sonst fast vollständig umformatiert.
- **E2E (`scripts/e2e.sh`):** lokale Wegwerf-DB (Postgres 16 im Container vorhanden), `prisma migrate reset`,
  deutsche Suche, Fake-Seed, gebauter Server, Handy-Prüfung. Setzt nur `localhost` + Name mit `e2e` zurück, sonst
  Abbruch (Gegenprobe: fremder Host und Name ohne e2e ⇒ verweigert).
- **CI:** ein Schritt `npm run check` (+ Browser-Installation, Screenshots), `permissions: contents: read`; die
  bisherigen Einzelschritte (Migrationen, Suche, Build, Handy) stecken im Prüfbefehl.
- **Audit:** 15 Schwachstellen, davon 1 kritisch in Next.js (Produktion), 4 hoch ⇒ `npm audit fix` ohne Major-Sprung
  (Next 16.3.5 → 16.5.1, zod 4.6.7, nodemailer 10.6.4, sharp, undici …), danach 0 und alle Prüfungen grün.
- Neue/geänderte Abhängigkeiten: `prettier` 3.8.1 (Format-Stufe M2); `playwright` 1.56 → 1.63.0 gepinnt (gleich wie
  Homebase und der vorinstallierte Browser; für axe in A9 nötig).
- **Eigener Fehler, gefunden:** Nach dem Update fiel die Handy-Prüfung mit 89 Befunden durch – sie hatte einen
  **übriggebliebenen Server** des ersten Laufs geprüft (alte Next-Version, CSS des neuen Builds fehlte). Das Aufräumen
  beendete nur den `npx`-Wrapper. Fix: Server direkt starten, Abbruch, wenn der Port belegt ist.
- Leck-Scan schlug zweimal auf eigene Skripte an (Platzhalter als Shell-Vorgabe `${…:-…}`) ⇒ Regel für Shell-Vorgaben
  geschärft (Wert nach `:-` wird geprüft, Verweis `${…}` nicht), Selbsttest +1.
- Gegenproben: Format (Einrückung) ⇒ rot; Typfehler ⇒ rot; Port belegt ⇒ verweigert; Element 900 px breit auf der
  Login-Seite ⇒ Handy-Prüfung rot; Audit war vor dem Fix rot; Leck/gitleaks/Lint/Unit siehe It.1–3. Build allein nicht
  gesondert rot gemacht (Typfehler fängt die Typ-Stufe davor).

### It. 5 – A6 Sitzungscookie (L-3)
- Test zuerst: `scripts/e2e-cookie.mjs` meldet sich am **gebauten** Server mit dem Fake-Konto an und liest
  `Set-Cookie`. Erst rot aus dem richtigen Grund (nur der Name ohne `__Host-`; Secure, HttpOnly, Path, Lax stimmten).
- Umsetzung: Produktion `__Host-cookbook_session`, Entwicklung (http) `cookbook_session` – ein Secure-Cookie hält
  sich auf http nicht. Folge: **alle melden sich einmal neu an** (Passkeys bleiben gültig).
- Gegenprobe: HttpOnly aus ⇒ „not HttpOnly“ rot. `npm run check` grün.

### It. 6 – A7 Herkunftsprüfung (L-5)
- Vorher: Origin gegen den **Host-Header der Anfrage** verglichen; Schreiben ohne Origin immer erlaubt; `same-site`
  (andere Subdomain unter derselben Domain) durchgelassen.
- Jetzt: Origin exakt gegen `allowedOrigins()` aus der Konfiguration (Seite + www + die eigene Vercel-Deployment-
  Adresse für Vorschauen; `cookbook.momacher.com` bewusst nicht – leitet nur weiter). `same-site` und `cross-site`
  abgewiesen. Ohne Origin: abgewiesen, wenn das Sitzungscookie mitkommt (außer `Sec-Fetch-Site: same-origin`); ohne
  Cookie erlaubt – die iPhone-Kurzbefehle melden sich mit eigenem Token an, nicht mit dem Cookie (geprüft:
  `api/capture`, `capture-tokens`).
- Bestehende Tests geändert (keine Wahrheit von Moritz – sie beschrieben das alte Verhalten, das die Spec A7 ändert):
  „no Origin at all is allowed“ und „no Host header is refused“ ersetzt; 13 → 27 Fälle.
- Test zuerst: 4 rot. E2E am gebauten Server: Schreiben mit Cookie von Schwester-Subdomain, mit fremder Origin +
  gefälschtem Host, ohne Origin ⇒ 403; eigene Origin ⇒ durch.
- Gegenproben: alter Host-Vergleich ⇒ 2 Unit-Tests rot. `same-site`-Regel aus ⇒ **E2E blieb grün (zahnlos für diese
  Regel** – die Origin-Regel fängt den Fall schon); Unit-Fall „same-site ohne Origin und Cookie“ ergänzt ⇒ rot. Ungeplant:
  Build mit falscher Adresse ⇒ eigene Anmeldung 403 (Prüfung folgt wirklich der Konfiguration).
- Prüf-Build nutzt jetzt `http://localhost:3100` als Adresse (E2E-Server ist seine eigene Origin).
- **Risiko für Moritz:** stimmt `NEXT_PUBLIC_SITE_URL` auf Vercel nicht mit der echten Adresse überein, wird jedes
  Schreiben mit 403 abgewiesen (scheitert sicher, aber sichtbar). Vor dem Deployment prüfen: Wert = `https://moscookbook.com`.

## Fragen an Moritz (mit Voreinstellung)
Siehe `LOOP-1.md`, „Offene Fragen“. Neu:
- **7** Deine private Gmail-Adresse steht in alten Commits des Cookbook-Repos (Testdatei). Historie umschreiben (alle
  Klone/PRs betroffen, Force-Push auf `main`) oder so lassen? *Voreinstellung: so lassen, nur der aktuelle Stand ist
  sauber*. **Das Repo ist öffentlich** (GitHub-API `private: false`) – die Adresse ist damit für jeden lesbar.
- **8** Frontend-Checkliste `mos-homebase/standard/frontend.md` (45 Regeln) bestätigen? *Ohne Bestätigung keine Messung (D2).*

## Neue Abhängigkeiten
- (noch keine)

## Prüfer-Runden
| Runde | Befunde | davon KRITISCH | Frage |
|---|---|---|---|

## Restrisiko
- Inventar nur gelesen, nichts ausgeführt (`npm ci`/`verify` noch nicht gelaufen).
