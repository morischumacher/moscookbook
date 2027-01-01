#!/usr/bin/env bash
# Mo's Standard M2/M7: E2E gegen den gebauten Server, mit Fake-Daten in einer lokalen Wegwerf-Datenbank.
#
#   E2E_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/cookbook_e2e  (Voreinstellung)
#
# Setzt die Datenbank zurück – deshalb nur localhost und nur ein Name mit "e2e"; alles andere bricht ab.
# Braucht einen Build (`npm run build`) und einen laufenden Postgres.
set -euo pipefail

DB="${E2E_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/cookbook_e2e}"
HOST="$(node -e 'const u=new URL(process.argv[1]);console.log(u.hostname)' "$DB")"
NAME="$(node -e 'const u=new URL(process.argv[1]);console.log(u.pathname.slice(1))' "$DB")"
if [[ "$HOST" != "localhost" && "$HOST" != "127.0.0.1" ]] || [[ "$NAME" != *e2e* ]]; then
	echo "e2e: verweigert – nur eine lokale Datenbank mit 'e2e' im Namen wird zurückgesetzt." >&2
	exit 1
fi
[[ -d .next ]] || { echo "e2e: kein Build (.next) – erst npm run build." >&2; exit 1; }

export POSTGRES_PRISMA_URL="$DB" POSTGRES_URL_NON_POOLING="$DB"
export SECRET_COOKIE_PASSWORD="${E2E_SESSION_SECRET:-ci-placeholder-secret-at-least-32-characters}"
PORT="${E2E_PORT:-3100}"
export BASE="http://localhost:$PORT"

npx prisma migrate reset --force --skip-seed --skip-generate >/dev/null
VERIFY_SEARCH_URL="$DB" npm run --silent verify:search
npx ts-node --transpile-only --project tests/tsconfig.json scripts/mobile-seed.ts

# Ein Server, der schon auf dem Port läuft, wäre ein alter Stand – dann prüft das hier den falschen Build.
if curl -s -o /dev/null "$BASE/"; then
	echo "e2e: Port $PORT ist schon belegt – alten Server beenden." >&2
	exit 1
fi

# The central sign-in, played by scripts/e2e-mos.mjs on this port (only a local one is accepted).
export MOS_CLIENT_SECRET=fake-mos-client-secret-0000000000000 MOS_ISSUER="http://localhost:${E2E_MOS_PORT:-3199}"

LOG="$(mktemp)"
# Mails go to a file instead of out (the server honours this only when its own address is localhost).
export MAIL_OUTBOX="$(mktemp)"
# Direkt, nicht über npx: sonst beendet das Aufräumen nur den Wrapper, und der Server läuft weiter.
node node_modules/next/dist/bin/next start -p "$PORT" >"$LOG" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true; rm -f "$LOG" "$MAIL_OUTBOX"' EXIT
for _ in $(seq 1 60); do
	curl -s -o /dev/null "$BASE/de/login" && break
	sleep 1
done
curl -s -o /dev/null "$BASE/de/login" || { tail -40 "$LOG"; exit 1; }

# E2E_ONLY=e2e-axe npm run check:e2e – nur ein Schritt (zum Nacharbeiten; das Prüfsignal ist immer alles).
for STEP in e2e-hosts e2e-cookie mobile-check e2e-auth e2e-mos e2e-axe e2e-loader e2e-flows e2e-list e2e-safe e2e-targets e2e-gifts; do
	[[ -n "${E2E_ONLY:-}" && "$E2E_ONLY" != "$STEP" ]] && continue
	node "scripts/$STEP.mjs" || { tail -40 "$LOG"; exit 1; }
done

# Screenshot-Matrix für den UI-Prüfer: E2E_SHOTS=1 npm run check:e2e
if [[ -n "${E2E_SHOTS:-}" ]]; then node scripts/shots.mjs || { tail -40 "$LOG"; exit 1; }; fi
