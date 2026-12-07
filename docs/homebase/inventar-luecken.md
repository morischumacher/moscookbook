# Cookbook – Inventar und Lücken gegen Mo’s Standard (M1–M16)

Stand 2026-12-07, Aufnahme nach `mos-homebase/skills/neue-app-aufnehmen/SKILL.md` (Schritte 2–6). Nur gelesen,
keine Daten angesehen. Quelle der Regeln: `mos-homebase/docs/PLAN.md`, `mos-homebase/standard/README.md` (M1–M15).

## Inventar (Beleg = Datei)

| Punkt | Stand | Beleg |
|---|---|---|
| Stack | Next.js 16, React 19, Prisma 5 + Postgres (Neon), Node 22 | `package.json` |
| Hosting | Vercel `fra1`, live unter moscookbook.com, wöchentlicher Backup-Cron | `vercel.json` |
| Adresse | aus `NEXT_PUBLIC_SITE_URL` (sonst Vercel-Variablen), keine feste Domain im Code | `src/lib/siteUrl.ts` |
| Login | iron-session + Passkeys (SimpleWebAuthn 14) + Passwort (bcrypt), Konten nur mit Einladung | `src/lib/session.ts`, `src/lib/passkeys.ts`, `src/app/api/auth/register/route.ts` |
| RP-ID | aus der konfigurierten Adresse ohne `www.`, nicht aus dem Request (außer localhost) | `src/lib/passkeys.ts` |
| Cookie | `mos_cookbook_session`, HttpOnly, `SameSite=Lax`, Path=/, Secure nur in Produktion, 14 Tage | `src/lib/session.ts` |
| Origin-Prüfung | blockt `Sec-Fetch-Site: cross-site`; Origin ≠ Host ⇒ blockiert; **fehlende Origin ⇒ erlaubt**; Host aus `x-forwarded-host`/`host` (Request) | `src/lib/accessRules.ts` `isCrossSiteWrite` |
| Öffentlich/privat | Pfad-Regeln mit Tests | `src/lib/accessRules.ts`, `tests/access.test.ts` |
| Sprachen | EN/DE über next-intl, `check:messages` | `messages/`, `scripts/check-messages.mjs` |
| Design | eigene Tokens, `check:design` (Farben nur aus Tokens), `check:tokens`, `check:contrast`, Auster `oysterMark.ts` | `scripts/`, `src/lib/oysterMark.ts` |
| Impressum/Datenschutz | eigene Seiten `/imprint`, `/privacy` (EN/DE) **mit echten Angaben**, Fuß verlinkt sie | `src/app/[locale]/imprint`, `messages/*.json` `Legal` |
| Prüfbefehl | `npm run verify`: 12 Eigenprüfungen, Lint (0 Warnungen), Tests (106 Dateien), Typen – kein Format, kein E2E/axe, kein gitleaks | `package.json` |
| CI | GitHub Actions, Schritte einzeln (nicht `verify`), Postgres-Dienst, Migrationen, Build, Handy-Check (Playwright, Überlauf, Tippziele); keine `permissions:`, kein `npm audit` | `.github/workflows/ci.yml` |
| Secrets | `.env*` in `.gitignore`, `.env.example`; `check:secrets` prüft nur „KI-Schlüssel an einer Stelle“; kein gitleaks, kein Hook | `.gitignore`, `scripts/check-secrets.mjs` |
| Agenten-Doku | `AGENTS.md`, `.agents/rules/cookbook-rules.md`; keine `CLAUDE.md` | Wurzel |
| Loop-Dateien | keine (dieses Verzeichnis ist das erste) | – |
| Logs | 24 `console.*`-Aufrufe außerhalb der Tests, Fehlerberichte über `errorReport.ts` | `grep` |

## Einstufung, Name, Zeichen, Farbe (Schritte 3–5)

- **Nicht sensibel** – von Moritz bestätigt (PLAN E10). Daher Subdomain, `visibility: public-parts` (PLAN §4).
- **Name** „Cookbook“, Subdomain `cookbook` (PLAN §1, E13) – im Cookbook selbst heißt die Marke noch „mo'scookbook“ /
  `RP_NAME = "Mo'sCookbook"` ⇒ Lücke L-Name.
- **Zeichen:** Auster unverändert (PLAN §5, E2), steht schon als `MARKS.cookbook` in `mos-homebase/vendor/marks.js`.
- **Farbe:** steht schon in `mos-homebase/apps.json` und `vendor/tokens.css` (`#c73500` / `#ff6a36`). Schritt 5
  entfällt damit – keine Wahl nötig.
