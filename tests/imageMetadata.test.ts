/**
 * Pictures lose what they say about the person – place (GPS), device, time, comments – before they are stored
 * (Moritz, 2026-12-07; D3 finding 5). What the picture needs to look right stays: the orientation, the colour profile.
 */
import zlib from 'node:zlib';
import { suite, check, equal } from './harness';
import { stripImageMetadata } from '../src/lib/imageMetadata';

const bytes = (...parts: (number[] | Buffer | string)[]) =>
    Buffer.concat(
        parts.map((p) => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.isBuffer(p) ? p : Buffer.from(p)))
    );
const u16 = (n: number) => [n >> 8, n & 0xff];
const u32be = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const u32le = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const segment = (marker: number, body: Buffer) => bytes([0xff, marker], u16(body.length + 2), body);

/** A big-endian EXIF block: orientation, a camera model, and a GPS IFD with a position. */
function exif(orientation: number): Buffer {
    // IFD0 at 8: 3 entries – Orientation, Model (ASCII at 50), GPSInfo pointer (→ 60)
    const ifd0 = bytes(
        u16(3),
        u16(0x0112),
        u16(3),
        u32be(1),
        u16(orientation),
        [0, 0],
        u16(0x0110),
        u16(2),
        u32be(8),
        u32be(50),
        u16(0x8825),
        u16(4),
        u32be(1),
        u32be(60),
        u32be(0)
    );
    const model = Buffer.from('PHONE-X\0', 'latin1');
    const gps = bytes(u16(1), u16(0x0002), u16(5), u32be(3), u32be(80), u32be(0), 'GPS-52.5200N-13.4050E');
    const tiff = bytes('MM', u16(42), u32be(8), ifd0);
    const pad = (b: Buffer, to: number) => bytes(b, Buffer.alloc(Math.max(0, to - b.length)));
    return bytes('Exif\0\0', pad(bytes(pad(tiff, 50), model), 60), gps);
}

const SCAN = bytes([0xff, 0xda], u16(8), [1, 1, 0, 0, 0x3f, 0], [0x12, 0x34, 0xff, 0x00, 0x56], [0xff, 0xd9]);
const jpeg = bytes(
    [0xff, 0xd8],
    segment(0xe0, bytes('JFIF\0', [1, 1, 0, 0, 1, 0, 1, 0, 0])),
    segment(0xe1, exif(6)),
    segment(0xe1, bytes('http://ns.adobe.com/xap/1.0/\0', '<x:xmpmeta>GPS-52.5200N</x:xmpmeta>')),
    segment(0xe2, bytes('ICC_PROFILE\0', [1, 1], 'sRGB-profile')),
    segment(0xed, bytes('Photoshop 3.0\0', 'IPTC-City-Berlin')),
    segment(0xfe, bytes('Taken at home, GPS-52.5200N')),
    segment(0xdb, Buffer.alloc(65, 1)),
    SCAN
);

