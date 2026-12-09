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
| A8 M10 L-7 Passwort-Rückfall | **erfüllt** | `prisma/migrations/0071_password_sign_in`, `api/account/password-sign-in`, `api/users/[id]` (PATCH), `components/account/Passkeys.tsx`, `scripts/e2e-auth.mjs`, `tests/passwordFallback.test.ts` |
| A9 M7 axe + Überlauf | **erfüllt** | `scripts/e2e-axe.mjs` (in `scripts/e2e.sh`), Seed Sammlung + Menü in `scripts/mobile-seed.ts` |
| A10 M8 Design-Kopie | **erfüllt** | `vendor/mos-design/` (Kopie `mos-homebase@d0eed84`), `scripts/check-mos-design.mjs`; alter `check:design` ⇒ `check:ui-rules` |
| A11 M1/M11/M12 Agenten-Doku | **erfüllt** | `CLAUDE.md`, `AGENTS.md`, `scripts/check-agent-docs.mjs` |
| A12 Name „Cookbook“ | **erfüllt** (Wortmarke im Bild: D-Block) | `src/lib/brand.ts`, `scripts/check-name.mjs` |
| B1 kanonische Adresse fest | **erfüllt** | `CANONICAL_SITE_URL` in `src/lib/siteUrl.ts`, `tests/siteUrl.test.ts` |
| B2 Weiterleitung 308 | **erfüllt** (im Code; Vercel-Domain = Checkliste Moritz) | `next.config.ts`, `scripts/e2e-hosts.mjs` |
| B3 M15-Ausnahme | **erfüllt** (Text); Domain-Verlängerung + Sperre = Checkliste Moritz | `CLAUDE.md` |
| B4 Fuß → momacher.com/imprint | **zurückgestellt bis C1** (sonst Links ins Leere) | – |
| B5 Passkey-Checkliste | **an Moritz übergeben** | Homebase `loop/PROGRESS-3.md` |
| C1–C6, D3–D7 | offen | |
| D1 | **erfüllt** – von Moritz bestätigt (2026-12-07) | `mos-homebase/standard/frontend.md` |
| D2 | **erfüllt** – Ausgangsmessung: 25 Befunde (4 Blocker, 11 hoch, 9 mittel, 1 Hinweis) | `docs/homebase/d2-befunde.md`, `scripts/shots.mjs` |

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

### It. 7 – A8 Passwort als gehärteter Rückfall (L-7) + D2 Ausgangsmessung
- **Sperre:** war schon da (10 je Adresse, 20 je Konto in 15 min, bekannte Adressen dürfen durch). E2E-Beleg neu:
  20 falsche Passwörter von wechselnden Adressen ⇒ das richtige von neuer Adresse bekommt 429.
- **Mail bei neuem Passkey:** `passkeyAddedMail` (DE/EN, ohne Knopf – nur Hinweis „warst du das nicht, melde dich
  bei Mo“), nach der Antwort verschickt (`after`).
- **Passwort pro Konto abschaltbar:** Spalte `User.passwordEnabled` (Voreinstellung `true`; Migration 0071 nur
  additiv, ändert keine Daten). Schalter „Mit Passwort anmelden“ (`role="switch"`, Muster aus `AiKeys.tsx`) erscheint,
  sobald ein Passkey da ist. Aus ⇒ Login 401 (gleiche Antwort und gleiche bcrypt-Arbeit wie ein falsches Passwort),
  „Passwort vergessen“ schickt nichts, ein vorher verschickter Reset-Link ist tot, der letzte Passkey lässt sich
  nicht löschen (409, in einer Transaktion). Ausschalten ohne Passkey ⇒ 409.
- **Wiederherstellung über den Admin:** `PATCH /api/users/{id} {passwordSignIn:true}` (nur „an“; beendet die Sitzungen
  der Person), in der Personenliste als „Passwort wieder einschalten“ mit Rückfrage.
- **Mail-Ablage für Tests:** `MAIL_OUTBOX` – nur wenn die eigene Adresse localhost ist (`outboxPath`, Unit-Test:
  moscookbook.com und `localhost.example.com` schreiben nie).
- Test zuerst: 7 rot aus den richtigen Gründen. Gegenproben (ein Build, fünf Sperren zurückgenommen) ⇒ jede mit
  eigener Meldung rot; Reset-Sperre einzeln ⇒ rot (der alte Link setzte das Passwort neu und löschte die Passkeys).
  Die Prüfung „vergessen schickt nichts“ war zahnlos, solange die Ablage leer sein konnte ⇒ eigene Vorbedingung.
