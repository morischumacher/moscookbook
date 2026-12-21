/** Where a printed QR code goes (LOOP-3 G5): the access table, row by row. */
import { readFileSync } from 'node:fs';
import { suite, check, equal } from './harness';
import { qrDestination, qrLocale, qrUrl, generateQrCode, QR_CODE_SHAPE, type QrFacts } from '../src/lib/qrLink';
import { qrMatrix } from '../src/lib/qrSvg';
import { pathAccess } from '../src/lib/accessRules';

const TOKEN = 'AbCdEfGhIjKlMnOpQrStUv';
const link = { kind: 'collection', mode: 'share', shareToken: TOKEN };
const two = { shareToken: TOKEN, recipeSlugs: ['chilioel', 'sesame-noodles'] };

export default function qrLinkTests() {
    suite('qr: where a scan goes');
    const rows: [string, QrFacts, string | null][] = [
        ['a shared collection: its page', { link, collection: two }, `c/${TOKEN}`],
        ['with one recipe: straight to it', { link, collection: { shareToken: TOKEN, recipeSlugs: ['furikake'] } }, `c/${TOKEN}/r/furikake`],
        ['an empty one: its page', { link, collection: { shareToken: TOKEN, recipeSlugs: [] } }, `c/${TOKEN}`],
        ['the link taken back', { link, collection: { ...two, shareToken: null } }, null],
        ['taken back and made again: old labels stay invalid', { link, collection: { ...two, shareToken: 'ZzZzZzZzZzZzZzZzZzZzZz' } }, null],
        ['the collection deleted', { link, collection: null }, null],
        ['an unknown code', { link: null, collection: null }, null],
        ['a code without a token', { link: { ...link, shareToken: null }, collection: two }, null],
        ['a kind this version does not know', { link: { ...link, kind: 'recipe' }, collection: two }, null],
        ['a mode this version does not know', { link: { ...link, mode: 'normal' }, collection: two }, null],
    ];
    for (const [name, facts, expected] of rows) equal(name, qrDestination(facts), expected);

    suite('qr: language and address');
    equal('German browser', qrLocale('de-DE,de;q=0.9,en;q=0.8'), 'de');
    equal('English browser', qrLocale('en-GB,en;q=0.9'), 'en');
    equal('neither: German', qrLocale('fr-FR,fr;q=0.9'), 'de');
    equal('no header: German', qrLocale(null), 'de');
    equal('the printed address', qrUrl('https://moscookbook.com/', 'Ab3dE5gH'), 'https://moscookbook.com/q/Ab3dE5gH');

    suite('qr: codes');
    const codes = new Set(Array.from({ length: 200 }, generateQrCode));
    check('random and of the right shape', [...codes].every((code) => QR_CODE_SHAPE.test(code)) && codes.size === 200);
    equal('a printed address stays at version 4 (33 modules)', qrMatrix(qrUrl('https://moscookbook.com', generateQrCode())).size, 33);

    suite('qr: wiring');
    const route = readFileSync('src/app/q/[code]/route.ts', 'utf8');
    check('the short route sends a relative Location, never another host', /Location: path/.test(route) && !/getSiteUrl|req\.url/.test(route));
    check('and sets no cookie', !/cookie/i.test(route.replace(/Sets no cookie/i, '')));
    check('it logs the outcome, never the code', /logInfo\('qr scan', \{ kind: destination \? 'found' : 'gone' \}\)/.test(route) && !/logInfo\([^)]*code/.test(route));
    equal('the gone page needs no account', pathAccess('/de/q/Ab3dE5gH'), 'open');
    equal('the short route is not a localised page', pathAccess('/q/Ab3dE5gH'), 'unmatched');
}
