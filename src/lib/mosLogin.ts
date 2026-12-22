import type { Configuration } from 'openid-client';
import { getSiteUrl } from './siteUrl';

/**
 * "Sign in with Mo's account": the central sign-in of the homebase, auth.momacher.com (homebase Loop 6).
 *
 * It says who somebody is; the session is the cookbook's own, made exactly as after a password. It never creates an
 * account: only the person whose confirmed address already has one gets in. Off until MOS_CLIENT_SECRET is set, and
 * password and passkeys stay whatever happens to it.
 */
const ISSUER = 'https://auth.momacher.com';
const CLIENT_ID = 'cookbook';
export const MOS_CALLBACK = '/api/auth/mos-callback';
/** How long somebody may take between leaving and coming back. */
export const MOS_ROUND_TRIP_MS = 10 * 60 * 1000;

type Locale = 'en' | 'de';

/** What is kept in a sealed cookie while somebody is away signing in. */
export interface MosAttempt {
    state: string;
    nonce: string;
    verifier: string;
    next: string | null;
    locale: Locale;
    at: number;
}

export function mosLoginEnabled(env: Record<string, string | undefined> = process.env): boolean {
    return Boolean(env.MOS_CLIENT_SECRET);
}

/** Another issuer only for a server on this very machine (E2E) – never on a deployment, whatever is configured. */
export function mosIssuer(siteUrl: string, override: string | undefined): string {
    const local = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
    return override && local(siteUrl) && local(override) ? override : ISSUER;
}

export function attemptStillGood(attempt: MosAttempt | undefined, now: number): attempt is MosAttempt {
    return attempt !== undefined && now - attempt.at >= 0 && now - attempt.at < MOS_ROUND_TRIP_MS;
}

/** The address to look the account up by, or null when the sign-in did not confirm one. */
export function confirmedEmail(claims: Record<string, unknown> | undefined): string | null {
    if (claims?.email_verified !== true || typeof claims.email !== 'string') return null;
    return claims.email.trim().toLowerCase() || null;
}

/** The account rows a case-insensitive search returned: exactly one with this very address, and it has to be a
 *  confirmed one (or the admin's) – otherwise somebody could register the address first and be signed in to. */
export function accountFor<T extends { email: string; admin: boolean; emailVerifiedAt: Date | null }>(
    rows: T[],
    email: string
): T | null {
    const [user, ...more] = rows.filter((r) => r.email.toLowerCase() === email);
    return user && more.length === 0 && (user.admin || user.emailVerifiedAt !== null) ? user : null;
}

let cached: Promise<Configuration> | undefined;

/** Reads the central sign-in's addresses and keys once per instance; a failure is not remembered. */
async function configuration(): Promise<Configuration> {
    cached ??= (async () => {
        const client = await import('openid-client');
        const issuer = new URL(mosIssuer(getSiteUrl(), process.env.MOS_ISSUER));
        return client.discovery(issuer, CLIENT_ID, undefined, client.ClientSecretBasic(process.env.MOS_CLIENT_SECRET), {
            timeout: 10,
            execute: [
                client.enableNonRepudiationChecks,
                ...(issuer.protocol === 'http:' ? [client.allowInsecureRequests] : []),
            ],
        });
    })().catch((error: unknown) => {
        cached = undefined;
        throw error;
    });
    return cached;
}

/** Where to send the browser, and what to remember until it comes back. */
export async function startMosLogin(
    from: Pick<MosAttempt, 'next' | 'locale'>
): Promise<{ url: URL; attempt: MosAttempt }> {
    const client = await import('openid-client');
    const config = await configuration();
    const verifier = client.randomPKCECodeVerifier();
    const attempt = { state: client.randomState(), nonce: client.randomNonce(), verifier, ...from, at: Date.now() };
    const url = client.buildAuthorizationUrl(config, {
        redirect_uri: getSiteUrl() + MOS_CALLBACK,
        scope: 'openid email',
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        state: attempt.state,
        nonce: attempt.nonce,
    });
    return { url, attempt };
}

/** Exchanges the code; throws unless state, nonce, PKCE, signature, issuer and audience all fit. */
export async function finishMosLogin(search: string, attempt: MosAttempt): Promise<string | null> {
    const client = await import('openid-client');
    const tokens = await client.authorizationCodeGrant(
        await configuration(),
        new URL(getSiteUrl() + MOS_CALLBACK + search),
        {
            pkceCodeVerifier: attempt.verifier,
            expectedState: attempt.state,
            expectedNonce: attempt.nonce,
            idTokenExpected: true,
        }
    );
    return confirmedEmail(tokens.claims());
}
