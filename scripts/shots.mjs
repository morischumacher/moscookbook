/**
 * Screenshot matrix for the UI reviewer (Mo's Standard M16, checklist F38).
 *
 *   BASE=http://localhost:3100 SHOTS=ui-shots node scripts/shots.mjs
 *
 * Every main view and a few states × 390×844 / 1280×800 × light / dark, with the fake accounts of
 * scripts/mobile-seed.ts. The folder is emptied first; state-changing steps come last, so no picture
 * shows a state left behind by another.
 */
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const SHOTS = process.env.SHOTS ?? 'ui-shots';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';

rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });

const VIEWS = {
    visitor: ['/de/login', '/en/login', '/de/register', '/de/forgot', '/de/imprint', '/de/privacy'],
    member: [
        '/de',
        '/en',
        '/de/recipe/laab-gai',
        '/de/shopping',
        '/de/collections',
        '/de/menus',
        '/de/account',
        '/de/tickets',
    ],
    admin: ['/de', '/de/recipe/laab-gai', '/de/admin', '/de/admin/create', '/de/admin/drafts', '/de/admin/inbox'],
};

const SIZES = [
    { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
    { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
];
const SCHEMES = ['light', 'dark'];

const slug = (path) => path.replace(/^\//, '').replace(/[/?=&]/g, '_') || 'root';

const browser = await chromium.launch();
let count = 0;

// One sign-in per account, reused: the login is rate-limited per address (10 in 15 minutes).
const states = {};
for (const who of ['member', 'admin']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${BASE}/de/login`);
    await page.fill('input[type=email]', `${who}@mobile.test`);
    await page.fill('input[type=password]', PASSWORD);
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 });
    states[who] = await context.storageState();
    await context.close();
}

async function signedIn(who, size, scheme) {
    const context = await browser.newContext({
        ...size,
        colorScheme: scheme,
        locale: 'de-DE',
        ...(states[who] ? { storageState: states[who] } : {}),
    });
    return context.newPage();
}

async function shot(page, name) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
    count++;
}

for (const size of SIZES) {
    for (const scheme of SCHEMES) {
        const tag = `${size.name}_${scheme}`;
        for (const [who, paths] of Object.entries(VIEWS)) {
            const page = await signedIn(who, size, scheme);
            for (const path of paths) {
                await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
                await shot(page, `${tag}__${who}__${slug(path)}`);
            }

            // States, after the plain views.
            if (who === 'visitor') {
                await page.goto(`${BASE}/de/login`);
                await page.fill('input[type=email]', 'nobody@example.test');
                await page.fill('input[type=password]', 'wrong-password');
                await page.keyboard.press('Enter');
                await page.waitForTimeout(1200);
                await shot(page, `${tag}__visitor__state_login-error`);
                await page.goto(`${BASE}/de/login`);
                await page.keyboard.press('Enter');
                await page.waitForTimeout(600);
                await shot(page, `${tag}__visitor__state_login-empty-submit`);
            }
            if (who === 'member') {
                await page.goto(`${BASE}/de?q=schokoladentraum`, { waitUntil: 'networkidle' });
                await shot(page, `${tag}__member__state_search-nothing-found`);
                await page.goto(`${BASE}/de/account`, { waitUntil: 'networkidle' });
                await page.keyboard.press('Tab');
                await page.keyboard.press('Tab');
                await page.keyboard.press('Tab');
                await shot(page, `${tag}__member__state_keyboard-focus`);
            }
            if (who === 'admin') {
                await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
                const more = page.getByRole('button', { name: /Mehr zu dieser Liste/i });
                if (await more.count()) {
                    await more.first().click();
                    await page.waitForTimeout(900);
                    await shot(page, `${tag}__admin__state_shopping-menu-open`);
                }
            }
            await page.context().close();
        }
    }
}

await browser.close();
console.log(`Screenshots: ${count} in ${SHOTS}/.`);
