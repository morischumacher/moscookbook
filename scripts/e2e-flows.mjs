/**
 * D4: the main flows against the build, as a member and as the admin, with the feedback rules of the frontend
 * checklist – K5 (a working state, no double trigger), K6 (success quiet, error at the place), K7 (undo or confirm),
 * K8 (empty states).
 *
 *   BASE=http://localhost:3100 node scripts/e2e-flows.mjs     (run by scripts/e2e.sh, fake accounts and data)
 *
 * Sign-in has its own steps (e2e-auth, e2e-cookie); this signs in through the form and goes on from there.
 * Everything it creates it removes again, so the step can run on the same database twice.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const problems = [];
const passed = [];
const browser = await chromium.launch();
/** The list's own menu ("…"). */
const MENU = 'Mehr zu dieser Liste';

// Each account from its own documentation address: the login is rate-limited per address, and other steps sign in too.
const ADDRESS = { member: '198.51.100.211', admin: '198.51.100.212' };

async function signedIn(who) {
    const signIn = await browser.newContext();
    const res = await signIn.request.post(`${BASE}/api/auth/login`, {
        headers: { origin: BASE, 'x-forwarded-for': ADDRESS[who] },
        data: { email: `${who}@mobile.test`, password: PASSWORD },
    });
    if (!res.ok()) throw new Error(`${who} could not sign in (${res.status()})`);
    const storageState = await signIn.storageState();
    await signIn.close();
    const context = await browser.newContext({ storageState, locale: 'de-DE', viewport: { width: 1280, height: 900 } });
    return { context, page: await context.newPage() };
}

