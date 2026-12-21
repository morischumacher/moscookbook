/**
 * The loader, L2 "Wachsen" (homebase PLAN §5), drawn with the momacher mark: the oyster with its steam draws itself
 * in one stroke, holds, and lets go again; the orange square stays – it is the point of the family. Same path and
 * stroke as <AppMark> (vendor/mos-design/momacher-marks.js), without the tile, so it sits in a button or a line of
 * text in the current colour.
 *
 * SMIL rather than CSS for the same reason as before: it needs no script and behaves the same in every browser. SMIL
 * does not hear prefers-reduced-motion, so the still mark is drawn next to it and Loading.module.css shows one or the
 * other.
 */
import { DOT, MARKS, STROKE } from '../../../vendor/mos-design/momacher-marks.js';

/** The homebase ease (`--m-ease`, cubic-bezier(0.32, 0.72, 0, 1)) as a SMIL spline. */
const EASE = '0.32 0.72 0 1';
const LINEAR = '0 0 1 1';
const DURATION = '2.4s';

export function MarkStill({ size = 28 }: { size?: number }) {
    const [x, y, side] = DOT;
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
            <path d={MARKS.cookbook.d} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="square" />
            <rect className="m-tile__dot" x={x} y={y} width={side} height={side} />
        </svg>
    );
}

export default function MarkGrow({ size = 28 }: { size?: number }) {
    const [x, y, side] = DOT;
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" data-loader-anim="">
            <path
                d={MARKS.cookbook.d}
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
            <rect className="m-tile__dot" x={x} y={y} width={side} height={side} />
        </svg>
    );
}