- **Wackler gefunden und behoben (Test):** Die Login-Seite startet beim Laden die Autofill-Zeremonie; der virtuelle
  Authenticator beantwortet sie selbst und läuft mit dem Knopf um die eine Challenge im Cookie (2 von 6 Läufen rot).
  Für den Knopf-Schritt ist Autofill im Test aus; danach 5/5 grün. Für Menschen praktisch ausgeschlossen (der Knopf
  bricht die Autofill-Zeremonie im Browser ab) – als Hinweis an den Code-Prüfer D3.
- **Auslegung:** Mit abgeschaltetem Passwort fragt „Passkey hinzufügen“ weiter nach dem Passwort (Bestätigung bei
  offener Sitzung, nicht Anmeldung). Passwort ändern bleibt möglich und schaltet es nicht wieder ein.
- **D2 Ausgangsmessung** (frischer UI-Prüfer, nur Bilder + Checkliste): 25 Befunde, 4 Blocker
  (`docs/homebase/d2-befunde.md`). Zwei davon (B2/B3) sind Lücken der Bildmatrix selbst – vor der Nachmessung D6
  erweitern. Die Befunde sind die Arbeitsliste für D3–D5.
- `npm run check` grün.

### It. 8 – A9 axe und Überlauf mit Ersatzschrift (M7)
- `scripts/e2e-axe.mjs` am gebauten Server: axe-core (Standard-Regelsatz) auf Start (DE/EN), Rezept, Login (DE/EN),
  Sammlungen + eine Sammlung, Menüs + ein Menü, Konto, Einkaufsliste – 390×844 und 1280×800, hell und dunkel
  (44 Ansichten). Danach dieselben Seiten bei 390 px mit breiterer Ersatzschrift (Verdana statt Webfont).
- Seed ergänzt: öffentliche Sammlung „Thai-Abend“ und Menü „Sommerabend“ mit Inhalt (sonst nur Leerzustände geprüft).
- **Erster Lauf rot, echter Fehler:** Menükarte im Dunkelmodus – die globale Überschriftenfarbe (`--color-fg`) machte
  den Titel hell auf dem cremefarbenen „Papier“. Fix: `.card :is(h1,h2,h3) { color: inherit }`; die Stilfarben
  bleiben vorrangig.
- **Prüfer zweimal nachgeschärft (Gegenprobe `white-space: nowrap` auf h1/p):** (1) `overflow: hidden` bei einem
  Vorfahren zählte als erlaubt – abgeschnittener Text ist aber ein Mangel (F26); (2) gemessen wurden nur Boxen, nicht
  der Text, der aus einer Box läuft – so blieb die Gegenprobe auf 10 von 11 Seiten grün. Jetzt werden die Textzeilen
  gemessen; erlaubt sind nur Scroller, feste Leisten (misst `mobile-check`), Ellipse, Line-Clamp und die 1-px-Box für
  Screenreader. Danach: Gegenprobe 22 Funde auf allen Seiten, Normalfall grün.
- `E2E_ONLY=<schritt>` in `scripts/e2e.sh` zum Nacharbeiten eines Schritts; das Prüfsignal läuft immer alles.
- **Abgrenzung:** offene Zustände (Dialog, Formular mit Fehler, Filter) verlangt F1 auch – die kommen mit der
  erweiterten Matrix in D4/D6 dazu; A9 deckt die Seitenliste der Spec.
- `npm run check` grün.

### It. 9 – A11 Agenten-Doku, A12 Name; A10 angehalten
- **A11:** `CLAUDE.md` nach der Homebase-Vorlage, beginnt mit den Leitplanken L1–L5, Logs, Login (nicht sensibel nach
  G3; einzige Personendaten = Konten; Agenten nie echte Daten). `AGENTS.md` verweist nur noch darauf;
  `.agents/rules/` gilt weiter, nennt jetzt `npm run check`. Prüfung `check:agent-docs` in `check:self`;
  Gegenproben (L2 entfernt, AGENTS.md weg) ⇒ rot.
- **A12:** ein Name `APP_NAME = 'Cookbook'` (`src/lib/brand.ts`) für Tab-Titel, Manifest, Home-Screen,
  Passkey-Dialog (`RP_NAME` – nur Anzeige, die RP-ID bleibt), Mail-Absender; Mails, Texte DE/EN, Offline-Seite,
  Aufgabenliste für Agenten umbenannt. Prüfung `check:name` (alter Name nur noch in Kommentaren und im `alt` der
  Wortmarke); Gegenprobe (de.json zurückgesetzt) ⇒ 6 Funde.
