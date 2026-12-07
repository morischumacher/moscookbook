/**
 * PLAN §3 L-7 (Mo's Standard M10): the password as a fallback, hardened – at the built server.
 *
 *   BASE=http://localhost:3100 MAIL_OUTBOX=/tmp/outbox.jsonl node scripts/e2e-auth.mjs
 *
 * Run by scripts/e2e.sh with the fake accounts of scripts/mobile-seed.ts. MAIL_OUTBOX is where the
 * server writes mails instead of sending them (only when its own address is localhost).
 *
 *   1. lockout: twenty wrong passwords lock the account, even the right one from a fresh address
 *   2. a new passkey sends a mail
 *   3. password sign-in can be switched off once a passkey exists; then the password is refused, the
 *      passkey still works, "forgot password" sends nothing, an earlier reset link is dead, and the
 *      last passkey cannot be removed
 *   4. switching it off without a passkey is refused
 *   5. recovery: the admin switches password sign-in back on
 */
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const OUTBOX = process.env.MAIL_OUTBOX;
const problems = [];
const expect = (ok, what) => {
    if (!ok) problems.push(what);
};

const mails = () =>
    OUTBOX && existsSync(OUTBOX)
        ? readFileSync(OUTBOX, 'utf8')
              .split('\n')
              .filter(Boolean)
              .map((l) => JSON.parse(l))
        : [];

