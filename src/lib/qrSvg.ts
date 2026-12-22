import { create } from 'qrcode/lib/core/qrcode';
import { APP_NAME } from './brand';
import { DOT, MARKS, STROKE } from '../../vendor/mos-design/momacher-marks.js';

/**
 * A QR code in the cookbook's own look, as SVG text — pure, no DOM, no
 * database, the same output for the same input.
 *
 * Decided with Moritz (2026-12-11, loop/LOOP-3.md "Eingabe") after rendering
 * the variants and reading them back under bad conditions:
 *
 * - square modules in ink on **white** — white read better than cream;
 * - the three corner marks: outer ring in the dark orange of text
 *   (`--m-orange-text`), centre in ink. The bright brand orange in the corners
 *   failed every hard read, so it never appears in a module or a corner —
 *   only the small square of the mark;
 * - the oyster in the middle, at most 22 % of the width, which error
 *   correction level H (30 %) carries;
 * - a quiet zone of four modules, and always a light ground: never inverted,
 *   not even in dark mode, because some phone cameras do not read a light code
 *   on dark.
 *
 * The colours are fixed print colours, not theme variables: the file leaves
 * the app and goes to a printer, where there is no stylesheet. They are the
 * values of `--m-ink`, `--m-orange-text` and `--m-orange` in momacher.css
 * (Homebase `vendor/momacher.css`). `scripts/check-qr.mjs` reads every
 * variant back.
 */

export const QR_COLORS = {
    paper: '#FFFFFF',
    ink: '#141414',
    corner: '#C73500',
    mark: '#FF4A0E',
    rule: '#141414',
    muted: '#5C5C58',
} as const;

/** Modules of quiet zone around the code (the standard's minimum). */
export const QUIET_ZONE = 4;

/** The largest share of the code's width the oyster may cover. */
export const MAX_LOGO_SHARE = 0.22;

export interface QrMatrix {
    /** Modules per side, without quiet zone. */
    size: number;
    dark(row: number, col: number): boolean;
}

export function qrMatrix(text: string): QrMatrix {
    const symbol = create(text, { errorCorrectionLevel: 'H' });
    const { size } = symbol.modules;
    return { size, dark: (row, col) => Boolean(symbol.modules.get(row, col)) };
}

/** Whether a module belongs to one of the three corner marks (7 × 7 each). */
function inFinder(size: number, row: number, col: number): boolean {
    const near = (value: number) => value < 7;
    const far = (value: number) => value >= size - 7;
    return (near(row) && near(col)) || (near(row) && far(col)) || (far(row) && near(col));
}

/** The square in the middle kept free for the oyster, in modules; odd like the code, so it centres. */
export function logoModules(size: number): number {
    let side = Math.floor(size * MAX_LOGO_SHARE);
    if (side % 2 !== size % 2) side -= 1;
    return Math.max(side, 0);
}

/**
 * The cookbook's mark, "oyster with steam", in its 24 grid – read from the
 * unchanged homebase copy (vendor/mos-design/momacher-marks.js), never
 * written down here (tests/oysterMark.test.ts), without the tile's border:
 * the code's own white is the tile.
 */
function oyster(x: number, y: number, side: number): string {
    const scale = side / 24;
    return (
        `<g transform="translate(${num(x)} ${num(y)}) scale(${num(scale)})">` +
        `<rect width="24" height="24" fill="${QR_COLORS.paper}"/>` +
        `<path d="${MARKS.cookbook.d}" fill="none" stroke="${QR_COLORS.ink}" stroke-width="${STROKE}" stroke-linecap="square" stroke-linejoin="miter"/>` +
        `<rect x="${DOT[0]}" y="${DOT[1]}" width="${DOT[2]}" height="${DOT[2]}" fill="${QR_COLORS.mark}"/>` +
        `</g>`
    );
}

/** Short decimals: the same number always prints the same way. */
function num(value: number): string {
    return Number(value.toFixed(3)).toString();
}

function escapeXml(text: string): string {
    return text.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export interface CodeOptions {
    /** The oyster in the middle. Default on. */
    logo?: boolean;
}

/**
 * The code's drawing — modules, corners, oyster — in module units, quiet zone
 * included, placed at (x, y) with the given side. Shared by the plain code and
 * the label.
 */
function codeGroup(text: string, x: number, y: number, side: number, options: CodeOptions): string {
    const { size, dark } = qrMatrix(text);
    const total = size + QUIET_ZONE * 2;
    const unit = side / total;
    const logo = options.logo === false ? 0 : logoModules(size);
    const logoStart = (size - logo) / 2;
    const inLogo = (row: number, col: number) =>
        logo > 0 && row >= logoStart && row < logoStart + logo && col >= logoStart && col < logoStart + logo;

    let modules = '';
    for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
            if (inFinder(size, row, col) || inLogo(row, col) || !dark(row, col)) continue;
            modules += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
        }
    }

    const finder = (row: number, col: number) => {
        const ox = col + QUIET_ZONE;
        const oy = row + QUIET_ZONE;
        return (
            `<rect x="${ox}" y="${oy}" width="7" height="7" rx="1.2" fill="${QR_COLORS.corner}"/>` +
            `<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" rx="0.6" fill="${QR_COLORS.paper}"/>` +
            `<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" rx="0.4" fill="${QR_COLORS.ink}"/>`
        );
    };

    return (
        `<g transform="translate(${num(x)} ${num(y)}) scale(${num(unit)})">` +
        `<rect width="${total}" height="${total}" fill="${QR_COLORS.paper}"/>` +
        `<path d="${modules}" fill="${QR_COLORS.ink}" shape-rendering="crispEdges"/>` +
        finder(0, 0) +
        finder(0, size - 7) +
        finder(size - 7, 0) +
        (logo > 0 ? oyster(logoStart + QUIET_ZONE + 0.5, logoStart + QUIET_ZONE + 0.5, logo - 1) : '') +
        `</g>`
    );
}

