/**
 * LOOP-3: the Christmas jars against the build — a shared collection opens its recipes, a printed code opens the
 * collection (and only while its link is the one it was made with), and a package lays everything in at once.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-gifts.mjs     (run by scripts/e2e.sh, fake accounts and data)
 *
 * Fake data only (L3): Laab Gai and the accounts from scripts/mobile-seed.ts, plus a draft, an "only me" recipe
 * and one outside the collection made here. Everything made here is removed again, so the step can run twice.
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const prisma = new PrismaClient();
const problems = [];
const passed = [];
const browser = await chromium.launch();
const ADDRESS = { member: '198.51.100.221', admin: '198.51.100.222' };
/** Signed in below; read by `step` for its picture. */
let admin = null;

/**
 * "Not found" as these pages give it: streamed after the shell, so the status is 200 and the page says it. What
 * matters is that the recipe is not in it.
 */
async function notFoundPage(context, path, secret) {
    const res = await context.request.get(`${BASE}${path}`, { maxRedirects: 0 });
    const html = await res.text();
    return /<title>Rezept nicht gefunden<\/title>/.test(html) && !html.includes(secret);
}

/** No session cookie: the locale cookie of the language switch is no secret. */
function noSessionCookie(res) {
    return !/cookbook_session/.test(res.headers()['set-cookie'] ?? '');
}

function expect(ok, message) {
    if (!ok) throw new Error(message);
}

