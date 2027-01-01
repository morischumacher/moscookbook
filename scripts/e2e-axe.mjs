/**
 * Mo's Standard M7 / checklist F1 + F25: accessibility and overflow, at the built server.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-axe.mjs
 *
 * axe-core (its default rule set) on the main pages – start, recipe, login, collection, menu, account,
 * shopping list – at 390×844 and 1280×800, light and dark: zero violations. Then the same pages once
 * more with a wider fallback font in place of the web font (as when the font does not load): nothing
 * may be wider than the screen. Fake accounts and data from scripts/mobile-seed.ts.
 */
import { chromium } from 'playwright';
import { createRequire } from 'node:module';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const PASSWORD = process.env.MOBILE_PASSWORD ?? 'mobile-check-123';
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

const PAGES = {
    visitor: ['/de/login', '/en/login'],
    member: [
        '/de',
        '/en',
        '/de?search=fischsauce',
        '/de/recipe/laab-gai',
        '/de/collections',
        '/de/collections/thai-abend',
        '/de/menus',
        '/de/menus/sommerabend',
        '/de/account',
        '/de/shopping',
    ],
};
const SIZES = [
    { name: '390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { name: '1280', viewport: { width: 1280, height: 800 } },
];
const SCHEMES = ['light', 'dark'];
// Wider than the web font: if the layout survives this, it survives a font that did not load.
const FALLBACK_FONT = `*, *::before, *::after { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`;

const problems = [];
const browser = await chromium.launch();

// One sign-in, from its own address: the login is rate-limited per address.
const signIn = await browser.newContext();
const res = await signIn.request.post(`${BASE}/api/auth/login`, {
    headers: { origin: BASE, 'x-forwarded-for': '198.51.100.201' },
    data: { email: 'member@mobile.test', password: PASSWORD },
});
if (!res.ok()) {
    console.error(`axe: the member could not sign in (${res.status()})`);
    process.exit(1);
}
const memberState = await signIn.storageState();
await signIn.close();

async function open(who, size, scheme) {
    const context = await browser.newContext({
        ...size,
        colorScheme: scheme,
        locale: 'de-DE',
        ...(who === 'member' ? { storageState: memberState } : {}),
    });
    return context.newPage();
}

let checked = 0;
for (const size of SIZES) {
    for (const scheme of SCHEMES) {
        for (const [who, paths] of Object.entries(PAGES)) {
            const page = await open(who, size, scheme);
            for (const path of paths) {
                const where = `${path} ${size.name} ${scheme}`;
                const response = await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
                if (!response?.ok()) {
                    problems.push(`${where}: answered ${response?.status()}`);
                    continue;
                }
                if (who === 'member' && new URL(page.url()).pathname.endsWith('/login')) {
                    problems.push(`${where}: sent to the login – the check would see the wrong page`);
                    continue;
                }
                await page.addScriptTag({ path: AXE });
                const violations = await page.evaluate(async () => (await window.axe.run(document)).violations);
                for (const v of violations)
                    problems.push(
                        `${where}: ${v.id} (${v.impact}) – ${v.help}; ${v.nodes
                            .slice(0, 3)
                            .map((n) => n.target.join(' '))
                            .join(' | ')}${v.nodes.length > 3 ? ` … +${v.nodes.length - 3}` : ''}`
                    );
                checked++;
            }
            await page.context().close();
        }
    }
}

// Overflow with the fallback font, at the phone size (light is enough: colour does not change widths).
let widths = 0;
for (const [who, paths] of Object.entries(PAGES)) {
    const page = await open(who, SIZES[0], 'light');
    for (const path of paths) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
        await page.addStyleTag({ content: FALLBACK_FONT });
        await page.waitForTimeout(150);
        const over = await page.evaluate(() => {
            const width = document.documentElement.clientWidth;
            const out = [];
            if (document.documentElement.scrollWidth > width + 1)
                out.push(`page is ${document.documentElement.scrollWidth}px wide`);
            // The text itself, not the boxes: a wider font pushes words past a box that keeps its width.
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            for (let node = walker.nextNode(); node && out.length < 3; node = walker.nextNode()) {
                if (!node.textContent.trim()) continue;
                range.selectNodeContents(node);
                const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
                if (!rects.length) continue;
                const right = Math.max(...rects.map((r) => r.right));
                const text = `"${node.textContent.trim().slice(0, 30)}"`;
                let clippedBy = null;
                let scroller = false; // or otherwise not this check's business
                for (let a = node.parentElement; a && a !== document.body; a = a.parentElement) {
                    const style = getComputedStyle(a);
                    if (style.position === 'fixed') scroller = true; // sheets and bars: mobile-check measures those
                    if (style.overflowX === 'auto' || style.overflowX === 'scroll') scroller = true;
                    const box = a.getBoundingClientRect();
                    const clips = style.overflowX === 'hidden' || style.overflowX === 'clip';
                    // Wanted cuts: an ellipsis, a line clamp, the 1px screen-reader-only box.
                    const meant =
                        style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none' || box.width <= 1;
                    if (clips && !meant && !clippedBy && right > box.right + 1) clippedBy = a;
                    if (meant && clips) {
                        scroller = true; // cut on purpose – nothing to see past it
                        break;
                    }
                }
                if (scroller) continue;
                if (right > width + 1) out.push(`text ends at ${Math.round(right)}px: ${text}`);
                else if (clippedBy)
                    out.push(
                        `text cut off by <${clippedBy.tagName.toLowerCase()} class="${clippedBy.className}">: ${text}`
                    );
            }
            return out;
        });
        for (const o of over) problems.push(`${path} 390 fallback font: ${o}`);
        widths++;
    }
    await page.context().close();
}

await browser.close();

if (problems.length) {
    console.error(`Accessibility (axe) and overflow — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(
    `Accessibility (axe) — ${checked} page views, 0 violations; overflow with a fallback font — ${widths} pages fit 390 px.`
);
