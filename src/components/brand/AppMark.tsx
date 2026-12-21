/**
 * The Cookbook's mark in the momacher system: "Auster mit Dampf" on a white tile with the orange square
 * (homebase skill momacher-design §2). Path, stroke and square come from vendor/mos-design/momacher-marks.js – the
 * unchanged homebase copy – so the mark here cannot drift from the one on momacher.com. White tile because the
 * Cookbook is not sensitive (apps.json `sensitive: false`).
 */
import { DOT, MARKS, STROKE } from '../../../vendor/mos-design/momacher-marks.js';

export const COOKBOOK_MARK = MARKS.cookbook;

export default function AppMark({ size = 's', className }: { size?: 's' | 'm' | 'l'; className?: string }) {
    const [x, y, side] = DOT;
    return (
        <svg
            className={`m-tile${size === 'm' ? '' : ` m-tile--${size}`}${className ? ` ${className}` : ''}`}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
        >
            <rect className="m-tile__bg" x="0.25" y="0.25" width="23.5" height="23.5" rx="5.4" strokeWidth="0.5" />
            <path className="m-tile__line" d={COOKBOOK_MARK.d} strokeWidth={STROKE} strokeLinecap="square" />
            <rect className="m-tile__dot" x={x} y={y} width={side} height={side} />
        </svg>
    );
}
