import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { inLanguage } from '@/lib/recipeTranslation';
import RecipeArticle, { recipeInclude, type RecipeRow } from '@/components/recipe/RecipeArticle';
import { Link } from '@/i18n/routing';
import prisma from '@/lib/prisma';
import { getSiteUrl } from '@/lib/siteUrl';
import { localeUrl } from '@/lib/tokens';
import { loadRatingSummary } from '@/lib/ratingSummary';
import { collectionRecipePath, recipeViaCollectionWhere } from '@/lib/collectionShareRead';
import { APP_NAME } from '@/lib/brand';

/**
 * A recipe inside a collection somebody was sent: `/c/<token>/r/<slug>`.
 *
 * The collection's link is the permission (lib/collectionShareRead): while the
 * recipe is in that collection and the link is the current one, the whole
 * recipe is readable here without an account — the way a gift with a QR code
 * on it needs it. The recipe's own address does not change and stays private.
 *
 * Read like the single shared recipe (`/r/<token>`): nothing that needs an
 * account, no kitchen diary, no photographs of people, no "more like this" —
 * the link was to this collection, not into the rest of the cookbook. The way
 * back goes to the collection.
 */
const load = cache(async (token: string, slug: string): Promise<RecipeRow | null> => {
    const where = recipeViaCollectionWhere(token, slug);
    if (!where) return null;

    const [row, rating] = await Promise.all([
        prisma.recipe.findFirst({ where, include: recipeInclude }),
        loadRatingSummary(where),
    ]);
    return row && { ...row, rating };
});

export async function generateMetadata({
    params,
}: {
    params: Promise<{ token: string; slug: string; locale: string }>;
}): Promise<Metadata> {
    const { token, slug, locale } = await params;
    const found = await load(token, slug);
    const recipe = found && inLanguage(found, locale);
    const tRecipe = await getTranslations({ locale, namespace: 'Recipe' });

    if (!recipe) return { title: tRecipe('notFound'), robots: { index: false, follow: false } };

    const description = recipe.description?.trim() || tRecipe('metaFallback');
    const image = recipe.images[0]?.url ?? '/og-default.png';

    return {
        title: `${recipe.title} — ${APP_NAME}`,
        description,
        // A secret link, like /r and /c: never to be indexed.
        robots: { index: false, follow: false, nocache: true },
        // The address of the page that was shared is all a preview needs to know.
        referrer: 'no-referrer',
        openGraph: {
            type: 'article',
            siteName: APP_NAME,
            locale,
            title: recipe.title,
            description,
            url: localeUrl(getSiteUrl(), locale, collectionRecipePath(token, slug)),
            images: [{ url: image, alt: recipe.title, width: 1200, height: 630 }],
        },
    };
}

export default async function CollectionRecipePage({
    params,
}: {
    params: Promise<{ token: string; slug: string; locale: string }>;
}) {
    const { token, slug, locale } = await params;

    const recipe = await load(token, slug);
    if (!recipe) notFound();

    const tShare = await getTranslations('Share');
    const url = localeUrl(getSiteUrl(), locale, collectionRecipePath(token, slug));

    return (
        <>
            <p className="print:hidden border-b border-line px-4 py-3 text-center text-sm text-muted">
                <Link href={`/c/${token}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                    {tShare('backToCollection')}
                </Link>
            </p>

            <RecipeArticle
                recipe={recipe}
                // A note is a kitchen diary; whoever was sent this link did not ask for it.
                notes={[]}
                // Somebody who put a photograph into a private cookbook did not
                // agree to it travelling out of it on a link.
                cooked={[]}
                // The link was to this collection, not a way into the rest of the cookbook.
                similar={[]}
                currentUserId={null}
                locale={locale}
                mode="shared"
                isLoggedIn={false}
                isAdmin={false}
                isFavorited={false}
                userRatingValue={0}
                views={recipe.views}
                url={url}
                publicUrl={null}
            />
        </>
    );
}
