/**
 * "Sign in with Mo's account" (homebase Loop 6 A4), at the built server, against a pretend central sign-in.
 *
 *   BASE=http://localhost:3100 MOS_ISSUER=http://localhost:3199 MOS_CLIENT_SECRET=fake… node scripts/e2e-mos.mjs
 *
 * Run by scripts/e2e.sh with the fake accounts of scripts/mobile-seed.ts. The pretend one signs real tokens, so every
 * case below differs from the good one in exactly one thing – and only the good one may sign anybody in.
 */
import { PrismaClient } from '@prisma/client';
import { chromium } from 'playwright';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { createServer } from 'node:http';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const ISSUER = process.env.MOS_ISSUER;
const SECRET = process.env.MOS_CLIENT_SECRET;
const problems = [];
const expect = (ok, what) => {
    if (!ok) problems.push(what);
};

const keys = generateKeyPairSync('ed25519');
const wrongKeys = generateKeyPairSync('ed25519');
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
/** What the next answer looks like: claims to change, a different key, a different state. */
let twist = {};
let asked;
/** Codes not yet exchanged: like the real one, each works once. */
const open = new Set();

const server = createServer((req, res) => {
    const url = new URL(req.url, ISSUER);
    const json = (data, status = 200) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(data));
    };
    if (url.pathname === '/.well-known/openid-configuration')
        return json({
            issuer: ISSUER,
            authorization_endpoint: `${ISSUER}/authorize`,
            token_endpoint: `${ISSUER}/token`,
            jwks_uri: `${ISSUER}/jwks`,
            response_types_supported: ['code'],
            subject_types_supported: ['public'],
            id_token_signing_alg_values_supported: ['EdDSA'],
            code_challenge_methods_supported: ['S256'],
        });
    if (url.pathname === '/jwks')
        return json({ keys: [{ ...keys.publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'EdDSA', use: 'sig' }] });
    if (url.pathname === '/authorize') {
        asked = Object.fromEntries(url.searchParams);
        const back = new URL(asked.redirect_uri);
        if (twist.error) back.searchParams.set('error', 'access_denied');
        else {
            const code = `fake-code-${Math.random()}`;
            open.add(code);
            back.searchParams.set('code', code);
        }
        back.searchParams.set('state', twist.state ?? asked.state);
        back.searchParams.set('iss', ISSUER);
        res.writeHead(302, { location: back.href });
        return res.end();
    }
    if (url.pathname === '/token') {
        let body = '';
        req.on('data', (d) => (body += d));
        req.on('end', () => {
            const sent = new URLSearchParams(body);
            // RFC 6749 2.3.1: both halves are form-encoded.
            const basic = decodeURIComponent(
                Buffer.from((req.headers.authorization ?? '').slice(6), 'base64').toString()
            );
            const challenge = createHash('sha256')
                .update(sent.get('code_verifier') ?? '')
                .digest('base64url');
            // As the real one: secret, PKCE and the address have to fit.
            if (basic !== `cookbook:${SECRET}` || challenge !== asked.code_challenge)
                return json({ error: 'invalid_client' }, 401);
            if (!open.delete(sent.get('code'))) return json({ error: 'invalid_grant' }, 400);
            if (sent.get('redirect_uri') !== asked.redirect_uri) return json({ error: 'invalid_grant' }, 400);
            const now = Math.floor(Date.now() / 1000);
            const claims = {
                iss: ISSUER,
                aud: 'cookbook',
                sub: 'fake-owner',
                iat: now,
                exp: now + 600,
                nonce: asked.nonce,
                email: 'admin@mobile.test',
                email_verified: true,
                ...twist.claims,
            };
            const head = `${b64({ alg: 'EdDSA', kid: 'k' })}.${b64(claims)}`;
            const by = twist.wrongKey ? wrongKeys.privateKey : keys.privateKey;
            const idToken = `${head}.${sign(null, Buffer.from(head), by).toString('base64url')}`;
            json({ access_token: 'fake', token_type: 'Bearer', expires_in: 600, id_token: idToken });
        });
        return undefined;
    }
    return json({}, 404);
});
await new Promise((r) => server.listen(new URL(ISSUER).port, r));

const browser = await chromium.launch();
let ip = 10;
/** A fresh browser taps the button; returns where it ends up and what it holds. */
async function attempt(change, { from = '/de/login', locale = 'de-DE', address = `198.51.100.${ip++}` } = {}) {
    twist = change;
    const context = await browser.newContext({ locale, extraHTTPHeaders: { 'x-forwarded-for': address } });
    const page = await context.newPage();
    await page.goto(BASE + from);
    // With the offline worker in charge, as on every visit but the first: it once asked for each address twice, and
    // the second time the code was spent.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.click('a[href^="/api/auth/mos?"]');
    await page.waitForURL((u) => u.origin === new URL(BASE).origin && !u.pathname.startsWith('/api/'));
    const me = await context.request.get(`${BASE}/api/account/passkeys`);
    return { context, page, url: new URL(page.url()), signedIn: me.ok() };
}

