/**
 * PLAN E13: the app is called "Cookbook" (src/lib/brand.ts) – no "mo'scookbook" / "Mo's Cookbook" in what people
 * read: pages, texts, mails, manifest, the offline page. Comments may say the old name; the wordmark picture's
 * `alt` must describe the picture, which still shows it (it changes with the picture).
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const OLD = /mo['’]s\s?cookbook/i;
const PICTURE_ALT = /alt="mo'scookbook"/;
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
            if (PICTURE_ALT.test(line) && (line.match(new RegExp(OLD, 'gi')) ?? []).length === 1) return;
            found.push(`${file}:${i + 1}`);
        });
}
if (found.length) {
    console.error(
        `check:name — the old name in ${found.length} place(s) people read (use APP_NAME):\n  ${found.join('\n  ')}`
    );
    process.exit(1);
}
console.log(`check:name — ${files.length} files, the app is called Cookbook everywhere people read.`);
