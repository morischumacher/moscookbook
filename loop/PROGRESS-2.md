# Fortschritt Loop 2 – Design momacher

## Fragen an Moritz (mit Voreinstellung – die Schleife läuft damit weiter)
1. **Ziel** wie in LOOP-2 vorgeschlagen? – Voreinstellung: gilt.
2. **Ecken:** Knöpfe, Felder und Chips werden eckig (4 px) statt rund. Rund bleiben nur Profilbild und der
   Herz-Knopf auf Fotos. – Voreinstellung: so.
3. **Rezeptfotos** in Liste und Rezept: ohne runde Ecken (eckig wie das System). – Voreinstellung: eckig.
4. **Serifenschrift** (kursive Beschreibungen) fällt weg, das System kennt nur Instrument Sans + Plex Mono. –
   Voreinstellung: fällt weg.
5. **Ladeanimation L2** (wachsende Auster) bleibt wie sie ist, nur in den neuen Farben. – Voreinstellung: bleibt.

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| A1–A6 | offen | |
| B1–B2 | offen | |
| C1–C6 | offen | |
| D1–D4 | offen | |

## Wochenkontingent
| Zeitpunkt | seven_day |
|---|---|
| Start 2026-12-21 | 0.24 |

## Iterationen

### It. 0 – Spec
- Homebase `7377be2` nur lesend geholt; Skill momacher-design v1.2, `momacher.css`, Marks, Lock, check-look gelesen.
- Befund: `check-look.ts` prüft `.css/.svelte/.html` – das Cookbook schreibt fast alles als Tailwind-Klassen in
  `.tsx` (≈ 280× `rounded-`, 17× `shadow`, 36× `text-center`, 775 Schriftgrößen-Klassen). Plan: die Tailwind-Skala
  selbst auf die Stufen legen (wirkt überall), check-look unverändert für CSS, eine kleine Zusatzprüfung für Klassen.

## Vorschläge für die Homebase
- check-look kennt keine Tailwind-/JSX-Klassen (siehe It. 0).

## Prüfer-Runden
| Runde | Blocker | Mittel | Klein | Frage |
|---|---|---|---|---|

## Restrisiko
- (offen)