async function step(name, body) {
    try {
        await body();
        passed.push(name);
    } catch (error) {
        problems.push(`${name}: ${String(error?.message ?? error).split('\n')[0]}`);
        // A picture of where it stopped, for whoever reads the failure.
        if (process.env.E2E_FLOW_SHOTS)
            await admin?.page
                .screenshot({ path: `${process.env.E2E_FLOW_SHOTS}/gifts-${passed.length + problems.length}.png` })
                .catch(() => {});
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
    const context = await browser.newContext({ storageState, locale: 'de-DE', viewport: { width: 1280, height: 900 } });
    return { context, page: await context.newPage() };
}

/** A recipe made straight in the database: the test needs its flags, not its search columns. */
async function recipe(title, slug, flags) {
    await prisma.recipe.deleteMany({ where: { slug } });
    return prisma.recipe.create({
        data: { title, slug, instructions: '1. Testen.', ...flags },
        select: { id: true, slug: true },
    });
}

const TEST_TITLES = ['Geschenk-Test', 'Geschenk-Einzeln', 'Isaan-Glas', 'Nur der Dip'];
async function cleanup() {
    const collections = await prisma.collection.findMany({
        where: { title: { in: TEST_TITLES } },
        select: { id: true },
    });
    await prisma.qrLink.deleteMany({
        where: { kind: 'collection', targetId: { in: collections.map((row) => row.id) } },
    });
    await prisma.collection.deleteMany({ where: { title: { in: TEST_TITLES } } });
    await prisma.recipe.deleteMany({
        where: { slug: { in: ['geschenk-entwurf', 'geschenk-nur-ich', 'geschenk-aussen', 'geschenk-zweites'] } },
    });
    await prisma.recipe.deleteMany({ where: { title: 'Nam Jim Jaew' } });
}

await cleanup();
const laab = await prisma.recipe.update({
    where: { slug: 'laab-gai' },
    data: { isPublic: false },
    select: { id: true, slug: true },
});
const draft = await recipe('Geschenk-Entwurf', 'geschenk-entwurf', { isDraft: true });
const onlyMe = await recipe('Geschenk-Nur-Ich', 'geschenk-nur-ich', { onlyMe: true });
const outside = await recipe('Geschenk-Außen', 'geschenk-aussen', {});
const second = await recipe('Geschenk-Zweites', 'geschenk-zweites', {});
const TOKEN = 'GiftTestToken0123456789';
const collection = await prisma.collection.create({
    data: {
        title: 'Geschenk-Test',
        slug: 'geschenk-test',
        shareToken: TOKEN,
        recipes: {
            create: [
                { recipeId: laab.id, position: 0 },
                { recipeId: draft.id, position: 1 },
                { recipeId: onlyMe.id, position: 2 },
                { recipeId: second.id, position: 3 },
            ],
        },
    },
    select: { id: true },
});
const single = await prisma.collection.create({
    data: {
        title: 'Geschenk-Einzeln',
        slug: 'geschenk-einzeln',
        shareToken: 'GiftTestSingle0123456789',
        recipes: { create: [{ recipeId: laab.id, position: 0 }] },
    },
    select: { id: true },
});

const guest = await browser.newContext({ locale: 'de-DE' });
const guestPage = await guest.newPage();
admin = await signedIn('admin');
const member = await signedIn('member');
const adminWrite = (method, path, data) =>
    admin.context.request.fetch(`${BASE}${path}`, { method, headers: { origin: BASE }, ...(data ? { data } : {}) });

await step('G1 the shared collection links its recipes into the link, without drafts or "only me"', async () => {
    await guestPage.goto(`${BASE}/de/c/${TOKEN}`);
    const link = guestPage.locator(`a[href="/de/c/${TOKEN}/r/laab-gai"]`);
    expect((await link.count()) === 1, 'no tile linking into the link');
    const html = await guestPage.content();
    expect(
        !html.includes('Geschenk-Entwurf') && !html.includes('Geschenk-Nur-Ich'),
        'a draft or an "only me" recipe is shown'
    );
    await link.click();
    await guestPage.waitForURL(new RegExp(`/de/c/${TOKEN}/r/laab-gai$`));
    expect(
        await guestPage.getByRole('heading', { name: 'Laab Gai', level: 1 }).isVisible(),
        'recipe without its title'
    );
    expect((await guestPage.locator('text=Fischsauce >> visible=true').count()) > 0, 'recipe without its ingredients');
});

await step('G1 the recipe page: no session cookie, never indexed', async () => {
    const res = await guest.request.get(`${BASE}/de/c/${TOKEN}/r/laab-gai`, { maxRedirects: 0 });
    expect(res.status() === 200, `status ${res.status()}`);
    expect(noSessionCookie(res), 'a session cookie was set');
    const html = await res.text();
    expect(/<meta name="robots" content="noindex, nofollow/.test(html), 'not marked noindex');
});

await step('G1 what the link does not open is the same 404', async () => {
    for (const slug of [draft.slug, onlyMe.slug, outside.slug, 'gibt-es-nicht']) {
        expect(await notFoundPage(guest, `/de/c/${TOKEN}/r/${slug}`, '1. Testen.'), `${slug} is readable`);
    }
    expect(
        await notFoundPage(guest, '/de/c/WrongTokenWrongToken00/r/laab-gai', 'Röste den Klebreis'),
        'wrong token reads the recipe'
    );
    expect(
        (await notFoundPage(guest, `/de/c/${TOKEN}/r/laab-gai`, 'nothing')) === false,
        'the counter-check: the recipe itself is found'
    );
});

await step("G1 the recipe's own address stays private", async () => {
    const res = await guest.request.get(`${BASE}/de/recipe/laab-gai`, { maxRedirects: 0 });
    const html = await res.text();
    expect(
        html.includes('NEXT_REDIRECT;replace;/de/login') && !html.includes('Röste den Klebreis'),
        'own address readable without an account'
    );
});

await step('G1 taken out of the collection: gone from the link too', async () => {
    await prisma.collectionRecipe.delete({
        where: { collectionId_recipeId: { collectionId: collection.id, recipeId: laab.id } },
    });
    const gone = await notFoundPage(guest, `/de/c/${TOKEN}/r/laab-gai`, 'Röste den Klebreis');
    await prisma.collectionRecipe.create({ data: { collectionId: collection.id, recipeId: laab.id, position: 0 } });
    expect(gone, 'still readable');
});

let code = '';
await step('G6 only an admin gets a code', async () => {
    const res = await member.context.request.fetch(`${BASE}/api/collections/${collection.id}/qr`, {
        method: 'POST',
        headers: { origin: BASE },
    });
    // The project's answer to "not an admin" is 401 (lib/auth requireAdmin).
    expect(res.status() === 401, `member: ${res.status()}`);
    const made = await adminWrite('POST', `/api/collections/${collection.id}/qr`);
    expect(made.ok(), `admin: ${made.status()}`);
    const { url } = await made.json();
    code = /\/q\/([A-Za-z0-9]{8})$/.exec(url)?.[1] ?? '';
    expect(code, `no code in ${url}`);
    const again = await (await adminWrite('POST', `/api/collections/${collection.id}/qr`)).json();
    expect(again.url === url, 'a second request made a second code');
    const noLink = await adminWrite('POST', `/api/collections/999999/qr`);
    expect(noLink.status() === 409, `without a link: ${noLink.status()}`);
});

await step("G5 /q/<code> opens the collection, in the browser's language, without a cookie", async () => {
    const de = await guest.request.get(`${BASE}/q/${code}`, {
        maxRedirects: 0,
        headers: { 'accept-language': 'de-DE,de;q=0.9' },
    });
    expect(
        de.status() === 307 && de.headers().location === `/de/c/${TOKEN}`,
        `de: ${de.status()} ${de.headers().location}`
    );
    expect(!de.headers()['set-cookie'], 'a cookie was set on the short address');
    const en = await guest.request.get(`${BASE}/q/${code}`, {
        maxRedirects: 0,
        headers: { 'accept-language': 'en-GB' },
    });
    expect(en.headers().location === `/en/c/${TOKEN}`, `en: ${en.headers().location}`);
    const evil = await guest.request.get(`${BASE}/q/${code}`, {
        maxRedirects: 0,
        headers: { host: 'evil.example.com' },
    });
    expect((evil.headers().location ?? '').startsWith('/'), `another host: ${evil.headers().location}`);
});

await step('G5 a collection with one recipe opens the recipe', async () => {
    const made = await (await adminWrite('POST', `/api/collections/${single.id}/qr`)).json();
    const res = await guest.request.get(made.url.replace(/^https?:\/\/[^/]+/, BASE), {
        maxRedirects: 0,
        headers: { 'accept-language': 'de' },
    });
    expect(res.headers().location === '/de/c/GiftTestSingle0123456789/r/laab-gai', `went to ${res.headers().location}`);
});

await step('G2/G6 the admin sees the hint, the QR dialog and the question before taking the link back', async () => {
    const { page } = admin;
    await page.goto(`${BASE}/de/collections/geschenk-test`);
    expect(await page.getByTestId('shared-by-link').isVisible(), 'no "shared by link" hint');
    await page.getByRole('button', { name: 'QR-Code', exact: true }).click();
    const preview = page.getByTestId('qr-preview');
    await preview.waitFor({ state: 'visible', timeout: 10_000 });
    expect((await preview.getAttribute('data-url'))?.endsWith(`/q/${code}`), 'the preview holds another code');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'SVG herunterladen' }).click();
    expect((await download).suggestedFilename() === 'qr-geschenk-test.svg', 'no SVG download');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Teilen' }).click();
    await page.getByRole('button', { name: /Haushalt/ }).click();
    expect(
        await page.getByText('Den Link wirklich zurückziehen?').isVisible(),
        'no question before making printed codes invalid'
    );
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    const still = await prisma.collection.findUnique({ where: { id: collection.id }, select: { shareToken: true } });
    expect(still?.shareToken === TOKEN, 'the link was taken back without the answer');
});

