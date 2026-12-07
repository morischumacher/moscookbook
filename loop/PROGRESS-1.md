# Fortschritt Loop 1 – Cookbook aufnehmen

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| Spec | ZIEL + PRÜFSIGNAL von Moritz (2026-12-07); Wortlaut ZIEL und Frage 5 mit Voreinstellung | `LOOP-1.md` |
| A1–A12, B1–B5, C1–C6, D1–D7 | offen | |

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

## Fragen an Moritz (mit Voreinstellung)
Siehe `LOOP-1.md`, „Offene Fragen“.

## Neue Abhängigkeiten
- (noch keine)

## Prüfer-Runden
| Runde | Befunde | davon KRITISCH | Frage |
|---|---|---|---|

## Restrisiko
- Inventar nur gelesen, nichts ausgeführt (`npm ci`/`verify` noch nicht gelaufen).
