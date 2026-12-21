# Progress – Loop 3 (Weihnachts-Geschenke)

Spec: `loop/LOOP-3.md`. Branch: `claude/eager-cray-qqr36t` (von `main`, `e39450c`).

## Stand

- 2026-12-21: Spec geschrieben, wartet auf Freigabe und die Antworten zu Gerichten, Salz und Zitronen.
  - Grundlage: Gespräch in dieser Sitzung, der QR-Plan (`claude/wizardly-noether-z3pzag`, `loop/LOOP-2.md`) und das Design momacher (Homebase `7377be2`, Branch `claude/momacher-design`).

## Iterationen

(noch keine)

## Abhängigkeiten

- `qrcode@1.5.4`: QR-Kodierung. Reed-Solomon und Masken selbst zu schreiben wären mehr Fehlerquellen als Nutzen.
- `jsqr@1.4.0` (dev): Codes in `check:qr` zurücklesen.

## Offene Punkte / Restrisiken

- Inhalt: Agenten sehen die Produktion nicht. Die vier Geschenk-Rezepte ordnet Moritz beim Einspielen selbst zu (G7, G12).
