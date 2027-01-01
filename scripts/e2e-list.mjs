/**
 * The quiet list: the start page as the book – the newest, the chapters a person confirmed, a search that says why –
 * and "← Rezepte" back to the row a recipe was opened from.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-list.mjs     (run by scripts/e2e.sh, fake accounts and data)
 *
 * Fake data only (L3): recipes made here and removed again, so the step can run twice.
 */
import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const ADDRESS = { member: '198.51.100.231', admin: '198.51.100.232' };
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const prisma = new PrismaClient();
const browser = await chromium.launch();
const problems = [];
const passed = [];

function expect(ok, message) {
    if (!ok) throw new Error(message);
}

async function step(name, body) {
    try {
        await body();
        passed.push(name);
    } catch (error) {
        problems.push(`${name}: ${String(error?.message ?? error).split('\n')[0]}`);
    }
}

async function signedIn(who) {
    const signIn = await browser.newContext();
    const res = await signIn.request.post(`${BASE}/api/auth/login`, {
        headers: { origin: BASE, 'x-forwarded-for': ADDRESS[who] },
        data: { email: `${who}@mobile.test`, password: PASSWORD },
    });
    if (!res.ok()) throw new Error(`${who} could not sign in (${res.status()})`);
    const storageState = await signIn.storageState();
    await signIn.close();
    const context = await browser.newContext({ storageState, locale: 'de-DE', viewport: PHONE });
    return { context, page: await context.newPage() };
}

// [title, categories, minutes, ingredients, more]
const RECIPES = [
    ['Liste Marillenknödel', ['Dessert'], 55, ['Topfen, gut abgetropft', 'Eier'], { tags: ['vegetarian'] }],
    ['Liste Kokossuppe', ['Main', 'Soup'], 25, ['Kokosmilch', 'Hähnchenkeulen'], { cuisines: ['Thai'] }],
    ['Liste Eiernudeln', ['Main'], 20, ['Eiernudeln'], {}],
    ['Liste Topfgericht', ['Main'], 90, ['Linsen'], { instructions: '1. Alles in einen Topf geben.' }],
    ['Liste Kirschtomaten mit Reis', ['Side'], 15, ['Kirschtomaten', 'Olivenöl', 'Eiernudeln'], {}],
    ['Liste Avocadobrot', ['Breakfast'], 10, ['Avocado'], {}],
    ['Liste Ohne Kategorie', [], null, ['Wasser'], {}],
    ['Liste Nur Ann', ['Soup'], 10, ['Geheimzutat'], { onlyMe: true }],
    ['Liste Entwurf', ['Soup'], 10, ['Geheimzutat'], { isDraft: true }],
    ...Array.from({ length: 16 }, (_, n) => [`Liste Hauptgericht ${n + 1}`, ['Main'], 45, ['Reis'], {}]),
];
const slug = (title) =>
    title
        .toLowerCase()
        .replaceAll('ö', 'oe')
        .replace(/[^a-z0-9]+/g, '-');
const MINE = { slug: { in: RECIPES.map(([title]) => slug(title)) } };
const cleanup = async () => {
    await prisma.recipe.deleteMany({ where: MINE });
    await prisma.recipe.updateMany({ where: { slug: 'laab-gai' }, data: { chapter: null } });
};

await cleanup();
for (const [title, categories, minutes, ingredients, more] of RECIPES) {
    const instructions = more.instructions ?? '1. Kochen.';
    await prisma.recipe.create({
        data: {
            title,
            slug: slug(title),
            instructions,
            categories,
            cookMinutes: minutes,
            searchTitle: title,
            searchBody: `${ingredients.join(' ')} ${instructions}`,
            ingredients: { create: ingredients.map((name, position) => ({ name, position })) },
            ...more,
        },
    });
}

const admin = await signedIn('admin');
const member = await signedIn('member');
const sections = (page) =>
    page.evaluate(() =>
        [...document.querySelectorAll('main section')].map((section) => ({
            title: section.querySelector('h2')?.textContent ?? '',
            rows: [...section.querySelectorAll('li')].map((row) => row.innerText.replace(/\s+/g, ' ').trim()),
        }))
    );
const open = (page, path) => page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
const rowsFor = async (page, query) => {
    await open(page, `/de?${query}`);
    return (await sections(page)).flatMap((section) => section.rows);
};

