'use client';

import { useTranslations } from 'next-intl';

/** "There is an unsaved version from last time": restore it, or throw it away (lib/useLocalDraft). */
export default function DraftOffer({ stale, onRestore, onDiscard }: { stale: boolean; onRestore: () => void; onDiscard: () => void }) {
    const t = useTranslations('Dialog');
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
            <p className="text-sm text-muted">{t(stale ? 'draftFoundStale' : 'draftFound')}</p>
            <div className="flex gap-4 text-sm">
                <button type="button" onClick={onRestore} className="min-h-11 font-medium underline underline-offset-4">
                    {t('draftRestore')}
                </button>
                <button type="button" onClick={onDiscard} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">
                    {t('draftDiscard')}
                </button>
            </div>
        </div>
    );
}