let fakeIp = 10;
const login = (email, password, ip = `198.51.100.${fakeIp++}`) =>
    fetch(`${BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE, 'x-forwarded-for': ip },
        body: JSON.stringify({ email, password }),
    });

// 1. Lockout -------------------------------------------------------------------------------------
for (let i = 0; i < 20; i++) await login('locked@mobile.test', `wrong-${i}`);
const afterLock = await login('locked@mobile.test', PASSWORD);
expect(
    afterLock.status === 429,
    `lockout: the right password after 20 wrong ones answered ${afterLock.status}, not 429`
);

// 2.–3. Passkey, mail, password off ------------------------------------------------------------
expect(Boolean(OUTBOX), 'MAIL_OUTBOX is not set – the mail checks cannot run');

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'de-DE' });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('WebAuthn.enable');
await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
    },
});

async function signInWithPassword(email) {
    await page.goto(`${BASE}/de/login`);
    await page.fill('input[type=email]', email);
    await page.fill('input[type=password]', PASSWORD);
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 });
}

const before = mails().length;
await signInWithPassword('keys@mobile.test');
await page.goto(`${BASE}/de/account`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Passkey hinzufügen' }).click();
await page.locator('#passkey-password').fill(PASSWORD);
await page.getByRole('button', { name: 'Passkey erstellen' }).click();
await page.getByText('Passkey gespeichert', { exact: false }).waitFor({ timeout: 10000 });

// The notice is sent after the answer (next/server `after`) – give it a moment.
let passkeyMail;
for (let i = 0; i < 25 && !passkeyMail; i++) {
    passkeyMail = mails()
        .slice(before)
        .find((m) => m.to === 'keys@mobile.test' && /passkey/i.test(m.subject));
    if (!passkeyMail) await new Promise((r) => setTimeout(r, 200));
}
expect(Boolean(passkeyMail), 'no mail to the account after a passkey was added');

// A reset link mailed before the switch goes off must not turn the password back on afterwards.
const beforeEarly = mails().length;
await fetch(`${BASE}/api/auth/forgot`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ email: 'keys@mobile.test', locale: 'de' }),
});
let earlyToken;
for (let i = 0; i < 25 && !earlyToken; i++) {
    const m = mails()
        .slice(beforeEarly)
        .find((x) => x.to === 'keys@mobile.test');
    earlyToken = m?.text.match(/token=([A-Za-z0-9_-]+)/)?.[1];
    if (!earlyToken) await new Promise((r) => setTimeout(r, 200));
}
expect(Boolean(earlyToken), 'no reset link while password sign-in was still on');

// Switch password sign-in off, in the account settings.
const toggle = page.getByRole('switch', { name: /Mit Passwort anmelden/ });
if (await toggle.count()) {
    expect((await toggle.getAttribute('aria-checked')) === 'true', 'password sign-in switch does not start on');
    await toggle.click();
    const said = await page
        .getByRole('status')
        .filter({ hasText: /Passwort-Anmeldung ist aus/ })
        .waitFor({ timeout: 10000 })
        .then(() => true)
        .catch(() => false);
    expect(said, 'no status message after switching password sign-in off');
    expect((await toggle.getAttribute('aria-checked')) === 'false', 'password sign-in switch did not turn off');
} else problems.push('no switch "Mit Passwort anmelden" on the account page');

// The last passkey cannot go while the password is off.
const keys = await (await page.request.get(`${BASE}/api/account/passkeys`)).json();
const lastKey = keys.passkeys?.[0]?.id;
const removeLast = await page.request.delete(`${BASE}/api/account/passkeys/${lastKey}`, { headers: { origin: BASE } });
expect(
    removeLast.status() === 409,
    `removing the last passkey with the password off answered ${removeLast.status()}, not 409`
);

await page.request.post(`${BASE}/api/auth/logout`, { headers: { origin: BASE } });
await context.clearCookies();

const refused = await login('keys@mobile.test', PASSWORD);
expect(refused.status === 401, `password sign-in while switched off answered ${refused.status}, not 401`);

const beforeForgot = mails().length;
const outboxWorks = mails().length > 0; // else the check below could not go red
expect(outboxWorks, 'the outbox is empty – the "forgot password" check would prove nothing');
await fetch(`${BASE}/api/auth/forgot`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ email: 'keys@mobile.test', locale: 'de' }),
});
await new Promise((r) => setTimeout(r, 1500)); // forgot sends after its answer, too
expect(
    !mails()
        .slice(beforeForgot)
        .some((m) => m.to === 'keys@mobile.test'),
    '"forgot password" sent a reset link although password sign-in is off'
);

const late = await fetch(`${BASE}/api/auth/reset`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE },
    body: JSON.stringify({ token: earlyToken ?? 'none', password: 'a-new-password-123' }),
});
expect(late.status === 400, `an earlier reset link answered ${late.status} with password sign-in off, not 400`);

// The passkey still signs in – by the button. The login page also starts the autofill ceremony on load,
// and the virtual authenticator answers that one by itself, racing the button for the one challenge in
// the cookie; a person never picks from the autofill list by accident. So autofill is off for this page.
await context.addInitScript(() => {
    PublicKeyCredential.isConditionalMediationAvailable = async () => false;
});
await page.goto(`${BASE}/de/login`);
await page.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 }).catch(() => null);
expect(!page.url().endsWith('/login'), 'the passkey did not sign in with the password switched off');
await context.close();

// 4. Off without a passkey -----------------------------------------------------------------------
const keyless = await browser.newContext();
const kp = await keyless.newPage();
await kp.goto(`${BASE}/de/login`);
await kp.fill('input[type=email]', 'keyless@mobile.test');
await kp.fill('input[type=password]', PASSWORD);
await kp.keyboard.press('Enter');
await kp.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 });
const offWithoutKey = await kp.request.patch(`${BASE}/api/account/password-sign-in`, {
    headers: { origin: BASE },
    data: { enabled: false },
});
expect(
    offWithoutKey.status() === 409,
    `switching the password off without a passkey answered ${offWithoutKey.status()}, not 409`
);
await keyless.close();

// 5. Recovery by the admin ----------------------------------------------------------------------
const admin = await browser.newContext();
const ap = await admin.newPage();
await ap.goto(`${BASE}/de/login`);
await ap.fill('input[type=email]', 'admin@mobile.test');
await ap.fill('input[type=password]', PASSWORD);
await ap.keyboard.press('Enter');
await ap.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 });
const users = await (await ap.request.get(`${BASE}/api/users`)).json();
const keysUser = (users.users ?? users).find((u) => u.email === 'keys@mobile.test');
const reopen = await ap.request.patch(`${BASE}/api/users/${keysUser?.id}`, {
    headers: { origin: BASE },
    data: { passwordSignIn: true },
});
expect(reopen.ok(), `the admin could not switch password sign-in back on (${reopen.status()})`);
await admin.close();
const again = await login('keys@mobile.test', PASSWORD);
expect(again.ok, `after the admin switched it back on, the password answered ${again.status}`);

await browser.close();

if (problems.length) {
    console.error(`Sign-in fallback (L-7) — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(
    'Sign-in fallback (L-7) — lockout, mail on a new passkey, password off with passkey, no reset while off, admin recovery.'
);
