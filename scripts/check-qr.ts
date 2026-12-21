/**
 * check:qr – every QR variant the app offers is read back (LOOP-3 G4).
 *
 * Renders each combination of form × oyster × caption × size the dialog can
 * produce, draws it in Chromium at print resolution and decodes it with jsQR.
 * Then the hard test, a poor phone photo: the smallest size seen at 34–42
 * pixels per centimetre (about 2.8 pixels per module), contrast halved, sensor
 * noise of ±40 and the slight blur every camera pipeline adds, with eight fixed
 * seeds — at least 7 of 8 must read. The threshold is not lowered to make a
 * design pass.
 *
 * The first version scaled the clean render down and added noise per pixel,
 * without blur. That punished *larger* prints (more pixels, more speckle in the
 * white) and failed a 5 cm label more often than a 3 cm one — a fault of the
 * model, not of the code, recorded in loop/PROGRESS-3.md. Noise that a camera
 * smooths and a resolution fixed per centimetre are what a photo is.
 *
 * Also the colour rule: modules and corners need a contrast of at least 4.5 : 1
 * against white. Counter-check (QR_CHECK_COUNTER=1): the same run with the
 * bright brand orange as module colour must fail — proof the test can fail.
 *
 *   npx ts-node --transpile-only --project tests/tsconfig.json scripts/check-qr.ts
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { qrSvg, qrLabelSvg, LABEL_CODE_SHARE, QR_COLORS, CAPTION_MAX, logoModules, qrMatrix, MAX_LOGO_SHARE } from '../src/lib/qrSvg';
import { QR_SIZES_CM } from '../src/lib/qrOptions';

const COUNTER = process.env.QR_CHECK_COUNTER === '1';
const URL_IN_CODE = 'https://moscookbook.com/q/Ab3dE5gH';
/** Pixels per centimetre of the clean render: 254 dpi, a phone photo of a label at arm's length or better. */
const PX_PER_CM = 100;
const HARD_RUNS = 8;
const HARD_PASS = 7;
const MIN_CONTRAST = 4.5;

const problems: string[] = [];
let passed = 0;

