/**
 * Verbotsliste „Claude-Look" (skill momacher-design §7) over the Cookbook's interface – Loop 2, DoD B1.
 *
 *   node scripts/check-look.mjs            (npm run check:look)
 *
 * Two halves, because the Cookbook writes its look in two places:
 *
 *   1. CSS – the homebase's own `tools/check-look.ts`, an unchanged copy, over every stylesheet under src/ except
 *      EXCLUDED (paper, not screen). Values only from variables, no shadows, gradients, emoji or centred text.
 *   2. Tailwind classes in .ts/.tsx – check-look does not read JSX (proposal for the homebase, PROGRESS-2). The scale
 *      in tailwind.config.ts already holds only the system's steps, so a plain class cannot leave it; what can is
 *      an arbitrary value (`text-[13px]`, `bg-[#fff]`, `p-[7px]`, `rounded-[10px]`), a shadow or gradient class,
 *      `text-center`, an inline style with a literal, and an emoji. Same rule names as check-look.
 *
 * An exception is one line with `look-ok: <reason>` – on the line or up to two lines above it (a formatter breaks a
 * class list over lines). Exit 1 on any finding.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Stylesheets that are not screen interface, each with why. */
export const EXCLUDED = new Map([
    ['src/app/print.css', 'paper: pt sizes and black on white are right on a printed sheet'],
    [
        'src/components/menu/MenuCard.module.css',
        'a menu card is a printed object in three chosen styles, the same in both schemes (Moritz decides – PROGRESS-2)',
    ],
]);

/** Sources whose markup is not the interface, each with why. */
export const EXCLUDED_SOURCES = new Map([
    ['src/lib/authMail.ts', 'mail HTML: a mail client reads inline literals only, no stylesheet and no variables'],
]);

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path, out);
        else out.push(path);
    }
    return out;
}