- **apps.json:** Eintrag vorhanden, `live: false`, `legacyDomains: ["moscookbook.com"]` (Schritt 8 nur noch `live`).

## Lücken (✓ erfüllt, ~ teilweise, ✗ fehlt, ? erst beim Ausführen prüfbar)

Reihenfolge nach Risiko: Secrets/CI → Login → Domain → Design → Sprachen. Aufwand k/m/g.

| # | M | Stand | Lücke | Aufwand |
|---|---|---|---|---|
| 1 | M4 Secrets | ~ | gitleaks gepinnt in `.tools/` + Pre-Commit-Hook + `check:secrets` in `check`; Gegenprobe Fake-Schlüssel | k |
| 2 | M5 Leck-Scan | ✗ | Scan Repo + Build (`.next/`) auf Session-Secret-Muster, echte Nutzer-E-Mails (nur `@example.*` erlaubt), Blob-Tokens (`vercel_blob_rw_`), DB-URLs mit Passwort; abgeleitete Formen | m |
| 3 | M2 Prüfbefehl | ~ | `npm run check` = Format → Lint → Typen → Unit → E2E → Leck → Secrets → Design → Sprachen, hart verkettet; `verify` bleibt als Teil. Format: Prettier fehlt (s. Auslegung A1) | m |
| 4 | M3 CI | ~ | CI ruft denselben Befehl; `permissions: contents: read`; Branch-Schutz „CI grün“ auf `main` (Moritz klickt) | k |
| 5 | M13 Abhängigkeiten | ~ | Lockfile ✓; `npm audit --audit-level=high` in CI ✗ | k |
| 6 | M6 Logs | ? | erst prüfen: 24 `console.*` – Allowlist-Logger + Test + Lint-Regel | ? |
| 7 | M10 L-3 | ✗ | Cookie `__Host-cookbook_session` (Secure, Path=/, ohne Domain); alte Sitzungen enden einmal | k |
| 8 | M10 L-5 | ~ | Origin exakt gegen den **konfigurierten** Host, nicht den Request-Host; fehlende Origin bei Schreibzugriff ⇒ ablehnen (außer `Sec-Fetch-Site: same-origin`) | k |
| 9 | M10 L-7 | ~ | Rate-Limit ✓ (`rateLimit.ts`); Sperre nach Fehlversuchen ?; Mail bei neuem Passkey ✗; Passwort je Konto abschaltbar ✗; Wiederherstellung per Neu-Einladung ? | m |
| 10 | M10 Umzug | – | entfällt: moscookbook.com bleibt kanonisch, RP-ID unverändert (E8); nur Test, dass sie fest bleibt | k |
| 11 | M15 Domain | ✗ | moscookbook.com kanonisch, `cookbook.momacher.com` 308 dorthin (E8) – M15-Ausnahme mit Begründung in CLAUDE.md; Domain darf nie auslaufen | k |
| 12 | M7 E2E | ~ | Handy-Check ✓ (Überlauf); fehlt: axe 0 Verstöße 390×844 + 1280×800, hell+dunkel, Ersatzschrift, gegen den Build | g |
| 13 | M8 Design | ~ | `vendor/mos-design/` (Kopie + Lock + Prüfsumme); Name kollidiert mit bestehendem `check:design` ⇒ umbenennen; Lader L2 „Wachsen“ mit Auster | m |
| 14 | M1/M11 | ~ | `CLAUDE.md` mit Daten-Leitplanken (Vorlage Homebase), `AGENTS.md` verweist darauf | k |
| 15 | M12 | ✗ | diese Schleife | – |
| 16 | Name | ✗ | „mo'scookbook“ → „Cookbook“ in Titeln, `RP_NAME`, Manifest (E13) | k |
| 17 | Impressum | ~ | Fuß verlinkt `https://momacher.com/imprint` und `/privacy` (E14); alte Seiten 308 dorthin, sobald dort gefüllt | k |
| 18 | M16 Bedienung | ? | Niveau Finances (E15): Checkliste aus Finances, erste Messung, Bestands-Prüfung, E2E je Ablauf, Lader überall | g |
| 19 | M9 | ✓ | – | – |
| 20 | M14 | ✓ | – | – |

Gilt nicht: keine.

## Vertagt (nicht in dieser Schleife)

- UI auf die Homebase-Tokens umstellen (Design-Übernahme) – PLAN §7 Schleife 5.
- Zentrale Anmeldung `auth.momacher.com` – PLAN §7 Schleife 7.