export default function imageMetadataTests() {
    suite('picture metadata: JPEG');
    const out = stripImageMetadata(jpeg);
    const text = out.toString('latin1');
    check('no position left (EXIF GPS, XMP, IPTC, comment)', !/GPS-52|IPTC-City|Taken at home/.test(text));
    check('no camera model left', !text.includes('PHONE-X'));
    check('no XMP left', !text.includes('xmpmeta'));
    check('the colour profile stays', text.includes('ICC_PROFILE') && text.includes('sRGB-profile'));
    check('the JFIF header stays', text.includes('JFIF'));
    check('the picture data is untouched', out.subarray(out.length - SCAN.length).equals(SCAN));
    check('still a JPEG', out[0] === 0xff && out[1] === 0xd8);
    const app1 = out.indexOf(Buffer.from('Exif\0\0', 'latin1'));
    check('the orientation is written again', app1 > 0);
    const tiff = out.subarray(app1 + 6);
    equal(
        '…as orientation 6 (turned), the only entry',
        [tiff.readUInt16BE(8), tiff.readUInt16BE(10), tiff.readUInt16BE(18)],
        [1, 0x0112, 6]
    );
    const upright = bytes([0xff, 0xd8], segment(0xe1, exif(1)), SCAN);
    check('upright: no EXIF at all', !stripImageMetadata(upright).toString('latin1').includes('Exif'));
    const plain = bytes([0xff, 0xd8], segment(0xdb, Buffer.alloc(65, 1)), SCAN);
    check('nothing to remove: the same bytes', stripImageMetadata(plain).equals(plain));
    const littleEndian = bytes(
        'Exif\0\0',
        'II',
        [42, 0],
        u32le(8),
        [1, 0],
        [0x12, 0x01],
        [3, 0],
        u32le(1),
        [8, 0, 0, 0],
        u32le(0)
    );
    const turnedLe = stripImageMetadata(bytes([0xff, 0xd8], segment(0xe1, littleEndian), SCAN));
    const le = turnedLe.subarray(turnedLe.indexOf(Buffer.from('Exif\0\0', 'latin1')) + 6);
    equal('a little-endian orientation is read too', le.readUInt16BE(18), 8);
    const broken = bytes([0xff, 0xd8], [0xff, 0xe1, 0xff, 0xff], 'short');
    check('a broken file is left as it was, never thrown on', stripImageMetadata(broken).equals(broken));

    suite('picture metadata: PNG');
    const chunk = (type: string, data: Buffer | string) =>
        bytes(u32be(Buffer.byteLength(data)), type, data, [0, 0, 0, 0]);
    const png = bytes(
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
        chunk('IHDR', Buffer.alloc(13)),
        chunk('iCCP', 'sRGB-profile'),
        chunk('tEXt', 'Location\0GPS-52.5200N'),
        chunk('eXIf', exif(1).subarray(6)),
        chunk('iTXt', 'XML:com.adobe.xmp\0\0\0\0\0GPS-52'),
        chunk('zTXt', 'Comment\0\0x'),
        chunk('tIME', Buffer.alloc(7)),
        chunk('IDAT', 'pixels'),
        chunk('IEND', '')
    );
    const pngOut = stripImageMetadata(png).toString('latin1');
    check('no text, EXIF or time chunks', !/GPS-52|PHONE-X|tEXt|iTXt|zTXt|eXIf|tIME/.test(pngOut));
    check(
        'header, colour profile, pixels and end stay',
        ['IHDR', 'iCCP', 'IDAT', 'pixels', 'IEND'].every((s) => pngOut.includes(s))
    );

    suite('picture metadata: WebP');
    const riff = (...chunks: Buffer[]) => {
        const body = bytes('WEBP', ...chunks);
        return bytes('RIFF', u32le(body.length), body);
    };
    const wchunk = (type: string, data: Buffer | string) => {
        const b = Buffer.from(data as string, typeof data === 'string' ? 'latin1' : undefined);
        return bytes(type, u32le(b.length), b, b.length % 2 ? [0] : []);
    };
    const vp8x = wchunk('VP8X', Buffer.from([0x2c, 0, 0, 0, 9, 0, 0, 9, 0, 0])); // ICC (0x20) | EXIF (0x08) | XMP (0x04)
    const webp = riff(
        vp8x,
        wchunk('ICCP', 'sRGB-profile'),
        wchunk('VP8 ', 'frame'),
        wchunk('EXIF', exif(1).subarray(6)),
        wchunk('XMP ', 'GPS-52.5200N')
    );
    const webpOut = stripImageMetadata(webp);
    const webpText = webpOut.toString('latin1');
    check('no EXIF or XMP chunk', !/GPS-52|PHONE-X|EXIF|XMP /.test(webpText));
    check('colour profile and frame stay', webpText.includes('ICCP') && webpText.includes('frame'));
    equal('the flags no longer announce EXIF or XMP', webpOut[20] & 0x0c, 0);
    equal('…but still the colour profile', webpOut[20] & 0x20, 0x20);
    equal('the RIFF size fits again', webpOut.readUInt32LE(4), webpOut.length - 8);

    suite('picture metadata: orientation in PNG and WebP');
    const turnedPng = stripImageMetadata(
        bytes(
            [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
            chunk('IHDR', Buffer.alloc(13)),
            chunk('eXIf', exif(6).subarray(6)),
            chunk('IDAT', 'pixels'),
            chunk('IEND', '')
        )
    );
    const at = turnedPng.indexOf(Buffer.from('eXIf', 'latin1'));
    check('a turned PNG keeps an eXIf chunk', at > 0);
    const pngTiff = turnedPng.subarray(at + 4);
    equal(
        '…with only its orientation',
        [pngTiff.readUInt16BE(8), pngTiff.readUInt16BE(10), pngTiff.readUInt16BE(18)],
        [1, 0x0112, 6]
    );
    check('…and no position', !turnedPng.toString('latin1').includes('GPS-52'));
    const crc = turnedPng.readUInt32BE(at + 4 + turnedPng.readUInt32BE(at - 4));
    equal('…with a correct checksum', crc, zlib.crc32(turnedPng.subarray(at, at + 4 + turnedPng.readUInt32BE(at - 4))));
    const turnedWebp = stripImageMetadata(riff(vp8x, wchunk('VP8 ', 'frame'), wchunk('EXIF', exif(6).subarray(6))));
    const w = turnedWebp.indexOf(Buffer.from('EXIF', 'latin1'));
    check('a turned WebP keeps an EXIF chunk', w > 0);
    equal('…with only its orientation', turnedWebp.subarray(w + 8).readUInt16BE(18), 6);
    equal('…announced in the flags', turnedWebp[20] & 0x08, 0x08);
    check('…and no position', !turnedWebp.toString('latin1').includes('GPS-52'));
    equal('…and the RIFF size fits', turnedWebp.readUInt32LE(4), turnedWebp.length - 8);

    suite('picture metadata: others');
    const gif = Buffer.from('GIF89a......', 'latin1');
    check('a GIF passes as it is', stripImageMetadata(gif).equals(gif));
}
