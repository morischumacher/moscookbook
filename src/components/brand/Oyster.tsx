/**
 * The oyster as a glyph – in a rating, on a tile, on the 404 page, in the loader. It is the oyster of the mark in the
 * header (Moritz, 2026-12-21: "die gleiche Auster wie im Logo … ohne Dampf"): bowl and rings from the path in
 * vendor/mos-design/momacher-marks.js, unchanged – without the steam, the tile and the orange square, which belong
 * to the logo only.
 *
 * Always the line drawing, as in the logo – also for a full rating (Moritz, 2026-12-22: a filled bowl without its
 * steam read as a cut-off circle). Full and empty differ by colour: ink and the control grey (Rating.module.css).
 */
import { MARKS, STROKE } from '../../../vendor/mos-design/momacher-marks.js';

export interface OysterProps {
    size?: number;
    className?: string;
}

/** The mark, taken apart once: the bowl (first, closed sub-path), the rings inside it, the steam above it. */
const [bowlPart, restPart = ''] = MARKS.cookbook.d.split('Z');
export const BOWL = `${bowlPart}Z`;
const others = restPart.split(/(?=M)/).filter(Boolean);
/** Sub-paths that start inside the bowl (below its rim at y 11.5) are rings; the ones above are steam. */
const startY = (p: string) => Number(/^M\s*[\d.]+[ ,]([\d.]+)/.exec(p)?.[1] ?? 0);
export const RINGS = others.filter((p) => startY(p) >= 11.5).join('');
export const STEAM = others.filter((p) => startY(p) < 11.5).join('');

/**
 * Without the steam the oyster fills only the lower half of the mark's 24 × 24 grid, so at 24 px it was drawn about
 * ten pixels high (UI-Prüfer Runde 1). The glyph's box is the oyster's own: x 3.5–20.5, centred on the bowl
 * (y 11.5–19 plus the stroke), square so a row of them keeps its rhythm.
 */
export const GLYPH_VIEWBOX = '3.5 6.75 17 17';

export default function Oyster({ size = 24, className }: OysterProps) {
    return (
        <svg
            viewBox={GLYPH_VIEWBOX}
            width={size}
            height={size}
            className={className}
            // Decorative: every place this is used labels itself in words.
            aria-hidden="true"
            focusable="false"
        >
            <g fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="square">
                <path d={BOWL} />
                <path d={RINGS} />
            </g>
        </svg>
    );
}
