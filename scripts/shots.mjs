/**
 * Screenshot matrix for the UI reviewer (Mo's Standard M16, checklist F38).
 *
 *   E2E_SHOTS=1 npm run check:e2e         (scripts/e2e.sh runs this after the seed, against the build)
 *   BASE=http://localhost:3100 SHOTS=ui-shots node scripts/shots.mjs
 *
 * Every view reachable from the navigation, and the states that cannot be seen on a plain page – an error at the
 * field, a search that finds nothing, success with undo, a question before deleting, an open dialog, the open
 * mobile menu, an action in progress – × 390×844 / 1280×800 × light / dark, with the fake accounts and data of
 * scripts/mobile-seed.ts.
 *
 * A state is checked before it is photographed (D2 B2: "search finds nothing" was a picture of the start page).
 * One that cannot be brought about stops the run with its name, rather than leaving a picture that shows something
 * else. `INDEX.md` beside the pictures says what each state is meant to show. Nothing is left behind: what a state
 * adds, it takes away again, and a request that would change data is held and dropped.
 */
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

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
        '/de/collections',
        '/de/collections/thai-abend',
        '/de/menus',
        '/de/menus/sommerabend',
        '/de/blog',
        '/de/blog/ein-abend-mit-laab-gai',
        '/de/shopping',
        '/de/account',
        '/de/tickets',
    ],
    admin: [
        '/de',
        '/de/recipe/laab-gai',
        '/de/admin',
        '/de/admin/create',
        '/de/admin/drafts',
        '/de/admin/inbox',
        '/de/admin/ingredients',
        '/de/admin/collections',
        '/de/admin/collections/new',
        '/de/admin/menus/new',
        '/de/admin/posts',
        '/de/admin/posts/new',
        '/de/admin/users',
        '/de/admin/invites',
        '/de/admin/tickets',
        '/de/admin/reports',
        '/de/admin/errors',
        '/de/admin/devices',
        '/de/admin/ai',
        '/de/admin/ai/usage',
    ],
};

/** What each state is meant to show, for the reviewer (INDEX.md). */
const MEANT = {
    'login-error': 'Wrong password: the message at the form, with what to do next.',
    'login-empty-submit': 'Sign-in sent empty: a sentence under the e-mail field, the field marked, the focus in it.',
    'search-nothing-found': 'A search without results: the sentence and the way back.',
    'keyboard-focus': 'Three Tabs into the account page: where the focus is.',
    'cook-mode': 'Cook mode, first step.',
    'success-undo': 'Added to the shopping list: the quiet confirmation and "Wieder entfernen".',
    'ticket-empty-submit': 'Ticket sent without text: the sentence under the field, the button still pressable.',
    'busy-sending': 'A ticket being sent (the server is held): the button with its verb in progress.',
    'dialog-add-recipe': 'The shopping list\'s "add a recipe" dialog, open.',
    'dialog-new-list': 'A new list being named.',
    'mobile-menu-open': 'The mobile menu, open (phone only).',
    'shopping-menu-open': "The list's own menu, open.",
    'recipe-form-error': 'A new recipe saved empty: the sentences under title and method.',
    'delete-confirm': 'The first press on "Löschen" in the recipe list: asked before it happens.',
};