/** One flow: its name, and what went wrong, if anything – a failing flow does not stop the others. */
async function flow(name, page, body) {
    try {
        await body();
        passed.push(name);
    } catch (error) {
        problems.push(`${name}: ${String(error?.message ?? error).split('\n')[0]}`);
        // A picture of where it stopped, for whoever reads the failure.
        if (process.env.E2E_FLOW_SHOTS)
            await page
                .screenshot({ path: `${process.env.E2E_FLOW_SHOTS}/${passed.length + problems.length}.png` })
                .catch(() => {});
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

const member = await signedIn('member');
const admin = await signedIn('admin');

await flow('Rezept finden (Suche, leerer Zustand K8)', member.page, async () => {
    const { page } = member;
    await page.goto(`${BASE}/de`, { waitUntil: 'networkidle' });
    const search = page.getByRole('searchbox').first();
    await search.fill('Schokoladentorte');
    expect(await visible(page.getByText('Keine Rezepte gefunden.')), 'no empty state for a search without results');
    await search.fill('Laab');
    const hit = page.getByRole('link', { name: /Laab Gai/ });
    expect(await visible(hit), 'Laab Gai not found by its name');
    await hit.first().click();
    await page.waitForURL(/\/de\/recipe\/laab-gai$/);
    expect(await visible(page.getByRole('heading', { name: 'Laab Gai', level: 1 })), 'recipe page without its title');
});

await flow('Kochmodus (Schritt für Schritt, beenden)', member.page, async () => {
    const { page } = member;
    await page.goto(`${BASE}/de/recipe/laab-gai`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Kochmodus starten' }).click();
    // It opens as a checklist; one step at a time is the other way of cooking.
    await page.getByRole('button', { name: 'Schritt für Schritt' }).click();
    expect(await visible(page.getByText(/Schritt 1 von 3/)), 'cook mode does not start at step 1 of 3');
    await page.getByRole('button', { name: /Erledigt, weiter/ }).click();
    expect(await visible(page.getByText(/Schritt 2 von 3/)), '"Erledigt, weiter" does not go to step 2');
    await page.getByRole('button', { name: 'Kochmodus beenden' }).first().click();
    expect(
        await visible(page.getByRole('button', { name: /Kochmodus starten|Weiterkochen/ })),
        'cook mode does not close'
    );
});

await flow(
    'Einkaufsliste (rückgängig K7, kein Doppelauslösen K5, leeren mit Rückfrage, leer K8)',
    member.page,
    async () => {
        const { page } = member;
        const clear = async () => {
            await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
            if (!(await visible(page.getByText('Die Liste ist leer.'), 1500))) {
                // In the list's own menu, out of reach of a stray tap.
                await page.getByRole('button', { name: MENU }).first().click();
                await page.getByRole('button', { name: 'Liste leeren' }).click();
                // Asked first (K7): nothing is gone until it is confirmed.
                const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'));
                expect(await visible(dialog), 'clearing the list does not ask first');
                await dialog.getByRole('button', { name: /leeren/i }).click();
            }
            expect(await visible(page.getByText('Die Liste ist leer.')), 'an empty list does not say so');
        };
        await clear();

        await page.goto(`${BASE}/de/recipe/laab-gai`, { waitUntil: 'networkidle' });
        const add = page.getByRole('button', { name: 'Auf die Einkaufsliste' });
        let posts = 0;
        page.on('request', (r) => {
            if (r.method() === 'POST' && /\/api\/shopping/.test(r.url())) posts += 1;
        });
        await add.dblclick();
        expect(await visible(page.getByText('Steht auf der Liste.')), 'adding says nothing');
        expect(posts === 1, `a double click added ${posts} times`);
        await page.getByRole('button', { name: 'Wieder entfernen' }).click();
        expect(await visible(page.getByText('Wieder von der Liste genommen.')), 'undo says nothing');
        await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
        expect(await visible(page.getByText('Die Liste ist leer.')), 'undo left items on the list');

        await page.goto(`${BASE}/de/recipe/laab-gai`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Auf die Einkaufsliste' }).click();
        expect(await visible(page.getByText('Steht auf der Liste.')), 'adding again says nothing');
        await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
        expect(await visible(page.getByText(/Koriander/)), 'the list does not show the recipe’s ingredients');
        expect((await page.getByText(/Koriander/).count()) === 1, 'an ingredient is on the list twice');
        await clear();
    }
);

const TITLE = 'E2E Ablauf-Rezept';
await flow('Rezept anlegen (Fehler am Ort K6, Eingaben bleiben, kein Doppelauslösen K5)', admin.page, async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/admin/create`, { waitUntil: 'networkidle' });
    await page.getByLabel('Titel', { exact: true }).fill(TITLE);
    await page.getByLabel('Menge 1', { exact: true }).fill('2');
    // An ingredient that is another recipe of the cookbook: the next flow finds it linked (Loop 4).
    await page.getByLabel('Zutat 1', { exact: true }).fill('Laab Gai');
    await page.getByLabel('Zubereitung', { exact: true }).fill('Das Laab Gai anrichten.');

    // The server fails once: the error appears at the form, and nothing typed is lost.
    await page.route('**/api/recipes', (route) =>
        route.request().method() === 'POST' ? route.fulfill({ status: 500, body: '{}' }) : route.fallback()
    );
    await page.getByRole('button', { name: 'Rezept anlegen' }).click();
    expect(await visible(page.getByText('Das Rezept konnte nicht gespeichert werden.')), 'a failed save says nothing');
    expect((await page.getByLabel('Titel', { exact: true }).inputValue()) === TITLE, 'a failed save lost the title');
    await page.unroute('**/api/recipes');

    let posts = 0;
    page.on('request', (r) => {
        if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/recipes') posts += 1;
    });
    await page.getByRole('button', { name: 'Rezept anlegen' }).dblclick();
    // Saved, it goes back to the recipe list, where the new one is on top.
    await page.waitForURL(/\/de\/admin$/, { timeout: 15000 });
    expect(posts === 1, `a double click saved ${posts} times`);
    expect(await visible(page.getByText(TITLE)), 'the new recipe is not in the list');
});

await flow('Rezept als Zutat verlinkt (Loop 4, ohne Verknüpfung von Hand)', admin.page, async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/admin`, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: TITLE }).first().click();
    await page.waitForURL(/\/recipe\//, { timeout: 15000 });
    const link = page.locator('section:has(h2:text-is("Zutaten")) a[href$="/recipe/laab-gai"]');
    expect(await visible(link), 'the ingredient "Laab Gai" is not linked to the recipe Laab Gai');
    await link.first().click();
    await page.waitForURL(/\/recipe\/laab-gai$/, { timeout: 15000 });
});

await flow('Rezept löschen (Rückfrage am Ort K7)', admin.page, async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/admin`, { waitUntil: 'networkidle' });
    const rows = page.locator('li', { hasText: TITLE });
    const before = await rows.count();
    expect(before >= 1, 'the recipe from the flow before is not in the list');
    const row = rows.first();
    await row.getByRole('button', { name: 'Löschen' }).click();
    expect((await rows.count()) === before, 'one press deleted without asking');
    // The answer waits out a double tap (InlineConfirm).
    await row.getByRole('button', { name: 'Löschen', disabled: false }).click();
    // Undo stands where the button was (K7); the list is without it from the next visit on.
    expect(await visible(row.getByRole('button', { name: /^Rückgängig/ })), 'no way back right after deleting');
    await page.goto(`${BASE}/de/admin`, { waitUntil: 'networkidle' });
    expect((await rows.count()) === before - 1, 'a deleted recipe is still in the list');
    // Out of the trash too, so the step can run twice.
    await page.goto(`${BASE}/de/admin/trash`, { waitUntil: 'networkidle' });
    const trashed = page.locator('main li', { hasText: TITLE }).first();
    await trashed.getByRole('button', { name: 'Endgültig löschen' }).click();
    await trashed.getByRole('button', { name: 'Endgültig löschen', disabled: false }).click();
    await trashed.waitFor({ state: 'detached', timeout: 10000 });
});

await flow('Menü teilen (Link für Gäste, zurückziehen)', admin.page, async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/menus/sommerabend`, { waitUntil: 'networkidle' });
    // From an earlier, stopped run: start without a link.
    const remove = page.getByRole('button', { name: 'Link zurückziehen' });
    if (await visible(remove, 1000)) {
        await remove.click();
        await visible(page.getByRole('button', { name: 'Link erstellen' }));
    }
    await page.getByRole('button', { name: 'Link erstellen' }).click();
    const link = page.getByText(/\/de\/m\/[A-Za-z0-9_-]+/);
    expect(await visible(link), 'no link after creating one');
    const url = (await link.first().textContent()).trim();
    const guest = await browser.newContext({ locale: 'de-DE' });
    const guestPage = await guest.newPage();
    const open = await guestPage.goto(url.replace(/^https?:\/\/[^/]+/, BASE));
    expect(open?.status() === 200, `a guest gets ${open?.status()} for the link`);
    expect(await visible(guestPage.getByText('Sommerabend')), 'the guest does not see the menu');
    await page.getByRole('button', { name: 'Link zurückziehen' }).click();
    expect(await visible(page.getByRole('button', { name: 'Link erstellen' })), 'withdrawing says nothing');
    // The page streams (loading.tsx), so a missing menu answers 200 with the not-found page and noindex – what counts
    // is that the menu is gone from it.
    await guestPage.goto(url.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'networkidle' });
    expect(await visible(guestPage.getByText('Hier ist nichts')), 'a withdrawn link does not say it is gone');
    expect(!(await visible(guestPage.getByText('Sommerabend'), 500)), 'a withdrawn link still shows the menu');
    await guest.close();
});

