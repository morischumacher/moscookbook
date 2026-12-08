#!/usr/bin/env bash
# Installiert eine gepinnte gitleaks-Version nach .tools/ und prüft die SHA-256.
# Idempotent: tut nichts, wenn die richtige Version schon da ist.
set -euo pipefail

VERSION="8.24.2"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/.tools"
BIN="$DEST/gitleaks"

if [[ -x "$BIN" ]] && "$BIN" version 2>/dev/null | grep -q "$VERSION"; then
	exit 0
fi

case "$(uname -s)-$(uname -m)" in
	Linux-x86_64) PLATFORM="linux_x64"; SHA="fa0500f6b7e41d28791ebc680f5dd9899cd42b58629218a5f041efa899151a8e" ;;
	Darwin-arm64) PLATFORM="darwin_arm64"; SHA="90d13686937ac7429b97a3acbf1e1d0ce90d92ae2d0cf46a690bd8ae5230bea0" ;;
	Darwin-x86_64) PLATFORM="darwin_x64"; SHA="bc3c46f8039ba716ba8461fa6745c9d1cfb90ca2f5f881d8d0cf66b7ba7b742c" ;;
	*) echo "install-gitleaks: Plattform $(uname -s)-$(uname -m) nicht unterstützt" >&2; exit 1 ;;
esac

ARCHIVE="gitleaks_${VERSION}_${PLATFORM}.tar.gz"
URL="https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${ARCHIVE}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

curl -fsSL "$URL" -o "$TMP/$ARCHIVE"
if command -v sha256sum >/dev/null; then
	ACTUAL="$(sha256sum "$TMP/$ARCHIVE" | cut -d' ' -f1)"
else
	ACTUAL="$(shasum -a 256 "$TMP/$ARCHIVE" | cut -d' ' -f1)"
fi
if [[ "$ACTUAL" != "$SHA" ]]; then
	echo "install-gitleaks: Prüfsumme falsch ($ACTUAL), Abbruch" >&2
	exit 1
fi

mkdir -p "$DEST"
tar -xzf "$TMP/$ARCHIVE" -C "$TMP" gitleaks
mv "$TMP/gitleaks" "$BIN"
chmod +x "$BIN"
