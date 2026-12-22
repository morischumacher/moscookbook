import { SessionOptions } from 'iron-session';
import { logWarn } from './log';
import { MOS_ROUND_TRIP_MS } from './mosLogin';

/**
 * Only ever used when running locally without a configured secret.
 * In production a missing or too-short secret is a hard failure, because
 * anyone who knows the cookie password can forge an admin session.
 */
const DEV_FALLBACK_PASSWORD = 'dev-only-insecure-session-password-change-me';

let warnedAboutFallback = false;

function resolveSessionPassword(): string {
    const password = process.env.SECRET_COOKIE_PASSWORD;

    if (password && password.length >= 32) {
        return password;
    }

    if (process.env.NODE_ENV === 'production') {
        throw new Error(
            'SECRET_COOKIE_PASSWORD is missing or shorter than 32 characters. ' +
            'Set it in the environment before starting the app (see .env.example).'
        );
    }

    if (!warnedAboutFallback) {
        warnedAboutFallback = true;
        logWarn('[session] SECRET_COOKIE_PASSWORD is not set, using an insecure development password');
    }

    return DEV_FALLBACK_PASSWORD;
}

export function sessionCookieName(nodeEnv: string | undefined): string {
    return nodeEnv === 'production' ? '__Host-cookbook_session' : 'cookbook_session';
}

export const sessionOptions: SessionOptions = {
    // Resolved per request rather than at module load, so that a build
    // without the secret still succeeds while a request without it fails loudly.
    get password() {
        return resolveSessionPassword();
    },
    /*
     * `__Host-` (PLAN §3 L-3): the browser takes the cookie only if it is Secure, Path=/ and has no
     * Domain, so no other site under the same domain can set or overwrite it. Local development
     * runs on plain http, where a Secure cookie is not kept, so there the prefix is left off.
     * Renamed from `mos_cookbook_session` in December 2026: everybody signs in once more.
     */
    cookieName: sessionCookieName(process.env.NODE_ENV),
    /*
     * Fourteen days, which was already the case — it is iron-session's
     * default — but it was the case by omission, and a number that matters
     * this much should be one somebody wrote down. The cookie is sealed and
     * carries its own expiry, so this is an absolute lifetime from sign-in,
     * not an idle timeout; there is no server-side store to extend it.
     *
     * Revocation does not depend on it any more: the API guards check the
     * user row on every guarded request (see lib/auth.ts), so a deleted or
     * demoted account is refused at once, and the fourteen days only decide
     * how often somebody who is still welcome has to type a password.
     */
    ttl: 60 * 60 * 24 * 14,
    cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
    },
};

/**
 * Somebody away signing in with Mo's account (lib/mosLogin), in a cookie of its own: the login page asks for passkeys
 * in the background, and each of those answers writes the session cookie anew – the attempt in it would be lost.
 */
export const mosAttemptOptions: SessionOptions = {
    get password() {
        return resolveSessionPassword();
    },
    cookieName: process.env.NODE_ENV === 'production' ? '__Host-cookbook_mos' : 'cookbook_mos',
    ttl: MOS_ROUND_TRIP_MS / 1000,
    cookieOptions: sessionOptions.cookieOptions,
};

export interface SessionUser {
    id: number;
    email: string;
    name: string;
    admin: boolean;
    /**
     * `User.sessionVersion` at sign-in. A cookie whose number no longer
     * matches the row has been revoked. Missing on cookies issued before
     * versions existed, and read as 0, which is what every row started at.
     */
    v?: number;
    /** A new account that has not chosen a picture yet: asked before anything else (proxy.ts). */
    needsPicture?: boolean;
}

export interface SessionData {
    user?: SessionUser;
    /**
     * When the proxy last checked this session against the database, in
     * milliseconds. See `SESSION_RECHECK_MS` in proxy.ts.
     */
    checkedAt?: number;
    /**
     * The challenges of passkey ceremonies in progress: made by the options routes, each spent by the verify route
     * it was answered to, and only good for a few minutes (lib/passkeys: keepChallenge, spendChallenge). Kept in the
     * sealed cookie, so there is no table of them.
     */
    passkeys?: { challenge: string; purpose: 'register' | 'login'; at: number }[];
    /** The single challenge of before: no longer written, cleared wherever the list is. */
    passkey?: unknown;
}

/** The fields a session is made from, as they are read from a `User` row. */
export interface SessionSource {
    id: number;
    email: string;
    name: string;
    admin: boolean;
    sessionVersion: number;
    avatarChosenAt: Date | null;
}

/** The one way a signed-in session is written, so none of them forgets the version. */
export function sessionUserFrom(user: SessionSource): SessionUser {
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        admin: user.admin,
        v: user.sessionVersion,
        ...(user.avatarChosenAt === null ? { needsPicture: true } : {}),
    };
}

/** Whether a cookie's version still matches its account. */
export function sessionStillValid(cookie: SessionUser, row: { sessionVersion: number } | null): boolean {
    return row !== null && row.sessionVersion === (cookie.v ?? 0);
}

declare module 'iron-session' {
    interface IronSessionData {
        user?: SessionUser;
        checkedAt?: number;
    }
}