await step('nothing has a chapter until somebody says so', async () => {
    await open(member.page, '/de');
    const before = await sections(member.page);
    expect(before[0]?.title === 'Zuletzt dazugekommen' && before[0].rows.length === 3, JSON.stringify(before[0]));
    expect(before[1]?.title === 'Alle Rezepte', `second heading: ${before[1]?.title}`);
    expect(
        !(await member.page.getByRole('link', { name: 'Kapitel bestätigen' }).count()),
        'a member is asked to confirm'
    );
});

await step('one by hand, the rest at once, and never over a choice', async () => {
    const { page } = admin;
    await open(page, '/de');
    await page.getByRole('link', { name: 'Kapitel bestätigen' }).click();
    await page.waitForURL(/admin\/chapters$/);
    await page.getByLabel('Kapitel für Liste Avocadobrot').selectOption('bread');
    await page.getByText('Gespeichert.').waitFor();
    // Meanwhile, elsewhere, somebody files the soup under the sides: accepting what this page offers must not undo it.
    await prisma.recipe.updateMany({ where: { slug: 'liste-kokossuppe' }, data: { chapter: 'sides' } });
    await page.getByRole('button', { name: /Vorschläge übernehmen/ }).click();
    await page.getByText('1 Rezept noch offen').waitFor();
    const now = await prisma.recipe.findMany({ where: MINE, select: { slug: true, chapter: true } });
    const of = Object.fromEntries(now.map((row) => [row.slug, row.chapter]));
    expect(of['liste-avocadobrot'] === 'bread', `by hand: ${of['liste-avocadobrot']}`);
    expect(of['liste-kokossuppe'] === 'sides', `chosen elsewhere: ${of['liste-kokossuppe']}`);
    expect(of['liste-marillenknoedel'] === 'desserts', `suggested: ${of['liste-marillenknoedel']}`);
    expect(of['liste-ohne-kategorie'] === null, `no suggestion: ${of['liste-ohne-kategorie']}`);
    expect(of['liste-entwurf'] === null, 'a draft got a chapter');
});

await step('a member cannot set a chapter', async () => {
    const row = await prisma.recipe.findUnique({ where: { slug: 'liste-eiernudeln' }, select: { id: true } });
    const res = await member.context.request.patch(`${BASE}/api/recipes/chapters`, {
        headers: { origin: BASE },
        data: { chapters: [{ id: row.id, chapter: 'drinks' }] },
    });
    expect([401, 403].includes(res.status()), `member: ${res.status()}`);
});

await step('the list stands in chapters, by name, with the open ones last', async () => {
    await open(member.page, '/de');
    const now = await sections(member.page);
    expect(
        now.map((section) => section.title).join() ===
            'Zuletzt dazugekommen,Hauptgerichte,Salate und Beilagen,Nachtisch und Kuchen,Brot und Teig,Noch ohne Kapitel',
        now.map((section) => section.title).join()
    );
    const mains = now[1].rows.filter((row) => row.startsWith('Liste Hauptgericht'));
    expect(mains.length === 16, `${mains.length} of 16 on one page`);
    expect(mains[1].startsWith('Liste Hauptgericht 2 '), `not by name: ${mains[1]}`);
    const all = now.flatMap((section) => section.rows).join();
    expect(!/Nur Ann|Entwurf/.test(all), 'a member sees what is not theirs');
    expect(/Marillenknödel 55 Min\./.test(all), 'a row without its time');
});

