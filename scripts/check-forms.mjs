/**
 * D2 B1/B7, frontend F17, F22, F24: a form says at the field what is missing, and its button says nothing by being
 * grey.
 *
 *   node scripts/check-forms.mjs
 *
 *   1. a component with a `required` field checks it itself (components/ui/useFieldCheck): `useFieldCheck()`, the
 *      form spread with `formProps` (its id and `noValidate`) and `check()` before sending. Left to the browser,
 *      an empty field got a bubble in the browser's language that vanished, and nothing a screenshot could show;
 *   2. a button (D2 B7: not only a submit button) is locked only while the action runs: every term of its `disabled` is a running state.
 *      "Empty field, grey button" told nobody what was missing; the field check does. A button that has to be
 *      locked for another reason says so beside it and carries `disabled-ok:` with why.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = [];
(function walk(dir) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (name.endsWith('.tsx')) files.push(path);
    }
})('src');

/** A JSX attribute `required`, not the word in a comment or a type. */
const REQUIRED = /^\s*required(\s*$|\s+\w|\s*\/?>|=\{)|<(input|textarea|select)\b[^>]*\srequired\b/;
const COMMENT = /^\s*(\/\/|\*|\/\*|\{\/\*)/;
/** What may lock a submit button: the action, or another one, running. */
const RUNNING_TERM =
    /^!?\s*\(?\s*(\w+\.)?(busy|isLoading|loading|saving|sending|submitting|pending|isPending|adding|creating|working|uploading|importing|restoring|asking|translating|painting|simplifying|disabled)(\s*(!==|===)\s*(null|''|[\w.'"]+))?\s*\)?$|^state === '(busy|sending|saving|undoing)'$/;

const problems = [];

for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const lines = text.split('\n');

    // 1.
    const required = lines.findIndex((line) => !COMMENT.test(line) && REQUIRED.test(line));
    if (required >= 0) {
        if (!/useFieldCheck\(\)/.test(text))
            problems.push(`${file}:${required + 1} – a required field without useFieldCheck()`);
        if (!/\{\.\.\.\w+\.formProps\}/.test(text))
            problems.push(`${file} – required fields, but no form with {...fields.formProps}`);
        if (!/\.check\(\)/.test(text))
            problems.push(`${file} – required fields that are never checked (fields.check())`);
    }

    // 2.
    lines.forEach((line, i) => {
        if (!/<button\b/.test(line)) return;
        // An arrow's `=>` is not the end of the tag.
        const tag = lines
            .slice(i, i + 12)
            .join(' ')
            .replaceAll('=>', '=)');
        const disabled = /disabled=\{([^}]*)\}/.exec(tag.slice(0, tag.indexOf('>') + 1 || undefined));
        if (!disabled) return;
        if (lines.slice(Math.max(0, i - 3), i + 12).some((l) => /disabled-ok:/.test(l))) return;
        const odd = disabled[1]
            .split('||')
            .map((term) => term.trim())
            .filter((term) => !RUNNING_TERM.test(term));
        if (odd.length)
            problems.push(
                `${file}:${i + 1} – a button locked by ${odd.join(', ')}: let it run and say why, or say it beside it (disabled-ok:)`
            );
    });
}

if (problems.length) {
    console.error(`check:forms — ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
}
console.log('check:forms — required fields are checked at the field, submit buttons lock only while running.');
