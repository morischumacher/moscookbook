/**
 * Refuses colours that bypass the design tokens, and buttons that bypass the
 * shapes.
 *
 *   npm run check:ui-rules
 *
 * The site has one palette, defined once in globals.css and measured for
 * contrast by check:contrast. A literal like `text-blue-600` sidesteps both: it
 * has no dark-mode counterpart unless someone remembers to write one, it is
 * never measured, and it makes a page look like it came from somewhere else.
 *
 * That is not hypothetical. The greeting in the mobile menu was
 * `text-blue-600 dark:text-blue-400` — a blue that appeared nowhere else — and
 * it sat directly above a centred "Logout" and a serif language switch. Three
 * lines, three different rules. This is the rule that stops the first of those.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const PALETTE =
    'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|' +
    'blue|indigo|violet|purple|fuchsia|pink|rose';

const LITERAL = new RegExp(
    `\\b(?:text|bg|border|ring|decoration|divide|from|to|via|outline|caret|accent|shadow)-(?:${PALETTE})-\\d{2,3}\\b`,
    'g'
);

/** What to use instead, so the message is actionable rather than a scolding. */
const SUGGESTIONS = [
    [/-(red|rose)-/, 'danger'],
    [/-(green|emerald|lime|teal)-/, 'success'],
    [/-(orange|amber)-/, 'accent or accent-text'],
    [/-(slate|gray|zinc|neutral|stone)-/, 'muted, faint, line or surface'],
];

function suggestionFor(literal) {
    for (const [pattern, token] of SUGGESTIONS) {
        if (pattern.test(literal)) return token;
    }
    return 'one of the tokens in globals.css';
}

function walk(dir) {
    const out = [];
    for (const entry of readdirSync(dir)) {
        if (entry === 'node_modules' || entry.startsWith('.')) continue;
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) out.push(...walk(full));
        else if (/\.(ts|tsx|css)$/.test(full)) out.push(full);
    }
    return out;
}

/**
 * A hand-rolled primary button.
 *
 * There were five, and none of it was a decision: `px-6 py-3` here,
 * `px-4 py-2 text-sm` there, `px-5 py-2` on exactly one page, and two admin
 * pages under the same navigation with visibly different-sized buttons. It is
 * what happens when a class list is copied from whichever file was open —
 * invisible to whoever writes the page, obvious to whoever looks at two of
 * them. src/lib/ui.ts holds the four shapes now.
 *
 * Matched on the filled pill with a label on it, because that is the one that
 * was drifting: `rounded-full`, a solid `bg-ink`, and `text-page` for the
 * words. A bordered button is not a shape people copy wrongly, and a class
 * with a slash in it is a translucent overlay — the corner the heart sits in,
 * the pill the rating sits in — which is a different thing that happens to be
 * round. Those live on the scrim tokens now (lib/ui.ts), so they would not
 * match this in any case; the negative lookahead stays because the rule is
 * about the shape, not about which token is current this month.
 */