- **Auslegung:** Die Wortmarke (`public/logo.png`, Mail-Bild) zeigt weiter „mo'scookbook“; ihr `alt` beschreibt das
  Bild und bleibt, bis das Bild neu ist – das gehört zur Optik (D3–D5), nicht zur Umbenennung.
- Bestehender Test geändert: `tests/authTokens.test.ts` erwartete den alten Betreff (Spec A12 ändert ihn).
- **A10 angehalten (Frage 9):** Die geteilten Design-Dateien der Homebase enthalten Teile, die nicht in ein
  öffentliches Repo gehören. Einzelheiten und ein Nebenfund für C1 stehen im (privaten) Homebase-Repo,
  `loop/PROGRESS-3.md`.
- `npm run check` grün.

### It. 10 – B1–B3 Adressen
- **B1:** In Produktion (`VERCEL_ENV` bzw. im Browser `NEXT_PUBLIC_VERCEL_ENV` = `production`) ist die Adresse immer
  `https://moscookbook.com` (`CANONICAL_SITE_URL`) – keine Einstellung und kein Request ändert sie, die RP-ID bleibt
  `moscookbook.com`, bestehende Passkeys gelten weiter, keine Mail. Previews und Entwicklung wie bisher.
  Test zuerst: 11 rot – darunter genau das Risiko: eine falsche Einstellung hätte die RP-ID auf eine andere Domain
  gelegt und jeden Passkey ungültig gemacht.
- **Restrisiko aus It. 6 erledigt:** `NEXT_PUBLIC_SITE_URL` auf Vercel kann Schreiben nicht mehr mit 403 sperren.
- **B2:** Regel in `next.config.ts` (`has: host = cookbook.momacher.com`, 308 auf denselben Pfad + Query) – läuft vor
  dem Proxy, also nie Cookie oder Login. E2E `scripts/e2e-hosts.mjs` mit echtem Host-Header (6 Anfragen, auch POST
  aufs Login mit richtigem Passwort) + Kontrolle der eigenen Adresse. Vorher rot: 18 Funde (Seite, Cookie, 307 auf
  /en). Testfehler unterwegs behoben (Wurzel-URL normalisiert; der Body der Weiterleitung ist ihr Ziel).
- **B3:** M15-Ausnahme mit Begründung in `CLAUDE.md`.
- **Anbieter-Klicks** (Branch-Schutz, Vercel-Domain für B2, Verlängerung + Sperre, Passkeys auf den Konten) als
  Checkliste für Moritz im privaten Homebase-Repo (`loop/PROGRESS-3.md`) – sie beschreibt, wie seine Konten
  abgesichert sind, und gehört nicht in ein öffentliches Repo.
- **B4 zurückgestellt bis C1:** Die Startseite ist noch nicht online; Links auf ihr Impressum gingen ins Leere.
- `npm run check` grün.

### It. 11 – A10 Design-Kopie (nach Frage 9)
- **Frage 9 beantwortet (Moritz, 2026-12-07, Homebase E16):** Das Wort „Finances“ in Kachel und Design-Dateien ist
  erlaubt – es gibt keinen Link und keine Adresse. R9 gilt für Rechnernamen, Adressen, Links, Weiterleitungen; der
  Homebase-Leck-Scan sucht jetzt zusätzlich `finances.<host>` (mit Gegenprobe). Der Nebenfund aus It. 9 ist damit
  kein Verstoß.
- **A10:** `vendor/` der Homebase unverändert nach `vendor/mos-design/` (Tokens, Zeichen, Lock). `check:mos-design`:
  Prüfsumme je Datei, keine Datei ohne Lock-Eintrag und umgekehrt, die Sicherheitsmuster der Homebase
  (`tools/check-vendor.ts`). Gegenproben: eine Farbe um 1 geändert ⇒ rot; fremde Datei ⇒ rot; `@import url(https://…)`
  ⇒ rot (drei Meldungen). Der alte `check:design` heißt `check:ui-rules` (er prüft die app-eigenen Oberflächenregeln).
- Die Dateien sind kopiert, aber noch nicht eingebunden: Der Umbau der Oberfläche auf die Homebase-Tokens bleibt
  Schleife 5 (Frage 5); den Lader aus den Tokens (300/600 ms) nutzt D5.
- `npm run check` grün.

### It. 12 – D5 Lader L2 überall
- **Ein Lader:** `components/brand/OysterGrow` zeichnet L2 „Wachsen“ wie der Homebase-Prototyp (SMIL, 2,4 s, Umriss
  zeichnet sich, Ringe wachsen aus dem Anker), aus derselben Geometrie wie `<Oyster>` (Unit-Test: gleich
  `MARKS.cookbook` in `vendor/mos-design/marks.js`). Bei reduzierter Bewegung steht die stille Auster daneben
  (`LoaderMark`), weil SMIL die Media-Query nicht hört.
