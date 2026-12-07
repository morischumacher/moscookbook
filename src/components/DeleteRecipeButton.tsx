'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { useConfirm } from '@/components/ui/useConfirm';
import InlineConfirm from '@/components/ui/InlineConfirm';
import { logError } from '@/lib/log';

export default function DeleteRecipeButton({ recipeId, title }: { recipeId: number; title: string }) {
    const t = useTranslations('Admin');
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);
    const [ask, dialog] = useConfirm();

    const handleDelete = async () => {
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/recipes/${recipeId}`, { method: 'DELETE' });

            if (res.ok) {
                router.refresh();
            } else {
                await ask({ title: t('deleteFailed'), kind: 'alert' });
            }
        } catch (error) {
            logError('Deleting a recipe failed', error);
            await ask({ title: t('genericError'), kind: 'alert' });
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <>
            <InlineConfirm
                label={isDeleting ? t('deleting') : t('delete')}
                // The question names the recipe: in a list of rows, "Sure?" did not say which (D6 R1-12).
                question={t('deleteNamed', { title })}
                confirmLabel={t('delete')}
                destructive
                disabled={isDeleting}
                onConfirm={handleDelete}
                // In the danger colour, as "Empty list" is: it removes something (D2 B18).
                className="inline-flex min-h-11 items-center px-2 text-sm text-danger underline underline-offset-4 disabled:text-faint"
            />
            {dialog}
        </>
    );
}
