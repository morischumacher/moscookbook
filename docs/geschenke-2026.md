# Weihnachts-Gläser 2026 – so kommen sie ins Cookbook

Drei Gläser, drei Sammlungen, drei QR-Codes. Inhalt: `content/geschenke-2026.json`. Technik: `loop/LOOP-3.md`.

| Glas | Sammlung | Rezepte |
|---|---|---|
| Salzzitronen | Marokkanische Salzzitronen | Marokkanische Salzzitronen, Hähnchen mit Salzzitronen und Oliven (beide neu) |
| Chiliöl | Crispy Chiliöl | Crispy Chiliöl, Sesame Noodles (beide aus dem Cookbook wählen); Tipp „Spiegelei mit Chiliöl“ in der Beschreibung |
| Furikake | Furikake | Furikake, Onigiri mit Furikake und Umeboshi (beide neu) |

## Schritte (Moritz)

1. Branch `claude/eager-cray-qqr36t` mergen; Vercel baut und wendet die Migration `0072_qr_link` an (additiv).
2. Rezepte, die gewählt werden, müssen im Cookbook stehen und dürfen kein Entwurf und nicht „nur ich“ sein:
   „Crispy Chiliöl“ und „Sesame Noodles“. Privat (nicht öffentlich) ist in Ordnung – über den Code sind
   sie trotzdem lesbar.
3. (Optional) Den Tipp „Spiegelei mit Chiliöl“ auch ins Rezept „Crispy Chiliöl“ schreiben; in der Sammlung steht
   er schon (bestehende Rezepte ändert das Paket nie).
4. Admin → „Paket einspielen“ → `content/geschenke-2026.json` wählen.
5. In der Vorschau für jede Auswahl das passende Rezept wählen und „3 Sammlungen anlegen“ drücken.
6. Jede Sammlung öffnen und lesen. Neue Rezepte sind privat und kein Entwurf; über den Code sieht man sie ohne Konto.
7. In der Sammlung „QR-Code“ → Form (Etikett oder schlicht), Größe (3, 5 oder 8 cm), Beschriftung → PNG/SVG laden
   oder direkt drucken.
8. Ein Etikett drucken und mit dem iPhone scannen – ohne Login (privates Fenster). Das ist die eigentliche Probe:
   der Härtetest im Code ist nur ein Modell.
9. Danach alle Etiketten drucken.
10. Den Freigabe-Link der drei Sammlungen **nie** zurückziehen oder neu erzeugen: sonst gelten die gedruckten Codes
    nicht mehr (der Dialog warnt davor).

## Stand des Inhalts

- Alle Rezepte von Moritz sind drin (Salzzitronen, Hähnchen nach seiner Methode, Furikake, Onigiri), jeweils DE + EN.
- Steht schon ein Rezept mit gleichem Titel im Cookbook (z. B. „Marokkanische Salzzitronen“), nimmt das Paket
  dieses statt der Fassung aus der Datei.