- **Eine Zeitregel:** `lib/loaderTiming.ts` (300/600 ms, gleich `--mos-loader-delay/-min`, Unit-Test) und
  `useLoader`. `<Loading>` erscheint per CSS nach 300 ms (geht auch in `loading.tsx` ohne Skript); `BusyLabel` zeigt
  nach 300 ms Auster und Verb („Meldet an …“), mindestens 600 ms, **ohne Breitenänderung** (beide Beschriftungen in
  einer Grid-Zelle), Ansage über `role="status"`; die Auster nimmt im Knopf dessen Schriftfarbe (Orange auf dem
  grauen, gesperrten Knopf war kaum zu sehen – im Bild gefunden).
- **Umgestellt:** die Linie oben beim Seitenwechsel (120 ms, eigene Art) und der pulsierende Strich der Suche → eine
  `PendingPill` mit demselben Lader; vier reine Wartetexte und zwei Upload-Texte → `<Loading>`; zehn Knöpfe → `BusyLabel`
  (Anmelden, Passwort vergessen/zurücksetzen, Registrieren, Mail erneut senden, Einladung, Gerät, Rezept speichern/
  Entwurf/Eingang – das Rezeptformular weiß jetzt, welcher der drei Knöpfe arbeitet). Neue Texte DE/EN:
  `Loading.searching`, `Auth.loggingIn/forgotSending/resetSaving/verifySending`.
- **Nebenfund:** Der Namespace `Loading` ging nie an den Browser (galt als nur Server) – die neuen Client-Lader hätten
  den Schlüssel statt des Texts gezeigt. Beim Gegencheck im Server-Log gefunden, korrigiert; `tests/clientMessages`
  schützt das weiter.
- **Prüfung `check:loader`** (in `check:self`): kein anderer Lader (`animate-spin/pulse`, `<progress>`, Spinner);
  jedes `loading.tsx` nutzt `<Loading>`; Wartetexte nur als `label=`/`busyText=`; Absende-Knöpfe und Knöpfe mit
  eigenem Arbeitszustand mit `BusyLabel`. Ausnahmen mit Grund markiert (`loader-ok:`): der Puls der abgelaufenen
  Koch-Uhr (Alarm, kein Warten), das Zeilenformular im Zutatenkatalog (schließt beim Absenden). Gegenprobe: ein
  `animate-spin` ⇒ rot.
- **E2E `e2e-loader`** (Anmelde-Knopf, Antwort im Test zurückgehalten): 150 ms ⇒ nie sichtbar; 400 ms ⇒ ab ~300 ms,
  mindestens 600 ms, Breite gleich; reduzierte Bewegung ⇒ stille Auster. Gegenprobe gegen den alten Stand: rot
  („never showed“). Erster Lauf fand eine Breitenänderung, die nur der Druck-Effekt war (`transform`) – gemessen wird
  jetzt die Layout-Breite.
- **Auslegungen:** Die Mindestzeit gilt dort, wo der Client das Ende bestimmt (Knöpfe, Pille, `useLoaderHold`); bei
  `loading.tsx` tauscht Next die Seite, sobald sie da ist – dort gilt nur die Verzögerung. `Suspense`-Fallbacks sind
  keine Wartezeichen (Platzhalter ohne Inhalt bzw. `useSearchParams`-Hüllen) und bleiben.
- **Eigener Fehler, behoben:** Der erste Push (`3fbdbcd`) hatte 30 Bestandsdateien mit `prettier --write`
  umformatiert (gegen `.prettier-files`: „Nie `prettier --write .`“) – 6500 Zeilen Rauschen. Der Folge-Commit setzt
  sie auf den alten Stil zurück und behält nur die inhaltlichen Änderungen; die neuen bzw. ganz neu geschriebenen
  Lader-Dateien stehen jetzt in `.prettier-files`. Künftig nur Dateien aus der Liste formatieren.
- `npm run check` grün.

### It. 13 – D4 Hauptabläufe als E2E
- **`scripts/e2e-flows.mjs`** (in `scripts/e2e.sh`, also in `npm run check`), gegen den Build, Mitglied und Admin:
  Rezept finden (Treffer, leerer Zustand K8) · Kochmodus (Schritt für Schritt, beenden) · Einkaufsliste (Doppelklick
  fügt einmal hinzu K5, „Wieder entfernen“ K7, Liste leeren nur nach Rückfrage K7, leere Liste sagt es K8) · Rezept
  anlegen (Serverfehler ⇒ Meldung am Formular, Eingaben bleiben K6; Doppelklick speichert einmal K5) · Rezept löschen
  (erst nach Bestätigung am Ort K7) · Menü teilen (Gast sieht die Karte; zurückgezogen ⇒ „Hier ist nichts“).
  Räumt auf, was es anlegt – zweimal hintereinander auf derselben Datenbank grün.
