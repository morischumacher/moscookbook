/**
 * LOOP-9: nothing somebody did gets lost – timers ring on every page, ticks survive a dead line, menus and
 * collections survive leaving the page, a course without a name keeps its dishes, a deleted recipe comes back.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-safe.mjs     (run by scripts/e2e.sh, fake accounts and data)
 *
 * Everything it creates it removes again, so the step can run on the same database twice.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const problems = [];
const passed = [];
const browser = await chromium.launch();
const headers = { origin: BASE, 'x-forwarded-for': '198.51.100.215' };

const signIn = await browser.newContext();
const login = await signIn.request.post(`${BASE}/api/auth/login`, {
    headers,
    data: { email: 'admin@mobile.test', password: PASSWORD },
});
if (!login.ok()) throw new Error(`could not sign in (${login.status()})`);
const storageState = await signIn.storageState();
await signIn.close();

/** One flow in a context of its own, a phone's size: its name, and what went wrong, if anything. */
async function flow(name, body) {
    const context = await browser.newContext({
        storageState,
        locale: 'de-DE',
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    try {
        await body(page, context);
        passed.push(name);
    } catch (error) {
        problems.push(`${name}: ${String(error?.message ?? error).split('\n')[0]}`);
        if (process.env.E2E_FLOW_SHOTS)
            await page
                .screenshot({ path: `${process.env.E2E_FLOW_SHOTS}/safe-${problems.length}.png` })
                .catch(() => {});
    } finally {
        await context.close();
    }
}
function expect(ok, message) {
    if (!ok) throw new Error(message);
}
const visible = (locator, timeout = 5000) =>
    locator
        .first()
        .waitFor({ state: 'visible', timeout })
        .then(() => true)
        .catch(() => false);
const send = async (context, method, path, data) => {
    const res = await context.request.fetch(`${BASE}${path}`, { method, headers, data });
    return { status: res.status(), body: await res.json().catch(() => null) };
};
const recipe = (title, slug, instructions = '1. Kochen.', ingredients = [{ amount: '1', item: 'Limette' }]) => ({
    title,
    slug,
    description: '',
    category: '',
    nationality: '',
    ingredients,
    instructions,
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 5,
    imageUrls: [],
    tags: [],
    language: 'de',
});
async function made(context, ...args) {
    const { status, body } = await send(context, 'POST', '/api/recipes', recipe(...args));
    expect(body?.id, `could not make the recipe "${args[0]}" (${status} ${JSON.stringify(body)})`);
    return body;
}
const gone = async (context, id) => {
    await send(context, 'DELETE', `/api/recipes/${id}`);
    await send(context, 'DELETE', `/api/recipes/${id}?forever=1`);
};

await flow('Timer klingelt auf jeder Seite', async (page, context) => {
    const soup = await made(context, 'Prüfsuppe', 'pruefsuppe', '1. Die Suppe 15 Minuten köcheln lassen.');
    try {
        // Every note the page plays is counted: silence is the error this is about.
        await page.addInitScript(() => {
            window.__notes = 0;
            const start = OscillatorNode.prototype.start;
            OscillatorNode.prototype.start = function (...args) {
                window.__notes += 1;
                return start.apply(this, args);
            };
        });
        await page.clock.install();
        await page.goto(`${BASE}/de/recipe/pruefsuppe`);
        await page.getByRole('button', { name: 'Kochmodus starten' }).click();
        await page
            .getByRole('button', { name: /15 Minuten/ })
            .first()
            .click();
        await page.getByRole('button', { name: 'Kochmodus beenden' }).first().click();
        const pill = page.getByRole('link', { name: /Prüfsuppe: Timer für 15 Minuten/ });
        expect(await visible(pill), 'leaving cook mode hides the timer');

        // To another page inside the app, and then with a fresh load.
        await page
            .locator('main')
            .getByRole('link', { name: /Rezepte/ })
            .first()
            .click();
        await page.waitForURL(/\/de$/);
        expect(await visible(pill), 'the timer is gone on another page');
        await page.goto(`${BASE}/de/menus`);
        expect(await visible(pill), 'the timer is gone after a reload');
        // A tap, as somebody reading the page makes: the browser allows sound after one.
        await page.mouse.click(10, 500);

        await page.clock.fastForward('16:00');
        expect(await visible(pill.getByText('Fertig')), 'the timer does not say it is done');
        expect((await page.evaluate(() => window.__notes)) >= 3, 'the timer is silent on another page');
        const status = page.getByRole('status').filter({ hasText: 'Prüfsuppe' });
        expect((await status.count()) === 1, 'a screen reader is not told');
        await pill.click();
        await page.waitForURL(/\/de\/recipe\/pruefsuppe$/);
        await page
            .getByRole('button', { name: /15 Minuten/ })
            .last()
            .click();
        expect(await pill.waitFor({ state: 'detached', timeout: 5000 }).then(() => true), 'a done timer stays');
    } finally {
        await gone(context, soup.id);
    }
});

await flow('Kochmodus: die Seite dahinter steht still, der Timer sagt, was er ist', async (page, context) => {
    const steps = Array.from({ length: 14 }, (_, n) => `${n + 1}. Schritt ${n + 1}: noch einmal gut umrühren.`);
    const text = ['1. Zugedeckt 30 Minuten schmoren.', ...steps.slice(1)].join('\n');
    const stew = await made(context, 'Prüfschmortopf', 'pruefschmortopf', text);
    try {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${BASE}/de/recipe/pruefschmortopf`);
        const y = () => page.evaluate(() => scrollY);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
        // A finger, event by event: the lock has to hold against a touch and not only against a wheel.
        const drag = async (distance) => {
            const touch = (type, at) =>
                cdp.send('Input.dispatchTouchEvent', {
                    type,
                    touchPoints: type === 'touchEnd' ? [] : [{ x: 190, y: at }],
                });
            await touch('touchStart', 600);
            for (let n = 1; n <= 10; n += 1) await touch('touchMove', 600 + (distance * n) / 10);
            await touch('touchEnd');
            await page.waitForTimeout(400);
        };
        await page.waitForLoadState('networkidle');
        await drag(-300);
        expect((await y()) > 100, 'the page does not scroll at all: this would prove nothing');
        await page.getByRole('button', { name: 'Kochmodus starten' }).click();
        await page.getByRole('button', { name: 'Schritt für Schritt' }).click();
        const before = await y();
        await drag(-400);
        await page.mouse.move(190, 500);
        await page.mouse.wheel(0, 500);
        await page.waitForTimeout(300);
        expect((await y()) === before, `the recipe scrolls behind cook mode: ${before} → ${await y()}`);

        const start = page.getByRole('button', { name: /Timer starten.*30 Minuten/ });
        const at = await start.boundingBox();
        await start.click();
        const stop = page.getByRole('button', { name: 'Timer für 30 Minuten stoppen' });
        const box = await stop.boundingBox();
        expect(Math.abs(box.y - at.y) <= 2, `starting a timer moves the page (${at.y} → ${box.y})`);
        // A second tap where the first one was: it must not throw the timer away.
        await page.mouse.click(at.x + 20, at.y + at.height / 2);
        expect(await visible(stop), 'a second tap stops the timer');
        await page.getByRole('button', { name: /Erledigt, weiter/ }).click();
        expect(await visible(stop), 'on the next step the timer is out of sight');
        await stop.click();

        await page.getByRole('button', { name: 'Abhaken' }).click();
        const list = page.getByRole('dialog').locator('main');
        await drag(-400);
        expect((await list.evaluate((node) => node.scrollTop)) > 100, 'the list in cook mode does not scroll any more');
        expect((await y()) === before, 'the recipe scrolls behind the list');
        await page.getByRole('button', { name: 'Kochmodus beenden' }).first().click();
        await page.waitForTimeout(300);
        const back = await y();
        await drag(-200);
        expect((await y()) > back, 'the page stays locked after cook mode');
    } finally {
        await gone(context, stew.id);
    }
});

await flow('Timer: im Schlaf abgelaufen, klingelt beim Aufwachen einmal', async (page) => {
    await page.addInitScript(() => {
        window.__notes = 0;
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
            window.__notes += 1;
            return start.apply(this, args);
        };
    });
    await page.goto(`${BASE}/de/menus`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
        const timer = { id: 'x', label: '1 Minute', step: 0, endsAt: Date.now() - 300_000, done: false };
        const of = { recipeId: 1, title: 'Prüfsuppe', href: '/de/menus' };
        localStorage.setItem('moscookbook:timers:all', JSON.stringify([{ ...timer, ...of }]));
    });
    await page.reload({ waitUntil: 'networkidle' });
    const notes = () => page.evaluate(() => window.__notes);
    expect(await visible(page.getByText('Prüfsuppe')), 'one that ran out while the phone slept is gone');
    await page.waitForTimeout(1500);
    expect((await notes()) === 0, 'tones pile up while the page may not sound');
    // Sound is allowed again, as when a phone wakes up: long after the minute it rings for.
    await page.mouse.click(10, 500);
    await page.waitForTimeout(1500);
    expect((await notes()) === 3, `${await notes()} tones instead of one ring`);
});

await flow('Haken: kein Netz, keiner geht verloren', async (page, context) => {
    await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
    const boxes = page.getByRole('checkbox');
    const count = await boxes.count();
    expect(count >= 3, `only ${count} lines on the list`);
    for (let at = 0; at < count; at += 1)
        if ((await boxes.nth(at).getAttribute('aria-checked')) === 'true') await boxes.nth(at).click();
    await page.waitForTimeout(500);

    // A slow and then dead line: every answer comes after the next tap, and is none.
    const dead = async (route) => {
        await new Promise((done) => setTimeout(done, 400));
        await route.abort();
    };
    await page.route('**/api/shopping/*', dead);
    for (let at = 0; at < 3; at += 1) await boxes.nth(at).click();
    expect(
        await visible(page.getByText('Kein Netz – der Haken bleibt', { exact: false })),
        'nothing says the line is dead'
    );
    const kept = await page.evaluate(() => {
        const key = Object.keys(localStorage).find((name) => name.startsWith('shopping-pending:'));
        return Object.keys(JSON.parse(localStorage.getItem(key) ?? '{}')).length;
    });
    expect(kept === 3, `${kept} of 3 ticks kept on the phone`);

    await page.unroute('**/api/shopping/*', dead);
    await page.reload({ waitUntil: 'networkidle' });
    expect(
        !(await visible(page.getByText('Kein Netz – der Haken bleibt', { exact: false }), 500)),
        'still says "no signal" when all is sent'
    );
    const other = await context.newPage();
    await other.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
    await other.evaluate(() => localStorage.clear());
    await other.reload({ waitUntil: 'networkidle' });
    const ticked = other.getByRole('checkbox', { checked: true });
    expect((await ticked.count()) === 3, `the server has ${await ticked.count()} of 3 ticks`);

    // Signed out is not "no signal".
    const out = (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"x"}' });
    await other.route('**/api/shopping/*', out);
    await ticked.first().click();
    expect(
        await visible(other.getByText('Du bist nicht mehr angemeldet.', { exact: false })),
        'a lost session is not said'
    );
    await other.unroute('**/api/shopping/*', out);
    await other.reload({ waitUntil: 'networkidle' });
    while ((await ticked.count()) > 0) {
        const left = await ticked.count();
        await ticked.first().click();
        await other.waitForFunction((n) => document.querySelectorAll('[aria-checked=true]').length < n, left);
    }
    await other.waitForTimeout(500);
});

await flow('Geteilter Link: abgemeldet verliert keinen Haken', async (page, context) => {
    const { body: link } = await send(context, 'POST', '/api/shopping/share');
    await send(context, 'PATCH', '/api/shopping/share', { canAdd: true });
    const path = `/api/shopping/shared/${link.shareToken}`;
    const id = (await send(context, 'GET', path)).body.items[0].id;
    const guest = await browser.newContext();
    try {
        const out = await send(guest, 'PATCH', path, { itemId: id, checked: true });
        expect(out.status === 401, `signed out answers ${out.status}: the phone would throw its ticks away`);
        await send(context, 'PATCH', '/api/shopping/share', { canAdd: false });
        const not = await send(context, 'PATCH', path, { itemId: id, checked: true });
        expect(not.status === 403, `a link that may not tick answers ${not.status}`);
    } finally {
        await guest.close();
        await send(context, 'DELETE', '/api/shopping/share');
    }
});

await flow('Liste: Abgehakte entfernen nimmt nichts Behaltenes mit', async (page, context) => {
    const lines = [];
    for (const text of ['Prüfkraut', 'Prüfsalz']) {
        const { body } = await send(context, 'POST', '/api/shopping', { text });
        const line = body.items.find((item) => item.name === text);
        lines.push(line);
        await send(context, 'PATCH', `/api/shopping/${line.id}`, { checked: true });
    }
    try {
        await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
        // Every tick takes its time: "remove what is ticked" comes before it has arrived.
        await page.route('**/api/shopping/*', async (route) => {
            if (route.request().method() === 'PATCH') await new Promise((done) => setTimeout(done, 1500));
            await route.continue();
        });
        await page.getByRole('checkbox', { name: 'Prüfkraut doch nicht' }).click();
        await page
            .locator('button[aria-haspopup=dialog]:visible', { hasText: /…|Liste/ })
            .first()
            .click();
        await page.getByRole('button', { name: /^Abgehakte entfernen/ }).click();
        await page
            .getByRole('checkbox', { name: 'Prüfsalz doch nicht' })
            .waitFor({ state: 'detached', timeout: 10000 });
        const { body: after } = await send(context, 'GET', '/api/shopping');
        const left = after.items.map((item) => item.id);
        expect(left.includes(lines[0].id), 'a line taken back was removed');
        expect(!left.includes(lines[1].id), 'the ticked line is still there');
    } finally {
        for (const line of lines) await send(context, 'DELETE', `/api/shopping/${line.id}`);
    }
});

await flow('Menü: gesichert beim Verlassen, Gang ohne Namen bleibt', async (page, context) => {
    await page.goto(`${BASE}/de/admin/menus/new`, { waitUntil: 'networkidle' });
    await page.locator('#menu-title').fill('Prüfmenü');
    await page.getByRole('button', { name: '+ Gang' }).click();
    await page.getByLabel('Name auf der Karte').last().fill('Käse vom Markt');
    // Away at once, by a link inside the app: before any pause in typing.
    await page.locator('a[href="/de"]:visible').first().click();
    await page.waitForURL(/\/de$/);
    await page.goBack();
    await page.waitForURL(/\/menus\/new$/);
    const restore = page.getByRole('button', { name: 'Wiederherstellen' });
    expect(await visible(restore), 'what was typed is not offered back');
    await restore.click();
    expect((await page.locator('#menu-title').inputValue()) === 'Prüfmenü', 'the name is not back');
    const last = page.locator('main li[data-drag-row]').last();
    if ((await last.locator('input').nth(1).inputValue()) !== 'Käse vom Markt') throw new Error('the dish is not back');

    await page.locator('form button[type=submit]').last().click();
    await page.waitForURL(/\/de\/menus\/pruefmenue/, { timeout: 15000 });
    try {
        expect(await visible(page.getByText('Käse vom Markt')), 'the dish of the course without a name is gone');
        expect(await visible(page.getByText('Gang 4')), 'the course without a name has none');
        await page.goto(`${BASE}/de/admin/menus/new`, { waitUntil: 'networkidle' });
        expect(!(await visible(restore, 800)), 'a saved menu is offered as unsaved');

        // Changed at the computer while a draft lies on the phone; then an offer nobody answers, and a save.
        await page.goto(`${BASE}/de/menus/pruefmenue`, { waitUntil: 'networkidle' });
        const edit = await page.evaluate(() => /\/admin\/menus\/\d+/.exec(document.body.innerHTML)?.[0]);
        await page.goto(`${BASE}/de${edit}`, { waitUntil: 'networkidle' });
        await page.locator('#menu-title').fill('Prüfmenü am Handy');
        await page.reload({ waitUntil: 'networkidle' });
        expect(
            !(await visible(page.getByText('würde das überschreiben', { exact: false }), 800)),
            'warns although nothing was saved since'
        );
        expect(await visible(restore), 'an edited menu is not offered back');
        await page.locator('#menu-title').fill('Prüfmenü am Rechner');
        await page.locator('form button[type=submit]').last().click();
        await page.waitForURL(/\/de\/menus\//, { timeout: 15000 });
        await page.goto(`${BASE}/de${edit}`, { waitUntil: 'networkidle' });
        expect(!(await visible(restore, 800)), 'what was just saved is offered as unsaved');

        await page.locator('#menu-title').fill('Prüfmenü am Handy');
        await page.goto(`${BASE}/de/menus`, { waitUntil: 'networkidle' });
        const computer = await context.browser().newContext({ storageState, locale: 'de-DE' });
        const there = await computer.newPage();
        await there.goto(`${BASE}/de${edit}`, { waitUntil: 'networkidle' });
        await there.locator('#menu-title').fill('Prüfmenü neu');
        await there.locator('form button[type=submit]').last().click();
        await there.waitForURL(/\/de\/menus\//, { timeout: 15000 });
        await computer.close();
        await page.goto(`${BASE}/de${edit}`, { waitUntil: 'networkidle' });
        expect(
            await visible(page.getByText('würde das überschreiben', { exact: false })),
            'an old draft does not say it would overwrite something newer'
        );
        // Taken all the same, and the page thrown away: the next visit has to say it again.
        await restore.click();
        await page.waitForTimeout(1200);
        await page.reload({ waitUntil: 'networkidle' });
        expect(
            await visible(page.getByText('würde das überschreiben', { exact: false })),
            'an old draft taken once no longer warns'
        );
    } finally {
        await page.goto(`${BASE}/de/menus/pruefmenue`, { waitUntil: 'networkidle' });
        const id = await page.evaluate(() => /\/admin\/menus\/(\d+)/.exec(document.body.innerHTML)?.[1]);
        await send(context, 'DELETE', `/api/menus/${id}`);
    }
});

await flow('Sammlung: gesichert beim Verlassen', async (page) => {
    await page.goto(`${BASE}/de/admin/collections/new`, { waitUntil: 'networkidle' });
    await page.locator('#collection-title').fill('Prüfsammlung');
    await page.reload({ waitUntil: 'networkidle' });
    const restore = page.getByRole('button', { name: 'Wiederherstellen' });
    expect(await visible(restore), 'what was typed is not offered back');
    await restore.click();
    expect((await page.locator('#collection-title').inputValue()) === 'Prüfsammlung', 'the name is not back');
});

await flow('Papierkorb: weg, zurück, endgültig weg', async (page, context) => {
    const kept = await made(context, 'Prüfcurry', 'pruefcurry');
    try {
        // By its text: a page that streams has said 200 before it knows.
        const opens = async () =>
            /<h1[^>]*>[^<]*Prüfcurry/.test(await (await context.request.get(`${BASE}/de/recipe/pruefcurry`)).text());
        const row = page.locator('main li', { hasText: 'Prüfcurry' });
        await page.goto(`${BASE}/de/admin`, { waitUntil: 'networkidle' });
        // A double tap asks, and nothing more.
        await row.getByRole('button', { name: 'Löschen' }).dblclick();
        await page.waitForTimeout(300);
        expect(await opens(), 'a double tap deleted a recipe');
        await row.getByRole('button', { name: 'Löschen', disabled: false }).click();
        const undo = row.getByRole('button', { name: /^Rückgängig/ });
        expect(await visible(undo), 'no undo');
        expect(!(await opens()), 'a deleted recipe still opens');
        await page.goto(`${BASE}/de?search=Pr%C3%BCfcurry`, { waitUntil: 'networkidle' });
        expect(!(await visible(page.locator('main').getByRole('link', { name: /Prüfcurry/ }), 500)), 'search finds it');
        await page.goto(`${BASE}/de/admin/drafts`, { waitUntil: 'networkidle' });
        expect((await row.count()) === 0, 'it is among the drafts');

        await page.goto(`${BASE}/de/admin/trash`, { waitUntil: 'networkidle' });
        await row.getByRole('button', { name: /zurückholen$/ }).click();
        await row.waitFor({ state: 'detached', timeout: 10000 });
        expect(await opens(), 'it is not back at its address');

        // Its address taken by another one meanwhile: both live.
        await send(context, 'DELETE', `/api/recipes/${kept.id}`);
        const second = await made(context, 'Prüfcurry', 'pruefcurry');
        const back = await send(context, 'POST', `/api/recipes/${kept.id}/restore`);
        expect(back.status === 200 && back.body.slug !== 'pruefcurry', `came back as ${JSON.stringify(back)}`);
        await gone(context, second.id);

        // An entry about it can still be saved while it is in the trash.
        const entry = { title: 'Prüfeintrag', body: 'Text', recipeIds: [kept.id], collectionIds: [], published: false };
        const post = await send(context, 'POST', '/api/posts', entry);
        expect(post.body?.id, `could not make an entry (${post.status} ${JSON.stringify(post.body)})`);
        await send(context, 'DELETE', `/api/recipes/${kept.id}`);
        const saved = await send(context, 'PUT', `/api/posts/${post.body.id}`, entry);
        await send(context, 'DELETE', `/api/posts/${post.body.id}`);
        expect(saved.status === 200, `an entry about a recipe in the trash cannot be saved (${saved.status})`);
        await send(context, 'POST', `/api/recipes/${kept.id}/restore`);

        const early = await send(context, 'DELETE', `/api/recipes/${kept.id}?forever=1`);
        expect(early.status === 404, 'a recipe that is not in the trash was deleted for good');
    } finally {
        await gone(context, kept.id);
    }
});

await flow('Mengen prüfen: gefunden, bestätigt, nichts geändert', async (page, context) => {
    const cake = await made(context, 'Prüfkuchen', 'pruefkuchen', '1. Rühren.', [
        { amount: '200 g', item: 'Frischkäse' },
        { amount: '250 g', item: 'Mehl' },
    ]);
    try {
        await page.goto(`${BASE}/de/admin/ingredients`, { waitUntil: 'networkidle' });
        await page.getByRole('link', { name: 'Mengen prüfen' }).click();
        await page.waitForURL(/\/ingredients\/amounts$/);
        const row = page.locator('main li li', { hasText: 'Frischkäse' });
        expect(
            await visible(row.getByText('454 g', { exact: false })),
            'cream cheese at the weight of cheese is not listed'
        );
        expect((await page.locator('main li li', { hasText: 'Mehl' }).count()) === 0, 'flour is listed');
        await row.getByRole('button', { name: /Passt so/ }).click();
        await row.waitFor({ state: 'detached', timeout: 10000 });
        await page.goto(`${BASE}/de/recipe/pruefkuchen`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        expect(
            /200\s*g/.test(text) && /Frischkäse/.test(text),
            `the recipe was changed: ${text.replace(/\s+/g, ' ').slice(0, 400)}`
        );
    } finally {
        await gone(context, cake.id);
    }
});

await browser.close();

if (problems.length) {
    console.error(`e2e-safe — ${problems.length} of ${problems.length + passed.length} flows failed:`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
}
console.log(`Nothing lost (LOOP-9) — ${passed.length} flows: ${passed.join(', ')}.`);
