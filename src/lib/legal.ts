/**
 * Where the imprint and privacy notice live (Loop 1 B4, homebase PLAN E14): on the homebase, momacher.com, which
 * has one page each for all of Mo's apps with a section per public app. The cookbook's own pages stay until that
 * site is online with both pages filled in – a link to a page that does not answer is worse than the old page.
 *
 * Switched on by setting LEGAL_ON_HOMEBASE once the outside check (Loop 1 C1) has seen
 * https://momacher.com/imprint and /privacy answer, filled. Then the footer links there and the old addresses
 * forward (308), same language.
 */
export const LEGAL_ON_HOMEBASE = false;

export const HOMEBASE_URL = 'https://momacher.com';

export type LegalPage = 'imprint' | 'privacy';

/** The homebase page: English at the root, German under /de (its own scheme, not the cookbook's). */
export function homebaseLegalUrl(page: LegalPage, locale: string): string {
    return `${HOMEBASE_URL}${locale === 'de' ? '/de' : ''}/${page}`;
}

/** Where the footer links: the cookbook's own page until the switch, then the homebase's. */
export function legalHref(page: LegalPage, locale: string, onHomebase = LEGAL_ON_HOMEBASE): string {
    return onHomebase ? homebaseLegalUrl(page, locale) : `/${page}`;
}