- **Gegenprobe:** Sperre des Speichern-Knopfs entfernt ⇒ rot („a double click saved 2 times“), zurückgenommen.
- **Auslegungen:** Anmelden prüfen schon `e2e-auth`/`e2e-cookie`; hier meldet sich jedes Konto über die API von einer
  eigenen Dokumentationsadresse an (Login-Begrenzung je Adresse). Import per Link braucht eine Cloud-KI und fremde
  Seiten – nicht im E2E (Unit-Tests decken das Lesen ab). Ein zurückgezogener Gast-Link antwortet 200 mit der
  Nicht-gefunden-Seite und `noindex`, weil die Seite streamt (`loading.tsx`); geprüft wird der Inhalt.
- `npm run check` grün.

### It. 14 – D3 Bestand geprüft, hoher Befund und L-7-Lücken behoben
- **Prüfer:** frischer Subagent über den ganzen Code (nicht den Diff): 0 kritisch, 1 hoch, 5 mittel, 6 niedrig –
  Liste mit Stand in `docs/homebase/d3-befunde.md`.
- **HOCH behoben – Passkey-Challenge:** bisher eine Challenge im Cookie; Autofill, Knopf, zweiter Tab und „Passkey
  hinzufügen“ überschrieben sich, Autofill-Fehler verschwanden still, das Ergebnis lief als Serverfehler auf die
  Arbeitsliste. Jetzt bis zu 4 offene Challenges (`keepChallenge`), die beantwortete wird über `clientDataJSON`
  gefunden und verbraucht (`spendChallenge`), unpassend/abgelaufen ⇒ 400 `stale` ohne `failed()`. Client: Generationen
  statt sich gegenseitig abbrechender Zeremonien, Autofill-Fehler werden gezeigt, das Autofill startet nach jedem Ende
  (mit Pause, kein Abfrage-Kreisel bei 429) und alle 4 min mit frischer Challenge neu. Das ist auch die Ursache der
  e2e-auth-Wackelei aus It. 7.
- **MITTEL behoben (eigene Lücken aus A8/L-7):** Passwort aus ⇒ alle anderen Sitzungen enden (`sessionVersion`),
  dieses Gerät bleibt; Kontozeile `FOR UPDATE` beim Entfernen eines Passkeys und beim Abschalten.
- **Tests, je einmal rot gesehen:** Unit `passkeys` (neue API fehlte ⇒ rot); E2E „zweiter Tab holt eine Challenge,
  während der erste anmeldet“ – alter Code 401; „zweite Sitzung nach dem Abschalten“ – alter Code 200; „Entfernen
  wartet auf die gesperrte Kontozeile“ (der Test hält die Sperre selbst) – alter Code wartet nicht. `e2e-auth` prüft
  jetzt auch die Anmeldung über das Autofill (der virtuelle Authenticator beantwortet es von selbst).
- **Stolperstein dokumentiert:** Ein Bau ohne `NEXT_PUBLIC_SITE_URL=http://localhost:3100` (setzt sonst
  `check-build.sh`) lässt jede Anmeldung an der Herkunftsprüfung scheitern – für Gegenproben mit `npm run build`
  immer mitgeben.
- **Offen (niedrig, für D6):** Blob-Namen ohne Zufallsteil, Mail bei Adresswechsel ohne `after()`, stille Fehler der
  Einkaufsliste, Passkey-Liste ohne Fehlerzustand. Zwei Datenschutz-Fragen an Moritz (10, 11).
- `npm run check` grün.

### It. 15 – ntfy entfernt, Ortsdaten aus Fotos (Antworten 10, 11)
- **ntfy weg:** `activityPush*`, Aufrufe in Bewertung, Gekocht, Fotos, Tickets, die Wartezeit `maxDuration = 60` (nur
  dafür da), Einträge in `.env.example`. Neuer Test `dataPath`: kein Push-Dienst im Code oder in `.env.example`
  (Gegenprobe: ein „ntfy“ ⇒ rot). L1 stimmt damit wieder. Die Tabelle bleibt ungenutzt (Frage 13).