const good = await attempt({});
expect(good.signedIn, 'the good answer did not sign in');
expect(good.url.pathname === '/de/admin', `the admin landed on ${good.url.pathname}, not /de/admin`);
expect(asked?.redirect_uri === `${BASE}/api/auth/mos-callback`, `asked for the wrong way back: ${asked?.redirect_uri}`);
expect(asked?.code_challenge_method === 'S256', 'PKCE was not asked for');
const cookies = await good.context.cookies();
expect(
    cookies.every((c) => (c.httpOnly && c.sameSite === 'Lax') || !c.name.includes('session')),
    'the session cookie is not HttpOnly and Lax'
);

// The same answer once more, in the same browser: the attempt is spent.
await good.context.clearCookies();
const replay = await good.page.goto(
    `${BASE}/api/auth/mos-callback?code=fake-code&state=${asked.state}&iss=${encodeURIComponent(ISSUER)}`
);
expect(replay.url().includes('mos=failed'), 'an answer without an attempt in this browser was accepted');

// Wrong passwords from the same address do not close this way in.
const address = '198.51.100.99';
for (let i = 0; i < 12; i++)
    await fetch(`${BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE, 'x-forwarded-for': address },
        body: JSON.stringify({ email: `nobody-${i}@mobile.test`, password: 'fake-wrong' }),
    });
expect((await attempt({}, { address })).signedIn, 'wrong passwords from the same address blocked the central sign-in');

// The login page asks for passkeys in the background; an answer that arrives while somebody is away writes the session
// cookie and must not take the attempt with it.
const race = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${ip++}` } });
twist = {};
const start = await race.request.get(`${BASE}/api/auth/mos?locale=de`, { maxRedirects: 0 });
await race.request.post(`${BASE}/api/auth/passkey-options`, { headers: { origin: BASE } });
const answer = await fetch(start.headers().location, { redirect: 'manual' });
const landed = await race.request.get(answer.headers.get('location'), { maxRedirects: 0 });
expect(
    landed.headers().location === `${BASE}/de/admin`,
    `a passkey question in between led to ${landed.headers().location}`
);
expect(/^__Host-cookbook_mos=/m.test(start.headers()['set-cookie'] ?? ''), 'the attempt is not in a __Host- cookie');

const deep = await attempt({}, { from: '/de/login?next=%2Fde%2Fshopping' });
expect(deep.url.pathname === '/de/shopping', `?next= led to ${deep.url.pathname}`);
const evil = await attempt({}, { from: '/de/login?next=%2F%2Fevil.example' });
expect(evil.url.origin === new URL(BASE).origin, `?next= left the site: ${evil.url}`);

const prisma = new PrismaClient();
const kim = { where: { email: 'keyless@mobile.test' } };
await prisma.user.update({ ...kim, data: { emailVerifiedAt: null } });

const past = Math.floor(Date.now() / 1000) - 3600;
for (const [what, change] of Object.entries({
    'the person cancelled': { error: true },
    'another state': { state: 'fake-other-state' },
    'another nonce': { claims: { nonce: 'fake-other-nonce' } },
    'a token signed by somebody else': { wrongKey: true },
    'a token for another app': { claims: { aud: 'plantcare' } },
    'a token from another issuer': { claims: { iss: 'http://localhost:1' } },
    'a token that ran out': { claims: { iat: past - 60, exp: past } },
    'an unconfirmed address': { claims: { email_verified: false } },
    'no address': { claims: { email: undefined } },
    'an address without an account': { claims: { email: 'nobody@mobile.test' } },
    'an account whose address nobody confirmed': { claims: { email: 'keyless@mobile.test' } },
})) {
    const r = await attempt(change);
    expect(!r.signedIn, `${what}: signed in anyway`);
    expect(
        r.url.pathname === '/de/login' && r.url.searchParams.get('mos') === 'failed',
        `${what}: ended on ${r.url.pathname}`
    );
    const alert = await r.page.getByRole('alert').first().textContent();
    expect(alert.includes('Mo’s Konto'), `${what}: the page does not say so`);
    await r.context.close();
}
await prisma.user.update({ ...kim, data: { emailVerifiedAt: new Date() } });
await prisma.$disconnect();
await browser.close();
server.close();
server.closeAllConnections();

if (problems.length) {
    console.error(`e2e-mos: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
    process.exit(1);
}
console.log('e2e-mos: ok');
