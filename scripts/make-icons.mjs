/**
 * Loop 2 (DoD A5): the application icons from the momacher mark, like the homebase's tools/make-favicon.ts.
 *
 *   node scripts/make-icons.mjs
 *
 * Writes public/brand/cookbook-icon.svg (the source, the tile as in the header) and the four PNGs check:icons reads.
 * The PNGs are the tile without its own corners and border: iOS and Android round the square themselves. Values
 * from vendor/mos-design/momacher-marks.js – the drawing is never written down here.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { DOT, MARKS, STROKE, TILE, TILE_RX } from '../vendor/mos-design/momacher-marks.js';

const [x, y, s] = DOT;
/** The app's name from its one place (src/lib/brand.ts), read rather than written down twice. */
const NAME = /APP_NAME = '([^']+)'/.exec(readFileSync('src/lib/brand.ts', 'utf8'))[1];
const t = TILE.light;
const mark = `<path d="${MARKS.cookbook.d}" fill="none" stroke="${t.line}" stroke-width="${STROKE}" stroke-linecap="square"/><rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${TILE.dot}"/>`;

writeFileSync(
    'public/brand/cookbook-icon.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="0.25" y="0.25" width="23.5" height="23.5" rx="${TILE_RX}" fill="${t.bg}" stroke="${t.border}" stroke-width="0.5"/>${mark}</svg>\n`
);

const browser = await chromium.launch();
for (const [file, size] of [
    ['src/app/icon.png', 512],
    ['src/app/apple-icon.png', 180],
    ['public/brand/icon-192.png', 192],
    ['public/brand/icon-512.png', 512],
]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(
        `<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}"><rect width="24" height="24" fill="${t.bg}"/>${mark}</svg></body></html>`
    );
    writeFileSync(
        file,
        await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: false })
    );
    await page.close();
    console.log(`${file} (${size} px)`);
}
await browser.close();

/*
 * The mail's mark (lib/brandMark.ts): the tile and the name, as in the header, on white. Drawn at twice the size it
 * is shown at; the font is the app's own, inlined, so the picture does not depend on what is installed here.
 */
{
    const font = readFileSync('public/fonts/instrument-sans-latin-wght-normal.woff2').toString('base64');
    const [W, H] = [470, 96];
    const browser2 = await chromium.launch();
    const page = await browser2.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await page.setContent(
        `<html><head><style>@font-face{font-family:IS;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:400 700}` +
            `svg{flex:none}` +
            `body{margin:0;background:${t.bg};display:flex;align-items:center;gap:24px;height:${H}px;font:600 50px/1 IS;letter-spacing:-0.02em;color:${t.line}}</style></head>` +
            `<body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${H}" height="${H}"><rect x="0.25" y="0.25" width="23.5" height="23.5" rx="${TILE_RX}" fill="${t.bg}" stroke="${t.border}" stroke-width="0.5"/>${mark}</svg><span>${NAME}</span></body></html>`
    );
    await page.evaluate(() => document.fonts.ready);
    writeFileSync('public/brand/mail-logo.png', await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H } }));
    await browser2.close();
    console.log(
        `public/brand/mail-logo.png (${W}×${H}) – then quantise to 8 colours and paste as base64 into src/lib/brandMark.ts`
    );
}

/*
 * The picture a shared link travels with (public/og-default.png, 1200 × 630, layout.tsx): the tile and the name on the
 * paper of the system, left-aligned like the header – nothing centred, no gradient.
 */
{
    const font = readFileSync('public/fonts/instrument-sans-latin-wght-normal.woff2').toString('base64');
    const browser3 = await chromium.launch();
    const page = await browser3.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(
        `<html><head><style>@font-face{font-family:IS;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:400 700}` +
            `svg{flex:none}` +
            `body{margin:0;background:#fbfbf9;height:630px;display:flex;align-items:center;gap:48px;padding:0 120px;box-sizing:border-box;font:600 112px/1 IS;letter-spacing:-0.02em;color:${t.line}}</style></head>` +
            `<body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="200" height="200"><rect x="0.25" y="0.25" width="23.5" height="23.5" rx="${TILE_RX}" fill="${t.bg}" stroke="${t.border}" stroke-width="0.5"/>${mark}</svg><span>${NAME}</span></body></html>`
    );
    await page.evaluate(() => document.fonts.ready);
    writeFileSync('public/og-default.png', await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } }));
    await browser3.close();
    console.log('public/og-default.png (1200×630)');
}
