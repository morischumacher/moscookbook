/**
 * Mo's Standard M16 / checklist E1, PLAN §5 (L2): one loader, used everywhere something waits.
 *
 *   node scripts/check-loader.mjs
 *
 *   1. no other spinner or loader: no `animate-spin` / `animate-pulse` (the skeleton's shape pulse aside), no
 *      `<progress>`, no "spinner" – a place that must pulse for another reason says so with `loader-ok:` and why;
 *   2. every `loading.tsx` shows <Loading>;
 *   3. no waiting text on its own ("Wird geladen…" in a <p>): a waiting text is the label of <Loading> or the
 *      `busyText` of <BusyLabel>;
 *   4. a button that runs the action shows it with <BusyLabel> – the one waiting sign, the kept width and the verb
 *      in progress: every submit button disabled while it runs, and every button disabled by a state of its own.
 *      Buttons locked by a shared `busy` (F19: nothing else runs meanwhile) do not show it.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = [];
(function walk(dir) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx?|css)$/.test(name)) files.push(path);
    }
})('src');

const de = JSON.parse(readFileSync('messages/de.json', 'utf8'));
/** Keys whose German text is a waiting text, as `Namespace.key`. */
const waitingKeys = new Set();
(function walk(obj, prefix) {
    for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'object') walk(v, `${prefix}${k}.`);
        else if (/(geladen|hochgeladen|gelesen|gespeichert|gesendet)\s?…\s*$|^(Lädt|Speichert|Sendet)\b.*…$/.test(v))
            waitingKeys.add(`${prefix}${k}`);
    }
})(de, '');

const RUNNING =
    /\b(busy|loading|isLoading|saving|pending|isPending|sending|working|submitting|uploading|importing|deleting|adding|removing|reading|running|creating|copying|restoring)\b/;
/** A state that belongs to one action, unlike a shared `busy`. */
const OWN_STATE =
    /\b(isLoading|saving|sending|submitting|uploading|importing|creating|restoring)\b|=== '(sending|saving)'/;
const problems = [];

for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const lines = text.split('\n');
    const own = file.endsWith('components/ui/Busy.tsx') || file.endsWith('components/ui/Loading.tsx');

    // 1. other spinners
    lines.forEach((line, i) => {
        // The mark may sit up to three lines above: a formatter breaks a long class list over lines.
        if (lines.slice(Math.max(0, i - 3), i + 1).some((l) => /loader-ok:/.test(l))) return;
        if (file.endsWith('components/ui/Skeleton.tsx')) return;
        if (/\banimate-(spin|pulse)\b|<progress\b|className=[^>]*spinner/i.test(line))
            problems.push(`${file}:${i + 1} – another loader (${line.trim().slice(0, 60)})`);
    });

    // 2. loading.tsx
    if (file.endsWith('/loading.tsx') && !/<Loading\b/.test(text))
        problems.push(`${file} – a loading.tsx without <Loading>`);

    if (!file.endsWith('.tsx') || own) continue;

    // 3. a waiting text on its own – keys looked up in the namespaces this file translates with
    const spaces = [
        ...text.matchAll(/(?:useTranslations|getTranslations)\(\s*(?:\{[^}]*namespace:\s*)?['"]([A-Za-z]+)['"]/g),
    ].map((m) => m[1]);
    lines.forEach((line, i) => {
        for (const m of line.matchAll(/\bt\(\s*['"]([A-Za-z.]+)['"]/g)) {
            const waiting = m[1].includes('.')
                ? waitingKeys.has(m[1])
                : spaces.some((ns) => waitingKeys.has(`${ns}.${m[1]}`));
            if (!waiting) continue;
            if (/label=\{|busyText=\{|<Loading\b|aria-label/.test(line)) continue;
            problems.push(`${file}:${i + 1} – waiting text "${m[1]}" outside <Loading>/<BusyLabel>`);
        }
    });

    // 4. a button disabled while something runs, without <BusyLabel>
    for (const m of text.matchAll(/<button\b([^>]*?)>([\s\S]*?)<\/button>/g)) {
        const disabled = /disabled=\{([^}]*)\}/.exec(m[1])?.[1] ?? '';
        if (!RUNNING.test(disabled)) continue;
        // Only where the button is the one doing it: the form's submit, or a state of its own. A shared `busy` also
        // locks the other buttons while one runs (F19) – those must not show the loader; reviewed by hand.
        const submit = /type="submit"/.test(m[1]);
        const ownState = OWN_STATE.test(disabled);
        if (!submit && !ownState) continue;
        if (/<BusyLabel\b/.test(m[2])) continue;
        const line = text.slice(0, m.index).split('\n').length;
        if (/loader-ok:/.test(lines[line - 2] ?? '') || /loader-ok:/.test(m[0])) continue;
        problems.push(`${file}:${line} – a button disabled while "${disabled.trim()}" runs, without <BusyLabel>`);
    }
}

if (problems.length) {
    console.error(`check:loader — ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(`check:loader — ${files.length} files: one loader, in every loading.tsx, on every waiting button.`);