function luminance(hex: string): number {
    const channel = (offset: number) => {
        const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

const moduleColor = COUNTER ? QR_COLORS.mark : QR_COLORS.ink;
const recolor = (svg: string) => (COUNTER ? svg.split(QR_COLORS.ink).join(QR_COLORS.mark) : svg);

for (const [name, color] of [
    ['modules', moduleColor],
    ['corners', COUNTER ? QR_COLORS.mark : QR_COLORS.corner],
] as const) {
    const ratio = contrast(color, QR_COLORS.paper);
    if (ratio < MIN_CONTRAST) problems.push(`${name} ${color} on white: contrast ${ratio.toFixed(2)} < ${MIN_CONTRAST}`);
    else passed++;
}

const size = qrMatrix(URL_IN_CODE).size;
if (logoModules(size) / size > MAX_LOGO_SHARE) problems.push(`oyster covers ${logoModules(size)}/${size} modules`);
else passed++;

interface Variant {
    name: string;
    svg: string;
    /** The code's side in centimetres — what the dialog calls the size. */
    cm: number;
    /** The drawing's width for that code size. */
    widthCm: number;
    /** Width / height of the drawing. */
    aspect: number;
}

const longCaption = 'Marokkanische Salzzitronen mit Thymian'.padEnd(CAPTION_MAX, '!').slice(0, CAPTION_MAX);
const variants: Variant[] = [];
for (const cm of QR_SIZES_CM) {
    for (const logo of [true, false]) {
        variants.push({ name: `plain ${cm} cm${logo ? '' : ' no oyster'}`, svg: recolor(qrSvg(URL_IN_CODE, { logo })), cm, widthCm: cm, aspect: 1 });
        for (const caption of [longCaption, '']) {
            for (const kind of ['Sammlung', '']) {
                const svg = recolor(qrLabelSvg(URL_IN_CODE, { logo, caption, kind }));
                const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!;
                variants.push({
                    name: `label ${cm} cm${logo ? '' : ' no oyster'}${caption ? ' caption' : ''}${kind ? ' kind' : ''}`,
                    svg,
                    cm,
                    widthCm: cm / LABEL_CODE_SHARE,
                    aspect: Number(box[1]) / Number(box[2]),
                });
            }
        }
    }
}

const requireHere = createRequire(__filename);
const jsqrSource = readFileSync(requireHere.resolve('jsqr/dist/jsQR.js'), 'utf8');

async function main() {
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: jsqrSource });

/**
 * Draws the SVG at the given width, optionally degrades it, and decodes it.
 * The degradation is deterministic for a seed: shrink to `scale`, halve the
 * contrast, add uniform noise of ±`noise`, then decode at the shrunk size.
 */
async function read(svg: string, widthPx: number, aspect: number, hard: { seed: number; noise: number } | null) {
    return page.evaluate(
        async ({ svg, widthPx, aspect, hard }) => {
            const image = new Image();
            image.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
            await image.decode();
            const width = Math.round(widthPx);
            const height = Math.round(width / aspect);
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d')!;
            context.imageSmoothingEnabled = true;
            context.drawImage(image, 0, 0, width, height);
            const data = context.getImageData(0, 0, width, height);
            if (hard) {
                let state = hard.seed * 2654435761 % 4294967296;
                const random = () => {
                    state = (state * 1664525 + 1013904223) % 4294967296;
                    return state / 4294967296;
                };
                for (let index = 0; index < data.data.length; index += 4) {
                    const jitter = (random() * 2 - 1) * hard.noise;
                    for (let channel = 0; channel < 3; channel++) {
                        const value = 128 + (data.data[index + channel] - 128) / 2 + jitter;
                        data.data[index + channel] = Math.max(0, Math.min(255, value));
                    }
                }
            }
            let pixels = data;
            if (hard) {
                // The camera's own smoothing, after the noise.
                context.putImageData(data, 0, 0);
                const blurred = document.createElement('canvas');
                blurred.width = width;
                blurred.height = height;
                const soft = blurred.getContext('2d')!;
                soft.filter = 'blur(0.7px)';
                soft.drawImage(canvas, 0, 0);
                pixels = soft.getImageData(0, 0, width, height);
            }
            // @ts-expect-error jsQR is the script added to the page
            const found = window.jsQR(pixels.data, width, height);
            return found ? (found.data as string) : null;
        },
        { svg, widthPx, aspect, hard }
    );
}

for (const variant of variants) {
    const got = await read(variant.svg, variant.widthCm * PX_PER_CM, variant.aspect, null);
    if (got === URL_IN_CODE) passed++;
    else problems.push(`${variant.name}: clean read gave ${JSON.stringify(got)}`);
}

const smallest = Math.min(...QR_SIZES_CM);
for (const variant of variants.filter((entry) => entry.cm === smallest)) {
    let reads = 0;
    for (let seed = 1; seed <= HARD_RUNS; seed++) {
        // 34–42 px per cm: a 3 cm code at about 2.8 px per module.
        const pxPerCm = 34 + ((seed * 37) % 9);
        const got = await read(variant.svg, variant.widthCm * pxPerCm, variant.aspect, { seed, noise: 40 });
        if (got === URL_IN_CODE) reads++;
    }
    if (reads >= HARD_PASS) passed++;
    else problems.push(`${variant.name}: hard test ${reads}/${HARD_RUNS} < ${HARD_PASS}/${HARD_RUNS}`);
    console.log(`  ${variant.name}: hard ${reads}/${HARD_RUNS}`);
}

await browser.close();

if (problems.length > 0) {
    console.error(`check:qr${COUNTER ? ' (counter-check)' : ''}: ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
}
console.log(`check:qr: ${passed} checks passed (${variants.length} variants read back, hard test ≥ ${HARD_PASS}/${HARD_RUNS}).`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
