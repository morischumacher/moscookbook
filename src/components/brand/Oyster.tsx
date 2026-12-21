/**
 * The oyster as a glyph – in a rating, on a tile, on the 404 page. Since Loop 2 it is the same drawing as the mark
 * in the header and the loader (Moritz, 2026-12-21: "die gleiche Auster wie im Logo"): the path comes from
 * vendor/mos-design/momacher-marks.js, unchanged, only without the tile and the orange square, so a row of five
 * does not read as five logos.
 *
 * - `outline`: the drawing as it is – a shell that is empty.
 * - `solid`: the bowl filled, its inner rings cut out of the fill in `cutColor` (whatever is behind it), the steam
 *   still a line. A filled shell next to an empty one is how a rating reads.
 */
import { MARKS, STROKE } from '../../../vendor/mos-design/momacher-marks.js';

export interface OysterProps {
    variant?: 'outline' | 'solid';
    size?: number;
    className?: string;
    cutColor?: string;
}

/** The mark, taken apart once: the bowl (first, closed sub-path), the rings inside it, the steam above it. */
const [bowlPart, restPart = ''] = MARKS.cookbook.d.split('Z');
export const BOWL = `${bowlPart}Z`;
const others = restPart.split(/(?=M)/).filter(Boolean);
/** Sub-paths that start inside the bowl (below its rim at y 11.5) are rings; the ones above are steam. */
const startY = (p: string) => Number(/^M\s*[\d.]+[ ,]([\d.]+)/.exec(p)?.[1] ?? 0);
export const RINGS = others.filter((p) => startY(p) >= 11.5).join('');
export const STEAM = others.filter((p) => startY(p) < 11.5).join('');

export default function Oyster({
    variant = 'outline',
    size = 24,
    className,
    cutColor = 'var(--color-bg)',
}: OysterProps) {
    const solid = variant === 'solid';
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            className={className}
            // Decorative: every place this is used labels itself in words.
            aria-hidden="true"
            focusable="false"
        >
            <g fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="square">
                <path d={BOWL} fill={solid ? 'currentColor' : 'none'} />
                <path d={RINGS} stroke={solid ? cutColor : 'currentColor'} />
                <path d={STEAM} />
            </g>
        </svg>
    );
}
