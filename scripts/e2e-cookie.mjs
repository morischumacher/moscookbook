/**
 * PLAN §3 L-3 (Mo's Standard M10): the session cookie, as the built server sets it on a real sign-in.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-cookie.mjs     (run by scripts/e2e.sh, fake account)
 *
 * `__Host-` makes the browser refuse the cookie unless it is Secure, Path=/ and has no Domain – so no
 * other app under the same domain can set or overwrite it. HttpOnly keeps it from scripts, Lax from
 * other sites' forms.
 */
const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';

const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: 'member@mobile.test', password: PASSWORD }),
    redirect: 'manual',
});

const cookies = res.headers.getSetCookie();
const session = cookies.find((c) => /session=/i.test(c.split(';')[0]));
const problems = [];

if (!res.ok) problems.push(`sign-in answered ${res.status}`);
if (!session) problems.push('no session cookie was set');
else {
    const [pair, ...attrs] = session.split(';').map((p) => p.trim());
    const name = pair.split('=')[0];
    const has = (a) => attrs.some((x) => x.toLowerCase() === a.toLowerCase());
    const attr = (a) => attrs.find((x) => x.toLowerCase().startsWith(a.toLowerCase() + '='));
    if (!name.startsWith('__Host-')) problems.push(`name "${name}" lacks the __Host- prefix`);
    if (!has('Secure')) problems.push('not Secure');
    if (!has('HttpOnly')) problems.push('not HttpOnly');
    if (attr('Path') !== 'Path=/') problems.push(`path is ${attr('Path') ?? 'missing'}, not /`);
    if (attr('Domain')) problems.push('has a Domain attribute');
    if (attr('SameSite')?.toLowerCase() !== 'samesite=lax')
        problems.push(`SameSite is ${attr('SameSite') ?? 'missing'}, not Lax`);
}

/*
 * PLAN §3 L-5 at the built server: a write that carries the session cookie is refused unless its
 * Origin is the configured one. Logout is used because it changes nothing but the session.
 */
if (session) {
    const jar = session.split(';')[0];
    const attempt = (extra) =>
        fetch(`${BASE}/api/auth/logout`, { method: 'POST', headers: { cookie: jar, ...extra }, redirect: 'manual' });
    const sibling = await attempt({ origin: 'https://plantcare.momacher.com', 'sec-fetch-site': 'same-site' });
    if (sibling.status !== 403) problems.push(`a write from a sibling subdomain answered ${sibling.status}, not 403`);
    const foreign = await attempt({ origin: 'https://evil.example', host: 'evil.example' });
    if (foreign.status !== 403)
        problems.push(`a write with a foreign Origin and forged Host answered ${foreign.status}, not 403`);
    const bare = await attempt({});
    if (bare.status !== 403) problems.push(`a cookie write without Origin answered ${bare.status}, not 403`);
    const own = await attempt({ origin: BASE, 'sec-fetch-site': 'same-origin' });
    if (own.status === 403) problems.push('a write from the own origin was refused');
}

if (problems.length) {
    console.error(`Session cookie — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(
    'Session cookie — __Host-, Secure, HttpOnly, Path=/, no Domain, SameSite=Lax; foreign, sibling and Origin-less cookie writes refused.'
);