/*
 * F17/K6 and F24 (D2 B1, B7): a form sent incomplete says so at the field – its own words in the page's language,
 * the field marked and focused – instead of a browser bubble that a screenshot, a screen reader and a second look
 * all miss. And the button stays pressable: a greyed-out "Absenden" with no reason was the other half of it.
 */
async function fieldError(page, id, words) {
    const field = page.locator(`#${id}`);
    expect((await field.getAttribute('aria-invalid')) === 'true', `#${id} is not marked invalid`);
    const describedBy = (await field.getAttribute('aria-describedby')) ?? '';
    const said = await Promise.all(
        describedBy
            .split(/\s+/)
            .filter(Boolean)
            .map((ref) =>
                page
                    .locator(`#${ref}`)
                    .textContent()
                    .catch(() => '')
            )
    );
    expect(
        said.some((text) => words.test(text ?? '')),
        `#${id} does not say "${words.source}" (${said.join(' | ')})`
    );
    expect(await visible(page.getByText(words)), `the message for #${id} is not on the page`);
    expect((await page.evaluate(() => document.activeElement?.id)) === id, `the focus is not on #${id}`);
}

const visitor = await browser.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
const visitorPage = await visitor.newPage();

await flow('Formular unvollständig (Fehler am Feld, F17/F24)', visitorPage, async () => {
    const page = visitorPage;
    await page.goto(`${BASE}/de/login`, { waitUntil: 'networkidle' });
    // Nothing said before anything was done: this browser has passkeys but no autofill for them, and its English
    // refusal stood above the form (shots, D6).
    // In <main>: Next's route announcer is an alert of its own, one pixel wide.
    expect(
        !(await visible(page.locator('main [role=alert]'), 2500)),
        'the empty sign-in page shows a message by itself'
    );
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await fieldError(page, 'email', /E-Mail-Adresse/);
    // The next missing one, once the first is there; and typing takes the first message away.
    await page.locator('#email').fill('member@mobile.test');
    expect(!(await visible(page.getByText('Gib deine E-Mail-Adresse ein.'), 300)), 'the message stays after typing');
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await fieldError(page, 'password', /Passwort/);
    // Not a mail address: said as such, not as "missing".
    await page.locator('#email').fill('mo');
    await page.locator('#password').fill('x');
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await fieldError(page, 'email', /vollständige E-Mail-Adresse/);
    expect(page.url().endsWith('/de/login'), 'an incomplete form went somewhere');

    // A wrong password says what to do next, with the way out in the message itself (D2 B16). An address no
    // account has, so no lockout touches the accounts the other checks sign in with.
    await page.locator('#email').fill('nobody@mobile.test');
    await page.locator('#password').fill('not-the-password');
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    const alert = page.locator('main [role=alert]');
    expect(await visible(alert), 'a wrong password shows no message');
    expect(
        await visible(alert.getByRole('link', { name: 'setz dein Passwort zurück' })),
        'the wrong-password message has no link to reset it'
    );

    await page.goto(`${BASE}/de/forgot`, { waitUntil: 'networkidle' });
    await page.locator('form button[type=submit]').click();
    await fieldError(page, 'email', /E-Mail-Adresse/);
});

