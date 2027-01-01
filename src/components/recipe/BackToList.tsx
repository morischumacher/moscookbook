'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { LIST_KEY, LIST_RETURN_KEY, listPath } from '@/lib/listMemory';

/**
 * "← Rezepte" at the top of a recipe (D2 B15, frontend F11): on a phone the page had no visible way back but the
 * browser's own, and the small "REZEPTE" beside the logo did not look like a link.
 *
 * Back to the list as it was left – the search and the chips still set (lib/listMemory) – and to the plain list
 * when there is nothing remembered or no script.
 */
export default function BackToList() {
    const t = useTranslations('Recipe');
    const router = useRouter();

    return (
        <Link
            href="/"
            onClick={(event) => {
                let saved: string | null = null;
                try {
                    saved = listPath(sessionStorage.getItem(LIST_KEY));
                    if (saved) sessionStorage.setItem(LIST_RETURN_KEY, '1');
                } catch {
                    // Storage refused (a private window): the plain list it is.
                }
                if (!saved) return;
                event.preventDefault();
                // The list goes to the row by itself (components/home/RecipeIndex).
                router.push(saved, { scroll: false });
            }}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline print:hidden"
        >
            <span aria-hidden="true">←</span> {t('backToList')}
        </Link>
    );
}
