'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { destinationFrom } from '@/lib/loginDestination';
import { goAfterAuth } from '@/lib/afterAuth';
import { buttonPrimary, buttonSecondary } from '@/lib/ui';
import PasskeyLogin from '@/components/auth/PasskeyLogin';
import { forgetOfflineCopies } from '@/lib/offlineCopies';
import { BusyLabel } from '@/components/ui/Busy';
import { useFieldCheck } from '@/components/ui/useFieldCheck';

const fieldClass =
    'w-full rounded-lg border border-control bg-transparent px-3 py-2 outline-none transition-colors focus:border-ink';
const labelClass = 'mb-2 block text-xs font-semibold text-ink';

function LoginForm({ mosLogin }: { mosLogin: boolean }) {
    const t = useTranslations('Auth');
    const locale = useLocale();
    const query = useSearchParams();
    const next = query.get('next');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(query.get('mos') === 'failed' ? t('mosFailed') : '');
    // A wrong password comes with its way out (D2 B16): check, or reset it – a link in the message itself.
    const [wrong, setWrong] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const fields = useFieldCheck();

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!fields.check()) return;
        setError('');
        setWrong(false);
        setIsLoading(true);

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json();

            if (res.ok) {
                // A full load, not a client-side push: see src/lib/afterAuth.ts
                // for why the router left the login form on screen under a bar
                // that already said you were signed in.
                goAfterAuth(locale, destinationFrom(next, data.admin ? '/admin' : '/'));
                return;
            }

            // Said in the page's language: the server's words are English.
            setWrong(res.status === 401);
            setError(res.status === 401 ? t('wrongCredentials') : res.status === 429 ? t('tooMany') : t('failed'));
        } catch {
            setError(t('error'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <form {...fields.formProps} onSubmit={handleSubmit} className="flex flex-col gap-6">
                {error && (
                    <p role="alert" className="border-t-2 border-danger py-3 text-sm text-danger">
                        {error}
                        {wrong && (
                            <>
                                {' '}
                                {t.rich('wrongNext', {
                                    reset: (chunks) => (
                                        <Link href="/forgot" className="font-medium underline underline-offset-4">
                                            {chunks}
                                        </Link>
                                    ),
                                })}
                            </>
                        )}
                    </p>
                )}

                <div>
                    <label htmlFor="email" className={labelClass}>{t('email')}</label>
                    <input
                        type="email"
                        id="email"
                        // "webauthn": the browser may offer a saved passkey
                        // right in this field's suggestions.
                        autoComplete="username webauthn"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        className={fieldClass}
                        {...fields.field('email', { missing: t('emailMissing') })}
                    />
                    {fields.message('email')}
                </div>

                <div>
                    <label htmlFor="password" className={labelClass}>{t('password')}</label>
                    <input
                        type="password"
                        id="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        className={fieldClass}
                        {...fields.field('password', { missing: t('passwordMissing') })}
                    />
                    {fields.message('password')}
                </div>

                <button
                    type="submit"
                    disabled={isLoading}
                    className={buttonPrimary}
                >
                    <BusyLabel busy={isLoading} busyText={t('loggingIn')}>{t('submitLogin')}</BusyLabel>
                </button>

                <PasskeyLogin
                    onSignedIn={(admin) => goAfterAuth(locale, destinationFrom(next, admin ? '/admin' : '/'))}
                    onError={(message) => {
                        setWrong(false);
                        setError(message);
                    }}
                />

                {mosLogin && (
                    // Not a <Link>: it leaves for another site, and must never be fetched ahead of a tap.
                    <a
                        href={`/api/auth/mos?${new URLSearchParams({ locale, ...(next ? { next } : {}) })}`}
                        className={`${buttonSecondary} w-full`}
                    >
                        {t('mosLogin')}
                    </a>
                )}

                <p className="text-sm">
                    <Link href="/forgot" className="text-muted underline underline-offset-4">
                        {t('forgotLink')}
                    </Link>
                </p>

                {/*
                    A sentence rather than a link, because the link was a
                    guaranteed dead end: /register without an ?invite= refuses
                    to draw the form, so the only thing on the far side of
                    "Register" was a message and a link back to here.

                    `inviteRequired` is the wording that page already uses.
                    Saying it here means the answer arrives before the detour
                    instead of after it.
                */}
                <p className="text-sm text-muted">
                    {t('inviteRequired')}
                </p>
            </form>
        </>
    );
}

export default function LoginScreen({ mosLogin }: { mosLogin: boolean }) {
    const t = useTranslations('Auth');

    // Whoever arrives here is not signed in — a session that expired or was
    // ended on another device included — so the pages kept for reading
    // offline go: on a shared tablet they are the last person's.
    useEffect(() => {
        void forgetOfflineCopies();
    }, []);

    return (
        <main className="container mx-auto px-5 sm:max-w-sm pb-32 pt-16 sm:pt-24">
            <h1 className="mb-8 text-3xl font-extrabold tracking-tight">{t('loginTitle')}</h1>
            {/* useSearchParams reads something only the browser knows, so the
                subtree has to be allowed to render later than the page. */}
            <Suspense fallback={null}>
                <LoginForm mosLogin={mosLogin} />
            </Suspense>
        </main>
    );
}