const COLOR =
    /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch)\(|^(white|black|red|green|blue|orange|gray|grey|yellow|purple|pink)$/;
const LENGTH = /(?<![\w-])-?\d*\.?\d+(px|rem|em|pt)\b/;
const COLOR_PREFIX =
    /^(text|bg|border(-[trblxy])?|fill|stroke|outline|ring|decoration|from|via|to|caret|accent|divide)$/;
const SPACE_PREFIX =
    /^-?(p[xytrblse]?|m[xytrblse]?|gap(-[xy])?|space-[xy]|inset(-[xy])?|top|right|bottom|left|scroll-[mp][xytrbl]?)$/;
const PALETTE =
    /^(bg|text|border(-[trblxy])?|ring|divide|outline|decoration|fill|stroke|from|via|to|placeholder|caret|accent)-(black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(-\d+)?(\/[\d.[\]]+)?$/;
const RADIUS_PREFIX = /^rounded(-([trbl]|tl|tr|bl|br|[se]|ss|se|es|ee))?$/;

/** Findings for one line of .ts/.tsx (exported for the unit test). */
export function checkLine(code) {
    const hits = [];
    if (/\p{Emoji_Presentation}|\uFE0F/u.test(code)) hits.push('emoji');
    // Class-shaped tokens only: inside quotes or backticks, separated by whitespace.
    for (const m of code.matchAll(/(?<=[\s"'`{(])((?:[a-z0-9-]+:)*)(-?[a-z][a-z0-9-]*?)-\[([^\]\s]+)\](?=[\s"'`])/g)) {
        const prefix = m[2];
        const value = m[3].replace(/var\(--[\w-]+\)/g, 'var()');
        if (COLOR_PREFIX.test(prefix) && COLOR.test(value)) hits.push('farbe');
        if (prefix === 'text' && LENGTH.test(value)) hits.push('schriftgroesse');
        if (prefix === 'font' && !/^(var\(|inherit$)/.test(m[3])) hits.push('schrift');
        if (SPACE_PREFIX.test(prefix) && LENGTH.test(value)) hits.push('abstand');
        if (RADIUS_PREFIX.test(prefix) && LENGTH.test(value)) hits.push('ecken');
        if (/gradient/.test(value)) hits.push('verlauf');
        if (/^(shadow|drop-shadow)$/.test(prefix)) hits.push('schatten');
    }
    // Errors are a red rule with words (.m-alert), not a tinted box; a note is a hairline, not a card (Loop 2).
    if (/(?<![\w:-])(bg-danger-surface|border-danger-line)(?![\w-])/.test(code)) hits.push('kasten');
    if (
        /(?<![\w:-])rounded(-[a-z0-9]+)? border border-line (bg-[a-z]+ )?p-\d/.test(code) &&
        !/dialog-enter|<pre\b|role="group"|\b(fixed|absolute)\b|\bprose\b/.test(code)
    )
        hits.push('kasten');
    // One gutter (--m-gutter, 1.25 rem = px-5): a page container or a full-bleed row with px-4/-mx-4 is 4 px off.
    if (/\bcontainer mx-auto\b/.test(code) && /(?<![\w:-])px-4(?![\w-])/.test(code)) hits.push('abstand');
    if (/(?<![\w:-])-mx-4(?![\w-])/.test(code)) hits.push('abstand');
    for (const m of code.matchAll(/(?<=[\s"'`])((?:[a-z0-9-]+:)*)([a-z][a-z0-9-/.[\]]*)(?=[\s"'`])/g)) {
        const cls = m[2];
        if (/^(drop-)?shadow(-(sm|md|lg|xl|2xl|inner))?$/.test(cls)) hits.push('schatten');
        if (/^bg-gradient-/.test(cls)) hits.push('verlauf');
        if (cls === 'text-center') hits.push('zentriert');
        // Tailwind's own palette is not in the config any more; a class naming it yields no colour at all.
        if (PALETTE.test(cls)) hits.push('farbe');
    }
    // Inline styles: a literal where a variable belongs.
    for (const m of code.matchAll(
        /\b(fontSize|fontFamily|padding\w*|margin\w*|gap|rowGap|columnGap|borderRadius|color|background(?:Color)?|boxShadow|textAlign)\s*:\s*('[^']*'|"[^"]*"|`[^`]*`|-?\d[\d.]*)/g
    )) {
        const [, prop, raw] = m;
        const value = raw.replace(/^['"`]|['"`]$/g, '').replace(/var\(--[\w-]+\)/g, 'var()');
        const isNumber = /^-?\d[\d.]*$/.test(raw) && Number(raw) !== 0;
        if (/^(color|background(Color)?)$/.test(prop) && COLOR.test(value)) hits.push('farbe');
        if (prop === 'fontSize' && (isNumber || LENGTH.test(value))) hits.push('schriftgroesse');
        if (prop === 'fontFamily' && !/^var\(/.test(value)) hits.push('schrift');
        if (/^(padding|margin|gap|rowGap|columnGap)/.test(prop) && (isNumber || LENGTH.test(value)))
            hits.push('abstand');
        if (prop === 'borderRadius' && (isNumber || LENGTH.test(value))) hits.push('ecken');
        if (prop === 'boxShadow' && value !== 'none') hits.push('schatten');
        if (prop === 'textAlign' && /center/.test(value)) hits.push('zentriert');
    }
    return [...new Set(hits)];
}

/** Findings for a whole .ts/.tsx text: { rule, line, text }. */
export function checkSource(text) {
    const lines = text.split('\n');
    const hits = [];
    lines.forEach((raw, i) => {
        if (lines.slice(Math.max(0, i - 2), i + 1).some((l) => /look-ok:\s*\S/.test(l))) return;
        // Comments are prose, not interface.
        if (/^\s*(\*|\/\/|\/\*)/.test(raw)) return;
        const code = raw
            .replace(/\/\*.*?\*\//g, '')
            .replace(/\{\/\*.*?\*\/\}/g, '')
            .replace(/\s\/\/ .*$/, '');
        for (const rule of checkLine(code)) hits.push({ rule, line: i + 1, text: raw.trim().slice(0, 110) });
    });
    return hits;
}

/**
 * The check checks itself first (Loop 2, Gegenprobe): each known-bad line must give its rule, the good ones none.
 * If a change to the patterns makes one of them go quiet, the whole check fails before it looks at src/.
 */
export const SELF_TEST = [
    ['<p className="text-[13px] text-ink">', 'schriftgroesse'],
    ['<div className="bg-[#fff8f0] p-4">', 'farbe'],
    ['<div className="mt-[7px]">', 'abstand'],
    ['<div className="rounded-[10px]">', 'ecken'],
    ['<div className="rounded-lg shadow-lg">', 'schatten'],
    ['<div className="bg-gradient-to-b from-page">', 'verlauf'],
    ['<p className="text-center">', 'zentriert'],
    ['<span aria-hidden>🌶️</span>', 'emoji'],
    ["style={{ fontSize: '14px' }}", 'schriftgroesse'],
    ["style={{ color: '#111111' }}", 'farbe'],
    ['style={{ padding: 8 }}', 'abstand'],
    ["style={{ boxShadow: '0 1px 2px black' }}", 'schatten'],
    ['<p className="font-[Georgia]">', 'schrift'],
    ['<main className="container mx-auto max-w-2xl px-4 pb-32">', 'abstand'],
    ['<div className="-mx-4 flex gap-2">', 'abstand'],
    ['<div className="bg-black/[0.04] text-gray-500">', 'farbe'],
    ['<p className="rounded-lg border border-danger-line bg-danger-surface p-3">', 'kasten'],
    ['<p className="rounded-lg border border-line p-4 text-sm">', 'kasten'],
];
export const SELF_GOOD = [
    '<p className="text-sm text-muted rounded shadow-none">',
    '<div className="pb-[max(var(--m-s4),env(safe-area-inset-bottom))] max-w-[34rem]">',
    'style={{ width: size, height: size, padding: 0 }}',
    '<span className="font-[inherit] top-[calc(var(--m-target)+var(--m-s4))]">',
    '<div className="dialog-enter w-full rounded-xl border border-line bg-page p-5">',
    '<p className="border-t-2 border-danger py-3 text-sm text-danger">',
];

if (import.meta.url === `file://${process.argv[1]}`) {
    const files = walk('src');
    let bad = 0;

    const deaf = SELF_TEST.filter(([line, rule]) => !checkLine(line).includes(rule));
    const loud = SELF_GOOD.filter((line) => checkLine(line).length);
    if (deaf.length || loud.length) {
        for (const [line, rule] of deaf) console.error(`check-look self-test: missed [${rule}] in ${line}`);
        for (const line of loud) console.error(`check-look self-test: flagged a good line: ${line} ${checkLine(line)}`);
        process.exit(1);
    }

    // 1. CSS through the homebase's checker, unchanged.
    const css = files.filter((f) => /\.css$/.test(f) && !EXCLUDED.has(f));
    const run = spawnSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', 'tools/check-look.ts', ...css],
        {
            encoding: 'utf8',
        }
    );
    process.stdout.write(run.stdout);
    process.stderr.write(run.stderr);
    if (run.status !== 0) bad++;

    // 2. Classes and inline styles in .ts/.tsx.
    const sources = files.filter((f) => /\.tsx?$/.test(f) && !EXCLUDED_SOURCES.has(f));
    let classHits = 0;
    for (const f of sources) {
        for (const h of checkSource(readFileSync(f, 'utf8'))) {
            classHits++;
            console.error(`check-look (Klassen): ${f}:${h.line} [${h.rule}] ${h.text}`);
        }
    }
    // Emoji in what people read.
    for (const f of ['messages/de.json', 'messages/en.json']) {
        readFileSync(f, 'utf8')
            .split('\n')
            .forEach((l, i) => {
                if (/\p{Emoji_Presentation}|\uFE0F/u.test(l)) {
                    classHits++;
                    console.error(`check-look (Texte): ${f}:${i + 1} [emoji] ${l.trim().slice(0, 110)}`);
                }
            });
    }
    console.log(
        `check-look (Klassen): ${sources.length} Dateien, ${classHits} Verstöße; ausgenommen: ${[...EXCLUDED.keys(), ...EXCLUDED_SOURCES.keys()].join(', ')}`
    );
    if (classHits) bad++;
    process.exit(bad ? 1 : 0);
}
