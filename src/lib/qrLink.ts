import { randomInt } from 'node:crypto';

/**
 * The short address in a printed QR code: `/q/<code>` (LOOP-3).
 *
 * The code holds neither the page nor the share token. The server decides on
 * every scan where it goes, which is what makes paper safe to hand out: a
 * renamed collection still answers, and a link taken back stops every label at
 * once. See the `QrLink` model.
 *
 * The decision itself is pure (`qrDestination`) and tested row by row; the
 * database only supplies the facts.
 */

/** 8 characters of base62: 47 bits, and the code stays at version 4 (33 modules) at level H. */
export const QR_CODE_LENGTH = 8;
export const QR_CODE_SHAPE = /^[A-Za-z0-9]{8}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function generateQrCode(): string {
    let code = '';
    for (let index = 0; index < QR_CODE_LENGTH; index++) code += ALPHABET[randomInt(ALPHABET.length)];
    return code;
}

export type QrKind = 'collection';
export type QrMode = 'share';

/** What a scan needs to know about the link and its target, read from the database. */
export interface QrFacts {
    link: { kind: string; mode: string; shareToken: string | null } | null;
    /** The collection the link points at, or null when it is gone. */
    collection: {
        shareToken: string | null;
        /** Slugs of the recipes a share link shows (no drafts, nothing "only me"), in order. */
        recipeSlugs: string[];
    } | null;
}

/**
 * Where a scan goes, without the locale: `c/<token>` or `c/<token>/r/<slug>`,
 * or null for "this code is no longer valid" — unknown, deleted and taken
 * back all look the same, so a code says nothing about what used to be there.
 *
 * - The share token must still be the one the code was made with. A link
 *   taken back and made again is a new token, and old labels stay invalid.
 * - A collection with exactly one recipe opens that recipe: a jar of furikake
 *   needs its recipe, not a page with one tile on it.
 */
export function qrDestination(facts: QrFacts): string | null {
    const { link, collection } = facts;
    if (!link || link.kind !== 'collection' || link.mode !== 'share') return null;
    if (!collection || !link.shareToken || collection.shareToken !== link.shareToken) return null;
    const token = collection.shareToken;
    if (collection.recipeSlugs.length === 1) return `c/${token}/r/${collection.recipeSlugs[0]}`;
    return `c/${token}`;
}

/**
 * The language of the page a scan lands on: the first of de/en the browser
 * asks for, German otherwise — the gifts are given in Germany.
 */
export function qrLocale(acceptLanguage: string | null): 'de' | 'en' {
    for (const part of (acceptLanguage ?? '').split(',')) {
        const tag = part.split(';')[0].trim().toLowerCase();
        if (tag.startsWith('de')) return 'de';
        if (tag.startsWith('en')) return 'en';
    }
    return 'de';
}

/** The address printed in the code. */
export function qrUrl(siteUrl: string, code: string): string {
    return `${siteUrl.replace(/\/$/, '')}/q/${code}`;
}
