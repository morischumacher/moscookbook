# Progress – Loop 2 (QR-Codes)

Spec: `loop/LOOP-2.md`. **Status:** Entwurf, wartet auf Moritz (offene Fragen, Freigabe). Noch keine Iteration.

## DoD-Status

| Punkt | Status | Beleg |
|---|---|---|
| D1 Erzeuger | offen | |
| D2 Rücklesen + Härtetest | offen | |
| D3 Kontrast | offen | |
| D4 Zugriff | offen | |
| D5 Kurze Adresse | offen | |
| D6 API | offen | |
| D7 Dialog + Export | offen | |
| D8 Ausdruck mit/ohne QR | offen | |
| D9 Zutaten-Liste | offen | |
| D10 Texte, a11y, mobil | offen | |
| D11 Logs | offen | |
| D12 Check + Prüfer | offen | |
| D13 Moritz scannt | offen | |

## Vorarbeit (vor der Spec, 2026-12-11, im Chat)

- Muster gerendert und mit jsQR zurückgelesen (sauber + 8 Seeds verkleinert/kontrastarm/verrauscht), Skripte nur im
  Scratchpad der Sitzung (nicht im Repo). Ergebnisse, die in die Spec eingeflossen sind:
  - Ecken `#ff4a0e` 0/8, Ecken `#C73500` 4/8, eckig ohne Logo 8/8.
  - Etikett auf Weiß, kurze Adresse: 6–8/8; gleiche Gestaltung mit langer Adresse: 1/8.
  - Punkte-Module: jsQR scheitert am sauberen Bild (bekannte jsQR-Schwäche), daher verworfen.
  - Halftone-Auster: sauber lesbar, schwer 0/8 ⇒ vertagt.
- Moritz: „einfach einen normalen“ ⇒ Variante B + Etikett.

## Abhängigkeiten (Begründung)

| Paket | Version | Warum |
|---|---|---|
| `qrcode` | 1.5.4 | QR-Kodierung (Reed-Solomon, Masken); selbst schreiben = mehr Fehlerquellen |
| `jsqr` (dev) | 1.4.0 | Rücklesen in `check:qr` |

## Iterationslog

_(noch keine)_

## Fragen an Moritz (mit Voreinstellung)

Siehe `LOOP-2.md` → „Offene Fragen“.
