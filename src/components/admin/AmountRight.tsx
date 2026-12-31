'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';

/** "That is right": takes one row off the list of amounts to check. */
export default function AmountRight({ recipeId, raw, name }: { recipeId: number; raw: string; name: string }) {
    const t = useTranslations('Admin');
    const router = useRouter();
    const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
    const send = async () => {
        setState('busy');
        const res = await fetch('/api/ingredients/amounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipeId, raw, name }),
        }).catch(() => null);
        if (!res?.ok) return setState('failed');
        router.refresh();
    };
    return (
        <button
            type="button"
            disabled={state === 'busy'}
            onClick={() => void send()}
            aria-label={t('amountRightFor', { name: `${raw} ${name}`.trim() })}
            className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 disabled:text-faint"
        >
            {state === 'failed' ? t('amountRightFailed') : t('amountRight')}
        </button>
    );
}
