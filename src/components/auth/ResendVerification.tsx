'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { BusyLabel } from '@/components/ui/Busy';

/** The one interactive part of the banner, kept small so the rest stays server-rendered. */
export default function ResendVerification() {
    const t = useTranslations('Auth');
    const locale = useLocale();
    const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

    const resend = async () => {
        setState('sending');

        try {
            const res = await fetch('/api/auth/resend-verification', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ locale }),
            });

            setState(res.ok ? 'sent' : 'failed');
        } catch {
            setState('failed');
        }
    };

    // One region, always there, whose words change: one that appears with
    // its text is often not read, and "sent" used to replace the very button
    // the focus was on.
    return (
        <>
            {state !== 'sent' && (
                <button
                    type="button"
                    onClick={resend}
                    disabled={state === 'sending'}
                    className="underline underline-offset-4 disabled:opacity-50"
                >
                    <BusyLabel busy={state === 'sending'} busyText={t('verifySending')}>
                        {t('verifyResend')}
                    </BusyLabel>
                </button>
            )}
            <span role="status">
                {state === 'sent' ? t('verifyResent') : state === 'failed' ? ` — ${t('verifyResendFailed')}` : ''}
            </span>
        </>
    );
}