- **Ortsdaten:** `src/lib/imageMetadata.ts` schneidet Metadaten aus JPEG (APP1 EXIF/XMP, APP3–13 inkl. IPTC, APP15,
  Kommentare), PNG (`tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`) und WebP (`EXIF`, `XMP `, Flags und RIFF-Größe
  angepasst) – ohne Neukodierung, ohne neue Abhängigkeit. Drehung bleibt (neu geschrieben, sonst stünde ein
  Handyfoto quer), Farbprofil bleibt; Unlesbares bleibt unverändert. Eingehängt in `normaliseUpload` (alle Uploads,
  auch umgewandeltes HEIC) und `storeCaptureImage`.
- **Tests:** Unit `imageMetadata` (rot ohne Modul) mit gebauten Dateien je Format; `uploadImage` prüft die
  Verdrahtung (Gegenprobe: ohne Aufruf rot). Zusätzlich mit echten, von Pillow geschriebenen Dateien mit GPS: alle drei
  lesbar, Drehung 6 erhalten, kein GPS; Chromium zeigt das JPEG gedreht.
- `npm run check` grün.

### It. 16 – D6 Blocker und hohe Befunde (B1–B8, B11–B15, B23)
- **B1/B7 Formulare:** `useFieldCheck` + `lib/fieldCheck` melden leere und ungültige Felder am Feld (19 Formulare),
  Absende-Knöpfe sperren nur noch, solange etwas läuft. Neue Prüfung `check:forms`.
- **B2/B3 Matrix:** `scripts/shots.mjs` neu – alle Ansichten, 14 Zustände, jeder vor dem Bild geprüft, `INDEX.md`.
- **B4 Kontrast:** Platzhalter mit `--color-faint`, Zähler `chipCount` 80 %; `check:contrast` rechnet beides in
  beiden Themen nach und verbietet Text-Opacity unter 80 %.
- **B5/B6/B23:** `ScrollRail` (Kante nur, wo mehr liegt; mobil Pfeile; aktiver Eintrag im Bild), kürzerer
  Suchplatzhalter.
- **B11–B15:** `EmptyState` mit nächstem Schritt, Name im Konto, Sprache mobil sichtbar, Dateiwahl in App-Optik,
  „Zurück zur Liste“ mit Suche und Filtern (`lib/listMemory`).
- **B8 Tippflächen:** E2E `e2e-targets` misst 447 Ziele auf 16 Seiten bei 390 px (vorher 222 zu klein).
- Gefunden über die Bilder: rohe englische Passkey-Meldung auf leerer Login-Seite (`PasskeyLogin`, behoben).

### It. 17 – D6 mittlere Befunde (B7-Rest, B9, B10, B16–B22, B24) und D3-Reste
- **B24/B7:** Gesperrte Knöpfe bleiben lesbar (kein `disabled:opacity`, gemessen 6,6:1/7,6:1); jeder gesperrte Knopf
  nennt den Grund daneben, KI-Knöpfe ohne KI entfallen. `check:forms` prüft jetzt alle Knöpfe – und las den Tag vorher
  nur bis zum ersten `=>`, sah also Sperren hinter einem `onClick={() => …}` nie (behoben).
- **B9:** Klebende Aktionsleiste im Rezeptformular. Ursache, dass nichts kleben konnte: `overflow-x: hidden` auf
  `html` und `body` – jetzt `clip`.
- **B10/B21:** Stufen `lead`/`hint`/`countLine`, ein `SearchField`, ein `SortSelect`, `chip()` für jede Auswahl.
- **B16–B20, B22:** Login-Fehler mit Ausweg, ein gefüllter Knopf je Seite (E2E zählt), Entfernen rot, Laien-Texte,
  eigenes Symbol, ruhige Bewertungszeile.
- **D3 #6/#7/#8/#10:** Zufallsteil in allen Blob-Namen (`check:blobs`), `after()` für die Bestätigungsmail
  (`check:ui-rules`), keine stillen Fehler in der Einkaufsliste, Fehlerzustand der Passkey-Liste (beide E2E).
- Stand je Befund: `docs/homebase/d2-befunde.md` („Stand nach D6“), `d3-befunde.md`. Jede neue Prüfung einmal rot
  gegen den alten Code gesehen. Neue Abhängigkeiten: keine.

### It. 18 – D6 Nachmessung, Runde 1: Befunde behoben
- Frischer UI-Prüfer (nur Bilder, 64 angesehen): **28 Befunde, 1 Blocker** (`docs/homebase/d6-runde1.md`).
- **Blocker R1-1:** Ränder von Bedienelementen `border-control` (≥ 3:1) statt `border-line` (≈ 1,1:1), 20 Stellen;
  `check:ui-rules` hält das für jedes Bedienelement.
