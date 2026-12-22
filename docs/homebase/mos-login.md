# „Mit Mo’s Konto anmelden“ (Homebase Loop 6, A4)

Die zentrale Anmeldung `auth.momacher.com` sagt, **wer** jemand ist; die Sitzung bleibt die eigene des Cookbooks. Aus, bis
`MOS_CLIENT_SECRET` gesetzt ist. Passwort und Passkeys bleiben immer als Ersatzweg. Es entsteht nie ein neues Konto: hinein
kommt nur, wessen bestätigte Adresse schon eines hat – das ist Moritz, alle anderen melden sich an wie bisher.

- Weg: `/api/auth/mos` → Zentrale → `/api/auth/mos-callback` (`src/lib/mosLogin.ts`). PKCE, `state`, `nonce` und Signatur
  prüft `openid-client` (neue Abhängigkeit, exakt gepinnt: zertifizierte OpenID-Bibliothek statt eigenem Krypto-Code).
- Der Versuch liegt in einem eigenen versiegelten Cookie (`__Host-cookbook_mos`, 10 Minuten). Im Sitzungs-Cookie ginge er
  verloren, weil die Login-Seite nebenbei nach Passkeys fragt und es neu schreibt.
- Der Service Worker nutzt für nicht gespeicherte Seiten die schon geladene Antwort. Vorher fragte der Browser zweimal, und der
  Einmal-Code war beim zweiten Mal verbraucht.
- Tests: `tests/mosLogin.test.ts`, `scripts/e2e-mos.mjs` (gespielte Zentrale, 11 abgelehnte Fälle). Mit der echten Zentrale: im
  Homebase-Repo `auth/lab/cookbook.lab.ts`.
- Einrichten (Moritz): Homebase `docs/auth-einrichtung.md`, Schritt 7.
