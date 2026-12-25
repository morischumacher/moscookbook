# moscookbook (Mo’s Cookbook)

Ein Kochbuch auf Einladung: Rezepte, Sammlungen, Menüs, Einkaufslisten, Import per Link oder vom iPhone.
Läuft unter `https://moscookbook.com`. Gearbeitet wird in Schleifen (`loop/LOOP-<n>.md` +
`loop/PROGRESS-<n>.md`) nach dem Skill `loop-engineering`. Teil der Homebase (`morischumacher/mos-homebase`), folgt
**Mo’s Standard** (`standard/README.md` dort, M1–M16; Oberfläche: `standard/frontend.md`).

## Leitplanken (gelten immer)

Das Cookbook ist **nicht sensibel** im Sinne von M1/PLAN G3: Rezepte, Sammlungen, Menüs und Einkaufslisten. Die
einzigen Personendaten sind die Login-Konten (Name, E-Mail, Passwort-Hash, Passkey-Schlüssel, Bild).

- **L1 Datenort:** Postgres (Neon, über Vercel), Bilder in Vercel Blob, die App auf Vercel. Im Datenweg: Vercel,
  Neon, Gmail (Mails über SMTP). Kein Zugriff auf andere Apps der Homebase, nie Schreibzugriff auf `my_finances`
  (PLAN R8).
- **L2 KI:** Eine Cloud-KI bekommt nur Rezeptinhalte (Import, Übersetzung, Erklärungen, Bilder) – nie Konten,
  Adressen oder Namen. KI-Schlüssel liest nur `src/lib/aiConfig.ts` / `aiProviders.ts`, und sie verlassen die App nur zum Anbieter
  (`check:ai-keys`).
  **Agenten sehen nie echte Daten:** keine Produktions-Datenbank, kein Blob-Token, keine Vercel-Logs mit Inhalten.
- **L3 Fake-Daten:** Konten unter `@mobile.test`, sonst Adressen unter `example.test`/`example.com`; Rezept
  „Laab Gai“, Sammlung „Thai-Abend“, Menü „Sommerabend“ – alles aus `scripts/mobile-seed.ts`, in einer lokalen
  Datenbank mit `e2e` im Namen (`scripts/e2e.sh` verweigert alles andere). Platzhalter-Geheimnisse stehen mit Namen
  in `scripts/check-leaks.mjs` und `.gitleaks.toml`.
- **L4 Unveränderlich:** angewandte Migrationen werden nie geändert; neue Migrationen nur additiv – alles, was
  Daten ändert oder löscht, nur mit Moritz. Die Passkey-RP-ID ist `moscookbook.com` (sonst sind alle Passkeys
  ungültig). Die Adresse `moscookbook.com` bleibt kanonisch und läuft nie ab (PLAN E8).
- **L5 Formate:** Zeitpunkte als `DateTime` in UTC, gezeigt in `Europe/Berlin` (`src/lib/formatDate.ts`); Mengen als
  Zahl + Maß (`src/lib/amount.ts`); Texte immer DE und EN (`messages/de.json`, `messages/en.json`, `check:messages`).
- **Logs:** nur über `src/lib/log.ts` (Labels, Fehlerart, Zahlen – nie Text, Adressen, Namen). ESLint verbietet
  `console.*` überall sonst.
- **Login:** Passkeys (RP-ID `moscookbook.com`), Passwort als gehärteter Rückfall (Sperre, Mail bei neuem Passkey,
  pro Konto abschaltbar, Wiederherstellung über den Admin – PLAN L-7); Sitzung im Cookie `__Host-cookbook_session`;
  Schreiben nur mit der Origin der konfigurierten Adresse (`src/lib/accessRules.ts`). Nichts wird mit anderen Apps
  geteilt; die zentrale Anmeldung (`docs/homebase/mos-login.md`, aus bis `MOS_CLIENT_SECRET` gesetzt ist) bestätigt nur, wer jemand ist.