- **Hoch:** R1-4 Rückwege, R1-5 Bewertung, R1-6 Dunkelmodus-Karte, R1-7 sichtbare Feldnamen (neu in `e2e-targets`:
  jedes sichtbare Feld auf 18 Seiten), R1-8 größere Rückfrage. R1-2 und R1-3 waren Aufnahmefehler (Lader-Mindestzeit,
  Browsersprache) – die Matrix wartet jetzt bzw. spricht Deutsch.
- **Mittel/niedrig:** R1-12, R1-13, R1-14, R1-17, R1-19, R1-20, R1-24, R1-26, R1-28 behoben; R1-10, R1-11, R1-16,
  R1-25 teilweise; R1-9, R1-15, R1-18, R1-21–R1-23, R1-27 offen (Anordnung). Neue Prüfungen: Feldnamen (E2E),
  Ellipse (`check:messages`), nackter Leer-Satz und Rand von Bedienelementen (`check:ui-rules`), Unit
  `fieldLabelName`. Neue Abhängigkeiten: keine.

### It. 19 – D6 Nachmessung, Runde 2
- Frischer Prüfer, gleicher Auftrag (76 Bilder): **24 Befunde, 0 Blocker** (`docs/homebase/d6-runde2.md`). Ziel der
  Nachmessung erreicht; keine dritte Runde.
- Danach behoben: R2-2, R2-3, R2-23 sowie aus Runde 1 noch R1-15, R1-21 (neue Regel in `check:ui-rules`), R1-27.
  Die Login-Fehleraufnahme wartet auf die Meldung im Inhalt (Nexts Routen-Ansager ist auch ein `alert`).
- Offen für D7: mittlere/niedrige Befunde der Anordnung (Leiste, Chips, Fachbegriffe in Admin-Seiten).

### It. 20 – Block B/C vorbereitet, soweit ohne Anbieter-Klicks möglich
- **B4:** Fuß und alte Seiten hängen an einem Schalter (`src/lib/legal.ts`, Unit-Test); umgelegt wird er, sobald die
  Live-Prüfung momacher.com mit gefüllten Seiten sieht. Der Datenschutz der Homebase hat den Cookbook-Abschnitt.
  Dabei gefunden: Der Datenschutztext nannte die KI-Anbieter und den Lesedienst nicht (L2) – ergänzt (DE/EN).
- **C3:** Tägliche R9-Prüfung im DNS (Homebase-CI, Gegenprobe beim Push). Der erste echte Lauf war rot – ein Befund
  im DNS, nicht in der Prüfung; Behebung bei Moritz (Homebase `loop/PROGRESS-3.md`, Checkliste Schritt 1).
- **C1/C2:** Live-Prüfung von außen (Homebase `tools/check-live.ts`, täglich). Heute rot, weil momacher.com noch
  nicht online ist; außerdem gesehen: moscookbook.com leitet auf `www.` (Checkliste Schritt 6).
  `vercel.json` der Homebase legt Ausgabe und Header fest.
- **C4:** Frischer UI-Prüfer 11 Befunde / 0 Blocker, frischer Code-Prüfer 17 / 0 Blocker; die hohen behoben,
  jede Korrektur mit Test (Homebase `docs/c4-ui.md`, `docs/c4-code.md`).
- **C5/C6/B5/D7:** nummerierte Checkliste für Moritz (Homebase `loop/PROGRESS-3.md`). Nach seinem Schritt 9 setze
  ich `live: true` und den B4-Schalter.

## Fragen an Moritz (mit Voreinstellung)
Siehe `LOOP-1.md`, „Offene Fragen“. Neu:
- **7** *Beantwortet (2026-12-07): so lassen, keine Umschreibung.* Deine private Gmail-Adresse steht in alten Commits des Cookbook-Repos (Testdatei). Historie umschreiben (alle
  Klone/PRs betroffen, Force-Push auf `main`) oder so lassen? *Voreinstellung: so lassen, nur der aktuelle Stand ist
  sauber*. **Das Repo ist öffentlich** (GitHub-API `private: false`) – die Adresse ist damit für jeden lesbar.
- **8** *Beantwortet (2026-12-07): bestätigt.* Frontend-Checkliste `mos-homebase/standard/frontend.md` (45 Regeln) bestätigen? *Ohne Bestätigung keine Messung (D2).*

- **9** *Beantwortet (2026-12-07, E16): Name erlaubt, unverändert kopieren.* Was aus `vendor/` der Homebase ins öffentliche Cookbook-Repo kopiert wird – Frage und Voreinstellung im
  Homebase-Repo (`loop/PROGRESS-3.md`, Frage 1).
