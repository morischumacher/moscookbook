import { readFileSync } from 'node:fs';
import { suite, check } from './harness';
import config from '../tailwind.config';

/**
 * Loop 2 (DoD A3): the Tailwind scale holds only the momacher system's steps. tailwind.config.ts writes the sizes
 * down as numbers – Tailwind needs a size and a line height apart, the system keeps both in a `font` shorthand – so
 * this reads the steps out of vendor/mos-design/momacher.css (both tones) and fails on any size that is not one.
 */
export default function tailwindScaleTests() {
    const css = readFileSync('vendor/mos-design/momacher.css', 'utf8');
    const steps = new Set<string>();
    for (const m of css.matchAll(/--m-t-([\w-]+):\s*\d+\s+([\d.]+rem)\s*\/\s*([\d.]+)\s+var\(--m-(font|mono)\)/g))
        steps.add(`${m[2]}/${m[3]}`);

    suite('tailwind scale: every font size is a step of momacher.css');
    check('the steps were found', steps.size >= 8, [...steps]);
    const theme = config.theme as unknown as Record<string, Record<string, unknown>>;
    for (const [name, value] of Object.entries(theme.fontSize ?? {})) {
        const [size, rest] = value as [string, { lineHeight: string }];
        check(`text-${name} = ${size}/${rest.lineHeight}`, steps.has(`${size}/${rest.lineHeight}`));
    }

    suite('tailwind scale: corners, shadows, faces from the system');
    for (const [name, value] of Object.entries(theme.borderRadius ?? {}))
        check(`rounded-${name} is 0 or a variable`, value === '0' || /^var\(--m-r-[\w-]+\)$/.test(String(value)));
    check('no shadow but none', JSON.stringify(theme.boxShadow) === JSON.stringify({ none: 'none' }));
    for (const [name, value] of Object.entries(theme.fontFamily ?? {}))
        check(`font-${name} is --m-font or --m-mono`, /^var\(--m-(font|mono)\)$/.test(String(value)));
    for (const [name, value] of Object.entries(theme.fontWeight ?? {}))
        check(`font-${name} is 400, 500 or 600`, ['400', '500', '600'].includes(String(value)));
}
