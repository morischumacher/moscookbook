import { getSiteUrl } from './siteUrl';
import { APP_NAME } from './brand';

/**
 * Passkeys: signing in with Face ID, Touch ID or a password manager instead
 * of a password.
 *
 * A passkey is a key pair made on the device; the site keeps only the public
 * half, so there is nothing here worth stealing and nothing to phish — the
 * browser only ever offers a passkey to the site it was made for. The
 * password stays as the way in when no passkey is at hand.
 *
 * The one setting that matters is the relying party id: the domain a passkey
 * belongs to. It is the site's domain without `www.`, so that a passkey made
 * on www.moscookbook.com also works on moscookbook.com. It is derived from the
 * configured site address, never from the request, so a request with a
 * forged Host header cannot ask for a passkey that belongs to somewhere else.
 */

export const RP_NAME = APP_NAME;

/** How long a challenge may wait for its answer. */
export const CHALLENGE_MS = 5 * 60 * 1000;

export function relyingParty(requestOrigin: string | null = null): { rpID: string; origins: string[] } {
    const site = new URL(getSiteUrl());
    const host = site.hostname;

    // Local development: whichever port the server is on.
    if (host === 'localhost' || host === '127.0.0.1') {
        const local = requestOrigin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin) ? requestOrigin : site.origin;
        return { rpID: new URL(local).hostname, origins: [local] };
    }

    const rpID = host.replace(/^www\./, '');
    return { rpID, origins: [`https://${rpID}`, `https://www.${rpID}`] };
}

/** "iPhone · Safari" — enough to tell two passkeys in a list apart. */
export function deviceName(userAgent: string | null): string {
    const ua = userAgent ?? '';
    const device = /iPhone/.test(ua)
        ? 'iPhone'
        : /iPad/.test(ua)
          ? 'iPad'
          : /Android/.test(ua)
            ? 'Android'
            : /Macintosh|Mac OS X/.test(ua)
              ? 'Mac'
              : /Windows/.test(ua)
                ? 'Windows'
                : /Linux/.test(ua)
                  ? 'Linux'
                  : '';
    const browser = /Edg\//.test(ua)
        ? 'Edge'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Chrome\//.test(ua) || /CriOS\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : '';
    return [device, browser].filter(Boolean).join(' · ') || 'Passkey';
}

export type PasskeyPurpose = 'register' | 'login';
export interface OpenChallenge {
    challenge: string;
    purpose: PasskeyPurpose;
    at: number;
}

/**
 * How many challenges the cookie holds at once, across both purposes. More than one, because the login page asks
 * for one on load (the autofill waits with it), the button asks for the next, and a second tab or the account page
 * asks again – with only one, whichever came last spoiled the others: a "Passkey sign-in failed" that was nobody's
 * fault (D3). Few, because they live in the sealed cookie.
 */
export const OPEN_CHALLENGES = 4;

/** The cookie's challenges with a new one added: expired ones dropped, only the newest few kept. */
export function keepChallenge(
    stored: OpenChallenge[] | undefined,
    purpose: PasskeyPurpose,
    challenge: string,
    now = Date.now()
): OpenChallenge[] {
    const live = (stored ?? []).filter((c) => now - c.at <= CHALLENGE_MS);
    return [...live, { challenge, purpose, at: now }].slice(-OPEN_CHALLENGES);
}

/** The challenge the browser answered (inside clientDataJSON, base64url), or nothing. */
function answeredChallenge(clientDataJSON: string | undefined): string | null {
    if (!clientDataJSON) return null;
    try {
        const data = JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString('utf8')) as { challenge?: unknown };
        return typeof data.challenge === 'string' ? data.challenge : null;
    } catch {
        return null;
    }
}

/**
 * The challenge this answer is for, if the cookie still holds it fresh and for this purpose – spent: it is not in
 * `rest`, which goes back into the cookie. The signature check still compares it exactly.
 */
export function spendChallenge(
    stored: OpenChallenge[] | undefined,
    purpose: PasskeyPurpose,
    clientDataJSON: string | undefined,
    now = Date.now()
): { challenge: string | null; rest: OpenChallenge[] } {
    const live = (stored ?? []).filter((c) => now - c.at <= CHALLENGE_MS);
    const answered = answeredChallenge(clientDataJSON);
    const match = live.find((c) => c.purpose === purpose && c.challenge === answered);
    return { challenge: match?.challenge ?? null, rest: live.filter((c) => c !== match) };
}
