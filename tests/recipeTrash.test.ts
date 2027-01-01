/** The trash: out of every list, whole until it is emptied, and its address free */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { suite, check, equal } from './harness';
import { originalSlug, trashedSlug } from '../src/lib/recipeTrash';
import { slugify } from '../src/lib/recipe';

const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
        const path = join(dir, entry);
        return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(path) ? [path] : [];
    });

/** The argument of a call, from its opening bracket to the closing one. */
function argument(text: string, from: number): string {
    let depth = 0;
    for (let at = from; at < text.length; at += 1) {
        if (text[at] === '(') depth += 1;
        if (text[at] === ')' && --depth === 0) return text.slice(from, at + 1);
    }
    return text.slice(from);
}

/** Reads of a recipe that need not ask about the trash, each with the reason. */
const ALLOWED: [file: string, reason: string][] = [
    ['src/lib/recipeTrashDb.ts', 'is the trash'],
    ['src/app/[locale]/admin/trash/page.tsx', 'is the trash'],
    ['src/lib/recipeRepo.ts', 'free addresses and live links: a recipe in the trash still has its row'],
    ['src/app/api/import/archive/route.ts', 'finds by address, and one in the trash has given its own back'],
    ['src/lib/recipeVisibilityDb.ts', 'asks about one recipe that was already found'],
    ['src/lib/ingredientCatalog.ts', 'keeps the rows pointed at their cards, for when it comes back'],
    ['src/lib/recipeRowsDb.ts', 'the same'],
    ['src/lib/ingredientDecideDb.ts', 'the same'],
    ['src/lib/menuDb.ts', 'the title of a dish already on a menu'],
    ['src/lib/shoppingDb.ts:titlesOf', 'the title a line was added under, in the other language'],
    ['src/app/[locale]/c/[token]/r/[slug]/page.tsx', 'its condition is built in lib/collectionShareRead, without drafts'],
    ['src/app/api/recipes/[id]/share/route.ts', 'refuses a draft first; this reads the token just written'],
    ['src/lib/postLinks.ts', 'asks for isDraft and refuses those'],
];

export default function recipeTrashTests() {
    suite('trash: the address is given back');
    equal('out of the way', trashedSlug('laksa', 12), 'laksa~12');
    equal('once', trashedSlug('laksa~12', 12), 'laksa~12');
    equal('and back', originalSlug('laksa~12'), 'laksa');
    equal('one that was never away', originalSlug('laksa'), 'laksa');
    check('nobody can choose such an address', !slugify('laksa~12').includes('~'), slugify('laksa~12'));

    suite('trash: every query leaves it out');
    const missing: string[] = [];
    let seen = 0;
    for (const path of files('src')) {
        const text = readFileSync(path, 'utf8');
        for (const match of text.matchAll(/prisma\.recipe\.(findMany|findFirst|findUnique|count|groupBy|aggregate)\(/g)) {
            seen += 1;
            const call = argument(text, match.index! + match[0].length - 1);
            // A condition built above the call is read where it is built.
            if (/\{ where[ ,}]|\n\s*where,/.test(call) && /isDraft: false/.test(text)) continue;
            if (/deletedAt: |isDraft: (false|true)/.test(call)) continue;
            if (ALLOWED.some(([file]) => file.split(':')[0] === path)) continue;
            missing.push(`${path}: ${call.replace(/\s+/g, ' ').slice(0, 90)}`);
        }
    }
    check('there are queries to look at', seen > 30, seen);
    equal('none forgets it', missing, []);

    suite('trash: gone for good only from there');
    const db = readFileSync('src/lib/recipeTrashDb.ts', 'utf8');
    const deletes = files('src').filter((path) => /\brecipe\.delete(Many)?\(/.test(readFileSync(path, 'utf8')));
    equal('one place deletes recipes', deletes, ['src/lib/recipeTrashDb.ts']);
    check('and only what is in the trash', /recipe\.deleteMany\(\{ where: \{ id, deletedAt: \{ not: null \} \} \}\)/.test(db));
    check('a picture something else shows stays', /const used = await stillUsed\(files\);\s*await deleteBlobs\(files\.filter\(\(url\) => !used\.has\(url\)\)\)/.test(db));
    for (const path of ['src/app/api/export/route.ts', 'src/app/api/cron/backup/route.ts', 'scripts/backup.mjs']) {
        const text = readFileSync(path, 'utf8');
        equal(`${path}: recipes, cookings, posts and collections`, (text.match(/deletedAt: null/g) ?? []).length >= 4, true);
    }
}
