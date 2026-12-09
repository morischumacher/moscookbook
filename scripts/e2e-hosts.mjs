/**
 * PLAN E8 / Spec B2: cookbook.momacher.com only forwards – at the built server.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-hosts.mjs
 *
 * Every request with that Host header gets a 308 to the same path and query under https://moscookbook.com, and
 * nothing else: no page, no cookie, no sign-in – also for a POST to the login with the right password. The own
 * address still answers normally (otherwise the check would pass on a server that answers nothing).
 */
import { request } from 'node:http';

const BASE = new URL(process.env.BASE ?? 'http://localhost:3100');
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const problems = [];

function send(host, method, path, body) {
    return new Promise((resolve, reject) => {
        const req = request(
            {
                host: BASE.hostname,
                port: BASE.port,
                method,
                path,
                headers: {
                    host,
                    ...(body ? { 'content-type': 'application/json', origin: `https://${host}` } : {}),
                },
            },
            (res) => {
                let text = '';
                res.on('data', (c) => (text += c));
                res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
            }
        );
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

const OLD = 'cookbook.momacher.com';
const cases = [
    ['GET', '/'],
    ['GET', '/de/recipe/laab-gai?portionen=4&x=%C3%A4'],
    ['GET', '/en/login'],
    ['GET', '/api/auth/passkey-options'],
    ['POST', '/api/auth/login', { email: 'member@mobile.test', password: PASSWORD }],
    ['GET', '/manifest.webmanifest'],
];
for (const [method, path, body] of cases) {
    const res = await send(OLD, method, path, body);
    const where = `${method} ${OLD}${path}`;
    if (res.status !== 308) problems.push(`${where}: ${res.status}, not 308`);
    const expected = new URL(`https://moscookbook.com${path}`).href;
    const went = res.headers.location ? new URL(res.headers.location).href : 'nowhere';
    if (went !== expected) problems.push(`${where}: goes to ${went}, not ${expected}`);
    if (res.headers['set-cookie']) problems.push(`${where}: sets a cookie`);
    // Next's redirect body is the target URL as text, or nothing; anything more is a page.
    const answer = res.text.trim();
    if (answer && new URL(answer, 'https://x.invalid').href !== expected)
        problems.push(`${where}: answers with content`);
}

// B4: the cookbook's own imprint and privacy pages forward to the homebase, each language to its own page.
const LEGAL = [
    ['/de/imprint', 'https://momacher.com/de/imprint'],
    ['/en/imprint', 'https://momacher.com/imprint'],
    ['/de/privacy', 'https://momacher.com/de/privacy'],
    ['/en/privacy', 'https://momacher.com/privacy'],
];
for (const [path, expected] of LEGAL) {
    const res = await send(BASE.host, 'GET', path);
    if (res.status !== 308 || res.headers.location !== expected)
        problems.push(`legal ${path}: ${res.status} ${res.headers.location ?? 'nowhere'}, not 308 to ${expected}`);
}

// The own address, as a control.
const own = await send(BASE.host, 'GET', '/de/login');
if (own.status !== 200) problems.push(`control: the own address answered ${own.status} for /de/login`);

if (problems.length) {
    console.error(`Old address (B2) — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(
    `Old address (B2) — ${cases.length} requests to ${OLD}: 308 to moscookbook.com, same path and query, no cookie; ` +
        `${LEGAL.length} legal pages forward to momacher.com (B4).`
);
