/**
 * The app is called "moscookbook" (Moritz, 2026-12-22; src/lib/brand.ts) – lower case, one word. Neither the old
 * "Mo's Cookbook" / "mo'scookbook" nor the interim "Cookbook" (PLAN E13, Loop 1–2) in what people read: pages,
 * texts, mails, manifest, the offline page. Comments may say any of them; "cookbook" as a plain word
 * ("To the cookbook") is fine.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const OLD = /mo['’]s\s?cookbook|(?<![\w'’-])Cookbook(?![\w-])/;
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src', 'messages', 'public'], {
    encoding: 'utf8',
})
    .split('\n')
    .filter((f) => /\.(tsx?|json|html|css)$/.test(f));

const found = [];
for (const file of files) {
    // Block comments blanked out (line numbers kept), so a name inside one is not counted.
    readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
        .split('\n')
        .forEach((line, i) => {
            if (!OLD.test(line)) return;
            const code = line.trim();
            if (/^(\*|\/\/|\/\*|\{\/\*)/.test(code)) return; // a comment
            found.push(`${file}:${i + 1}`);
        });
}
if (found.length) {
    console.error(
        `check:name — the old name in ${found.length} place(s) people read (use APP_NAME):\n  ${found.join('\n  ')}`
    );
    process.exit(1);
}
console.log(`check:name — ${files.length} files, the app is called moscookbook everywhere people read.`);