await flow('Ticket ohne Text (Knopf aktiv, Fehler am Feld)', member.page, async () => {
    const { page } = member;
    let posted = 0;
    await page.route('**/api/tickets', (route) => {
        posted += 1;
        return route.abort();
    });
    await page.goto(`${BASE}/de/tickets`, { waitUntil: 'networkidle' });
    const send = page.getByRole('button', { name: 'Absenden' });
    expect(await send.isEnabled(), 'the send button is greyed out with no reason given');
    // Spaces are not a description.
    await page.locator('#body').fill('   ');
    await send.click();
    await fieldError(page, 'body', /Beschreib/);
    expect(posted === 0, 'an empty ticket was sent');
    await page.unroute('**/api/tickets');
});
await visitor.close();

/*
 * F2 (D2 B4): a placeholder carries an instruction ("(Enter)", "Zum Beispiel: …"), so it is text and needs 4.5:1 –
 * measured as the browser draws it, in both schemes, against the page behind the field.
 */
await flow('Einkaufsliste: Entfernen ohne Netz (nicht still, D3 #8)', admin.page, async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/shopping`, { waitUntil: 'networkidle' });
    // The delete never reaches the server; everything else does.
    const offline = (route) => (route.request().method() === 'DELETE' ? route.abort() : route.continue());
    await page.route('**/api/shopping/*', offline);
    try {
        await page.getByRole('button', { name: 'Zucker entfernen' }).click();
        expect(
            await visible(page.getByText('Kein Netz – die Zeile ist noch auf der Liste.', { exact: false })),
            'a failed removal says nothing'
        );
        expect(
            await visible(page.getByRole('button', { name: 'Zucker entfernen' })),
            'a line that was not removed is gone from the screen'
        );
    } finally {
        await page.unroute('**/api/shopping/*', offline);
    }
});

await flow('Passkeys: Liste nicht lesbar (Fehler mit Nochmal, D3 #10)', member.page, async () => {
    const { page } = member;
    const refuse = (route) => (route.request().method() === 'GET' ? route.abort() : route.continue());
    await page.route('**/api/account/passkeys', refuse);
    await page.goto(`${BASE}/de/account`, { waitUntil: 'networkidle' });
    const alert = page.locator('main [role=alert]', { hasText: 'Die Passkeys ließen sich nicht laden.' });
    expect(await visible(alert), 'an unreadable passkey list looks like an empty one');
    await page.unroute('**/api/account/passkeys', refuse);
    await alert.getByRole('button', { name: 'Nochmal versuchen' }).click();
    const cleared = await alert
        .first()
        .waitFor({ state: 'hidden', timeout: 5000 })
        .then(() => true)
        .catch(() => false);
    expect(cleared, 'trying again does not clear the message');
});

await flow('Platzhalter lesbar (F2, hell und dunkel)', member.page, async () => {
    for (const colorScheme of ['light', 'dark']) {
        const page = await member.context.newPage();
        await page.emulateMedia({ colorScheme });
        for (const path of ['/de', '/de/tickets', '/de/shopping']) {
            await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
            const worst = await page.evaluate(() => {
                const rgb = (value) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
                const lum = ([r, g, b]) =>
                    [r, g, b]
                        .map((v) => v / 255)
                        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
                        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
                const ground = (element) => {
                    for (let at = element; at; at = at.parentElement) {
                        const fill = getComputedStyle(at).backgroundColor;
                        if (!/rgba\(.*,\s*0\)|transparent/.test(fill)) return rgb(fill);
                    }
                    return [255, 255, 255];
                };
                let low = { ratio: Infinity, text: '' };
                for (const field of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
                    const [a, b] = [lum(rgb(getComputedStyle(field, '::placeholder').color)), lum(ground(field))];
                    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
                    if (ratio < low.ratio) low = { ratio, text: field.placeholder };
                }
                return low;
            });
            expect(worst.ratio >= 4.5, `${colorScheme} ${path}: "${worst.text}" at ${worst.ratio.toFixed(2)}:1`);
        }
        await page.close();
    }
});

/*
 * F26 and F25/F9 on a phone (D2 B5, B6, B23): a placeholder is read whole, and a row that scrolls sideways says so –
 * an arrow on the edge where more lies, which moves the row on.
 */
await flow('Handy: Platzhalter ganz, Filter umbrechen (F25/F26)', member.page, async () => {
    const page = await browser.newPage({
        storageState: await member.context.storageState(),
        locale: 'de-DE',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    for (const path of ['/de', '/de/tickets', '/de/shopping', '/de/admin']) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
        const cut = await page.evaluate(() => {
            const context = document.createElement('canvas').getContext('2d');
            return [...document.querySelectorAll('input[placeholder]')]
                .filter((field) => field.offsetParent !== null && field.type !== 'hidden')
                .filter((field) => {
                    const style = getComputedStyle(field);
                    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                    const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                    return context.measureText(field.placeholder).width > room + 1;
                })
                .map((field) => field.placeholder);
        });
        expect(cut.length === 0, `${path}: placeholder cut off at 390 px: "${cut.join('", "')}"`);
    }
    // Moritz, 2026-12-22: the filter rows wrap – every chip visible, none under an arrow, none past the screen.
    await page.goto(`${BASE}/de`, { waitUntil: 'networkidle' });
    const rows = await page.evaluate(() => {
        const groups = [...document.querySelectorAll('main [role=group]')];
        return {
            count: groups.length,
            chips: groups.reduce((n, g) => n + g.children.length, 0),
            scrolling: groups.filter((g) => g.scrollWidth > g.clientWidth + 1).length,
            outside: groups
                .flatMap((g) => [...g.children])
                .filter((c) => c.getBoundingClientRect().right > innerWidth + 1).length,
            wrapped: groups.some(
                (g) => new Set([...g.children].map((c) => Math.round(c.getBoundingClientRect().top))).size > 1
            ),
        };
    });
    expect(rows.count > 0 && rows.chips > 4, 'no filter rows on the start page – the check would prove nothing');
    expect(rows.wrapped, 'no row breaks into a second line at 390 px – the check would prove nothing');
    expect(rows.scrolling === 0, `${rows.scrolling} filter row(s) scroll sideways instead of wrapping`);
    expect(rows.outside === 0, `${rows.outside} chip(s) past the right edge`);
    expect(
        !(await page.locator('main button:text-is("›")').first().isVisible()),
        'an arrow is still shown over the rows'
    );
    await page.close();
});

/*
 * F21, F34/K9, F11 (D2 B12, B13, B15): the account shows the name it has, the other language is one visible tap away
 * when signed in too, and a recipe leads back to the list as it was left.
 */
await flow('Wege und Werte (Name im Konto, Sprache, zurück zur Liste)', member.page, async () => {
    const { page } = member;
    await page.goto(`${BASE}/de/account`, { waitUntil: 'networkidle' });
    const name = page.getByRole('heading', { name: 'Dein Name' }).locator('xpath=../following-sibling::p[1]');
    expect(/Mia|Noch kein Name/.test((await name.textContent()) ?? ''), 'the name section shows no value');
    // Visible in the bar, not only inside the profile menu.
    const english = page.locator('header a[lang=en]:visible, nav a[lang=en]:visible');
    expect(await visible(english), 'no visible way to the English page while signed in');
    await english.first().click();
    await page.waitForURL(/\/en\/account$/);

    await page.goto(`${BASE}/de?search=laab`, { waitUntil: 'networkidle' });
    await page
        .getByRole('link', { name: /Laab Gai/ })
        .first()
        .click();
    await page.waitForURL(/\/de\/recipe\/laab-gai$/);
    const back = page.getByRole('link', { name: /Rezepte/ }).and(page.locator('main a'));
    expect(await visible(back), 'a recipe has no visible way back to the list');
    await back.first().click();
    await page.waitForURL(/\/de\?search=laab$/);
});

await browser.close();

if (problems.length) {
    console.error(`e2e-flows — ${problems.length} of ${problems.length + passed.length} flows failed:`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
}
console.log(`Main flows (D4) — ${passed.length} flows: ${passed.map((p) => p.split(' (')[0]).join(', ')}.`);
