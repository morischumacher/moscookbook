# Fortschritt Loop 1 – Cookbook aufnehmen

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| Spec | ZIEL + PRÜFSIGNAL von Moritz (2026-12-07); Wortlaut ZIEL und Frage 5 mit Voreinstellung | `LOOP-1.md` |
| A1 M6 Logs | **erfüllt** | `src/lib/log.ts`, `tests/log.test.ts`, `eslint.config.mjs` (no-console) |
| A2 M4 Secrets | **erfüllt** (CI-Lauf ausstehend) | `scripts/install-gitleaks.sh`, `.gitleaks.toml`, `.githooks/pre-commit`, `check:secrets` |
| A3–A12, B1–B5, C1–C6, D2–D7 | offen | |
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

## Fragen an Moritz (mit Voreinstellung)
Siehe `LOOP-1.md`, „Offene Fragen“.

## Neue Abhängigkeiten
- (noch keine)

## Prüfer-Runden
| Runde | Befunde | davon KRITISCH | Frage |
|---|---|---|---|

## Restrisiko
- Inventar nur gelesen, nichts ausgeführt (`npm ci`/`verify` noch nicht gelaufen).
