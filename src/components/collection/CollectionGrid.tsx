import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import EmptyState from '@/components/ui/EmptyState';

export interface CollectionEntry {
    id: number;
    title: string;
    slug: string;
    imageUrl: string | null;
}

/**
 * The recipes in a collection, in the order somebody arranged them.
 *
 * Numbered, unlike the front page's grid. A collection is usually a menu or a
 * sequence — first this, then that — and the order is the thing whoever made it
 * spent their attention on. An unnumbered grid throws that away while still
 * displaying it.
 */
export default async function CollectionGrid({
    recipes,
    linkTo,
}: {
    recipes: CollectionEntry[];
    /**
     * Where a tile goes. The private page links to the recipe; the shared page
     * has nowhere to send somebody without an account, so its tiles link
     * nowhere rather than to a sign-in form.
     */
    linkTo: 'recipe' | null;
}) {
    const t = await getTranslations('Collections');

    if (recipes.length === 0) {
        return <EmptyState text={t('empty')} hint={t('emptyHint')} />;
    }

    return (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {recipes.map((recipe, index) => {
                const tile = (
                    <>
                        <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-surface">
                            {recipe.imageUrl && (
                                <Image
                                    src={recipe.imageUrl}
                                    alt=""
                                    fill
                                    sizes="(min-width: 640px) 220px, 45vw"
                                    className="object-cover"
                                />
                            )}
                        </span>

                        {/* Loop 2 (UI-Prüfer R1): the position as a mono label beside the title, not a badge on
                            the photograph – the system has no badges. */}
                        <span className="mt-2 flex items-baseline gap-2 text-base font-semibold leading-tight text-ink">
                            <span className="font-mono text-xs font-normal tabular-nums text-faint">{index + 1}</span>
                            {recipe.title}
                        </span>
                    </>
                );

                return (
                    <li key={recipe.id}>
                        {linkTo === 'recipe' ? (
                            <Link href={`/recipe/${recipe.slug}`} className="group block">
                                {tile}
                            </Link>
                        ) : (
                            <span className="block">{tile}</span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}
