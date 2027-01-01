'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { useConfirm } from '@/components/ui/useConfirm';
import InlineConfirm from '@/components/ui/InlineConfirm';
import { logError } from '@/lib/log';

/**
 * Into the trash, and straight back out: the row stays where it is and says
 * so, with "Undo" beside it, until the page is left. In the trash itself the
 * same place offers "Restore" and "for good".
 */
export default function DeleteRecipeButton({ recipeId, title, inTrash = false }: { recipeId: number; title: string; inTrash?: boolean }) {
    const t = useTranslations('Admin');
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [trashed, setTrashed] = useState(false);
    const [ask, dialog] = useConfirm();

    const send = async (method: 'POST' | 'DELETE', path: string): Promise<boolean> => {
        setBusy(true);
        try {
            const res = await fetch(`/api/recipes/${recipeId}${path}`, { method });
            if (res.ok) return true;
            await ask({ title: t(method === 'POST' ? 'restoreFailed' : 'deleteFailed'), kind: 'alert' });
        } catch (error) {
            logError('Deleting or restoring a recipe failed', error);
            await ask({ title: t('genericError'), kind: 'alert' });
        } finally {
            setBusy(false);
        }
        return false;
    };

    const plain = 'inline-flex min-h-11 items-center px-2 text-sm underline underline-offset-4 disabled:text-faint';
    const restore = async () => {
        if (!(await send('POST', '/restore'))) return;
        setTrashed(false);
        router.refresh();
    };

    return (
        <>
            {inTrash && (
                <button type="button" disabled={busy} onClick={() => void restore()} aria-label={t('restoreNamed', { title })} className={plain}>
                    {t('restoreRecipe')}
                </button>
            )}
            {trashed ? (
                <span role="status" className="inline-flex flex-wrap items-center gap-x-2 text-sm text-muted">
                    {t('inTrash')}
                    <button type="button" disabled={busy} onClick={() => void restore()} aria-label={t('undoDelete', { title })} className={`${plain} text-ink`}>
                        {t('undo')}
                    </button>
                </span>
            ) : (
                <InlineConfirm
                    label={busy ? t('deleting') : t(inTrash ? 'deleteForever' : 'delete')}
                    // The question names the recipe: in a list of rows, "Sure?" did not say which (D6 R1-12).
                    question={t(inTrash ? 'deleteForeverNamed' : 'deleteNamed', { title })}
                    confirmLabel={t(inTrash ? 'deleteForever' : 'delete')}
                    destructive
                    disabled={busy}
                    onConfirm={async () => {
                        if (!(await send('DELETE', inTrash ? '?forever=1' : ''))) return;
                        if (inTrash) router.refresh();
                        else setTrashed(true);
                    }}
                    // In the danger colour, as "Empty list" is: it removes something (D2 B18).
                    className={`${plain} text-danger`}
                />
            )}
            {dialog}
        </>
    );
}
