import { Suspense } from 'react';
import { canonicalCategory, canonicalCuisine } from '@/lib/recipeLabels';
import { after } from 'next/server';
import { ensureCatalogTidy, ensureTranslationPairs } from '@/lib/ingredientDecideDb';
import { failed } from '@/lib/reportServerError';
import { getLocale, getTranslations } from 'next-intl/server';
import { visibleTo } from '@/lib/recipeVisibility';
import { Link } from '@/i18n/routing';
import FilterChips from '@/components/home/FilterChips';
import OfflineFavorites from '@/components/home/OfflineFavorites';
import RecipeIndex, { type IndexRecipe, type IndexSection } from '@/components/home/RecipeIndex';
import prisma from '@/lib/prisma';
import { collectionFacets } from '@/lib/collectionFacets';
import { getCurrentUser } from '@/lib/auth';
import { buildTsQuery } from '@/lib/searchText';
import { parseIngredientQuery, variantsOf } from '@/lib/ingredientSearch';
import { buttonSecondary } from '@/lib/ui';
import { asChapter, byChapter } from '@/lib/chapters';
import { NEWEST, NEWEST_FROM, listOrder } from '@/lib/recipeList';
import { rankedSearch } from '@/lib/recipeSearchDb';
import { askedWords, searchReason, type Reason } from '@/lib/searchReason';
import { formatMinutes } from '@/lib/amount';
import { formatDate } from '@/lib/formatDate';
import { QUICK_MINUTES } from '@/lib/tags';
import EmptyState from '@/components/ui/EmptyState';

interface RecipeListRow {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    chapter: string | null;
    categories: string[];
    cuisines: string[];
    tags: string[];
    servings: number | null;
    prepMinutes: number | null;
    cookMinutes: number | null;
    createdAt: Date;
    images: { url: string }[];
    ingredients: { name: string }[];
    /** Only the reader's language. */
    translations: { title: string; description: string }[];
}

/** One "this recipe has an ingredient like X" clause. */
interface HasIngredient {
    ingredients: {
        some: {
            OR: { name: { contains: string; mode: 'insensitive' } }[];
        };
    };
}

interface RecipeWhere {
    /**
     * Always false here.
     *
     * A draft is a recipe that has been tidied up but that nobody has cooked
     * and stood behind yet, and the front page is the cookbook's answer to
     * "what shall I make" — offering something unproven there is the one thing
     * the draft state exists to prevent. They live at /drafts instead.
     */
    isDraft: false;
    /** Absent for an admin; see lib/recipeVisibility. */
    onlyMe?: false;
    chapter?: string;
    categories?: { has: string };
    cuisines?: { has: string };
    spiciness?: { gte: number };
    tags?: { has: string };
    id?: { in: number[] };
    /** One entry per ingredient somebody said they have: all of them must match. */
    AND?: HasIngredient[];
}

/**
 * How many published blog entries a search also matches.
 *
 * Entries are not mixed into the grid — a blog post is not a recipe and a
 * tile is not what it looks like. But somebody who searched here should not
 * have to know that the answer might be one page over, so a search that also
 * matches writing says so.
 */
async function postsMatching(tsquery: string): Promise<number> {
    const hits = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*)::bigint AS count
        FROM "Post"
        WHERE "publishedAt" IS NOT NULL
          AND "searchVector" @@ to_tsquery('german', ${tsquery})
    `;
    return Number(hits[0]?.count ?? 0);
}

/** Recipes that take half an hour or less, prep and cooking together. */
async function quickRecipeIds(admin: boolean): Promise<number[]> {
    const rows = await prisma.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "Recipe"
        WHERE "isDraft" = false
          AND ("onlyMe" = false OR ${admin})
          AND COALESCE("prepMinutes", 0) + COALESCE("cookMinutes", 0) BETWEEN 1 AND ${QUICK_MINUTES}
    `;
    return rows.map((row) => row.id);
}