await step('a search says why', async () => {
    const { page } = member;
    const only = async (query, wanted, why) => {
        const rows = (await rowsFor(page, `search=${encodeURIComponent(query)}`)).filter((row) =>
            row.startsWith('Liste')
        );
        expect(rows.length === 1 && rows[0].startsWith(wanted), `${query}: ${rows.join(' / ') || 'nothing'}`);
        expect(why ? rows[0].endsWith(why) : !/darin|Text/.test(rows[0]), `${query}: ${rows[0]}`);
    };
    await only('aprikose', 'Liste Marillenknödel', '');
    // "Topfen" and "Topf" are one word to the German stemmer.
    await only('quark', 'Liste Marillenknödel', 'darin: Topfen');
    // And asked for by that name, the pot stays out of it.
    await only('topfen', 'Liste Marillenknödel', 'darin: Topfen');
    await only('knödel', 'Liste Marillenknödel', '');
    await only('tomaten', 'Liste Kirschtomaten', '');
    // "mit" is in no index: a title typed as it stands has to find its recipe.
    await only('kirschtomaten mit reis', 'Liste Kirschtomaten mit Reis', '');
    await only('huhn', 'Liste Kokossuppe', 'darin: Hähnchenkeulen');
    await only('ei', 'Liste Marillenknödel', 'darin: Eier');
    await only('thailändisch', 'Liste Kokossuppe', 'Thailändisch');
    await only('vegetarisch', 'Liste Marillenknödel', 'Vegetarisch');
    await only('linsen', 'Liste Topfgericht', 'darin: Linsen');
    const both = (await rowsFor(page, 'have=' + encodeURIComponent('Ei, Topfen'))).filter((row) =>
        row.startsWith('Liste')
    );
    expect(both.length === 1 && /Marillen/.test(both[0]), `"Ei, Topfen": ${both.join(' / ')}`);
    expect(
        (await rowsFor(page, 'have=geheimzutat,')).length === 0,
        'the list of ingredients shows a member what is not theirs'
    );
    expect((await rowsFor(page, 'search=geheimzutat')).length === 0, 'a member finds what is not theirs');
});

await step('typing keeps the field, and the answer is in sight', async () => {
    const { page } = member;
    await open(page, '/de');
    const field = page.getByRole('searchbox');
    await field.click();
    await field.pressSequentially('kokosmilch', { delay: 30 });
    const hit = page.getByRole('link', { name: /Kokossuppe/ });
    await page.waitForURL(/search=kokosmilch/);
    await hit.waitFor();
    const box = await hit.boundingBox();
    expect(box && box.y + box.height < PHONE.height, `the first result is at ${box?.y}`);
    await field.fill('kokosmilchxx');
    await page.getByText('Keine Rezepte gefunden.').last().waitFor();
    expect(await field.evaluate((node) => node === document.activeElement), 'the field lost the keyboard');
});

await step('nothing found says so, and every way out is one', async () => {
    const { page } = member;
    const field = page.getByRole('searchbox');
    const empty = async () => {
        await page.waitForURL(/\/de$/);
        await page.waitForTimeout(600); // longer than the field waits before it writes
        expect(/\/de$/.test(page.url()) && (await field.inputValue()) === '', `the search is back: ${page.url()}`);
    };
    for (const query of ['search=qqqq', 'search=qqqq&sort=recent', 'search=qqqq&sort=rating', 'have=qqqq,rrrr']) {
        await open(page, `/de?${query}`);
        expect(!/0 Rezepte/.test(await page.locator('main').innerText()), `${query}: a heading over nothing`);
        await page.getByRole('link', { name: /zurücksetzen/ }).click();
        await empty();
    }
    await field.pressSequentially('huhn', { delay: 30 });
    await page.waitForURL(/search=huhn/);
    await page.locator('nav a[href="/de"]').first().click();
    await empty();
});

await step('on a slow line no filter gets lost, and clearing clears', async () => {
    const page = await member.context.newPage();
    await page.route(/_rsc=/, async (route) => {
        await new Promise((done) => setTimeout(done, 500));
        await route.continue().catch(() => {});
    });
    const quick = page.getByRole('button', { name: 'Bis 30 Min.' });
    const field = page.getByRole('searchbox');
    const settled = async (wanted) => {
        await page.waitForTimeout(1800);
        const query = new URL(page.url()).searchParams;
        query.sort();
        expect(query.toString() === wanted, `"${query}" instead of "${wanted}"`);
    };
    await open(page, '/de');
    await field.fill('huhn');
    await quick.click();
    await settled('quick=true&search=huhn');
    await page.getByRole('button', { name: 'Zurücksetzen' }).click();
    await settled('');
    await quick.click();
    await field.fill('reis');
    await settled('quick=true&search=reis');
    await page.close();
});

