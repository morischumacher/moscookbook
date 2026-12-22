/** The QR drawing (LOOP-3 G3): colours, quiet zone, oyster, sizes. Read-back is check:qr. */
import { suite, check, equal } from './harness';
import { qrSvg, qrLabelSvg, qrMatrix, logoModules, QR_COLORS, QUIET_ZONE, MAX_LOGO_SHARE, LABEL_CODE_SHARE, CAPTION_MAX } from '../src/lib/qrSvg';
import { APP_NAME } from '../src/lib/brand';
import { QR_SIZES_CM, pngWidth } from '../src/lib/qrOptions';

const URL_IN_CODE = 'https://moscookbook.com/q/Ab3dE5gH';

export default function qrSvgTests() {
    suite('qr: the matrix');
    const matrix = qrMatrix(URL_IN_CODE);
    equal('version 4 for a short address at level H (33 modules)', matrix.size, 33);
    check('the top-left corner mark is dark at its corner', matrix.dark(0, 0));

    suite('qr: the drawing');
    const plain = qrSvg(URL_IN_CODE);
    equal('the same input draws the same code', qrSvg(URL_IN_CODE), plain);
    check('modules in ink', plain.includes(`fill="${QR_COLORS.ink}" shape-rendering="crispEdges"`));
    check('corners in the dark orange', plain.includes(`fill="${QR_COLORS.corner}"`));
    check('the bright orange only in the mark\'s square, never in a module path or corner', !/<path[^>]*fill="#FF4A0E"/.test(plain) && (plain.match(/#FF4A0E/g) ?? []).length === 1);
    check('a white ground under the code', plain.includes(`<rect width="${matrix.size + QUIET_ZONE * 2}" height="${matrix.size + QUIET_ZONE * 2}" fill="#FFFFFF"/>`));
    check('the quiet zone: no module starts inside the first four', !/M[0-3] /.test(plain) && !/M\d+ [0-3]h/.test(plain));
    check('the oyster stays under the limit', logoModules(matrix.size) / matrix.size <= MAX_LOGO_SHARE, logoModules(matrix.size));
    check('and centres (odd like the code)', logoModules(matrix.size) % 2 === matrix.size % 2);
    check('oyster off: no mark at all', !qrSvg(URL_IN_CODE, { logo: false }).includes('#FF4A0E'));
    check('a printed size is written in millimetres', qrSvg(URL_IN_CODE, { widthMm: 30 }).includes('width="30mm" height="30mm"'));

    suite('qr: the label');
    const label = qrLabelSvg(URL_IN_CODE, { caption: 'Crispy Chiliöl', kind: 'Sammlung', widthMm: 30 });
    check('the size means the code: a 3 cm code makes a wider label', label.includes(`width="${Number((30 / LABEL_CODE_SHARE).toFixed(3))}mm"`));
    check('the name under it', label.includes('>Crispy Chiliöl</text>'));
    check('the kind in capitals', label.includes('>SAMMLUNG</text>'));
    check('the app\'s name on top', label.includes(`>${APP_NAME.toUpperCase()}</text>`));
    check('text is escaped', qrLabelSvg(URL_IN_CODE, { caption: 'Salz & <Zitrone>' }).includes('Salz &#38; &#60;Zitrone&#62;'));
    check('a caption is cut at the limit', !qrLabelSvg(URL_IN_CODE, { caption: 'x'.repeat(CAPTION_MAX + 5) }).includes('x'.repeat(CAPTION_MAX + 1)));
    check('no caption, no text line', !qrLabelSvg(URL_IN_CODE, {}).includes('font-weight="600"'));

    suite('qr: what the dialog offers');
    equal('three sizes', [...QR_SIZES_CM], [3, 5, 8]);
    check('a PNG is at least 1200 px wide', QR_SIZES_CM.every((cm) => pngWidth(cm) >= 1200));
}
