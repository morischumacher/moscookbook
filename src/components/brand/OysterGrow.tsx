/**
 * The loader, L2 "Wachsen" (homebase PLAN §5): the outline draws itself, then the growth rings grow out of the
 * anchor one after another, and the shell lets go again. The same drawing as <Oyster> – same outline, same anchor,
 * same rings for the size (lib/oysterMark) – so the waiting sign is the mark, not a second one.
 *
 * SMIL rather than CSS: the rings scale about the anchor inside the tilted group, which CSS transforms on SVG
 * children do differently across browsers; SMIL is the same everywhere and needs no script. SMIL does not hear
 * prefers-reduced-motion, so the still oyster is drawn next to it and Loading.module.css shows one or the other.
 */
import { SHELL, UMBO, detail } from '@/lib/oysterMark';

/** The homebase ease (`--mos-ease`, cubic-bezier(0.32, 0.72, 0, 1)) as a SMIL spline. */
const EASE = '0.32 0.72 0 1';
const LINEAR = '0 0 1 1';
const DURATION = '2.4s';

export default function OysterGrow({ size = 28 }: { size?: number }) {
    const { rings, strokeWidth } = detail(size);
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" data-loader-anim="">
            <g
                transform="rotate(-14 12 12)"
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeWidth={strokeWidth}
            >
                <path d={SHELL} pathLength={100} strokeDasharray="100">
                    <animate
                        attributeName="stroke-dashoffset"
                        values="100;0;0;-100"
                        keyTimes="0;0.35;0.8;1"
                        calcMode="spline"
                        keySplines={`${EASE};${LINEAR};${EASE}`}
                        dur={DURATION}
                        repeatCount="indefinite"
                    />
                </path>
                {rings.map((factor, i) => {
                    const t0 = 0.2 + i * 0.08;
                    const t1 = Math.min(t0 + 0.3, 0.78);
                    return (
                        <g key={factor} transform={`translate(${UMBO.x} ${UMBO.y})`}>
                            <g>
                                <animateTransform
                                    attributeName="transform"
                                    type="scale"
                                    values={`0;0;${factor};${factor};${factor * 0.001}`}
                                    keyTimes={`0;${t0.toFixed(2)};${t1.toFixed(2)};0.85;1`}
                                    calcMode="spline"
                                    keySplines={`${LINEAR};${EASE};${LINEAR};${EASE}`}
                                    dur={DURATION}
                                    repeatCount="indefinite"
                                />
                                <path d={SHELL} transform={`translate(${-UMBO.x} ${-UMBO.y})`} />
                            </g>
                        </g>
                    );
                })}
            </g>
        </svg>
    );
}