await step('G2 a member is not told about the link', async () => {
    await member.page.goto(`${BASE}/de/collections/geschenk-test`);
    expect((await member.page.getByTestId('shared-by-link').count()) === 0, 'member sees the hint');
    expect(
        (await member.page.getByRole('button', { name: 'QR-Code', exact: true }).count()) === 0,
        'member sees the QR button'
    );
});

await step('G5 link taken back: the code says so; a new link does not make it valid again', async () => {
    expect(
        (await adminWrite('DELETE', `/api/collections/${collection.id}/share`)).ok(),
        'could not take the link back'
    );
    const gone = await guest.request.get(`${BASE}/q/${code}`, {
        maxRedirects: 0,
        headers: { 'accept-language': 'de' },
    });
    expect(gone.headers().location === `/de/q/${code}`, `went to ${gone.headers().location}`);
    await guestPage.goto(`${BASE}/q/${code}`);
    const goneHeading = guestPage.getByRole('heading', { name: 'Dieser Code gilt nicht mehr' });
    expect(
        await goneHeading.waitFor({ timeout: 10_000 }).then(
            () => true,
            () => false
        ),
        `no "no longer valid" page at ${guestPage.url()}`
    );
    expect(
        !(await (await guest.request.get(`${BASE}/de/c/${TOKEN}`)).text()).includes('geschenk-test'),
        'old collection link still open'
    );
    expect(
        (await adminWrite('POST', `/api/collections/${collection.id}/share?locale=de`)).ok(),
        'could not make a new link'
    );
    const again = await guest.request.get(`${BASE}/q/${code}`, {
        maxRedirects: 0,
        headers: { 'accept-language': 'de' },
    });
    expect(again.headers().location === `/de/q/${code}`, `old code valid again: ${again.headers().location}`);
    await guestPage.goto(`${BASE}/q/zzzzzzzz`);
    expect(
        await goneHeading.waitFor({ timeout: 10_000 }).then(
            () => true,
            () => false
        ),
        'unknown code looks different'
    );
});