export interface QrSvgOptions extends CodeOptions {
    /** Printed width in millimetres, written as the SVG's size. Default: none (scales to its box). */
    widthMm?: number;
    /** What a screen reader says. */
    title?: string;
}

/** The plain code, to stick on something: white square, quiet zone, oyster. */
export function qrSvg(text: string, options: QrSvgOptions = {}): string {
    const side = 100;
    const size = options.widthMm ? ` width="${num(options.widthMm)}mm" height="${num(options.widthMm)}mm"` : '';
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"${size} role="img"` +
        `${options.title ? ` aria-label="${escapeXml(options.title)}"` : ''}>` +
        codeGroup(text, 0, 0, side, options) +
        `</svg>`
    );
}

/** The code's side as a share of the label's width (the rest is frame and margin). */
export const LABEL_CODE_SHARE = 0.84;

export interface LabelOptions extends QrSvgOptions {
    /** The line under the code: the collection's name, or a text of one's own. Empty: none. */
    caption?: string;
    /** Above the caption, small: "Sammlung" / "Collection". Empty: none. */
    kind?: string;
}

/** The most characters the caption may have (the dialog says so). */
export const CAPTION_MAX = 40;

/** Width and height of the label in its own units (width 100). */
export function labelHeight(options: LabelOptions): number {
    const lines = (options.caption ? 1 : 0) + (options.kind ? 1 : 0);
    return 104 + lines * 9 + (lines > 0 ? 3 : 0);
}

/**
 * The label: a white card with a thin ink frame, the app's name with the
 * orange square on top, the code, and the name under it.
 *
 * The momacher rules (Homebase `design/marke/README.md`): orange is small —
 * the square, never an area; text in ink; the eyebrow in mono capitals.
 * Text is set in the system's own faces, named after the brand's first, so a
 * print shop without the brand fonts still gets a clean sans and mono.
 */
export function qrLabelSvg(text: string, options: LabelOptions = {}): string {
    const width = 100;
    const height = labelHeight(options);
    // `widthMm` is the code's side, as for the plain code: "3 cm" means a code
    // of 3 cm either way, and the label grows around it.
    const labelMm = options.widthMm ? options.widthMm / LABEL_CODE_SHARE : 0;
    const sized = labelMm ? ` width="${num(labelMm)}mm" height="${num((labelMm * height) / width)}mm"` : '';
    const caption = (options.caption ?? '').slice(0, CAPTION_MAX);
    const sans = `'Instrument Sans', 'Helvetica Neue', Arial, sans-serif`;
    const mono = `'IBM Plex Mono', Menlo, Consolas, monospace`;
    // Long names get smaller rather than wider than the card.
    const captionSize = Math.min(7.5, 84 / Math.max(caption.length * 0.56, 1));

    // The app's name (PLAN E13) in mono capitals after the orange square,
    // centred together; a mono character is about 0.6 em plus the spacing.
    const eyebrow = APP_NAME.toUpperCase();
    const eyebrowX = 50 - (5 + eyebrow.length * (4.4 * 0.6 + 0.7)) / 2;

    let y = 110;
    let lines = '';
    if (options.kind) {
        lines += `<text x="50" y="${num(y)}" text-anchor="middle" font-family="${mono}" font-size="4.2" letter-spacing="0.6" fill="${QR_COLORS.muted}">${escapeXml(options.kind.toUpperCase())}</text>`;
        y += 9;
    }
    if (caption) {
        lines += `<text x="50" y="${num(y)}" text-anchor="middle" font-family="${sans}" font-weight="600" font-size="${num(captionSize)}" fill="${QR_COLORS.ink}">${escapeXml(caption)}</text>`;
    }

    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${num(height)}"${sized} role="img"` +
        `${options.title ? ` aria-label="${escapeXml(options.title)}"` : ''}>` +
        `<rect x="0.4" y="0.4" width="${width - 0.8}" height="${num(height - 0.8)}" rx="5" fill="${QR_COLORS.paper}" stroke="${QR_COLORS.rule}" stroke-width="0.8"/>` +
        `<rect x="${num(eyebrowX)}" y="6.2" width="3.2" height="3.2" fill="${QR_COLORS.mark}"/>` +
        `<text x="${num(eyebrowX + 5)}" y="9.3" font-family="${mono}" font-size="4.4" letter-spacing="0.7" fill="${QR_COLORS.ink}">${escapeXml(eyebrow)}</text>` +
        codeGroup(text, (width - width * LABEL_CODE_SHARE) / 2, 13, width * LABEL_CODE_SHARE, options) +
        lines +
        `</svg>`
    );
}
