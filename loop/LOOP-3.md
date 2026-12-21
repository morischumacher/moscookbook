# Loop 3 – Rezepte als Zutat automatisch verlinken

Wunsch Moritz (2026-12-21): „wenn Rezepte als Zutaten wiederum andere Rezepte verwenden, dass die verlinkt sind“.
Art: software (Logik + UI), klein. Methode: Skill `loop-engineering`.

**Auslegung:** Verlinken von Hand gibt es schon (Rezept-Formular: Zutat → Rezept wählen, `linkedRecipeId`). Neu: Heißt
eine Zutat **genau** wie ein Rezept des Kochbuchs, ist sie auf der Rezeptseite verlinkt – beim Anzeigen berechnet,
**ohne** Daten zu ändern (L4). Eine Verknüpfung von Hand hat Vorrang.

## Ziel
Auf der Rezeptseite (im Kochbuch, angemeldet) führt jede Zutat, deren Name ein sichtbares Rezept bezeichnet, zu diesem
Rezept – ohne Fehltreffer bei ähnlichen Namen.

## Definition of Done
- [x] T1 Regeln als Tests **vor** dem Code (`tests/recipeAutoLink.test.ts`), Gegenprobe rot:
  - gleicher Name, Groß/Klein egal; Zubereitung/Notiz/„optional“ egal („Kimchi, gehackt (optional)“ → „Kimchi“);
  - Rezepttitel bis Klammer/Komma („Kimchi-Pfannkuchen (Kimchijeon)“ ↔ Zutat „Kimchi-Pfannkuchen“);
  - Titel der Übersetzung zählt in ihrer Sprache;
  - kein Treffer bei Teilwörtern („Reis“ ≠ „Klebreis“), nie das Rezept selbst, zwei gleichnamige Rezepte ⇒ keiner;
  - Alternativen („Kimchi oder Sauerkraut“) ⇒ die Hauptzutat zählt.
- [x] T2 Nur sichtbare Rezepte (keine Entwürfe; „nur ich“ nur für Admins), nur im Kochbuch selbst (nicht auf geteilten
      Seiten) – wie die Verknüpfung von Hand. Verknüpfung von Hand hat Vorrang.
- [x] T3 E2E: Seed hat ein Rezept, das ein anderes als Zutat nennt; der Link führt dorthin.
- [x] T4 `npm run check` grün, CI grün.

## Grenzen
L1–L5; keine Migration, keine Datenänderung; Fake-Daten aus `scripts/mobile-seed.ts`.

## Abbruch
DoD erfüllt; oder eine Regel braucht Moritz (Geschmack: z. B. Mehrzahl „Tortillas“ ↔ „Tortilla“ – Voreinstellung:
nur exakt).

## Fortschritt (klein genug für eine Datei)
- It. 1 (2026-12-21, Kontingent 0.46): Tests zuerst (`tests/recipeAutoLink.test.ts`, 20 Fälle) – gegen eine leere Hülle
  12× rot. `src/lib/recipeAutoLink.ts` (nur gleicher Name; Titel bis Klammer/Komma; Übersetzungstitel in ihrer
  Sprache; nie sich selbst; zwei gleichnamige ⇒ keiner; keine Entwürfe, „nur ich“ nur Admin). Mutationen: 3 von 3 rot.
- Eingebaut in `RecipeArticle` (`withAutoLinks`): nur im Kochbuch, nur Zeilen ohne Verknüpfung von Hand, beim Lesen
  berechnet, keine Datenänderung. Die Sichtbarkeitsregel der bestehenden Verknüpfung gilt weiter.
- E2E „Rezept als Zutat verlinkt“: das im Ablauf angelegte Rezept nennt „Laab Gai“ als Zutat ⇒ Link führt zu
  `/recipe/laab-gai`. Gegenprobe (Automatik aus) rot mit „not linked“.
- Lektion: Gegenprobe mit `git stash` auf unsauberem Stand ⇒ Konflikt beim Zurückholen; vorher committen.
- `npm run check` grün (T4: CI nach Push).
- Restrisiko: lädt je Rezeptseite alle sichtbaren Rezepte (Titel) – bei heutiger Größe unkritisch; Mehrzahl/
  Schreibvarianten („Tortillas“ ↔ „Tortilla“) werden bewusst nicht verlinkt (Voreinstellung: nur exakt).