await step('three filters in sight, the others one tap away', async () => {
    const { page } = member;
    await open(page, '/de');
    expect(!(await page.getByRole('button', { name: /Alle Kategorien/ }).isVisible()), 'the long rows are open');
    await page.getByLabel('Kapitel', { exact: true }).selectOption('desserts');
    await page.waitForURL(/chapter=desserts/);
    await page.getByRole('heading', { name: 'Nachtisch und Kuchen' }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll('main section').length === 1);
    await page.getByRole('button', { name: 'Zurücksetzen' }).click();
    await page.getByRole('button', { name: 'Bis 30 Min.' }).click();
    await page.waitForURL(/quick=true/);
    await page.waitForFunction(() => !document.querySelector('main').innerText.includes('Hauptgericht 7'));
    expect(
        !(await sections(page)).flatMap((section) => section.rows).some((row) => /Topfgericht/.test(row)),
        '90 minutes are quick'
    );
    await page.getByText('Alle Filter').click();
    // Moritz, 2026-12-22: the filter rows wrap – every chip visible, none under an arrow, none past the screen.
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
    await page.getByRole('button', { name: /^Hauptgericht/ }).click();
    await page.waitForURL(/category=/);
    await page.getByRole('button', { name: /^Hauptgericht/ }).click();
    await page.waitForURL((url) => !url.searchParams.has('category'));
    await page.waitForTimeout(300);
    expect(
        await page.getByRole('button', { name: /^Hauptgericht/ }).isVisible(),
        'the last filter off shuts the filters'
    );
    const sorts = await page.getByLabel('Sortieren').locator('option').allTextContents();
    expect(!sorts.some((one) => /Meistgelesen|Lange nicht/.test(one)), sorts.join());
});

await step('old addresses lead to a list', async () => {
    const { page } = member;
    for (const query of [
        'sort=views',
        'sort=forgotten',
        'page=3',
        'sort=recent',
        'sort=rating',
        'chapter=nonsense',
        'chapter=soups&chapter=mains',
    ])
        expect((await rowsFor(page, query)).length > 15, `?${query} is empty`);
    const soups = await rowsFor(page, 'category=Suppe');
    expect(soups.length === 1 && /Kokossuppe/.test(soups[0]), `?category=Suppe: ${soups.join()}`);
    expect(await page.getByText('Alle Filter (1 an)').isVisible(), 'a filter from an address narrows unseen');
});

await step('"← Rezepte" goes back to the row', async () => {
    const { page } = member;
    await open(page, '/de');
    const row = page.getByRole('link', { name: /Liste Hauptgericht 9/ });
    await row.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    expect(before > 400, `the list is too short to prove anything (${before})`);
    await row.click();
    await page.waitForURL(/liste-hauptgericht-9$/);
    await page.locator('main a', { hasText: 'Rezepte' }).first().click();
    await page.waitForURL(/\/de$/);
    await row.waitFor();
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 4, before, { timeout: 5000 });
    expect(await row.evaluate((node) => node === document.activeElement), 'the keyboard starts at the top again');
    // A link to the start is not "back": it begins at the top.
    await row.click();
    await page.waitForURL(/liste-hauptgericht-9$/);
    await page.locator('nav a[href="/de"]').first().click();
    await page.waitForURL(/\/de$/);
    await row.waitFor();
    await page.waitForTimeout(300);
    expect((await page.evaluate(() => scrollY)) === 0, 'the start opens in the middle');
});

await step('on a tablet held upright the menu leaves the name alone', async () => {
    const { page } = admin;
    for (const width of [768, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        await open(page, '/de');
        const clash = await page.evaluate(() => {
            const boxes = [...document.querySelectorAll('nav a, nav button')]
                .map((node) => node.getBoundingClientRect())
                .filter((box) => box.width > 0 && box.top < 64);
            return boxes.some((a, n) => boxes.slice(n + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1));
        });
        expect(!clash, `the header overlaps at ${width}`);
    }
    await page.setViewportSize(PHONE);
});

await step('on a laptop the recipe under the pointer, or the keyboard, stands beside the list', async () => {
    const page = await member.context.newPage();
    await page.setViewportSize(LAPTOP);
    await open(page, '/de');
    const preview = page.locator('[data-preview]');
    await page
        .getByRole('link', { name: /Liste Avocadobrot/ })
        .first()
        .hover();
    await preview.getByText('Liste Avocadobrot').waitFor();
    await page
        .getByRole('link', { name: /Liste Marillenknödel/ })
        .first()
        .focus();
    await preview.getByText('Liste Marillenknödel').waitFor();
    expect(/Topfen/.test(await preview.innerText()), 'the preview does not say what is in it');
    await page.setViewportSize(PHONE);
    expect(!(await preview.isVisible()), 'the preview is on the phone');
    await page.close();
});

await cleanup();
await browser.close();
await prisma.$disconnect();

for (const name of passed) console.log(`  ok   ${name}`);
if (problems.length > 0) {
    console.error(`e2e-list: ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
}
console.log(`e2e-list: ${passed.length} flows passed.`);
