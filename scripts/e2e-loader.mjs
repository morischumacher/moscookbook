/**
 * D5 (PLAN §5 L2, checklist E1): the one loader keeps its timing in the built app.
 *
 *   BASE=http://localhost:3100 node scripts/e2e-loader.mjs     (run by scripts/e2e.sh)
 *
 * On the sign-in button, with the answer held back by the test:
 *   – an answer in 150 ms never shows the loader (no flash),
 *   – an answer in 400 ms shows it from ~300 ms and keeps it at least 600 ms,
 *   – the button keeps its width while it works,
 *   – with reduced motion the still oyster stands in for the moving one.
 * The wrong password makes the server answer 401, so the page stays where it is.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const problems = [];
const browser = await chromium.launch();

async function run(delayMs, { reducedMotion = false } = {}) {
    const context = await browser.newContext({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    await page.route('**/api/auth/login', async (route) => {
        await new Promise((r) => setTimeout(r, delayMs));
        await route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"invalid"}' });
    });
    await page.goto(`${BASE}/de/login`);
    await page.fill('#email', 'member@mobile.test');
    await page.fill('#password', 'wrong-password-e2e');
    const button = page.locator('button[type="submit"]').first();
    await button.waitFor();

    // Every frame from the click on: is the busy state showing, how wide is the button, which mark is drawn.
    await page.evaluate(() => {
        const button = document.querySelector('button[type="submit"]');
        const log = (window.__loaderLog = { start: null, frames: [] });
        button.addEventListener('click', () => (log.start = performance.now()), { capture: true });
        const frame = () => {
            if (log.start !== null) {
                const busy = button.querySelector('[data-busy]');
                const visible = (el) =>
                    !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
                log.frames.push({
                    t: performance.now() - log.start,
                    busy: !!busy,
                    // The layout width: a press scales the button (transform), which is not a change of width.
                    width: button.offsetWidth,
                    anim: visible(button.querySelector('[data-loader-anim]')?.parentElement),
                    still: visible(button.querySelector('[data-loader-still]')),
                });
            }
            if (log.start === null || performance.now() - log.start < 1600) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    });
    await button.click();
    await page.waitForTimeout(1700);
    const log = await page.evaluate(() => window.__loaderLog);
    await context.close();
    return log.frames;
}

const label = (d, rm) => `answer in ${d} ms${rm ? ', reduced motion' : ''}`;

// Fast: never shown.
{
    const frames = await run(150);
    if (frames.length < 20) problems.push(`${label(150)}: too few frames recorded (${frames.length})`);
    if (frames.some((f) => f.busy))
        problems.push(`${label(150)}: the loader flashed at ${frames.find((f) => f.busy).t.toFixed(0)} ms`);
}

// Slow: from ~300 ms, at least 600 ms, same width.
for (const reducedMotion of [false, true]) {
    const frames = await run(400, { reducedMotion });
    const shown = frames.filter((f) => f.busy);
    const name = label(400, reducedMotion);
    if (shown.length === 0) {
        problems.push(`${name}: the loader never showed`);
        continue;
    }
    const first = shown[0].t;
    const last = shown.at(-1).t;
    if (first < 280 || first > 400) problems.push(`${name}: showed at ${first.toFixed(0)} ms, not ~300 ms`);
    if (last - first < 570) problems.push(`${name}: stayed ${(last - first).toFixed(0)} ms, under 600 ms`);
    if (frames.at(-1).busy) problems.push(`${name}: still shown after the minimum time`);
    const widths = new Set(frames.map((f) => Math.round(f.width)));
    if (widths.size > 1) problems.push(`${name}: the button changed width (${[...widths].join(', ')} px)`);
    const wrongMark = shown.find((f) => (reducedMotion ? !f.still || f.anim : !f.anim || f.still));
    if (wrongMark)
        problems.push(`${name}: drew the ${wrongMark.anim ? 'moving' : wrongMark.still ? 'still' : 'no'} oyster`);
}

await browser.close();

if (problems.length) {
    console.error(`e2e-loader — ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
}
console.log('e2e-loader: no flash under 300 ms, shown ≥ 600 ms after it, same width, still under reduced motion.');