const HAND_ROLLED_BUTTON = /rounded-full[^"'`]*\bbg-ink(?!\/)\b[^"'`]*\btext-page\b/;

const problems = [];
let scanned = 0;

for (const file of walk('src')) {
    // globals.css is where the palette is allowed to be literal — it is the
    // one file that defines the tokens.
    if (file.endsWith('globals.css')) continue;

    scanned += 1;
    const lines = readFileSync(file, 'utf8').split('\n');

    // src/lib/ui.ts is where the shapes are allowed to be written out — it is
    // the file that defines them.
    if (!file.endsWith(join('lib', 'ui.ts'))) {
        lines.forEach((line, index) => {
            if (!HAND_ROLLED_BUTTON.test(line)) return;

            problems.push(
                `${relative('.', file)}:${index + 1}  a primary button written out by hand\n` +
                '    Use buttonPrimary, buttonPrimarySmall or buttonDanger from src/lib/ui.ts,\n' +
                '    or add the shape there if this one is genuinely different.'
            );
        });
    }

    /*
     * The phone's visible height is dvh, not vh: on an iPhone Safari's toolbar
     * floats over the bottom of the vh screen, and a sheet anchored there had
     * its last rows under it (work #52). A dialog over the whole screen is
     * `fixed inset-x-0 top-0 h-[100dvh]`, never `fixed inset-0` with its
     * content at the bottom.
     */
    lines.forEach((line, index) => {
        const where = `${relative('.', file)}:${index + 1}`;
        if (/(?:max-h|h|min-h)-\[\d+vh\]/.test(line)) {
            problems.push(`${where}  a height in vh\n    Use dvh ([85dvh]): on a phone vh reaches under the browser's toolbar.`);
        }
        // The page behind a dialog: `overflow` on <body> holds nothing, because <html> has one of its own (globals.css).
        if (/\.style\.overflow\s*=/.test(line) && !file.endsWith('useScrollLock.ts')) {
            problems.push(`${where}  a scroll lock of its own\n    Use useScrollLock from src/components/ui/useScrollLock.ts: on <body> it does nothing.`);
        }
        // A date or time written by the browser's own clock: the server writes it in UTC, the browser in
        // German time, and the page fails to hydrate (React #418, work #56). lib/formatDate writes both alike.
        if (/\.toLocale(?:String|DateString|TimeString)\(/.test(line) && !/^\s*(?:\/\/|\*)/.test(line) && !/timeZone:/.test(line) && !file.endsWith(join('lib', 'formatDate.ts'))) {
            problems.push(`${where}  a date written with toLocale…String()\n    Use formatDate or formatDateTime from src/lib/formatDate.ts: one time zone on the server and in the browser.`);
        }
        // The same for a formatter of its own: its options name the time zone (within the next few lines).
        if (/new Intl\.DateTimeFormat\(/.test(line) && !lines.slice(index, index + 8).some((next) => /timeZone:/.test(next))) {
            problems.push(`${where}  an Intl.DateTimeFormat with no timeZone\n    Add timeZone: 'Europe/Berlin', or use src/lib/formatDate.ts: the server writes UTC, the browser German time.`);
        }
        // A file picker is our own button over a hidden input (D2 B14): the browser draws its own in its own
        // language ("Choose File / No file chosen"). The class is on the input's own line or the few below it.
        if (/type="file"/.test(line) && !lines.slice(Math.max(0, index - 3), index + 16).some((l) => /\bsr-only\b/.test(l))) {
            problems.push(`${where}  a file input drawn by the browser\n    Put it sr-only inside a <label> styled as a button, with a status line for the chosen file.`);
        }
        // An empty state is <EmptyState> with its next step (D2 B11): a lone centred sentence was a dead end. One
        // that already carries its way out (a link or button in it) may stay as it is.
        if (/<p className="[^"]*\bpy-(?:1[2-9]|2\d)\b[^"]*\btext-center\b/.test(line)) {
            const block = lines.slice(index, index + 12).join('\n');
            const body = block.slice(0, block.indexOf('</p>') === -1 ? undefined : block.indexOf('</p>'));
            if (!/<Link\b|<button\b/.test(body))
                problems.push(`${where}  an empty state without a next step\n    Use <EmptyState text hint action> from src/components/ui/EmptyState.tsx.`);
        }
        // A page heading carries its rule; a first section with border-t right under it drew a second (D6 R1-21).
        if (line.includes('{pageHeading}')) {
            const next = lines
                .slice(index + 1, index + 14)
                .map((text) => text.trim())
                .find((text) => text && !/^(\{\/\*|\*|\/\/)/.test(text) && !/\*\/\}$/.test(text) && !/^<\/h1>$/.test(text));
            if (next && /\bborder-t\b/.test(next))
                problems.push(`${where}  two rules under the page heading\n    The heading (pageHeading) has its rule; drop border-t on what follows it.`);
        }
        // The same, written as a bare sentence: "Noch keine Geräte." at the top left, without what comes next
        // (D6 R1-17). A paragraph holding nothing but a "none"/"no…"/"empty…" text is an empty state too.
        // One followed by its way out (a button, a link, a component) is fine; a passing remark inside a section
        // ("no match", "no keys yet" over the form that adds one) says why with `empty-ok:` in the tag.
        if (
            /<p\b[^>]*>\s*\{t\('(?:none|no[A-Z]\w*|empty\w*)'\)\}\s*<\/p>/.test(line) &&
            !/empty-ok:/.test(line) &&
            !/<(?:[A-Z]|button\b|Link\b)/.test(lines.slice(index + 1, index + 7).join('\n'))
        )
            problems.push(`${where}  an empty state as a bare sentence\n    Use <EmptyState text hint action> from src/components/ui/EmptyState.tsx.`);
        // Something that removes is red before the pointer reaches it (D2 B18): "Delete" in the recipe list looked
        // like "Edit" until hovered, while "Empty list" was red. Applies to worded actions (underlined); a row's ×
        // in an editor stays quiet.
        if (/\bunderline\b/.test(line) && /\bhover:text-danger\b/.test(line)) {
            problems.push(`${where}  a removing action that is red only on hover\n    Give it text-danger: on a phone there is no hover.`);
        }
        // One role, one look (D2 B10): the paragraph right under a page's h1 is its lead. It was serif on five pages
        // and sans on two. A notice (role=alert/status) there is not a lead.
        if (/<h1\b/.test(line)) {
            const after = lines.slice(index + 1, index + 5);
            const close = after.findIndex((l) => /<\/h1>/.test(l));
            const next = after.slice(close + 1).find((l) => /<p\b/.test(l));
            // Not leads: a notice, a meta line (uppercase), a boxed message, a design of its own (mail, print, menu card).
            const own = /role=|\buppercase\b|\bborder\b|style=|styles\.|print-|lead-ok:/.test(next ?? '');
            if (next && !/\blead\b/.test(next) && !own && !file.includes(`${join('src', 'lib')}`))
                problems.push(`${where}  the sentence under the h1 is not set as a lead\n    Use lead from src/lib/ui.ts (or PageHeader's intro).`);
        }
        // A route handler that answers and leaves work running (D3 #7): on Vercel the function may stop with the
        // response, and the mail or write with it. after() from next/server waits for it.
        if (file.includes(join('src', 'app', 'api')) && /^\s*void [a-zA-Z_]\w*(\.\w+)*\(/.test(line)) {
            problems.push(`${where}  work left running after the answer\n    Wrap it in after(() => …) from next/server.`);
        }
        // The edge of something to press is a control's edge (D6 R1-1, WCAG 1.4.11): --color-line is decoration and
        // measured 1.1:1, --color-control is held at 3:1 by check:contrast. A card that is a link may keep the quiet
        // line; its text says what it is.
        if (/\bborder-line\b/.test(line) && !/\bborder-[tblrxy]\b|divide-line/.test(line)) {
            let k = index;
            while (k >= 0 && !/<\w/.test(lines[k])) k -= 1;
            const tag = k >= 0 ? /<(\w+)/.exec(lines[k])[1] : '';
            if (['button', 'label', 'summary', 'select', 'a'].includes(tag) || (/hover:border-ink/.test(line) && tag !== 'li' && tag !== 'Link'))
                problems.push(`${where}  a control drawn with --color-line\n    Use border-control: a pressable edge needs 3:1.`);
        }
        // One search field (D2 B21): a line with a magnifier, from src/components/ui/SearchField.tsx.
        if (/type="search"/.test(line) && !file.endsWith(join('ui', 'SearchField.tsx'))) {
            problems.push(`${where}  a search field of its own\n    Use <SearchField> from src/components/ui/SearchField.tsx.`);
        }
        // Help under a field is one size: hint (text-sm), never text-xs.
        if (/<p className="[^"]*\btext-xs\b[^"]*\btext-muted\b[^"]*">\{t\('\w*Hint'\)\}/.test(line)) {
            problems.push(`${where}  a field's help in text-xs\n    Use hint from src/lib/ui.ts.`);
        }
        if (/fixed inset-0\b[^"'`]*\b(?:items-end|bottom-0)/.test(line)) {
            problems.push(`${where}  a dialog anchored to the bottom of fixed inset-0\n    Use fixed inset-x-0 top-0 h-[100dvh]: on an iPhone the bottom of inset-0 is under Safari's toolbar.`);
        }
    });

    lines.forEach((line, index) => {
        for (const match of line.matchAll(LITERAL)) {
            problems.push(
                `${relative('.', file)}:${index + 1}  ${match[0]}\n` +
                `    Use ${suggestionFor(match[0])} instead, so it follows dark mode and gets measured.`
            );
        }
    });
}


/**
 * A page that acts on a mailed link has to check it before drawing the form.
 *
 * Both of them did not. The reset page rendered the password fields whatever
 * state the link was in and only said "this link is no longer valid" after
 * somebody had invented a password and typed it twice. The registration page
 * was worse: it checked only that an `invite` parameter existed, so a spent
 * invitation cost four fields of typing before it said no.
 *
 * A form is a promise that filling it in will do something. The way that
 * promise gets broken again is somebody moving the form back into the page to
 * "simplify" it — at which point the page needs `'use client'`, the check
 * cannot run on the server any more, and nothing else notices.
 *
 * So: these pages stay server components, and they consult lib/linkState.
 */
const LINK_PAGES = [
    ['src/app/[locale]/reset/page.tsx', 'linkState'],
    ['src/app/[locale]/register/page.tsx', 'inviteLinkState'],
];

/**
 * The one page that guards itself.
 *
 * `pathAccess` answers 'recipe' for `/en/recipe/<slug>`, meaning the proxy
 * steps aside because only the row knows whether it is public. Everywhere else
 * in this application, a page being reachable is decided in one file that is
 * tested; here it is decided in the page, and if the page ever stops deciding,
 * every private recipe in the cookbook is readable by anybody who knows a slug
 * — with no error, no log line and nothing on screen to notice.
 *
 * So the page has to keep both halves: it reads `isPublic`, and it sends
 * somebody without an account away.
 */
const SELF_GUARDED = [
    ['src/app/[locale]/recipe/[slug]/page.tsx', ['isPublic', 'redirect(']],
];

for (const [page, needles] of SELF_GUARDED) {
    let text;

    try {
        text = readFileSync(page, 'utf8');
    } catch {
        problems.push(`${page} is missing, and it is the page that guards itself.`);
        continue;
    }

    for (const needle of needles) {
        if (text.includes(needle)) continue;

        problems.push(
            `${page} no longer contains \`${needle}\`.\n` +
            "    accessRules lets this path through on the understanding that the page\n" +
            '    checks the recipe itself. Without that check every private recipe is\n' +
            '    readable by anybody who knows a slug, and nothing says so.'
        );
    }
}

for (const [page, helper] of LINK_PAGES) {
    let text;

    try {
        text = readFileSync(page, 'utf8');
    } catch {
        problems.push(`${page} is missing, and it is the page that checks a mailed link.`);
        continue;
    }

    if (/^\s*'use client'/m.test(text)) {
        problems.push(
            `${page} is a client component.\n` +
            '    It has to stay on the server: the link is checked before the form is\n' +
            '    drawn, and a client component cannot do that without a round trip.'
        );
    }

    if (!text.includes(helper)) {
        problems.push(
            `${page} does not call ${helper}().\n` +
            '    Without it the form is shown for a link that has already been used,\n' +
            '    and the person finds out only after filling it in.'
        );
    }
}

if (problems.length > 0) {
    console.error('Design rules:\n');
    for (const problem of problems) console.error(`  ${problem}\n`);
    process.exit(1);
}

console.log(
    `check:ui-rules — ${scanned} files, no colours outside the tokens, ` +
    'no primary buttons outside lib/ui, both link pages check before they ask, ' +
    'and the recipe page still guards itself.'
);
