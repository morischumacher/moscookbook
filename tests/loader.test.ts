import { readFileSync } from 'node:fs';
import { suite, check } from './harness';
import { LOADER_DELAY_MS, LOADER_MIN_MS, loaderShown } from '../src/lib/loaderTiming';
import { SHELL, UMBO, detail } from '../src/lib/oysterMark';

/**
 * Mo's Standard M16 / checklist E1, PLAN §5 (L2): one loader, after 300 ms, then at least 600 ms – the numbers are
 * the homebase's (vendor/mos-design/tokens.css), and the oyster is the homebase's cookbook mark.
 */
export default function loaderTests() {
    suite('loader timing: the numbers are the shared tokens');
    const tokens = readFileSync('vendor/mos-design/tokens.css', 'utf8');
    const token = (name: string) => Number(new RegExp(`--mos-${name}:\\s*(\\d+)ms`).exec(tokens)?.[1]);
    check(
        'delay = --mos-loader-delay',
        LOADER_DELAY_MS === token('loader-delay'),
        `${LOADER_DELAY_MS} vs ${token('loader-delay')}`
    );
    check(
        'minimum = --mos-loader-min',
        LOADER_MIN_MS === token('loader-min'),
        `${LOADER_MIN_MS} vs ${token('loader-min')}`
    );

    suite('loader timing: when it shows');
    // loaderShown(startedAt, endedAt | null, now)
    check('not before 300 ms', !loaderShown(0, null, 299));
    check('from 300 ms on', loaderShown(0, null, 300));
    check('a wait under 300 ms never shows it', !loaderShown(0, 250, 260) && !loaderShown(0, 250, 400));
    check('once shown, it stays 600 ms (ended at 350)', loaderShown(0, 350, 899));
    check('… and goes after them', !loaderShown(0, 350, 900));
    check('a long wait ends with the work', loaderShown(0, 2000, 1999) && !loaderShown(0, 2000, 2000));

    suite('the oyster is the homebase cookbook mark (vendor/mos-design/marks.js)');
    const marks = readFileSync('vendor/mos-design/marks.js', 'utf8');
    const cookbook = /cookbook:\s*\{[^}]*d:\s*'([^']+)'[^}]*anchor:\s*\[([\d.]+),\s*([\d.]+)\]/.exec(marks);
    check('same outline', cookbook?.[1] === SHELL, cookbook?.[1]);
    check('same anchor', Number(cookbook?.[2]) === UMBO.x && Number(cookbook?.[3]) === UMBO.y);
    check('same rings at 64 px', JSON.stringify(detail(64).rings) === '[0.84,0.68,0.52,0.36,0.21]');
}