- **Keine Klicks bei Anbietern:** Domain, DNS, Vercel, Branch-Schutz, Käufe macht Moritz.

## Ausnahme von M15 (Adresse)

M15 verlangt `<app>.<domain>`, also `cookbook.momacher.com`. Das Cookbook bleibt **unter `moscookbook.com`**
(Moritz, PLAN E8): die Passkeys gehören zur RP-ID `moscookbook.com` – ein Umzug machte jeden ungültig –, und Adresse,
Mail und Name heißen gleich. `cookbook.momacher.com` leitet nur weiter (308, gleicher Pfad und Query, kein Cookie,
kein Login; `next.config.ts`, Test `scripts/e2e-hosts.mjs`). Die Adresse ist im Code fest
(`CANONICAL_SITE_URL` in `src/lib/siteUrl.ts`), in Produktion zählt keine Einstellung. Folge: `moscookbook.com` darf
nie auslaufen – Auto-Verlängerung und Registrar-Sperre wie bei der Homebase-Domain (Checkliste bei Moritz).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run check` | **Prüfsignal jeder Schleife**: Format, Lint, Typen, Unit, eigene Prüfungen (Sprachen, Kontrast, Design, Backup, Karte …), Leck-Scan, gitleaks, Audit, Build + Leck-Scan im Build, E2E (Cookie, Herkunft, Handy, Login-Rückfall, axe + Überlauf, Lader, Hauptabläufe) |
| `npm run check:e2e` | nur die E2E (braucht Build + lokalen Postgres); `E2E_ONLY=e2e-axe` für einen Schritt, `E2E_SHOTS=1` für die Bildmatrix |
| `npm run dev` | Entwicklungsserver |
| `npm run verify` | die alte, kürzere Prüfung (ohne Build und E2E) |

## Struktur

- `src/app/[locale]/` – Seiten (DE/EN), `src/app/api/` – Routen; `src/components/`, `src/lib/` (Logik, `*Db.ts`
  mit Datenbankzugriff)
- `vendor/mos-design/` – geteiltes Design der Homebase (Tokens, Zeichen), **unveränderte Kopie** mit Lock;
  nie hier bearbeiten – ein Update ist eine neue Kopie samt Lock (`check:mos-design`)
- `prisma/` – Schema und Migrationen; `messages/` – Texte DE/EN
- `scripts/` – Prüfungen (`check-*.mjs`), E2E (`e2e*.mjs`, `mobile-check.mjs`, `shots.mjs`), Seed
- `tests/` – Unit-Tests mit eigenem Harness; **jede Datei in `tests/run.ts` eintragen** (`check:tests` prüft das)
- `docs/homebase/` – Inventar und Prüfer-Befunde der Aufnahme in die Homebase; `loop/` – Schleifen
- Detailregeln zu Import, Zutaten und Handy: `.agents/rules/cookbook-rules.md` (gelten weiter)

## Umgebung (Cloud-Sitzungen)

- `gh` nur als `env -u GH_TOKEN gh api …` (REST).
- Postgres 16 lokal: `service postgresql start`, Nutzer/Passwort `postgres`, Datenbank `cookbook_e2e`.
- Playwright 1.63.0 gepinnt (passt zum vorinstallierten Chromium); nie `playwright install` in der Sitzung.
- Nach Schemaänderungen `npx prisma generate`.

## Arbeitsweise

- Vor Änderungen die aktuelle `loop/LOOP-<n>.md` lesen; Fortschritt in `PROGRESS-<n>.md`.
- Tests vor der Implementierung, wo möglich; jeder Test einmal rot gesehen (Gegenprobe). Golden-Sets nach dem
  Schreiben nicht an den Code anpassen.
- Neue Abhängigkeiten nur mit Begründung, in PROGRESS notieren; exakt pinnen.
- Systemisch beheben: die Ursache und alle gleichartigen Stellen, mit einer Prüfung, die es künftig verhindert.
- Texte immer in DE und EN.
