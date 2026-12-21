# Progress – Loop 3 (Weihnachts-Geschenke)

Spec: `loop/LOOP-3.md`. Branch: `claude/eager-cray-qqr36t` (von `main`, `e39450c`).

## Stand

- 2026-12-21: Spec geschrieben. Moritz: drei Gläser (Salzzitronen + Hühnchen, Chiliöl + Sesame Noodles, Furikake allein mit Tipps), Rezepte liefert er nach. Code startet vorher.
  - Grundlage: Gespräch in dieser Sitzung, der QR-Plan (`claude/wizardly-noether-z3pzag`, `loop/LOOP-2.md`) und das Design momacher (Homebase `7377be2`, Branch `claude/momacher-design`).

## Iterationen

1. **G1** Rezepte über die Sammlung lesen: `/c/<token>/r/<slug>` (`lib/collectionShareRead.ts`), Kacheln der geteilten Sammlung verlinken dorthin. Unit-Gegenprobe: Entwurf-Filter entfernt ⇒ rot.
2. **G3/G4** QR-Erzeuger `lib/qrSvg.ts` (Etikett und schlicht, Auster, Ecken in `#C73500`) und `check:qr`: Kontrast, Logo-Anteil, Rücklesen mit jsQR (sauber und „hart“). Gegenprobe `QR_CHECK_COUNTER=1` (Module orange) ⇒ rot (Kontrast 3,37).
3. **G5** `QrLink` (Migration 0072, additiv), `/q/<code>` ⇒ 307 auf Sammlung oder (bei genau einem Rezept) direkt aufs Rezept; zurückgezogener/erneuerter Link ⇒ „Dieser Code gilt nicht mehr“. Gegenprobe Token-Vergleich ⇒ rot.
4. **G6/G2** QR-Dialog in der Sammlung (SVG, PNG, Drucken; Größen 3/5/8 cm), Warnung vor dem Zurückziehen, Hinweis „per Link geteilt“.
5. **G7** Paket einspielen (`/admin/packages`, `lib/giftPackage*.ts`), `content/geschenke-2026.json`. Gegenprobe Mengenregel ⇒ rot.
6. **E2E** `scripts/e2e-gifts.mjs` (13 Abläufe: Gast ohne Konto, Entwurf/`onlyMe` unsichtbar, kein Session-Cookie, QR-Weiterleitung, Zurückziehen, Paket, Mitglied 401). `npm run check` grün bis auf den Audit (s. u.).
7. **Inhalt** Moritz' Rezepte eingetragen: Hähnchen mit Salzzitronen (Keulen statt ganzem Huhn, Schritte nach Moritz' Methode), Furikake, Onigiri mit Furikake und Umeboshi; Tipps zu Salzzitronen in der Sammlungsbeschreibung, Couscous-Tipp im Hähnchen. Unit-Test: das Paket ist gültig, jedes Rezept auch auf Englisch.

## Entscheidungen und Abweichungen

- **Härtetest QR:** Das Rauschmodell war erst falsch (Rauschen pro Pixel ohne Unschärfe bestrafte große Drucke). Jetzt fest 34–42 px/cm, Unschärfe 0,7 px, Kontrast halbiert, Rauschen ±20, 8 Läufe, ≥ 7/8. Gemessen: ±40 ⇒ Etiketten 0–3/8, ±30 ⇒ Etiketten mit Zeile 5–6/8, ±20 ⇒ alles 8/8. Ehrlich: das ist ein Modell. Den Ausschlag gibt Moritz' iPhone-Scan am gedruckten Etikett (G12).
- **Größe** = Seitenlänge des Codes; das Etikett ist um den Rand breiter (Code = 84 % der Breite).
- **`QrLink` nicht im Backup** (`check-backup` `NOT_BACKED_UP`): Share-Tokens sind es auch nicht; nach einer Wiederherstellung gelten gedruckte Codes nicht mehr.
- **401 statt 403** für Nicht-Admins (Konvention von `requireAdmin`).
- **Paket idempotent über den Titel**, kein eigenes Herkunftszeichen: Sammlung mit gleichem Titel ⇒ „gibt es schon“, Rezept mit gleichem Titel ⇒ wiederverwendet.
- **Die „gilt nicht mehr“-Seite** antwortet wie alle gestreamten Seiten mit 200.

## Abhängigkeiten

- `qrcode@1.5.4`: QR-Kodierung. Reed-Solomon und Masken selbst zu schreiben wären mehr Fehlerquellen als Nutzen.
- `jsqr@1.4.0` (dev): Codes in `check:qr` zurücklesen.

- **CI rot, lokal grün:** `tests/fixtures/` ist absichtlich gitignored (fremde Seiten); die Fake-Paketdatei lag dort und kam nie ins Repo. Jetzt `tests/packages/`. `check:tests` prüft neu, dass jede Datei, die ein Test oder eine E2E namentlich liest, existiert und nicht ignoriert ist (Gegenprobe: rot mit dem alten Pfad).

## Offene Punkte / Restrisiken

- `npm audit` meldet 4 mittlere Funde (css-what, semver), die schon auf `main` bestehen – nicht von `qrcode`/`jsqr`.
- Inhalt komplett: Salzzitronen-Rezept nach Moritz' Angaben (Reifezeit ~4 Wochen aus gängigen Rezepten), Chiliöl-Tipp in der Sammlungsbeschreibung, Furikake-Mengen bestätigt.
- G11: Code-Prüfer gelaufen, keine wichtigen Funde. UI-Prüfer bewusst ausgelassen: das Design baut gerade eine andere Sitzung neu (`claude/momacher-design`); axe, Überlauf und Tipp-Größen prüft die E2E.

- Inhalt: Agenten sehen die Produktion nicht. Die vier Geschenk-Rezepte ordnet Moritz beim Einspielen selbst zu (G7, G12).
