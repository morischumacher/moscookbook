/**
 * Checks the colour tokens against WCAG contrast, in both themes.
 *
 *   npm run check:contrast
 *
 * Colour contrast is the accessibility problem that is invisible to the person
 * who chose the colours: it looks fine on the laptop it was picked on, and
 * fails in daylight, on a cheap phone screen, or to about one reader in twelve.
 * A number cannot be argued with, so it is checked rather than eyeballed.
 *
 * This caught --color-faint at 2.41:1 on the page background — below even the
 * 3:1 asked of a graphic, while carrying every uppercase label on the site.
 *
 * Thresholds are WCAG 2.1 AA: 4.5 for body text, 3.0 for large text and for
 * graphics you have to be able to make out. Hairlines are exempt and say so:
 * a rule between two rows is decoration, and a 4.5:1 rule would be a fence.
 */
import { readFileSync } from 'fs';

const CSS = readFileSync('src/app/globals.css', 'utf8');

/**
 * Pulls `--color-name: value;` out of one block of the stylesheet, keyed by the
 * part after `color-` so the rules below read as roles rather than as variable
 * names.
 */
function tokensIn(block) {
    const found = new Map();
    for (const match of block.matchAll(/--color-([\w-]+)\s*:\s*([^;]+);/g)) {
        found.set(match[1].trim(), match[2].trim());
    }
    return found;
}

const rootBlock = /:root\s*\{([\s\S]*?)\n\}/.exec(CSS);
const darkBlock = /prefers-color-scheme:\s*dark[\s\S]*?:root\s*\{([\s\S]*?)\n\s*\}/.exec(CSS);

if (!rootBlock || !darkBlock) {
    console.error('Could not find both the :root and the dark-mode blocks in globals.css.');
    process.exit(1);
}

const light = tokensIn(rootBlock[1]);
const dark = new Map([...light, ...tokensIn(darkBlock[1])]);

function toRgb(value) {
    const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
    if (hex) {
        return [0, 2, 4].map((offset) => parseInt(hex[1].slice(offset, offset + 2), 16));
    }
    return null;
}

