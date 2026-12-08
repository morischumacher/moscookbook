'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, startAuthentication, WebAuthnAbortService } from '@simplewebauthn/browser';
import { messageFrom, sayable } from '@/lib/apiMessage';
import { buttonSecondary } from '@/lib/ui';
import { BusyLabel } from '@/components/ui/Busy';

/**
 * "Sign in with a passkey", and the quieter version of the same: where the
 * browser supports it, tapping the e-mail field already offers the passkey
 * (autofill), so most of the time the button is not even needed.
 */
/** Under the five minutes a challenge lasts (lib/passkeys CHALLENGE_MS). */
const AUTOFILL_REFRESH_MS = 4 * 60 * 1000;
const AUTOFILL_RETRY_MS = 3000;

/** A failure the server described, in the page's language – the one kind whose words are shown as they are. */
class Said extends Error {}

export default function PasskeyLogin({ onSignedIn, onError }: { onSignedIn: (admin: boolean) => void; onError: (message: string) => void }) {
    const t = useTranslations('Auth');
    const [supported, setSupported] = useState(false);
    const [busy, setBusy] = useState(false);
    // Which ceremony is current. The autofill waits with its own challenge; the button, a refresh or the page going
    // away start a new generation, and an answer that arrives for an old one is dropped instead of starting a
    // ceremony that would cancel the current one (D3).
    const generation = useRef(0);
    const autofillAvailable = useRef(false);
    const mounted = useRef(true);
    const buttonRunning = useRef(false);

    const quiet = (error: unknown) => {
        const name = error instanceof Error ? error.name : '';
        return name === 'NotAllowedError' || name === 'AbortError';
    };

    /**
     * What a failure is called on the page. The server's answers are already in the page's language (`Said`); the
     * browser's are not – an English sentence about "allowCredentials lists" stood above the form – so those are
     * named by their kind, never quoted.
     */
    const words = (error: unknown) =>
        error instanceof Said
            ? error.message
            : error instanceof Error && error.name === 'NotSupportedError'
              ? t('passkeyUnsupported')
              : t('failed');

    const signIn = async (autofill: boolean, mine: number) => {
        const optionsRes = await fetch('/api/auth/passkey-options', { method: 'POST' });
        if (!optionsRes.ok) throw new Said(await messageFrom(optionsRes, t('failed')));
        const optionsJSON = await optionsRes.json();
        if (mine !== generation.current) return 'superseded';
        const answer = await startAuthentication({ optionsJSON, useBrowserAutofill: autofill });
        const res = await fetch('/api/auth/passkey-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(answer),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Said(sayable(data?.message, t('failed')));
        onSignedIn(Boolean(data.admin));
        return 'signed-in';
    };

    /** Waits quietly for the person to pick a passkey from the e-mail field's suggestions – again after every end. */
    const startAutofill = () => {
        if (!autofillAvailable.current || !mounted.current) return;
        const mine = ++generation.current;
        signIn(true, mine).catch((error) => {
            if (mine !== generation.current) return;
            // The browser cannot wait for a passkey in the field after all: the button is still there, and asking
            // again every few seconds would only fail again.
            if (error instanceof Error && error.name === 'NotSupportedError') return;
            // The server's refusal is shown, not swallowed: an autofill that failed used to leave the page doing
            // nothing at all. The browser's own ends of a waiting autofill (dismissed, cancelled) are not news.
            if (error instanceof Said) onError(error.message);
            // After a pause, so a server that keeps refusing (429) is not asked in a loop.
            window.setTimeout(() => {
                if (mine === generation.current) startAutofill();
            }, AUTOFILL_RETRY_MS);
        });
    };

    useEffect(() => {
        mounted.current = true;
        if (!browserSupportsWebAuthn()) return;
        setSupported(true);
        void browserSupportsWebAuthnAutofill().then((yes) => {
            autofillAvailable.current = yes;
            startAutofill();
        });
        // A challenge lasts five minutes (CHALLENGE_MS); a page left open longer gets a fresh one before that.
        // Not while the button's own ceremony runs.
        const refresh = window.setInterval(() => {
            if (buttonRunning.current) return;
            WebAuthnAbortService.cancelCeremony();
            startAutofill();
        }, AUTOFILL_REFRESH_MS);
        return () => {
            mounted.current = false;
            generation.current += 1;
            window.clearInterval(refresh);
            WebAuthnAbortService.cancelCeremony();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!supported) return null;

    return (
        <button
            type="button"
            disabled={busy}
            onClick={async () => {
                // The button asks directly: the waiting autofill makes way, and comes back afterwards.
                const mine = ++generation.current;
                WebAuthnAbortService.cancelCeremony();
                buttonRunning.current = true;
                setBusy(true);
                try {
                    if ((await signIn(false, mine)) === 'signed-in') return;
                } catch (error) {
                    if (!quiet(error)) onError(words(error));
                } finally {
                    buttonRunning.current = false;
                    setBusy(false);
                }
                if (mine === generation.current) startAutofill();
            }}
            className={`${buttonSecondary} w-full`}
        >
            <BusyLabel busy={busy}>
                <span aria-hidden="true">🔑 </span>
                {t('passkeyLogin')}
            </BusyLabel>
        </button>
    );
}
