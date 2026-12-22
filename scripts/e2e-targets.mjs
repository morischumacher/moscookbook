/**
 * F27 / K2 (D2 B8): what a thumb has to hit is at least 44 px high (and, for an icon on its own, 44 px wide).
 *
 *   BASE=http://localhost:3100 node scripts/e2e-targets.mjs        (run by scripts/e2e.sh, fake accounts and data)
 *
 * On a phone (390 px), on the pages a person uses every day and the admin's, every visible button, link, select and
 * box is measured. A link inside running text is not a target of its own (WCAG 2.5.8 makes the same exception), and
 * neither is a field's text box, which is as tall as its text. A place that cannot be bigger says why with
 * `data-target-ok` on the element.
 *
 * E3 / K1 (D2 B17): and a page has at most one filled button – the one thing it is for. A selected chip or tab is
 * filled because it is chosen, not because it is the action, so it does not count.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const MIN = 44;
const PAGES = {
    member: [
        '/de',
        '/de/recipe/laab-gai',
        '/de/shopping',
        '/de/collections/thai-abend',
        '/de/menus/sommerabend',
        '/de/blog',
        '/de/account',
        '/de/tickets',
        // the "no longer valid" page of a QR code (LOOP-3)
        '/de/q/zzzzzzzz',
    ],
    admin: [
        '/de/admin',
        '/de/admin/create',
        '/de/admin/inbox',
        '/de/admin/ingredients',
        '/de/admin/users',
        '/de/admin/reports',
        '/de/admin/devices',
        '/de/admin/ai',
        '/de/admin/menus/new',
        '/de/admin/collections/new',
        '/de/admin/packages',
    ],
};

const browser = await chromium.launch();
const problems = [];
let measured = 0;

for (const [who, paths] of Object.entries(PAGES)) {
    const signIn = await browser.newContext();
    const res = await signIn.request.post(`${BASE}/api/auth/login`, {
        headers: { origin: BASE, 'x-forwarded-for': who === 'member' ? '198.51.100.231' : '198.51.100.232' },
        data: { email: `${who}@mobile.test`, password: PASSWORD },
    });
    if (!res.ok()) throw new Error(`${who} could not sign in (${res.status()})`);
    const storageState = await signIn.storageState();
    await signIn.close();
    const context = await browser.newContext({
        storageState,
        locale: 'de-DE',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    const page = await context.newPage();
    for (const path of paths) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
        const small = await page.evaluate((min) => {
            const inText = (el) => {
                const block = el.closest('p, li, dd, td, label, h1, h2, h3');
                if (!block || block === el) return false;
                // A link in a sentence: there is text of the block's own around it.
                const own = [...block.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
                return own.length > 0;
            };
            const out = [];
            const filled = [];
            let count = 0;
            const probe = (cls) => {
                const el = document.createElement('span');
                el.className = cls;
                document.body.append(el);
                const colour = getComputedStyle(el).backgroundColor;
                el.remove();
                return colour;
            };
            const fills = new Set([probe('bg-ink'), probe('bg-danger')]);
            for (const el of document.querySelectorAll(
                'a[href], button, select, [role=button], [role=tab], input[type=checkbox], input[type=radio]'
            )) {
                const box = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                if (box.width === 0 || box.height === 0 || style.visibility === 'hidden') continue;
                if (el.closest('[aria-hidden=true], .sr-only, [inert]')) continue;
                if (el.matches('input') && el.closest('label')) continue; // the label is the target
                if (el.closest('[data-target-ok]') || inText(el)) continue;
                count++;
                if (
                    fills.has(style.backgroundColor) &&
                    !el.matches(
                        '[aria-pressed=true], [aria-current], [aria-selected=true], [aria-checked=true], [role=tab]'
                    )
                )
                    filled.push((el.textContent ?? '').trim().slice(0, 30));
                // The label around a hidden box counts as the box.
                const target = el.matches('input') ? (el.closest('label') ?? el) : el;
                const r = target.getBoundingClientRect();
                const icon = (target.textContent ?? '').trim().length <= 2;
                if (r.height < min - 0.5 || (icon && r.width < min - 0.5))
                    out.push(
                        `${Math.round(r.width)}×${Math.round(r.height)} ${target.tagName.toLowerCase()} "${(target.getAttribute('aria-label') ?? target.textContent ?? '').trim().slice(0, 40)}"`
                    );
            }
            // F22 (D6 R1-7): every field to type into has a label you can see – a placeholder goes when typing
            // starts. Its own <label>, or aria-labelledby to text on screen. A search field carries its magnifier.
            const unlabelled = [];
            const seen = (el) => {
                if (!el) return false;
                const r = el.getBoundingClientRect();
                return (
                    r.width > 1 && r.height > 1 && !el.closest('.sr-only') && (el.textContent ?? '').trim().length > 0
                );
            };
            for (const field of document.querySelectorAll(
                'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=search]), textarea, select'
            )) {
                const box = field.getBoundingClientRect();
                if (box.width === 0 || box.height === 0 || field.closest('[aria-hidden=true], .sr-only, [inert]'))
                    continue;
                if (field.matches('select') && field.closest('label')) continue;
                const byLabel = [...(field.labels ?? [])].some((label) => seen(label));
                const byRef = (field.getAttribute('aria-labelledby') ?? '')
                    .split(/\s+/)
                    .some((id) => seen(document.getElementById(id)));
                // Rows of the same fields, named once above them like a table's head (data-legend → its id).
                const legend = field.closest('[data-legend]');
                const byLegend = legend ? seen(document.getElementById(legend.getAttribute('data-legend'))) : false;
                if (!byLabel && !byRef && !byLegend)
                    unlabelled.push(
                        `field without a visible label (${field.getAttribute('placeholder') ?? field.getAttribute('aria-label') ?? field.name ?? field.id})`
                    );
            }
            return { out, count, filled, unlabelled };
        }, MIN);
        measured += small.count;
        for (const s of small.out) problems.push(`${who} ${path}: ${s}`);
        for (const s of small.unlabelled) problems.push(`${who} ${path}: ${s}`);
        if (small.filled.length > 1)
            problems.push(
                `${who} ${path}: ${small.filled.length} filled buttons (${small.filled.join(' | ')}) – one is the action, the rest outlined`
            );
    }
    // F27 (D2 B9): the form's action is in reach without scrolling to its end, on a page some 4600 px long.
    if (who === 'admin') {
        await page.goto(`${BASE}/de/admin/create`, { waitUntil: 'networkidle' });
        await page.locator('#title').scrollIntoViewIfNeeded();
        const reach = await page.evaluate(() => {
            const submit = document.querySelector('main form button[type=submit]');
            if (!submit) return 'no submit button';
            const r = submit.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= window.innerHeight
                ? ''
                : `at ${Math.round(r.top)} px, screen ${window.innerHeight} px`;
        });
        if (reach)
            problems.push(
                `admin /de/admin/create: "Rezept anlegen" is not on screen at the start of the form (${reach})`
            );
    }
    await context.close();
}
await browser.close();

if (problems.length) {
    console.error(`e2e-targets — ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
}
console.log(
    `Targets (F27) — ${measured} on ${Object.values(PAGES).flat().length} pages, every one at least ${MIN} px, at most one filled button a page.`
);