await step('G7 a package lays collections, recipes, links and codes in; twice changes nothing', async () => {
    const before = await prisma.recipe.findUnique({
        where: { id: laab.id },
        select: { updatedAt: true, instructions: true, title: true },
    });
    const { page } = admin;
    // After hydration, or the file arrives before the page listens for it.
    await page.goto(`${BASE}/de/admin/packages`, { waitUntil: 'networkidle' });
    await page.locator('input[type="file"]').setInputFiles('tests/fixtures/paket-fake.json');
    await page.getByRole('combobox').selectOption({ label: 'Laab Gai' });
    await page.getByRole('button', { name: '2 Sammlungen anlegen' }).click();
    await page.getByText('Fertig. Ein neues Rezept.').waitFor({ timeout: 15_000 });

    const isaan = await prisma.collection.findFirst({
        where: { title: 'Isaan-Glas' },
        select: {
            id: true,
            shareToken: true,
            recipes: {
                orderBy: { position: 'asc' },
                select: { recipe: { select: { title: true, isDraft: true, isPublic: true } } },
            },
        },
    });
    expect(isaan?.shareToken, 'no share link');
    expect(
        JSON.stringify(isaan.recipes.map((row) => row.recipe.title)) === JSON.stringify(['Nam Jim Jaew', 'Laab Gai']),
        `order: ${isaan.recipes.map((row) => row.recipe.title)}`
    );
    expect(
        !isaan.recipes[0].recipe.isDraft && !isaan.recipes[0].recipe.isPublic,
        'new recipe not finished and private'
    );
    expect((await prisma.qrLink.count({ where: { kind: 'collection', targetId: isaan.id } })) === 1, 'no QR code');
    const translation = await prisma.recipeTranslation.findFirst({
        where: { recipe: { title: 'Nam Jim Jaew' }, locale: 'en' },
    });
    expect(translation?.title === 'Nam Jim Jaew', 'no English version');
    const after = await prisma.recipe.findUnique({
        where: { id: laab.id },
        select: { updatedAt: true, instructions: true, title: true },
    });
    expect(JSON.stringify(after) === JSON.stringify(before), 'the picked recipe was changed');

    // After hydration, or the file arrives before the page listens for it.
    await page.goto(`${BASE}/de/admin/packages`, { waitUntil: 'networkidle' });
    await page.locator('input[type="file"]').setInputFiles('tests/fixtures/paket-fake.json');
    await page.getByRole('button', { name: '2 Sammlungen anlegen' }).click();
    await page.getByText('Fertig. Kein neues Rezept.').waitFor({ timeout: 15_000 });
    expect((await prisma.collection.count({ where: { title: 'Isaan-Glas' } })) === 1, 'collection made twice');
    expect((await prisma.recipe.count({ where: { title: 'Nam Jim Jaew' } })) === 1, 'recipe made twice');
});

await step('G7 a member cannot lay a package', async () => {
    const res = await member.context.request.fetch(`${BASE}/api/packages`, {
        method: 'POST',
        headers: { origin: BASE },
        data: { package: JSON.parse(readFileSync('tests/fixtures/paket-fake.json', 'utf8')), picks: {} },
    });
    expect(res.status() === 401, `member: ${res.status()}`);
});

await cleanup();
await browser.close();
await prisma.$disconnect();

for (const name of passed) console.log(`  ok   ${name}`);
if (problems.length > 0) {
    console.error(`e2e-gifts: ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
}
console.log(`e2e-gifts: ${passed.length} flows passed.`);
