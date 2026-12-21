'use client';

import { useCallback, useEffect, useState } from 'react';
import Loading from '@/components/ui/Loading';
import { useLocale, useTranslations } from 'next-intl';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import { messageFrom } from '@/lib/apiMessage';
import { formatDate } from '@/lib/formatDate';
import { BusyLabel } from '@/components/ui/Busy';
import InlineConfirm from '@/components/ui/InlineConfirm';
import { buttonPrimarySmall, buttonSecondary } from '@/lib/ui';
import { useFieldCheck } from '@/components/ui/useFieldCheck';

interface Passkey {
    id: number;
    name: string;
    backedUp: boolean;
    createdAt: string;
    lastUsedAt: string | null;
}

/**
 * Your passkeys: the list, adding one (after the password, see the options
 * route), and taking one away.
 */
export default function Passkeys({ email }: { email: string }) {
    const t = useTranslations('Account');
    const fields = useFieldCheck();
    const locale = useLocale();
    const [keys, setKeys] = useState<Passkey[] | null>(null);
    const [supported, setSupported] = useState(true);
    const [adding, setAdding] = useState(false);
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [said, setSaid] = useState<{ good: boolean; text: string } | null>(null);
    const [passwordOn, setPasswordOn] = useState(true);
    // The list could not be read (D3 #10): said, with a way to try again, rather than an empty list that looks
    // like "no passkeys".
    const [unread, setUnread] = useState(false);

    const load = useCallback(async () => {
        const res = await fetch('/api/account/passkeys').catch(() => null);
        if (!res?.ok) {
            setUnread(true);
            return;
        }
        setUnread(false);
        const body = await res.json();
        setKeys(body.passkeys);
        setPasswordOn(body.passwordEnabled !== false);
    }, []);

    useEffect(() => {
        setSupported(browserSupportsWebAuthn());
        void load();
    }, [load]);

    const add = async () => {
        setBusy(true);
        setSaid(null);
        try {
            const optionsRes = await fetch('/api/account/passkeys/options', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });
            if (!optionsRes.ok) {
                setSaid({ good: false, text: await messageFrom(optionsRes, t('failed')) });
                return;
            }
            // The device asks for Face ID, Touch ID or the password manager here.
            const answer = await startRegistration({ optionsJSON: await optionsRes.json() });
            const res = await fetch(`/api/account/passkeys?locale=${locale}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(answer),
            });
            if (!res.ok) {
                setSaid({ good: false, text: await messageFrom(res, t('failed')) });
                return;
            }
            setSaid({ good: true, text: t('passkeyAdded') });
            setAdding(false);
            await load();
        } catch (error) {
            // Cancelled on the device, or a passkey for this account already
            // lives in that password manager.
            const name = error instanceof Error ? error.name : '';
            setSaid({
                good: false,
                text: name === 'InvalidStateError' ? t('passkeyExists') : name === 'NotAllowedError' ? t('passkeyCancelled') : t('failed'),
            });
        } finally {
            setBusy(false);
            setPassword('');
        }
    };

    const remove = async (id: number) => {
        setBusy(true);
        const res = await fetch(`/api/account/passkeys/${id}`, { method: 'DELETE' }).catch(() => null);
        setBusy(false);
        // It said "removed" whatever happened.
        setSaid(
            res?.ok
                ? { good: true, text: t('passkeyRemoved') }
                : { good: false, text: res?.status === 409 ? t('passkeyLastOne') : t('passkeyRemoveFailed') }
        );
        await load();
    };

    /** PLAN L-7: password sign-in off once a passkey exists; on again here, or by Mo. */
    const togglePassword = async () => {
        const next = !passwordOn;
        setBusy(true);
        setSaid(null);
        const res = await fetch('/api/account/password-sign-in', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: next }),
        }).catch(() => null);
        setBusy(false);
        if (res?.ok) {
            setPasswordOn(next);
            setSaid({ good: true, text: next ? t('passwordSignInOn') : t('passwordSignInOff') });
        } else {
            setSaid({ good: false, text: res?.status === 409 ? t('passwordSignInNeedsPasskey') : t('failed') });
        }
    };

    return (
        <section className="mt-8 border-t border-line pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-mono font-normal text-xs uppercase tracking-widest text-faint">{t('passkeysTitle')}</h2>
                {supported && !adding && (
                    <button type="button" onClick={() => { setAdding(true); setSaid(null); }} className="text-sm underline underline-offset-4">
                        {t('passkeyAdd')}
                    </button>
                )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{supported ? t('passkeysExplain') : t('passkeysUnsupported')}</p>

            {keys === null && !unread && <Loading label={t('passkeysLoading')} size={22} className="mt-3" />}
            {unread && (
                <p role="alert" className="mt-3 text-sm text-danger">
                    {t('passkeysUnread')}{' '}
                    <button type="button" onClick={() => void load()} className="min-h-11 font-medium underline underline-offset-4">
                        {t('tryAgain')}
                    </button>
                </p>
            )}
            {keys && keys.length > 0 && (
                <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                    {keys.map((key) => (
                        <li key={key.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                            <span className="min-w-0">
                                <span className="block truncate font-medium">
                                    {key.name}
                                    {key.backedUp && <span className="ml-2 text-xs font-normal text-faint">{t('passkeySynced')}</span>}
                                </span>
                                <span className="block text-xs text-faint">
                                    {key.lastUsedAt
                                        ? t('passkeyUsed', { date: formatDate(new Date(key.lastUsedAt), locale, 'short') })
                                        : t('passkeyAddedOn', { date: formatDate(new Date(key.createdAt), locale, 'short') })}
                                </span>
                            </span>
                            <InlineConfirm
                                label={t('passkeyRemove')}
                                confirmLabel={t('passkeyRemove')}
                                destructive
                                disabled={busy}
                                onConfirm={() => remove(key.id)}
                                className="shrink-0 text-sm underline underline-offset-4 text-danger"
                            />
                        </li>
                    ))}
                </ul>
            )}

            {keys && keys.length > 0 && (
                <button
                    type="button"
                    role="switch"
                    aria-checked={passwordOn}
                    disabled={busy}
                    onClick={() => void togglePassword()}
                    className="mt-4 flex min-h-11 w-full items-start gap-3 text-left disabled:text-faint"
                >
                    <span
                        aria-hidden
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${passwordOn ? 'border-transparent bg-ink text-page' : 'border-control'}`}
                    >
                        {passwordOn ? '✓' : ''}
                    </span>
                    <span>
                        <span className="text-sm font-bold">{t('passwordSignIn')}</span>
                        <span className="mt-1 block text-sm text-muted">{t('passwordSignInHelp')}</span>
                    </span>
                </button>
            )}

            {adding && (
                <form {...fields.formProps}
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!fields.check()) return;
                        void add();
                    }}
                    className="mt-4 flex flex-col gap-3"
                >
                    <input type="email" name="username" value={email} autoComplete="username" readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
                    <label htmlFor="passkey-password" className="text-sm text-muted">
                        {t('yourPassword')}
                    </label>
                    <input
                        id="passkey-password"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        className="w-full min-w-0 rounded-lg border border-control bg-transparent px-3 py-2 text-base outline-none transition-colors focus:border-ink"
                        required
                        {...fields.field('passkey-password', { missing: t('passkeyPasswordMissing') })}
                    />
                    {fields.message('passkey-password')}
                    <div className="flex flex-wrap items-center gap-3">
                        <button type="submit" disabled={busy} className={buttonPrimarySmall}>
                            <BusyLabel busy={busy}>{t('passkeyCreate')}</BusyLabel>
                        </button>
                        <button type="button" onClick={() => setAdding(false)} className={buttonSecondary}>
                            {t('close')}
                        </button>
                    </div>
                </form>
            )}

            {said && (
                <p
                    role={said.good ? 'status' : 'alert'}
                    className={`mt-3 rounded-lg p-3 text-sm ${said.good ? 'bg-surface text-ink' : 'border border-danger-line bg-danger-surface text-danger'}`}
                >
                    {said.good && <span aria-hidden="true">✓ </span>}
                    {said.text}
                </p>
            )}
        </section>
    );
}