export default async function HomePage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
    params: Promise<{ locale: string }>;
}) {
    // The ingredient list only: unused leftovers out once a day, and the cards of a recipe's two languages
    // made one (lib/ingredientDecideDb). No recipe is ever rewritten by itself.
    after(() =>
        ensureCatalogTidy()
            .catch((error) => failed('ingredient tidy-up', error))
            .then(() => ensureTranslationPairs())
            .catch((error) => failed('translation pairs', error))
    );
    const t = await getTranslations('Home');
    const locale = await getLocale();
    const tBlog = await getTranslations('Blog');
    const tTags = await getTranslations('Tags');
    const tChapter = await getTranslations('Chapters');
    const tCategory = await getTranslations('Categories');
    const tCuisine = await getTranslations('Cuisines');
    const tCooked = await getTranslations('Cooked');

    const {
        sort: sortParam,
        category: categoryParam,
        nationality: nationalityParam,
        favorites,
        search: searchParam,
        have: haveParam,
        tag: tagParam,
        quick: quickParam,
        spicy: spicyParam,
        chapter: chapterParam,
    } = await searchParams;

    // Text from the address, made safe to hand to Postgres: a NUL character
    // ("?tag=%00") is not valid in its text and failed the whole query.
    const text = (value: string | string[] | undefined) =>
        typeof value === 'string' ? value.replace(/\u0000/g, '').slice(0, 200) : '';
    const order = listOrder(text(sortParam));
    const chapter = asChapter(chapterParam);
    // An old link ("?category=Appetizer") finds what is now filed under its key.
    const category = text(categoryParam) ? canonicalCategory(text(categoryParam)!) : text(categoryParam);
    const nationality = text(nationalityParam) ? canonicalCuisine(text(nationalityParam)!) : text(nationalityParam);
    const search = text(searchParam);
    const have = text(haveParam);
    const tag = text(tagParam).trim().toLowerCase();
    const quick = quickParam === 'true';
    const spicy = spicyParam === 'true';
    const showFavorites = favorites === 'true';
    // Anything narrowing the list: then an empty result is the search's, not the cookbook's.
    const filtered = Boolean(search || have || chapter || tag || category || nationality || quick || spicy || showFavorites);

    /*
     * Everything that does not depend on anything else, at once.
     *
     * This page used to wait for the user, then their favourites, then the
     * search ranking, then the count and the chips, then the tiles, then the
     * blog-post count: six round trips in a row before a single tile could be
     * drawn. Now it waits twice — once for the user and the two searches,
     * once for the list, the chips and the favourites.
     */
    const tsquery = search ? buildTsQuery(search) : null;
    const asked = search ? askedWords(search) : [];

    // First, because what the lists may contain depends on who asks: an
    // admin's "only me" recipes are theirs alone (lib/recipeVisibility).
    const user = await getCurrentUser();
    const admin = Boolean(user?.admin);
    const [ranked, matchingPosts, quickIds] = await Promise.all([
        tsquery !== null ? rankedSearch(asked, admin) : null,
        tsquery !== null ? postsMatching(tsquery) : 0,
        quick ? quickRecipeIds(admin) : null,
    ]);
    const isLoggedIn = user !== null;

    const favoritesQuery: Promise<{ recipeId: number }[]> = user
        ? prisma.favorite.findMany({ where: { userId: user.id }, select: { recipeId: true } })
        : Promise.resolve([]);

    // Needed before the list only when the list *is* the favourites.
    const earlyFavorites = showFavorites && isLoggedIn ? await favoritesQuery : null;

    const where: RecipeWhere = { isDraft: false, ...visibleTo(user) };
    if (chapter) where.chapter = chapter;
    if (category) where.categories = { has: category };
    if (nationality) where.cuisines = { has: nationality };
    if (spicy) where.spiciness = { gte: 1 };
    if (tag) where.tags = { has: tag };

    if (earlyFavorites) {
        where.id = { in: earlyFavorites.map((favorite) => favorite.recipeId) };
    }

    /**
     * "What can I make with what is in the house."
     *
     * Every named ingredient has to be present, not any of them: the question
     * is whether a recipe can be cooked tonight, and "you have half of it" is
     * not an answer. That makes it one `AND` per word rather than a ranked
     * query — and it runs against the structured Ingredient rows, whose `name`
     * column is indexed and already has the quantity stripped off.
     */
    const wanted = parseIngredientQuery(have);

    if (wanted.length > 0) {
        where.AND = wanted.map((word) => ({
            ingredients: {
                some: {
                    // One word, several spellings: what was typed, its singular,
                    // and the ae/oe/ue form. `contains` does the rest, so
                    // "zwiebel" finds "rote Zwiebeln".
                    OR: variantsOf(word).map((form) => ({
                        name: { contains: form, mode: 'insensitive' as const },
                    })),
                },
            },
        }));
    }

    let rankById: Map<number, number> | null = null;

    // Half an hour or less, all in: a sum of two columns, which the query
    // builder cannot say, so it narrows by id like the search does.
    if (quickIds) {
        const allowed = new Set(quickIds);
        where.id = where.id ? { in: where.id.in.filter((id) => allowed.has(id)) } : { in: quickIds };
    }

    if (ranked) {
        rankById = new Map(ranked.map((id, index) => [id, index]));

        // Favourites may already have narrowed this; a search on top of it
        // narrows further rather than replacing it.
        where.id = where.id
            ? { in: where.id.in.filter((id) => rankById?.has(id)) }
            : { in: ranked };
    }

    /*
     * Every recipe the filters let through, with what a row and the preview beside it draw, and nothing else.
     *
     * All of them and no pages: the list is read by chapter, and a chapter cut in two by "page 2 of 4" is neither
     * found by scrolling nor by the browser's own search. A row is a line of text and a 48-pixel picture.
     */
    const facetsQuery = collectionFacets();
    const [facets, rows, myFavorites]: [Awaited<typeof facetsQuery>, RecipeListRow[], { recipeId: number }[]] = await Promise.all([
        facetsQuery,
        prisma.recipe.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: {
                id: true,
                title: true,
                slug: true,
                description: true,
                chapter: true,
                categories: true,
                cuisines: true,
                tags: true,
                servings: true,
                prepMinutes: true,
                cookMinutes: true,
                createdAt: true,
                images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
                ingredients: { orderBy: { position: 'asc' }, select: { name: true } },
                translations: { where: { locale }, select: { title: true, description: true } },
            },
        }),
        earlyFavorites ?? favoritesQuery,
    ]);
    const ids = rows.map((row) => row.id);
    const [ratings, notes] = await Promise.all([
        order === 'rating' ? prisma.rating.groupBy({ by: ['recipeId'], where: { recipeId: { in: ids } }, _avg: { value: true } }) : [],
        // The last thing anybody noted about it. Notes are the household's: nobody else gets them (see Recipe.isPublic).
        isLoggedIn
            ? prisma.cookEntry.findMany({
                  where: { recipeId: { in: ids }, note: { not: null }, NOT: { note: '' } },
                  orderBy: [{ recipeId: 'asc' }, { cookedAt: 'desc' }],
                  distinct: ['recipeId'],
                  select: { recipeId: true, note: true, cookedAt: true, user: { select: { name: true } } },
              })
            : [],
    ]);

    const favoriteIds = new Set(myFavorites.map((favorite) => favorite.recipeId));
    const noteOf = new Map(notes.map((entry) => [entry.recipeId, entry]));
    const named = (translate: { has: (key: never) => boolean; (key: never): string }, value: string) =>
        translate.has(value as never) ? translate(value as never) : value;

    /** "mit Kokosmilch" */
    const inWords = (reason: Reason | null): string => {
        if (!reason) return '';
        if (reason.kind === 'ingredient') return t('reasonWith', { what: reason.names.join(', ') });
        if (reason.kind === 'text') return t('reasonText');
        return named({ cuisine: tCuisine, category: tCategory, tag: tTags }[reason.kind] as never, reason.value);
    };

    const recipes: IndexRecipe[] = rows.map((row) => {
        const names = row.ingredients.map((ingredient) => ingredient.name);
        const title = row.translations[0]?.title || row.title;
        const time = formatMinutes((row.prepMinutes ?? 0) + (row.cookMinutes ?? 0), locale);
        const note = noteOf.get(row.id);
        return {
            id: row.id,
            title,
            slug: row.slug,
            image: row.images[0]?.url ?? '',
            time,
            favorite: favoriteIds.has(row.id),
            reason: search
                ? inWords(searchReason(asked, { title, ingredients: names, cuisines: row.cuisines, categories: row.categories, tags: row.tags }))
                : '',
            description: (row.translations[0] ? row.translations[0].description : row.description) ?? '',
            facts: [time, row.servings ? t('forServings', { count: row.servings }) : ''].filter(Boolean).join(', '),
            ingredients: [...new Set(names)].slice(0, 16).join(', '),
            note: note?.note ? { text: note.note.slice(0, 300), by: `${note.user?.name ?? tCooked('someone')}, ${formatDate(note.cookedAt, locale, 'short')}` } : null,
        };
    });

    /*
     * The order. By chapter as in a book, and inside a chapter by name, because that is how one looks something up.
     * A search is a list of answers, the best first; and somebody who asks for the newest or the best rated gets that.
     */
    const sections: IndexSection[] = [];
    const count = t('resultCount', { count: rows.length });
    if (rankById && order === null) {
        const rank = rankById;
        sections.push({ key: 'results', title: count, recipes: [...ids].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)) });
    } else if (order === 'rating') {
        const average = new Map(ratings.map((row) => [row.recipeId, row._avg.value ?? 0]));
        sections.push({ key: 'rating', title: t('sortRating'), recipes: [...ids].sort((a, b) => (average.get(b) ?? 0) - (average.get(a) ?? 0)) });
    } else if (order === 'recent') {
        sections.push({ key: 'recent', title: t('sortRecent'), recipes: ids });
    } else if (rows.length > 0) {
        if (!filtered && rows.length >= NEWEST_FROM) {
            sections.push({ key: 'newest', title: t('newest'), recipes: ids.slice(0, NEWEST) });
        }
        const titleOf = new Map(recipes.map((recipe) => [recipe.id, recipe.title]));
        const alphabet = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
        const chapters = byChapter(rows);
        for (const group of chapters) {
            sections.push({
                key: group.chapter ?? 'open',
                // Before anything has a chapter, "without one" would be a heading over the whole book.
                title: group.chapter ? tChapter(group.chapter) : chapters.length === 1 ? t('allRecipes') : t('noChapter'),
                recipes: group.recipes.map((row) => row.id).sort((a, b) => alphabet.compare(titleOf.get(a) ?? '', titleOf.get(b) ?? '')),
                ...(group.chapter === null && admin ? { action: { href: '/admin/chapters', label: t('confirmChapters') } } : {}),
            });
        }
    }

    // The facets are shared by everybody and so leave out "only me" recipes; an admin's list includes theirs.
    const allCount = admin ? await prisma.recipe.count({ where: { isDraft: false } }) : facets.total;

    return (
        <main className="container mx-auto max-w-3xl px-5 pb-32 md:px-8 lg:max-w-6xl">
            <RecipeIndex
                sections={sections}
                recipes={recipes}
                favoriteWord={t('favorite')}
                empty={
                <EmptyState
                    className="mt-6 border-t border-line"
                    text={t('noResults')}
                    hint={filtered ? t('noResultsHint') : t('noRecipesHint')}
                    action={
                        filtered ? (
                            <Link href="/" className={buttonSecondary}>
                                {t('resetAll')}
                            </Link>
                        ) : null
                    }
                />
                }
            >
                <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-4 pt-6 sm:pt-10">
                    <h1 className="text-3xl font-semibold tracking-tight text-ink">{t('title')}</h1>
                    {admin && (
                        <Link href="/admin/create" className={buttonSecondary}>
                            {t('add')}
                        </Link>
                    )}
                </header>

                <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
                    <FilterChips
                        chapters={facets.chapters}
                        categories={facets.categories}
                        cuisines={facets.cuisines}
                        tags={facets.tags}
                        spicyCount={facets.spicy}
                        isLoggedIn={isLoggedIn}
                        total={allCount}
                    />
                </Suspense>

                {/* With the favourites showing, the offer to keep them for a
                    kitchen with no signal. */}
                {showFavorites && isLoggedIn && (
                    <div className="mt-3">
                        <OfflineFavorites />
                    </div>
                )}

                {/* Search and filters change the list as one types, and nothing
                    said so to a screen reader. One region, always there, whose
                    words change — one that appears with its text is often not read. */}
                <p role="status" className="sr-only">
                    {rows.length > 0 ? count : t('noResults')}
                </p>

                {rows.length > 0 && matchingPosts > 0 && (
                    <p className="mt-3 text-sm text-muted">
                        <Link href={`/blog?search=${encodeURIComponent(search)}`} className="underline underline-offset-4">
                            {tBlog('alsoInBlog', { count: matchingPosts })}
                        </Link>
                    </p>
                )}
            </RecipeIndex>
        </main>
    );
}
