import zlib from 'node:zlib';

/**
 * A picture without what it says about the person who took it: place (GPS), device, time, names, comments – EXIF,
 * XMP, IPTC and text chunks (Moritz, 2026-12-07; D3). Applied to every stored upload (normaliseUpload, captures).
 *
 * Kept is what the picture needs to look right: the colour profile, the JPEG's JFIF/Adobe headers, and the one
 * EXIF value a phone photo depends on – its orientation, written again on its own, or the photo would be stored
 * sideways. No new dependency: segment and chunk surgery on the formats' fixed structures, no decoding, so the
 * pixels are untouched. Anything that does not parse is returned as it came – never thrown on, never half cut.
 */

/** JPEG markers that go: APP1 (EXIF, XMP), APP3–APP13 (incl. Photoshop/IPTC), APP15, and comments. */
function dropsJpegSegment(marker: number): boolean {
    if (marker === 0xe1 || marker === 0xfe || marker === 0xef) return true;
    return marker >= 0xe3 && marker <= 0xed;
}

/** The orientation in an EXIF APP1 body ("Exif\0\0" + TIFF), or null. */
function exifOrientation(body: Buffer): number | null {
    if (body.length < 14 || body.toString('latin1', 0, 6) !== 'Exif\0\0') return null;
    const tiff = body.subarray(6);
    const order = tiff.toString('latin1', 0, 2);
    if (order !== 'II' && order !== 'MM') return null;
    const le = order === 'II';
    const u16 = (at: number) => (le ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
    const u32 = (at: number) => (le ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
    const ifd = u32(4);
    const count = u16(ifd);
    for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (u16(entry) === 0x0112) {
            const value = u16(entry + 8);
            return value >= 1 && value <= 8 ? value : null;
        }
    }
    return null;
}

/** A minimal big-endian TIFF block holding only the orientation – the body of an EXIF block. */
function orientationTiff(orientation: number): Buffer {
    return Buffer.from([
        0x4d,
        0x4d,
        0x00,
        0x2a,
        0,
        0,
        0,
        8, // big-endian TIFF, IFD0 at 8
        0,
        1, // one entry
        0x01,
        0x12,
        0,
        3,
        0,
        0,
        0,
        1,
        0,
        orientation,
        0,
        0, // Orientation, SHORT, 1, value
        0,
        0,
        0,
        0, // no next IFD
    ]);
}

/** A JPEG APP1 segment holding only the orientation. */
function orientationSegment(orientation: number): Buffer {
    const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), orientationTiff(orientation)]);
    const length = Buffer.alloc(2);
    length.writeUInt16BE(body.length + 2);
    return Buffer.concat([Buffer.from([0xff, 0xe1]), length, body]);
}

/** The orientation in a bare TIFF block (PNG eXIf, WebP EXIF), or null. */
function tiffOrientation(tiff: Buffer): number | null {
    try {
        return exifOrientation(Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]));
    } catch {
        return null;
    }
}

/** A turned picture's orientation, if it has to be kept. */
const turned = (orientation: number | null): orientation is number => orientation !== null && orientation !== 1;

