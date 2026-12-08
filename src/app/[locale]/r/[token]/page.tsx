import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { inLanguage } from '@/lib/recipeTranslation';
import RecipeArticle, { recipeInclude, type RecipeRow } from '@/components/recipe/RecipeArticle';
import { Link } from '@/i18n/routing';
import prisma from '@/lib/prisma';
import { getSiteUrl } from '@/lib/siteUrl';
import { shareUrl } from '@/lib/shareToken';
import { loadRatingSummary } from '@/lib/ratingSummary';
import { APP_NAME } from '@/lib/brand';

/**
 * A recipe someone was given a link to.
 *
 * Reached without an account, which is the whole point: a link you can send to
 * a friend who is not going to sign up for your cookbook to read how you make
 * a soup. Everything that needs an account — favourites, ratings, the view
 * counter — is simply not offered here.
 *
 * The token is the only thing standing between this page and the public, so it
 * is looked up exactly: an unknown token is a 404 and says nothing more.
 */
const loadShared = cache(async (token: string): Promise<RecipeRow | null> => {
    // A token is 16 random bytes in base64url. Anything else cannot be one, and
    // there is no reason to ask the database about it.
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;

    /*
     * `isDraft: false` in the lookup itself, so a draft behind a share link is
     * simply not found — the same 404 a revoked token gives.
     *
     * The share route already refuses to mint a link for a draft, so this
     * should be unreachable. It is here because this page is the one surface
     * in the whole cookbook that works with no account at all, and "should be
     * unreachable" is not a property worth betting a private recipe on.
     */
    // The rating count and total beside the row rather than after it: the
    // same filter finds the same recipe, and an aggregate cannot ride inside
    // the include (see RecipeRow.rating).
    const [row, rating] = await Promise.all([
        prisma.recipe.findFirst({
            // Nor an "only me" recipe, which never has a link (see recipeColumns).
            where: { shareToken: token, isDraft: false, onlyMe: false },
            include: recipeInclude,
        }),
        loadRatingSummary({ shareToken: token, isDraft: false, onlyMe: false }),
    ]);
    return row && { ...row, rating };
});

export async function generateMetadata({
    params,
}: {
    params: Promise<{ token: string; locale: string }>;
}): Promise<Metadata> {
    const { token, locale } = await params;
    const found = await loadShared(token);
    const recipe = found && inLanguage(found, locale);

    const tRecipe = await getTranslations({ locale, namespace: 'Recipe' });

    if (!recipe) return { title: tRecipe('notFound'), robots: { index: false, follow: false } };

    const description =
        recipe.description?.trim() ||
        `${recipe.category ? recipe.category + ' · ' : ''}${tRecipe('metaFallback')}`;

    // A recipe with no photograph still has to look like something when it is
    // sent to someone. Without a picture WhatsApp and Signal show a bare link,
    // which reads like spam; the branded card at least says where it is from.
    const image = recipe.images[0]?.url ?? '/og-default.png';
    const url = shareUrl(getSiteUrl(), locale, token);

    return {
        title: `${recipe.title} — ${APP_NAME}`,
        description,
        // The link is secret, and a page a search engine has indexed is not.
        // The preview cards below still work: WhatsApp, Signal and iMessage
        // fetch the page when the link is pasted, they do not consult an index.
        robots: { index: false, follow: false, nocache: true },
        openGraph: {
            type: 'article',
            siteName: APP_NAME,
            locale,
            title: recipe.title,
            description,
            publishedTime: recipe.createdAt.toISOString(),
            url,
            images: [{ url: image, alt: recipe.title, width: 1200, height: 630 }],
        },
        twitter: {
            card: 'summary_large_image',
            title: recipe.title,
            description,
            images: [image],
        },
    };
}

export default async function SharedRecipePage({
    params,
}: {
    params: Promise<{ token: string; locale: string }>;
}) {
    const { token, locale } = await params;

    const recipe = await loadShared(token);
    if (!recipe) notFound();

    const tShare = await getTranslations('Share');
    const url = shareUrl(getSiteUrl(), locale, token);

    return (
        <>
            <p className="print:hidden border-b border-line px-4 py-3 text-center text-sm text-muted">
                {tShare('sharedNotice')}{' '}
                <Link href="/login" className="underline underline-offset-4">
                    {tShare('sharedLogin')}
                </Link>
            </p>

            <RecipeArticle
                recipe={recipe}
                // A note is a kitchen diary; whoever was sent this link did
                // not ask for it.
                notes={[]}
                // Somebody who put a photograph into a private cookbook did not
                // agree to it travelling out of it on a link.
                cooked={[]}
            // Empty on purpose: somebody holding a link to one recipe was given
            // that recipe, not a way into the rest of a private cookbook.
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
