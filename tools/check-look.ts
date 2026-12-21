// Verbotsliste „Claude-Look“ (Loop 4, DoD B2): Werte nur aus Variablen, keine Schatten, keine Verläufe,
// keine Emojis als Symbole, kein zentrierter Text. Ausnahme je Zeile nur mit Begründung: /* look-ok: Grund */.
// Variablen-Definitionen (--m-…: Wert) sind erlaubt – dort entstehen die Werte.
// Aufruf: node tools/check-look.ts [dateien…]   Exit 1 bei Verstoß.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Dateien und Ordner (rekursiv: .css, .svelte, .html) */
function expand(paths: string[]): string[] {
	return paths.flatMap((p) =>
		statSync(p).isDirectory()
			? expand(readdirSync(p).map((f) => join(p, f)))
			: /\.(css|svelte|html)$/.test(p)
				? [p]
				: []
	);
}

export type Hit = { rule: string; line: number; text: string };

const COLOR_PROPS =
	/^(color|background(-color)?|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|text-decoration-color|caret-color|accent-color|column-rule)$/;
const SPACE_PROPS =
	/^(margin|padding)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^(gap|row-gap|column-gap|inset|top|right|bottom|left)$/;
const LENGTH = /(?<![\w-])-?\d*\.?\d+(px|rem|em)\b/;
const COLOR_LITERAL =
	/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch)\(|\b(white|black|red|green|blue|orange|gray|grey|yellow|purple|pink)\b/;

export const RULES = [
	'farbe',
	'schriftgroesse',
	'schrift',
	'abstand',
	'ecken',
	'schatten',
	'verlauf',
	'emoji',
	'zentriert'
] as const;

function checkDecl(prop: string, value: string): string[] {
	const p = prop.trim().toLowerCase();
	const v = value.trim();
	const bare = v.replace(/var\([^)]*\)/g, 'var()'); // Variablennamen zählen nicht als Farbe
	const out: string[] = [];
	if (p.startsWith('--')) return out; // Definition einer Variablen
	if (COLOR_PROPS.test(p) && COLOR_LITERAL.test(bare)) out.push('farbe');
	if ((p === 'font-size' || p === 'font') && !/^(var\(|inherit$)/.test(v))
		out.push('schriftgroesse');
	if (p === 'font-family' && !/^(var\(|inherit$)/.test(v)) out.push('schrift');
	if (SPACE_PROPS.test(p) && LENGTH.test(v)) out.push('abstand');
	if (/^border(-(top|bottom)-(left|right))?-radius$/.test(p) && LENGTH.test(v)) out.push('ecken');
	if (/^(box|text)-shadow$/.test(p) && v !== 'none') out.push('schatten');
	if (p === 'filter' && /drop-shadow\(/.test(v)) out.push('schatten');
	if (p === 'text-align' && /\bcenter\b/.test(v)) out.push('zentriert');
	return out;
}

/** Prüft CSS, Svelte oder HTML. Gibt alle Verstöße mit Zeile zurück. */
export function checkText(text: string): Hit[] {
	const hits: Hit[] = [];
	let inFontFace = false; // @font-face definiert eine Schrift – das ist eine Definition, keine Verwendung
	text.split('\n').forEach((raw, i) => {
		const line = i + 1;
		const snippet = raw.trim().slice(0, 120);
		if (/@font-face\s*\{/.test(raw)) inFontFace = true;
		if (inFontFace) {
			if (/\}/.test(raw)) inFontFace = false;
			return;
		}
		if (/look-ok:\s*\S/.test(raw)) return;
		const code = raw.replace(/\/\*.*?\*\//g, '').replace(/<!--.*?-->/g, '');
		if (/gradient\(/.test(code)) hits.push({ rule: 'verlauf', line, text: snippet });
		if (/\p{Emoji_Presentation}|\uFE0F/u.test(code))
			hits.push({ rule: 'emoji', line, text: snippet });
		// SVG-Attribute mit Farbwert
		if (/\s(fill|stroke)="(#|rgb|hsl)/.test(code))
			hits.push({ rule: 'farbe', line, text: snippet });
		// Deklarationen: in style="…" oder als CSS-Zeile
		const chunks: string[] = [];
		for (const m of code.matchAll(/style="([^"]*)"/g)) chunks.push(m[1] ?? '');
		if (!chunks.length)
			chunks.push(code.includes('{') ? code.slice(code.lastIndexOf('{') + 1) : code);
		for (const chunk of chunks)
			for (const decl of chunk.split(';')) {
				const m = /^\s*([a-zA-Z-]+)\s*:\s*([^{}]+?)\s*$/.exec(decl.replace(/[{}]/g, ''));
				if (!m || !m[1] || !m[2]) continue;
				for (const rule of checkDecl(m[1], m[2])) hits.push({ rule, line, text: snippet });
			}
	});
	return hits;
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);
	if (!args.length) args.push('vendor/momacher.css', 'design/system.html');
	const files = expand(args);
	let bad = 0;
	let waived = 0;
	for (const f of files) {
		const text = readFileSync(f, 'utf8');
		waived += (text.match(/look-ok:\s*\S/g) ?? []).length;
		for (const h of checkText(text)) {
			bad++;
			console.error(`check-look: ${f}:${h.line} [${h.rule}] ${h.text}`);
		}
	}
	console.log(
		`check-look: ${files.length} Dateien, ${bad} Verstöße, ${waived} begründete Ausnahmen`
	);
	process.exit(bad ? 1 : 0);
}