function stripJpeg(buffer: Buffer): Buffer {
    const kept: Buffer[] = [buffer.subarray(0, 2)];
    let orientation: number | null = null;
    let dropped = false;
    let afterJfif = 1; // where the orientation goes: after SOI, or after the JFIF APP0 if there is one
    let i = 2;
    while (i < buffer.length) {
        if (buffer[i] !== 0xff) return buffer;
        let at = i;
        while (buffer[at + 1] === 0xff) at += 1; // fill bytes
        const marker = buffer[at + 1];
        if (marker === undefined) return buffer;
        // Start of scan or end: the rest is picture data, copied as it is.
        if (marker === 0xda || marker === 0xd9) {
            kept.push(buffer.subarray(i));
            break;
        }
        if ((marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
            kept.push(buffer.subarray(i, at + 2));
            i = at + 2;
            continue;
        }
        if (at + 4 > buffer.length) return buffer;
        const end = at + 2 + buffer.readUInt16BE(at + 2);
        if (end > buffer.length || end < at + 4) return buffer;
        const segment = buffer.subarray(i, end);
        if (dropsJpegSegment(marker)) {
            dropped = true;
            if (marker === 0xe1 && orientation === null) {
                try {
                    orientation = exifOrientation(buffer.subarray(at + 4, end));
                } catch {
                    orientation = null;
                }
            }
        } else {
            kept.push(segment);
            if (marker === 0xe0 && kept.length === 2) afterJfif = 2;
        }
        i = end;
    }
    if (!dropped) return buffer;
    if (turned(orientation)) kept.splice(afterJfif, 0, orientationSegment(orientation));
    return Buffer.concat(kept);
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_DROPPED = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

function pngChunk(type: string, data: Buffer): Buffer {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const typed = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(typed));
    return Buffer.concat([head, typed, crc]);
}

function stripPng(buffer: Buffer): Buffer {
    const kept: Buffer[] = [buffer.subarray(0, 8)];
    let dropped = false;
    let orientation: number | null = null;
    let i = 8;
    while (i < buffer.length) {
        if (i + 12 > buffer.length) return buffer;
        const end = i + 12 + buffer.readUInt32BE(i);
        if (end > buffer.length) return buffer;
        const type = buffer.toString('latin1', i + 4, i + 8);
        if (PNG_DROPPED.has(type)) {
            dropped = true;
            if (type === 'eXIf') orientation = tiffOrientation(buffer.subarray(i + 8, end - 4));
        } else kept.push(buffer.subarray(i, end));
        i = end;
        if (type === 'IEND') break;
    }
    if (!dropped) return buffer;
    // eXIf may stand anywhere before the image data; right after the header is the simplest such place.
    if (turned(orientation) && kept.length > 1) kept.splice(2, 0, pngChunk('eXIf', orientationTiff(orientation)));
    return Buffer.concat(kept);
}

function stripWebp(buffer: Buffer): Buffer {
    const kept: Buffer[] = [];
    let dropped = false;
    let orientation: number | null = null;
    let flags = -1; // where the VP8X flags byte sits in `kept`
    let i = 12;
    while (i < buffer.length) {
        if (i + 8 > buffer.length) return buffer;
        const size = buffer.readUInt32LE(i + 4);
        const end = i + 8 + size + (size % 2);
        if (end > buffer.length) return buffer;
        const type = buffer.toString('latin1', i, i + 4);
        if (type === 'EXIF' || type === 'XMP ') {
            dropped = true;
            if (type === 'EXIF') orientation = tiffOrientation(buffer.subarray(i + 8, i + 8 + size));
        } else if (type === 'VP8X') {
            const chunk = Buffer.from(buffer.subarray(i, end));
            chunk[8] &= ~0x0c; // no longer announces EXIF (0x08) or XMP (0x04)
            flags = kept.length;
            kept.push(chunk);
        } else kept.push(buffer.subarray(i, end));
        i = end;
    }
    if (!dropped) return buffer;
    // A turned picture keeps its orientation: an EXIF chunk after the frame data, announced in the flags.
    if (turned(orientation) && flags >= 0) {
        const tiff = orientationTiff(orientation);
        const head = Buffer.alloc(8);
        head.write('EXIF', 0, 'latin1');
        head.writeUInt32LE(tiff.length, 4);
        kept.push(Buffer.concat([head, tiff, Buffer.alloc(tiff.length % 2)]));
        kept[flags][8] |= 0x08;
    }
    const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...kept]);
    const size = Buffer.alloc(4);
    size.writeUInt32LE(body.length);
    return Buffer.concat([Buffer.from('RIFF', 'latin1'), size, body]);
}

/** The same picture without personal metadata; other formats (GIF, AVIF, HEIC) as they came. */
export function stripImageMetadata(buffer: Buffer): Buffer {
    try {
        if (buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8) return stripJpeg(buffer);
        if (buffer.length > 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return stripPng(buffer);
        if (
            buffer.length > 12 &&
            buffer.toString('latin1', 0, 4) === 'RIFF' &&
            buffer.toString('latin1', 8, 12) === 'WEBP'
        )
            return stripWebp(buffer);
    } catch {
        // A file this cannot read is stored as it came rather than refused or broken.
    }
    return buffer;
}
