import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { collectionByToken } from '@/lib/collectionQuery';
import CollectionIntro from '@/components/collection/CollectionIntro';
import CollectionGrid from '@/components/collection/CollectionGrid';
import Logo from '@/components/brand/Logo';
import { getSiteUrl } from '@/lib/siteUrl';
import { shareUrl } from '@/lib/shareToken';
import { pageContainer, pageTop } from '@/lib/ui';
import { APP_NAME } from '@/lib/brand';

/**
 * A collection somebody was sent.
 *
 * The link is a permission to read what is in the collection: every recipe in
 * it opens in full at `/c/<token>/r/<slug>`, without an account — a jar given
 * away with a QR code on it is the reason. It is not a way into the rest of a
 * private cookbook: a recipe that is not in this collection is not found
 * through it, and the recipes' own addresses stay as private as they were.
 *
 * Deliberately plain. Whoever opens this has no account and may never want one;
 * the page's job is to be readable and to say where it came from.
 */

// Deduped between generateMetadata and the page, so the link is read once.
const load = cache(collectionByToken);

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string; token: string }>;
}): Promise<Metadata> {
    const { locale, token } = await params;
    const collection = await load(token);

    if (!collection) return { title: APP_NAME, robots: { index: false, follow: false } };

    const t = await getTranslations({ locale, namespace: 'Collections' });
    const url = shareUrl(getSiteUrl(), locale, token, 'collection');

    return {
        title: collection.title,
        description: collection.description ?? t('sharedBy'),
        alternates: { canonical: url },
        // A secret link, like /r and /p: never to be indexed.
        robots: { index: false, follow: false, nocache: true },
        openGraph: {
            type: 'article',
            title: collection.title,
            description: collection.description ?? t('sharedBy'),
            url,
        },
    };
}

export default async function SharedCollectionPage({
    params,
}: {
    params: Promise<{ locale: string; token: string }>;
}) {
    const { token } = await params;
    const collection = await load(token);

    if (!collection) notFound();

    const t = await getTranslations('Collections');

    return (
        <main className={`${pageContainer} pb-32`}>
            <div className={pageTop}>
                <CollectionIntro
                    title={collection.title}
                    description={collection.description}
                    imageUrl={collection.imageUrl ?? collection.recipes[0]?.imageUrl ?? null}
                    meta={t('recipeCount', { count: collection.recipes.length })}
                />
            </div>

            <div className="mt-8">
                {/* Each tile opens the recipe inside this link, not at its own
                    address: the link is the permission (lib/collectionShareRead). */}
                <CollectionGrid recipes={collection.recipes} linkTo={{ sharedToken: token }} />
            </div>

            <footer className="mt-16 flex flex-col items-start gap-3 border-t border-line pt-8">
                <Logo height={32} />
                <p className="font-mono font-normal text-xs uppercase tracking-widest text-faint">{t('sharedBy')}</p>
            </footer>
        </main>
    );
}