const SIZES = [
    { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
    { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
];
const SCHEMES = ['light', 'dark'];

const slug = (path) => path.replace(/^\//, '').replace(/[/?=&]/g, '_') || 'root';

// The native date field takes its format from the device's language, not the page's: on a German phone it reads
// TT.MM.JJJJ. The pictures are of German pages, so the browser speaks German too (D6 R1-3).
const browser = await chromium.launch({ env: { ...process.env, LANG: 'de_DE.UTF-8', LANGUAGE: 'de' } });
let count = 0;
const missing = [];

// One sign-in per account, reused: the login is rate-limited per address (10 in 15 minutes).
const states = {};
for (const who of ['member', 'admin']) {
    const context = await browser.newContext();
    const res = await context.request.post(`${BASE}/api/auth/login`, {
        headers: { origin: BASE, 'x-forwarded-for': who === 'member' ? '198.51.100.221' : '198.51.100.222' },
        data: { email: `${who}@mobile.test`, password: PASSWORD },
    });
    if (!res.ok()) throw new Error(`${who} could not sign in (${res.status()})`);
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

async function shot(page, name, { fullPage = true } = {}) {
    // Past the loader's delay and any transition, so the picture is the settled state.
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
    count++;
}

const shown = (locator, timeout = 5000) =>
    locator
        .first()
        .waitFor({ state: 'visible', timeout })
        .then(() => true)
        .catch(() => false);

/** One state: brought about, checked, photographed – or named as missing. */
async function state(page, tag, who, name, bringAbout, options) {
    try {
        const ok = await bringAbout();
        if (!ok) throw new Error('not on the page');
        // A button's busy label stays at least 600 ms (BusyLabel); an answer that came sooner is already on the page.
        // The picture waits for the label to settle, unless the state is the busy one itself (D6 R1-2).
        if (!name.startsWith('busy'))
            await page
                .waitForFunction(() => !document.querySelector('[data-busy]'), null, { timeout: 3000 })
                .catch(() => {});
        await shot(page, `${tag}__${who}__state_${name}`, options);
    } catch (error) {
        missing.push(`${tag} ${who} ${name}: ${String(error?.message ?? error).split('\n')[0]}`);
    }
}

for (const size of SIZES) {
    for (const scheme of SCHEMES) {
        const tag = `${size.name}_${scheme}`;
        for (const [who, paths] of Object.entries(VIEWS)) {
            const page = await signedIn(who, size, scheme);
            for (const path of paths) {
                const res = await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
                if (!res || res.status() >= 400) missing.push(`${tag} ${who} ${path}: status ${res?.status()}`);
                await shot(page, `${tag}__${who}__${slug(path)}`);
            }

            // States, after the plain views.
            if (who === 'visitor') {
                await state(page, tag, who, 'login-error', async () => {
                    await page.goto(`${BASE}/de/login`, { waitUntil: 'networkidle' });
                    await page.fill('#email', 'nobody@example.test');
                    await page.fill('#password', 'wrong-password');
                    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
                    // main: Next's route announcer is an alert too, there from the start (D6 R1-2).
                    return shown(page.locator('main [role=alert]'));
                });
                await state(page, tag, who, 'login-empty-submit', async () => {
                    await page.goto(`${BASE}/de/login`, { waitUntil: 'networkidle' });
                    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
                    return shown(page.locator('#email[aria-invalid=true]'));
                });
            }
            if (who === 'member') {
                await state(page, tag, who, 'search-nothing-found', async () => {
                    await page.goto(`${BASE}/de?search=schokoladentraum`, { waitUntil: 'networkidle' });
                    return shown(page.getByText('Keine Rezepte gefunden.'));
                });
                await state(page, tag, who, 'keyboard-focus', async () => {
                    await page.goto(`${BASE}/de/account`, { waitUntil: 'networkidle' });
                    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
                    return page.evaluate(() => document.activeElement !== document.body);
                });
                await state(
                    page,
                    tag,
                    who,
                    'cook-mode',
                    async () => {
                        await page.goto(`${BASE}/de/recipe/laab-gai`, { waitUntil: 'networkidle' });
                        await page.getByRole('button', { name: 'Kochmodus starten' }).click();
                        await page.getByRole('button', { name: 'Schritt für Schritt' }).click();
                        return shown(page.getByRole('button', { name: /Erledigt, weiter/ }));
                    },
                    { fullPage: false }
                );
                await state(
                    page,
                    tag,
                    who,
                    'success-undo',
                    async () => {
                        await page.goto(`${BASE}/de/recipe/laab-gai`, { waitUntil: 'networkidle' });
                        await page.getByRole('button', { name: 'Auf die Einkaufsliste' }).click();
                        return shown(page.getByRole('button', { name: 'Wieder entfernen' }));
                    },
                    { fullPage: false }
                );
                // And taken away again.
                const undo = page.getByRole('button', { name: 'Wieder entfernen' });
                if (await undo.count()) {
                    await undo.first().click();
                    await shown(page.getByText('Wieder von der Liste genommen.'));
                }
                await state(
                    page,
                    tag,
                    who,
                    'dialog-add-recipe',
                    async () => {
                        await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
                        await page
                            .getByRole('button', { name: /Rezept.*(Liste|hinzufügen)/ })
                            .first()
                            .click();
                        return shown(page.getByRole('dialog'));
                    },
                    { fullPage: false }
                );
                await state(page, tag, who, 'dialog-new-list', async () => {
                    await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
                    await page.getByRole('button', { name: '+ Neue Liste' }).click();
                    return shown(page.locator('#new-list'));
                });
                await state(page, tag, who, 'ticket-empty-submit', async () => {
                    await page.goto(`${BASE}/de/tickets`, { waitUntil: 'networkidle' });
                    await page.getByRole('button', { name: 'Absenden' }).click();
                    return shown(page.locator('#body[aria-invalid=true]'));
                });
                await state(page, tag, who, 'busy-sending', async () => {
                    // Held, then dropped: the picture is of the wait, and no ticket is written.
                    await page.route(
                        '**/api/tickets',
                        (route) => new Promise((done) => setTimeout(() => done(route.abort()), 4000))
                    );
                    await page.goto(`${BASE}/de/tickets`, { waitUntil: 'networkidle' });
                    await page.fill('#body', 'Nur ein Bild vom Warten.');
                    await page.getByRole('button', { name: 'Absenden' }).click();
                    return shown(page.locator('[data-busy]'), 2000);
                });
                await page.unroute('**/api/tickets');
                if (size.name === 'mobile')
                    await state(
                        page,
                        tag,
                        who,
                        'mobile-menu-open',
                        async () => {
                            await page.goto(`${BASE}/de`, { waitUntil: 'networkidle' });
                            await page.getByRole('button', { name: 'Menü öffnen' }).click();
                            return shown(page.locator('#mobile-menu'));
                        },
                        { fullPage: false }
                    );
            }
            if (who === 'admin') {
                await state(
                    page,
                    tag,
                    who,
                    'shopping-menu-open',
                    async () => {
                        await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
                        await page
                            .getByRole('button', { name: /Mehr zu dieser Liste/i })
                            .first()
                            .click();
                        return shown(page.getByRole('dialog'));
                    },
                    { fullPage: false }
                );
                await state(
                    page,
                    tag,
                    who,
                    'recipe-form-error',
                    async () => {
                        await page.goto(`${BASE}/de/admin/create`, { waitUntil: 'networkidle' });
                        await page.getByRole('button', { name: 'Rezept anlegen' }).click();
                        return shown(page.locator('#title[aria-invalid=true]'));
                    },
                    { fullPage: false }
                );
                await state(
                    page,
                    tag,
                    who,
                    'delete-confirm',
                    async () => {
                        // Held: a second press would delete, and none is made – the picture is of the question.
                        await page.goto(`${BASE}/de/admin`, { waitUntil: 'networkidle' });
                        await page.getByRole('button', { name: 'Löschen' }).first().click();
                        return shown(page.getByRole('button', { name: 'Abbrechen' }));
                    },
                    { fullPage: false }
                );
            }
            await page.context().close();
        }
    }
}

await browser.close();

const names = Object.entries(MEANT).map(([name, meant]) => `| \`*__state_${name}\` | ${meant} |`);
writeFileSync(
    `${SHOTS}/INDEX.md`,
    [
        '# Bildmatrix',
        '',
        `${count} Bilder: ${Object.values(VIEWS).flat().length} Ansichten je Größe und Schema, dazu die Zustände.`,
        'Namen: `<größe>_<schema>__<rolle>__<pfad>` bzw. `…__state_<zustand>`.',
        '',
        '| Zustand | soll zeigen |',
        '|---|---|',
        ...names,
        '',
    ].join('\n')
);

if (missing.length) {
    console.error(`shots — ${missing.length} state(s) or view(s) could not be shown:`);
    for (const m of missing) console.error(`  ${m}`);
    process.exit(1);
}
console.log(`Screenshots: ${count} in ${SHOTS}/.`);
