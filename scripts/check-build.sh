#!/usr/bin/env bash
# Build für den Prüfbefehl: Platzhalter, wo nichts gesetzt ist – der Build verbindet sich mit nichts.
set -euo pipefail
export POSTGRES_PRISMA_URL="${POSTGRES_PRISMA_URL:-postgresql://ci:ci@localhost:5432/ci}"
export POSTGRES_URL_NON_POOLING="${POSTGRES_URL_NON_POOLING:-postgresql://ci:ci@localhost:5432/ci}"
export SECRET_COOKIE_PASSWORD="${SECRET_COOKIE_PASSWORD:-ci-placeholder-secret-at-least-32-characters}"
# localhost: the E2E server is then its own configured origin (L-5 compares against the configuration).
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-http://localhost:${E2E_PORT:-3100}}"
npx next build
