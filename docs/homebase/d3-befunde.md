# D3 – Prüfung des bestehenden Codes (Loop 1)

Frischer Code-Prüfer (Subagent, nur lesend) über den **ganzen** Bestand, nicht den Diff: API, Datenzugriff,
Fehlerwege, Oberflächen-Zustände. Ergebnis: **0 kritisch, 1 hoch, 5 mittel, 6 niedrig.** Keine Lücke, durch die ein
Mitglied fremde Rezepte, Listen oder Admin-Routen erreicht; Herkunftsprüfung, SSRF-Schutz, Token-Einlösung,
Rate-Limits und Logs bestätigt.

| # | Schwere | Befund | Stand |
|---|---|---|---|
| 1 | HOCH | Passkey-Anmeldung: eine Challenge im Cookie für Autofill, Knopf, zweiten Tab und „Passkey hinzufügen“ – die letzte überschrieb die anderen; Autofill-Fehler wurden verschluckt; das Ergebnis lief als Serverfehler in die Meldungen | **behoben** (It. 14): bis zu 4 offene Challenges je Cookie, die passende wird über `clientDataJSON` gefunden und verbraucht (`keepChallenge`/`spendChallenge`); unpassend/abgelaufen ⇒ 400 `stale`, kein Serverfehler; Client mit Generationen, Autofill-Fehler sichtbar, Autofill startet nach jedem Ende und alle 4 min neu. Tests: Unit (rot ohne Fix), E2E „zweiter Tab“ (ohne Fix 401) |
| 2 | MITTEL | Passwort-Anmeldung aus (L-7): eine schon offene Sitzung mit dem alten Passwort blieb gültig und konnte damit Passkey, Adresse, Löschung bestätigen | **behoben**: Abschalten meldet alle anderen Geräte ab (`sessionVersion`), dieses bleibt. E2E: zweite Sitzung danach 401 (ohne Fix 200) |
| 3 | MITTEL | Wettlauf um den letzten Anmeldeweg (zwei Entfernungen, oder „aus“ + „entfernen“) in Postgres-Standard-Isolation | **behoben**: Kontozeile `FOR UPDATE` in beiden Transaktionen. E2E: bei gesperrter Zeile wartet die Entfernung (ohne Fix nicht) |
| 4 | MITTEL | Push an ntfy.sh (wenn `NTFY_TOPIC` gesetzt) schickt Namen und Text an einen Dritten, der in L1 und der Datenschutzseite fehlt | **behoben** (It. 15, Moritz: „nutze ich nicht“): ntfy ganz entfernt; Test `dataPath` lässt keinen Push-Dienst mehr zu. Tabelle `ActivityEvent` bleibt ungenutzt stehen – löschen ist eine Daten-Migration (L4, Moritz) |
| 5 | MITTEL | EXIF/GPS bleibt in kleinen JPEG/PNG/WebP-Uploads (der Browser kodiert unter 1 MB nicht neu, der Server entfernt nichts) | **behoben** (It. 15): `lib/imageMetadata` entfernt EXIF/GPS, XMP, IPTC, Kommentare, PNG-Text bei jedem Upload (`normaliseUpload`) und bei geteilten Bildern; Drehung und Farbprofil bleiben. Offen: geteilte **HEIC**-Bilder (Frage 12) |
| 6 | NIEDRIG–MITTEL | Blob-Namen für gekochte Fotos/Avatar ohne Zufallsteil (ratbar, Kollision in derselben Millisekunde) | **behoben** (It. 17): alle 8 Uploads mit `addRandomSuffix`; `check:blobs` prüft jedes `put()` |
| 7 | NIEDRIG | Bestätigungsmail bei Adresswechsel als hängendes Promise statt `after()` | **behoben** (It. 17): `after()`; `check:ui-rules` meldet `void f()` in Route-Handlern |
| 8 | NIEDRIG | Einkaufsliste: Entfernen/Abhaken scheitern still (offline, 403 im Link-Modus) | **behoben** (It. 17): Zeile kommt zurück mit Meldung, verweigerter Haken wird zurückgenommen; E2E „Entfernen ohne Netz“ |
| 9 | NIEDRIG | Öffentliche Arbeitsliste: Serverfehler-Texte automatisch öffentlich; veralteter Kommentar in `workToken.ts` | offen (Benutzerfehler aus #1 gehen schon nicht mehr dorthin) |
| 10 | NIEDRIG | Passkey-Liste ohne Lade-/Fehlerzustand | **behoben** (It. 17): Lader und Meldung mit „Nochmal versuchen“; E2E „Liste nicht lesbar“ |
| 11 | NIEDRIG | Passwort-Anmeldung ohne erneute Bestätigung abschaltbar (entsperrtes Handy) | offen; mit #2 abgemildert |
| 12 | NIEDRIG | Konfliktprüfung beim Rezept-Speichern nicht atomar (zwei Admins gleichzeitig) | offen |
