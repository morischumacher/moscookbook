#!/usr/bin/env bash
# Build für den Prüfbefehl: Platzhalter, wo nichts gesetzt ist – der Build verbindet sich mit nichts.
set -euo pipefail
export POSTGRES_PRISMA_URL="${POSTGRES_PRISMA_URL:-postgresql://ci:ci@localhost:5432/ci}"
export POSTGRES_URL_NON_POOLING="${POSTGRES_URL_NON_POOLING:-postgresql://ci:ci@localhost:5432/ci}"
export SECRET_COOKIE_PASSWORD="${SECRET_COOKIE_PASSWORD:-ci-placeholder-secret-at-least-32-characters}"
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://example.com}"
npx next build
