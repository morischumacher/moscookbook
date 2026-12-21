import { readFileSync } from 'node:fs';
import { suite, check } from './harness';
import { LOADER_DELAY_MS, LOADER_MIN_MS, loaderShown } from '../src/lib/loaderTiming';

/**
 * Mo's Standard M16 / checklist E1, PLAN §5 (L2): one loader, after 300 ms, then at least 600 ms (standard/frontend.md
 * E1 – momacher.css carries no timing token, proposal for the homebase in loop/PROGRESS-2.md), and the mark it draws
 * is the homebase's cookbook mark (vendor/mos-design/momacher-marks.js).
 */
export default function loaderTests() {
    suite('loader timing: the numbers of M16 E1');
    check('delay = 300 ms', LOADER_DELAY_MS === 300, String(LOADER_DELAY_MS));
    check('minimum = 600 ms', LOADER_MIN_MS === 600, String(LOADER_MIN_MS));

    suite('loader timing: when it shows');
    // loaderShown(startedAt, endedAt | null, now)
    check('not before 300 ms', !loaderShown(0, null, 299));
    check('from 300 ms on', loaderShown(0, null, 300));
    check('a wait under 300 ms never shows it', !loaderShown(0, 250, 260) && !loaderShown(0, 250, 400));
    check('once shown, it stays 600 ms (ended at 350)', loaderShown(0, 350, 899));
    check('… and goes after them', !loaderShown(0, 350, 900));
    check('a long wait ends with the work', loaderShown(0, 2000, 1999) && !loaderShown(0, 2000, 2000));

    suite('the loader draws the homebase cookbook mark (vendor/mos-design/momacher-marks.js)');
    const marks = readFileSync('vendor/mos-design/momacher-marks.js', 'utf8');
    const cookbook = /cookbook:\s*\{[^}]*d:\s*'([^']+)'/.exec(marks)?.[1];
    const grow = readFileSync('src/components/brand/MarkGrow.tsx', 'utf8');
    const mark = readFileSync('src/components/brand/AppMark.tsx', 'utf8');
    check('the vendor copy has a cookbook mark', !!cookbook);
    check('tile: the path is read from the vendor copy', /MARKS\.cookbook\b/.test(mark));
    // Moritz, 2026-12-21: the loader draws the oyster of the mark without the steam – the rating's glyph.
    check('loader: draws the oyster glyph (bowl + rings)', /BOWL/.test(grow) && /RINGS/.test(grow));
    check('loader: no steam', !/STEAM/.test(grow));
    check('loader: no second drawing written down', !/\bd="M/.test(grow));
}
