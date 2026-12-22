import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { suite, check, equal } from './harness';
import { BOWL, RINGS, STEAM } from '../src/components/brand/Oyster';

/**
 * One oyster (Moritz, 2026-12-21): the rating, the tile, the 404 page, the loader and the header draw the same
 * mark – the cookbook path in vendor/mos-design/momacher-marks.js. This holds that the glyph is that path taken
 * apart and nothing else, and that no component draws an oyster of its own.
 */
export default function oysterMarkTests() {
    const marks = readFileSync('vendor/mos-design/momacher-marks.js', 'utf8');
    const d = /cookbook:\s*\{[^}]*d:\s*'([^']+)'/.exec(marks)?.[1] ?? '';

    suite('the oyster glyph is the mark');
    check('the mark was found', d.length > 20);
    equal(
        'bowl + rings + steam put back together is the mark, sub-path for sub-path',
        [BOWL, ...`${RINGS}${STEAM}`.split(/(?=M)/)].sort(),
        [`${d.split('Z')[0]}Z`, ...(d.split('Z')[1] ?? '').split(/(?=M)/)].sort()
    );
    check('it has rings inside the bowl', RINGS.length > 0, RINGS);
    check('and steam above it', STEAM.length > 0, STEAM);
    const glyph = readFileSync('src/components/brand/Oyster.tsx', 'utf8');
    // Moritz, 2026-12-21: rating and loader show the oyster only – the steam belongs to the logo.
    check('the glyph does not draw the steam', !/d=\{STEAM\}/.test(glyph));
    // Moritz, 2026-12-22: a filled bowl read as a cut-off circle – the glyph is always the line drawing.
    check(
        'the glyph never fills the bowl',
        (glyph.match(/\bfill=/g) ?? []).length === 1 && /fill="none"/.test(glyph) && !/variant/.test(glyph)
    );

    suite('no second oyster drawn anywhere');
    const files: string[] = [];
    (function walk(dir: string) {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) walk(path);
            else if (/\.tsx?$/.test(name)) files.push(path);
        }
    })('src');
    // A literal path in an svg (`d="M…"`) beside the word oyster/Auster is a hand-drawn second one.
    const drawn = files.filter((f) => {
        const text = readFileSync(f, 'utf8');
        return /\bd=["{`'][^"}`']*M\s*[\d.]/.test(text) && /oyster|auster/i.test(text);
    });
    equal('files drawing an oyster by hand', drawn, []);
}
