/**
 * Mo's Standard M8 / PLAN §5: the shared design (`vendor/mos-design/`) is an unchanged copy from the homebase.
 *
 *   node scripts/check-mos-design.mjs
 *
 * - every file matches its SHA-256 in `mos-design.lock` (copied from the homebase with the files), and the lock
 *   names no file that is missing and misses none that is there;
 * - no file has a script entry or an outside load target (the checksum proves sameness, not innocence – PLAN R8);
 *   the patterns are the homebase's own (`tools/check-vendor.ts`).
 *
 * An update is a new copy of all files and the lock, in a loop of this app – never an edit here.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Where the copy came from: mos-homebase, the last commit that changed vendor/. */
export const SOURCE = 'mos-homebase@d0eed84';
const DIR = process.argv.find((a) => a.startsWith('--dir='))?.slice(6) ?? 'vendor/mos-design';
const LOCK = join(DIR, 'mos-design.lock');

const UNSAFE = [
    [/<script/i, '<script'],
    [/\son[a-z]+\s*=/i, 'on*= event attribute'],
    [/javascript:/i, 'javascript:'],
    [/@import/i, '@import'],
    [/url\(\s*['"]?(?:https?:)?\/\//i, 'outside url()'],
    [/(?:href|src)\s*=\s*['"]?(?:https?:)?\/\//i, 'outside href/src'],
    [/\bimport\s*\(/, 'dynamic import()'],
    [/\b(?:fetch|XMLHttpRequest|WebSocket|eval|Function)\s*\(/, 'network/eval'],
];

const problems = [];
if (!existsSync(LOCK)) problems.push(`${LOCK} is missing`);
else {
    const locked = new Map(
        readFileSync(LOCK, 'utf8')
            .trim()
            .split('\n')
            .map((line) => line.split(/\s+/))
            .map(([hash, name]) => [name, hash])
    );
    const files = readdirSync(DIR).filter((f) => f !== 'mos-design.lock');
    for (const f of files) {
        const buf = readFileSync(join(DIR, f));
        const hash = createHash('sha256').update(buf).digest('hex');
        if (!locked.has(f)) problems.push(`${f} is not in the lock`);
        else if (locked.get(f) !== hash) problems.push(`${f} differs from the homebase copy (SHA-256)`);
        for (const [re, name] of UNSAFE) if (re.test(buf.toString('utf8'))) problems.push(`${f} contains ${name}`);
    }
    for (const name of locked.keys()) if (!files.includes(name)) problems.push(`${name} is in the lock but missing`);
}

if (problems.length) {
    console.error(`check:mos-design — ${problems.join('; ')}`);
    process.exit(1);
}
console.log(`check:mos-design — vendor/mos-design matches ${SOURCE}, nothing unsafe in it.`);
