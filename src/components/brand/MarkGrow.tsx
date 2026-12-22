/**
 * The loader, L2 "Wachsen" (homebase PLAN §5): the oyster of the mark – bowl and rings, no steam (Moritz,
 * 2026-12-21) – draws itself in one stroke, holds, and lets go again. The same drawing as <Oyster> in the ratings,
 * taken from vendor/mos-design/momacher-marks.js, in the current colour.
 *
 * SMIL rather than CSS: it needs no script and behaves the same in every browser. SMIL does not hear
 * prefers-reduced-motion, so the still oyster is drawn next to it and Loading.module.css shows one or the other.
 */
import { STROKE } from '../../../vendor/mos-design/momacher-marks.js';
import Oyster, { BOWL, GLYPH_VIEWBOX, RINGS } from '@/components/brand/Oyster';

/** The homebase ease (`--m-ease`, cubic-bezier(0.32, 0.72, 0, 1)) as a SMIL spline. */
const EASE = '0.32 0.72 0 1';
const LINEAR = '0 0 1 1';
const DURATION = '2.4s';

export function MarkStill({ size = 28 }: { size?: number }) {
    return <Oyster size={size} />;
}

export default function MarkGrow({ size = 28 }: { size?: number }) {
    return (
        <svg
            viewBox={GLYPH_VIEWBOX}
            width={size}
            height={size}
            aria-hidden="true"
            focusable="false"
            data-loader-anim=""
        >
            <path
                d={`${BOWL}${RINGS}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={STROKE}
                strokeLinecap="square"
                pathLength={100}
                strokeDasharray="100"
            >
                <animate
                    attributeName="stroke-dashoffset"
                    values="100;0;0;-100"
                    keyTimes="0;0.45;0.8;1"
                    calcMode="spline"
                    keySplines={`${EASE};${LINEAR};${EASE}`}
                    dur={DURATION}
                    repeatCount="indefinite"
                />
            </path>
        </svg>
    );
}