- **10** *Beantwortet (2026-12-07): „nutze ich nicht – weghauen“.* Push an **ntfy.sh**: Ist `NTFY_TOPIC` gesetzt, gehen Name, Rezepttitel und Notiz-/Ticket-Text an ntfy.sh –
  ein Dritter, der weder in L1 noch auf der Datenschutzseite steht (öffentliche Topics liest jeder, der den Namen
  kennt). *Voreinstellung: nur Zahl und Link senden („2 neue Einträge“), ohne Namen und Text – dann bleibt L1 wahr.*
  Oder ntfy als Empfänger in L1 und Datenschutz aufnehmen?
- **11** *Beantwortet (2026-12-07): „Ortsdaten löschen“.* **Foto-Metadaten (EXIF/GPS):** Kleine Fotos (unter 1 MB) werden unverändert gespeichert, samt Ort, falls das
  Handy ihn einträgt. *Voreinstellung: der Server entfernt Metadaten bei jedem Upload* (ohne neue Abhängigkeit,
  durch Streichen der APP1/XMP-Segmente bei JPEG bzw. der Metadaten-Chunks bei PNG/WebP).
- **12** Geteilte **HEIC**-Fotos vom iPhone (Kurzbefehl „Teilen“) werden für die KI unverändert gespeichert, samt Ort.
  Metadaten aus HEIC lassen sich ohne neue Abhängigkeit nicht sicher entfernen. *Voreinstellung: beim Speichern in
  JPEG umwandeln (wie beim normalen Upload) – die KI liest dann JPEG statt HEIC.* Bis zur Antwort unverändert.
- **13** Die ungenutzte Tabelle `ActivityEvent` (frühere ntfy-Warteschlange) löschen? Eine Migration, die Daten löscht
  – nur mit dir (L4). *Voreinstellung: stehen lassen bis zur nächsten Schema-Aufräumrunde.*

## Neue Abhängigkeiten
- (noch keine)
- `axe-core` 4.11.1 (dev, exakt): lag schon als Unterabhängigkeit von eslint-plugin-jsx-a11y vor; ausdrücklich, damit A9 nicht an einer fremden Abhängigkeit hängt. Ohne `@axe-core/playwright` – das Skript lädt `axe.min.js` selbst.

## Prüfer-Runden
| Runde | Befunde | davon KRITISCH | Frage |
|---|---|---|---|
| D2 UI (Ausgangsmessung, frischer Subagent, 100 Bilder) | 25 | 4 Blocker | Ehrliche Basis; B2/B3 sind Lücken der Matrix selbst (Suche ohne JS nicht ausgelöst, Ansichten fehlen) – vor D6 erweitern |
| D6 Runde 1 (frischer Subagent, 64 Bilder) | 28 | 1 Blocker | Strenger als D2 (andere Augen); Blocker Kontrast der Ränder – systemisch behoben |
| D6 Runde 2 (frischer Subagent, 76 Bilder) | 24 | 0 Blocker | Ziel erreicht; Rest Feinheiten der Anordnung → D7 |
| C4 Startseite UI (28 Bilder) | 11 | 0 Blocker | hoch: Fußlinks – gemessen erfüllt, jetzt per E2E |
| C4 Startseite Code | 17 | 0 Blocker | hoch: CSP-Lesen, Rechnername sensibler Apps – behoben |

## Abschluss 2026-12-09
- Live-Prüfung der Homebase von außen grün (C1, C2); R9 DNS grün (C3). Moritz: Checkliste erledigt, Passkeys (B5),
  iPhone-Abnahme (D7).
- B4: `LEGAL_ON_HOMEBASE = true`. Weil die Seiten vorgerendert sind, antwortete `permanentRedirect` mit 200 – die
  Weiterleitung steht jetzt zusätzlich in `next.config.ts` (308, je Sprache); `scripts/e2e-hosts.mjs` prüft alle vier
  Adressen (vorher rot gesehen). Die Bildmatrix besucht die alten Seiten nicht mehr.
- C5: Kachel in der Homebase live (dort `apps.json`).
- Offen: C6 – Ablaufdatum moscookbook.com laut RDAP weiter 2027-02-21 (IONOS verlängert automatisch zum Ablauf);
  nach dem Datum nachsehen.

## Restrisiko (Stand 2026-12-09)
- C6 offen: Ablaufdatum moscookbook.com laut RDAP 2027-02-21; nach dem Datum nachsehen.
- Passkeys (B5) und iPhone-Abnahme (D7) laut Moritz, nicht von außen messbar.
- Fragen 12 (HEIC → JPEG) und 13 (`ActivityEvent` löschen) offen, Voreinstellung gilt.
- Retro und Lektionen: im privaten Homebase-Repo (`loop/PROGRESS-3.md`) und im Skill loop-engineering v14.