function luminance([r, g, b]) {
    const channels = [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground, background) {
    const a = luminance(foreground);
    const b = luminance(background);
    const [hi, lo] = a > b ? [a, b] : [b, a];
    return (hi + 0.05) / (lo + 0.05);
}

/** token, the least it may be, and what it is for. */
const RULES = [
    ['fg', 4.5, 'body text and headings'],
    ['muted', 4.5, 'secondary text: meta lines, hints, captions'],
    ['faint', 4.5, 'eyebrows and counts — small, so the text threshold applies'],
    ['danger', 4.5, 'error messages'],
    ['success', 4.5, 'confirmations'],
    ['warning', 4.5, 'something to decide (a similar ingredient, another unit)'],
    ['info', 4.5, 'something new (an ingredient to be added)'],
    ['accent-text', 4.5, 'links and labels in the brand colour'],
    ['accent', 3.0, 'the oyster and other shapes — a graphic, not words'],
    ['control', 3.0, 'the outline of a chip, select or field — WCAG 1.4.11'],
];

/** Tokens that are meant to be barely there. */
const DECORATIVE = new Set(['border', 'surface', 'danger-surface', 'danger-line', 'neutral']);

let failures = 0;

for (const [themeName, tokens] of [['light', light], ['dark', dark]]) {
    const background = toRgb(tokens.get('bg') ?? '');

    if (!background) {
        console.error(`${themeName}: --color-bg is not a plain hex colour, so nothing can be measured.`);
        process.exit(1);
    }

    for (const [name, minimum, purpose] of RULES) {
        const raw = tokens.get(name);

        if (!raw) {
            console.error(`${themeName}: --color-${name} is missing.`);
            failures += 1;
            continue;
        }

        const colour = toRgb(raw);
        if (!colour) {
            console.error(`${themeName}: --color-${name} (${raw}) is not a plain hex colour.`);
            failures += 1;
            continue;
        }

        const ratio = contrast(colour, background);

        if (ratio < minimum) {
            console.error(
                `${themeName}: --color-${name} (${raw}) is ${ratio.toFixed(2)}:1 against the page, ` +
                `below the ${minimum}:1 needed for ${purpose}.`
            );
            failures += 1;
        } else {
            console.log(`  ok   ${themeName.padEnd(5)} --color-${name.padEnd(12)} ${ratio.toFixed(2)}:1`);
        }
    }
}

/**
 * The scrim, measured against the worst photograph anybody can upload.
 *
 * `--color-scrim` and `--color-on-scrim` are not in RULES above because they
 * are never seen against the page — they sit on a picture, which is why they
 * are the two tokens that do not change with the colour scheme. Measuring them
 * against `--color-bg` would be measuring the wrong thing.
 *
 * What can be measured is the case that actually decides whether the badge is
 * readable: a **pure white** photograph. Anything darker only helps. So the
 * scrim is composited over white at the opacity each surface uses, and the
 * foreground is checked against that.
 *
 * These opacities are the ones written in src/lib/ui.ts and the components. If
 * one of them is lowered because a pill looked heavy on a dark photograph,
 * this is what notices that it stopped working on a light one.
 */
const SCRIM_RULES = [
    [0.7, 'on-scrim', 4.5, 'the rating badge — a number, so the text threshold'],
    [0.55, 'on-scrim', 3.0, "the favourite heart's backing — a drawn shape"],
];

/** The worst case a photograph can be: every channel at the maximum. */
const WHITE = [255, 255, 255];

function over(colour, alpha, backdrop) {
    return colour.map((channel, index) =>
        Math.round(channel * alpha + backdrop[index] * (1 - alpha))
    );
}

{
    const scrim = toRgb(light.get('scrim') ?? '');
    const onScrim = toRgb(light.get('on-scrim') ?? '');

    if (!scrim || !onScrim) {
        console.error('--color-scrim and --color-on-scrim must both be plain hex colours.');
        process.exit(1);
    }

    // Stated rather than assumed: the whole argument for these two is that
    // they are the same in both themes, so a redefinition in the dark block
    // would quietly undo it.
    for (const name of ['scrim', 'on-scrim']) {
        if (dark.get(name) !== light.get(name)) {
            console.error(
                `--color-${name} differs between light and dark. It sits on a photograph, ` +
                'and a photograph does not have a dark mode — see globals.css.'
            );
            failures += 1;
        }
    }

    for (const [alpha, foreground, minimum, purpose] of SCRIM_RULES) {
        const backing = over(scrim, alpha, WHITE);
        const ratio = contrast(foreground === 'on-scrim' ? onScrim : toRgb(light.get(foreground)), backing);

        // Rounded, because 0.55 * 100 is 55.00000000000001 and a checker that
        // prints that is a checker nobody trusts the rest of the output of.
        const percent = Math.round(alpha * 1000) / 10;

        if (ratio < minimum) {
            console.error(
                `scrim at ${percent}% over a white photograph is ${ratio.toFixed(2)}:1, ` +
                `below the ${minimum}:1 needed for ${purpose}.`
            );
            failures += 1;
        } else {
            console.log(
                `  ok   scrim ${String(percent).padStart(4)}% on white  ${ratio.toFixed(2)}:1  ${purpose}`
            );
        }
    }
}

/**
 * The initials circle, swept across every hue it can produce.
 *
 * components/Avatar.tsx colours a person's initials from a hash of their name,
 * which means the colour is not a decision anybody made and cannot be checked
 * by looking at one of them. What *is* a decision is the saturation and the
 * lightness, and those have to hold for all 360 hues at once.
 *
 * They did not. At 42% / 38% the worst hue is yellow at 3.64:1 — a perfectly
 * ordinary name landing on a circle whose letters fail the contrast text
 * needs, with nothing to notice unless you happen to be that person.
 */
{
    const SATURATION = 0.45;
    const LIGHTNESS = 0.32;

    /** hsl to rgb, the plain formula from the specification. */
    const fromHsl = (hue, saturation, lightness) => {
        const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
        const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = lightness - c / 2;
        const sector = Math.floor(hue / 60) % 6;
        const [r, g, b] = [
            [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
        ][sector];
        return [r, g, b].map((channel) => Math.round((channel + m) * 255));
    };

    const onScrim = toRgb(light.get('on-scrim') ?? '');
    let worst = Infinity;
    let worstHue = 0;

    for (let hue = 0; hue < 360; hue += 1) {
        const ratio = contrast(onScrim, fromHsl(hue, SATURATION, LIGHTNESS));
        if (ratio < worst) {
            worst = ratio;
            worstHue = hue;
        }
    }

    if (worst < 4.5) {
        console.error(
            `the initials circle is ${worst.toFixed(2)}:1 at hue ${worstHue}, ` +
            'below the 4.5:1 two letters of text need. Lower the lightness in ' +
            'components/Avatar.tsx and here.'
        );
        failures += 1;
    } else {
        console.log(
            `  ok   initials circle      ${worst.toFixed(2)}:1  worst of 360 hues (${worstHue}°)`
        );
    }
}

/**
 * Text that is not a token (D2 B4): placeholders, and counts set back with opacity.
 *
 * Both measured under 3:1 on screen while every token passed: the placeholder took Tailwind's gray-400, and the
 * counts in the chips were the label's colour at 60 % – which a 12px figure, antialiased, does not survive.
 */
{
    const textTokens = new Set(RULES.filter(([, minimum]) => minimum >= 4.5).map(([name]) => name));
    const placeholder = /textarea::placeholder\s*\{[^}]*color:\s*var\(--color-([\w-]+)\)/.exec(CSS);
    if (!placeholder || !textTokens.has(placeholder[1])) {
        console.error(
            `placeholders take ${placeholder ? `--color-${placeholder[1]}` : "the browser's colour"}: they carry instructions, so they need a text token (globals.css).`
        );
        failures += 1;
    } else console.log(`  ok   placeholders         --color-${placeholder[1]}`);

    /** The least opacity small text may have, with the antialiasing margin; see chipCount in src/lib/ui.ts. */
    const LEAST = 80;
    const ui = readFileSync('src/lib/ui.ts', 'utf8');
    const count = /export const chipCount = '[^']*\bopacity-(\d+)\b/.exec(ui);
    if (!count) {
        console.error('src/lib/ui.ts: chipCount with an opacity-N class not found.');
        failures += 1;
    } else {
        const alpha = Number(count[1]) / 100;
        if (alpha * 100 < LEAST) {
            console.error(`chipCount is at ${count[1]} %, under the ${LEAST} % small text needs on screen.`);
            failures += 1;
        }
        for (const [themeName, tokens] of [['light', light], ['dark', dark]]) {
            const fg = toRgb(tokens.get('fg'));
            const bg = toRgb(tokens.get('bg'));
            // Not selected: the label's colour on the page. Selected: the chip inverts.
            for (const [state, text, ground] of [['chip', fg, bg], ['selected chip', bg, fg]]) {
                const ratio = contrast(over(text, alpha, ground), ground);
                if (ratio < 4.5) {
                    console.error(`${themeName}: the count in a ${state} is ${ratio.toFixed(2)}:1, under 4.5:1.`);
                    failures += 1;
                } else console.log(`  ok   ${themeName.padEnd(5)} count in ${state.padEnd(13)} ${ratio.toFixed(2)}:1`);
            }
        }
    }

    // And nothing else fades text by opacity below that – a passing state (busy, pending) aside, or a place that
    // says why with `contrast-ok:`.
    const { readdirSync, statSync } = await import('fs');
    const { join } = await import('path');
    const files = [];
    (function walk(dir) {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) walk(path);
            else if (/\.tsx?$/.test(name)) files.push(path);
        }
    })('src');
    for (const file of files) {
        const lines = readFileSync(file, 'utf8').split('\n');
        lines.forEach((line, i) => {
            for (const match of line.matchAll(/(?<![\w:-])opacity-(\d+)\b/g)) {
                if (Number(match[1]) >= LEAST || Number(match[1]) === 0) continue;
                if (/\b(busy|isPending|pending|painting|uploading|disabled)\b[^?\n]*\?[^:\n]*opacity-/.test(line)) continue;
                if (lines.slice(Math.max(0, i - 3), i + 1).some((l) => /contrast-ok:/.test(l))) continue;
                console.error(`${file}:${i + 1} – text faded to ${match[1]} % by opacity; use chipCount or a colour token.`);
                failures += 1;
            }
            // A locked button stays readable (D2 B24): its words keep a text token, only the fill steps back.
            for (const match of line.matchAll(/(?<![\w-])disabled:opacity-(\d+)\b/g)) {
                console.error(`${file}:${i + 1} – a locked control faded to ${match[1]} %; use disabled:text-faint, or disabled:bg-surface disabled:text-muted on a filled one.`);
                failures += 1;
            }
        });
    }

    // The empty rating shells are the outline of a control (D6 R1-5): the control token, not faded.
    const rating = readFileSync('src/components/Rating.module.css', 'utf8');
    const empty = /\n\.empty\s*\{([^}]*)\}/.exec(rating)?.[1] ?? '';
    if (!/color:\s*var\(--color-control\)/.test(empty) || /opacity/.test(empty)) {
        console.error('src/components/Rating.module.css: .empty is not --color-control at full strength – the shells to tap fall under 3:1.');
        failures += 1;
    } else console.log('  ok   rating shells         --color-control');

    // What a locked filled button shows: --color-muted on the surface tint over the page, in both themes.
    const filled = /export const buttonPrimary =\s*'[^']*'/.exec(ui)?.[0] ?? '';
    if (!/\bdisabled:bg-surface\b/.test(filled) || !/\bdisabled:text-muted\b/.test(filled)) {
        console.error('src/lib/ui.ts: buttonPrimary has no disabled:bg-surface disabled:text-muted, so its locked look is not the one measured here.');
        failures += 1;
    }
    for (const [themeName, tokens] of [['light', light], ['dark', dark]]) {
        const tint = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(tokens.get('surface') ?? '');
        if (!tint) {
            console.error(`${themeName}: --color-surface is not an rgba() tint, so a locked button cannot be measured.`);
            failures += 1;
            continue;
        }
        const bg = toRgb(tokens.get('bg'));
        const ground = over([1, 2, 3].map((n) => Number(tint[n])), Number(tint[4]), bg);
        const ratio = contrast(toRgb(tokens.get('muted')), ground);
        if (ratio < 4.5) {
            console.error(`${themeName}: a locked button (muted on surface) is ${ratio.toFixed(2)}:1, under 4.5:1.`);
            failures += 1;
        } else console.log(`  ok   ${themeName.padEnd(5)} locked button          ${ratio.toFixed(2)}:1`);
    }
}

// Named so that a reader of this file knows the omission is deliberate.
console.log(`  --   not measured: ${[...DECORATIVE].join(', ')} (decorative by design)`);

if (failures > 0) {
    console.error(`\n${failures} colour token(s) below the contrast they need.`);
    process.exit(1);
}

console.log('\ncheck:contrast — every token meets WCAG AA.');
