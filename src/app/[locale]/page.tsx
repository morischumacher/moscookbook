import { Suspense } from 'react';
import { canonicalCategory, canonicalCuisine } from '@/lib/recipeLabels';
import { after } from 'next/server';
import { ensureConvention } from '@/lib/ingredientConventionDb';
import { ensureVoice } from '@/lib/recipeVoiceDb';
import { ensureUnitsInLine } from '@/lib/ingredientUnitsDb';
import { ensureCatalogTidy, ensureTranslationPairs } from '@/lib/ingredientDecideDb';
import { ensureDescriptionsTidy } from '@/lib/descriptionTidyDb';
import { ensureLoneUnitsCleared } from '@/lib/loneUnitsDb';
import { failed } from '@/lib/reportServerError';
import { getLocale, getTranslations } from 'next-intl/server';
import { visibleTo } from '@/lib/recipeVisibility';
import { Link } from '@/i18n/routing';
import FilterChips from '@/components/home/FilterChips';
import OfflineFavorites from '@/components/home/OfflineFavorites';
import RecipeCard from '@/components/RecipeCard';
import prisma from '@/lib/prisma';
import { collectionFacets } from '@/lib/collectionFacets';
import { getCurrentUser } from '@/lib/auth';
import { buildTsQuery } from '@/lib/searchText';
import { parseIngredientQuery, variantsOf } from '@/lib/ingredientSearch';
import { buttonSecondary, pageContainer } from '@/lib/ui';
import { DIET_TAGS, KNOWN_TAGS, QUICK_MINUTES, TAG_ICONS, chillies } from '@/lib/tags';
import EmptyState from '@/components/ui/EmptyState';

interface RecipeListRow {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    category: string | null;
    nationality: string | null;
    tags: string[];
    spiciness: number;
    views: number;
    createdAt: Date;
    images: { url: string }[];
    ratings: { value: number }[];
    /** Only the reader's language: a tile shows its title and description. */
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
    categories?: { has: string };
    cuisines?: { has: string };
    spiciness?: { gte: number };
    tags?: { has: string };
    id?: { in: number[] };
    /** One entry per ingredient somebody said they have: all of them must match. */
    AND?: HasIngredient[];
}

type RecipeOrderBy = { createdAt: 'desc' } | { views: 'desc' };

/** One screenful. The page never loads the whole collection. */
const PAGE_SIZE = 24;

/**
 * How many search hits are ever ranked.
 *
 * The raw query below had no LIMIT at all: it returned every matching id, and
 * those ids then went into `where.id = { in: … }` for the count *and* for the
 * fetch. A common German stem across a few thousand recipes meant a couple of
 * thousand bind parameters, twice, sorted in Node, to show twenty-four rows.
 * Postgres's own ceiling is 65535 parameters; the practical one is far below.
 *
 * Six hundred is twenty-five pages. Nobody pages twenty-five screens deep into
 * a search — they type a better word — and the ranking means the ones that
 * would fall off the end are the ones that matched least.
 */
const SEARCH_MATCH_CAP = 600;

/**
 * The recipes a search matches, best first, as ids.
 *
 * Annotated as well as parameterised: $queryRaw takes its type argument
 * explicitly, so unlike groupBy nothing is inferred backwards from the
 * assignment, and the annotation still holds when the generated client is
 * absent.
 */
function rankedSearch(tsquery: string, admin: boolean): Promise<{ id: number }[]> {
    return prisma.$queryRaw<{ id: number }[]>`
        SELECT "id"
        FROM "Recipe"
        WHERE "isDraft" = false
          AND ("onlyMe" = false OR ${admin})
          AND "searchVector" @@ to_tsquery('german', ${tsquery})
        ORDER BY ts_rank("searchVector", to_tsquery('german', ${tsquery})) DESC,
                 "createdAt" DESC
        LIMIT ${SEARCH_MATCH_CAP}
    `;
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

function averageRating(ratings: { value: number }[]): number {
    if (ratings.length === 0) return 0;
    return ratings.reduce((sum, rating) => sum + rating.value, 0) / ratings.length;
}

export default async function HomePage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
    params: Promise<{ locale: string }>;
}) {
    // Once after a deploy: every recipe written the cookbook's way (lib/ingredientConventionDb).
    after(() =>
        ensureConvention()
            .catch((error) => failed('ingredient convention', error))
            // And the German method and tips in the du voice (lib/recipeVoiceDb).
            .then(() => ensureVoice())
            .catch((error) => failed('recipe voice', error))
            // And every recipe in its ingredients' standard units where that is sure (lib/ingredientUnitsDb).
            .then(() => ensureUnitsInLine())
            .catch((error) => failed('standard units', error))
            // And, once a day, unused leftovers out of the ingredient list (lib/ingredientDecideDb).
            .then(() => ensureCatalogTidy())
            .catch((error) => failed('ingredient tidy-up', error))
            // And imported descriptions that were a whole social caption, tidied (lib/descriptionTidyDb).
            .then(() => ensureDescriptionsTidy())
            .catch((error) => failed('description tidy-up', error))
            // And the cards of a recipe's two languages made one (lib/ingredientDecideDb).
            .then(() => ensureTranslationPairs())
            .catch((error) => failed('translation pairs', error))
            // And a translation's lone units ("tbsp") beside an amount migration 0067 emptied (lib/loneUnitsDb).
            .then(() => ensureLoneUnitsCleared())
            .catch((error) => failed('lone units', error))
    );
    const t = await getTranslations('Home');
    const locale = await getLocale();
    const tSite = await getTranslations('Site');
    const tBlog = await getTranslations('Blog');
    const tTags = await getTranslations('Tags');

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
        page: pageParam,
    } = await searchParams;

    // Text from the address, made safe to hand to Postgres: a NUL character
    // ("?tag=%00") is not valid in its text and failed the whole query.
    const text = (value: string | string[] | undefined) =>
        typeof value === 'string' ? value.replace(/\u0000/g, '').slice(0, 200) : '';
    const sort = text(sortParam) || 'recent';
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
    const filtered = Boolean(search || have || tag || category || nationality || quick || spicy || showFavorites);

    /*
     * Everything that does not depend on anything else, at once.
     *
     * This page used to wait for the user, then their favourites, then the
     * search ranking, then the count and the chips, then the tiles, then the
     * blog-post count: six round trips in a row before a single tile could be
     * drawn. Now it waits twice — once for the user and the two searches,
     * once for the list, its count, the chips and the favourites.
     */
    const tsquery = search ? buildTsQuery(search) : null;

    // First, because what the lists may contain depends on who asks: an
    // admin's "only me" recipes are theirs alone (lib/recipeVisibility).
    const user = await getCurrentUser();
    const admin = Boolean(user?.admin);
    const [ranked, matchingPosts, quickIds] = await Promise.all([
        tsquery !== null ? rankedSearch(tsquery, admin) : null,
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
    if (category) where.categories = { has: category };
    if (nationality) where.cuisines = { has: nationality };
    if (spicy) where.spiciness = { gte: 1 };
    if (tag) where.tags = { has: tag };

    if (earlyFavorites) {
        where.id = { in: earlyFavorites.map((favorite) => favorite.recipeId) };
    }

    /**
     * Relevance order for the current search, most relevant first.
     *
     * The ranking has to come from Postgres — it is the only thing that knows
     * how the German stemmer folded each word — so this is one raw query, and
     * everything afterwards works on ids like the rating sort does. That means
     * loading the ids of every hit rather than one page of them; for a personal
     * cookbook the list is short, and paying that to keep all the filtering in
     * one place is the right trade.
     */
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
        const matchedIds = ranked.map((row) => row.id);
        rankById = new Map(matchedIds.map((id, index) => [id, index]));

        // Favourites may already have narrowed this; a search on top of it
        // narrows further rather than replacing it.
        where.id = where.id
            ? { in: where.id.in.filter((id) => rankById?.has(id)) }
            : { in: matchedIds };
    }

    // A search sorts by relevance unless the visitor picked a different order
    // themselves. `sortParam` is read before defaulting precisely so that
    // "nothing chosen" can be told apart from "chose newest".
    const sortByRelevance = rankById !== null && sortParam === undefined;

    const orderBy: RecipeOrderBy = sort === 'views' ? { views: 'desc' } : { createdAt: 'desc' };

    const requestedPage = Number.parseInt(typeof pageParam === 'string' ? pageParam : '1', 10);
    // Capped: a page number beyond any list is an empty page, and one beyond
    // a 64-bit integer was a database error.
    const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 10_000) : 1;
    const skip = (page - 1) * PAGE_SIZE;

    /*
     * Exactly what a tile draws, and nothing else.
     *
     * This was `{ images: { orderBy }, ratings: true }`, which fetched every
     * photograph of every recipe on the page when a tile shows one, and every
     * column of every rating row — id, userId, recipeId, both timestamps — to
     * add five numbers up and divide. Twenty-four recipes with six photographs
     * and a dozen ratings each is a few thousand rows crossing the wire to
     * render twenty-four squares. The admin list next door already got this
     * right; the front page, the busiest page on the site, did not.
     */
    const tile = {
        id: true,
        title: true,
        slug: true,
        description: true,
        category: true,
        nationality: true,
        tags: true,
        spiciness: true,
        views: true,
        createdAt: true,
        images: { orderBy: { position: 'asc' as const }, take: 1, select: { url: true } },
        ratings: { select: { value: true } },
        // A recipe written in the other language, in this one when it has
        // been translated. See lib/recipeTranslation.
        translations: { where: { locale }, select: { title: true, description: true } },
    };

    // The chips describe the whole collection rather than the current result,
    // because a chip that leads to an empty page is worse than no chip — and
    // because that makes the answer the same for everybody, which is what lets
    // it be computed once instead of on every visit. The two groupBys behind it
    // read the entire table and no index can change that; see lib/collectionFacets.
    /**
     * Reads one page of recipes in an order the database cannot produce itself.
     *
     * Every sort that is not a plain column ranks ids first and then needs the
     * rows back in that order — which `IN (…)` does not promise — so the
     * ordering is reapplied after the fetch.
     */
    async function rowsInOrder(pageIds: number[]): Promise<RecipeListRow[]> {
        if (pageIds.length === 0) return [];

        const unordered: RecipeListRow[] = await prisma.recipe.findMany({
            // `isDraft` again, even though every list of ids reaching here was
            // built with it. This is the last query before the tiles are drawn,
            // and it is the one that would be forgotten by whoever adds the
            // seventh way of sorting.
            where: { id: { in: pageIds }, isDraft: false, ...visibleTo(user) },
            select: tile,
        });

        return pageIds
            .map((id) => unordered.find((recipe) => recipe.id === id))
            .filter((recipe): recipe is RecipeListRow => recipe !== undefined);
    }

    /**
     * Every id the filters let through.
     *
     * The filters are a Prisma `where` — favourites, the search, the
     * ingredient words, the chips, visibility — and saying all of that again
     * in SQL would be a second copy of the rules for who may see what, one
     * that nobody would remember to keep in step. So the sorts Prisma cannot
     * express start from these ids and do only the ordering in SQL.
     */
    async function matchingIds(): Promise<number[]> {
        const matching: { id: number }[] = await prisma.recipe.findMany({ where, select: { id: true } });
        return matching.map((row) => row.id);
    }

    /** The page of tiles, in whichever order was asked for. */
    async function listRecipes(): Promise<RecipeListRow[]> {

        if (sortByRelevance && rankById) {
            // The filters may have removed some hits, so the ids are re-read
            // through `where` and then put back into the ranking's order.
            const ordered = (await matchingIds()).sort(
                (a, b) => (rankById.get(a) ?? 0) - (rankById.get(b) ?? 0)
            );
            return rowsInOrder(ordered.slice(skip, skip + PAGE_SIZE));
        } else if (sort === 'rating') {
            /*
             * Prisma cannot order by an average across a relation, so this one
             * query does: the filtered ids, each with its average (0 for a
             * recipe nobody has rated), best first and the newer id first on
             * a tie — and only the page shown comes back, not every average.
             * The ids are a bound array parameter, never text in the query.
             */
            const ids = await matchingIds();
            if (ids.length === 0) return [];

            const pageRows = await prisma.$queryRaw<{ id: number }[]>`
                SELECT m."id"
                FROM unnest(${ids}::int[]) AS m("id")
                LEFT JOIN (
                    SELECT "recipeId", AVG("value") AS "average"
                    FROM "Rating"
                    WHERE "recipeId" = ANY(${ids}::int[])
                    GROUP BY "recipeId"
                ) a ON a."recipeId" = m."id"
                ORDER BY COALESCE(a."average", 0) DESC, m."id" DESC
                LIMIT ${PAGE_SIZE} OFFSET ${skip}
            `;
            return rowsInOrder(pageRows.map((row) => row.id));
        } else if (sort === 'forgotten') {
            /*
             * "Not made in a while", which is the question a cookbook is actually
             * for once it has more recipes than anybody can hold in their head.
             *
             * Same shape as the rating sort, and for the same reason: Prisma cannot
             * order by an aggregate across a relation, so the filtered ids are
             * ranked in one query that returns only the page shown.
             *
             * A recipe nobody has ever cooked sorts first, because it is the most
             * forgotten thing there is — and that is the difference between this
             * and "oldest": a recipe added in 2023 and made last week is not
             * waiting for anybody. It counts as cooked at the epoch, which is
             * what the in-memory sort this replaced did (a time of 0), so the
             * order and its tie-break on the id are unchanged.
             */
            const ids = await matchingIds();
            if (ids.length === 0) return [];

            const pageRows = await prisma.$queryRaw<{ id: number }[]>`
                SELECT m."id"
                FROM unnest(${ids}::int[]) AS m("id")
                LEFT JOIN (
                    SELECT "recipeId", MAX("cookedAt") AS "lastCooked"
                    FROM "CookEntry"
                    WHERE "recipeId" = ANY(${ids}::int[])
                    GROUP BY "recipeId"
                ) c ON c."recipeId" = m."id"
                ORDER BY COALESCE(c."lastCooked", TIMESTAMP '1970-01-01 00:00:00') ASC, m."id" ASC
                LIMIT ${PAGE_SIZE} OFFSET ${skip}
            `;
            return rowsInOrder(pageRows.map((row) => row.id));
        } else {
            return prisma.recipe.findMany({ where, orderBy, skip, take: PAGE_SIZE, select: tile });
        }
    }

    /*
     * Nothing narrowed and nobody who may see "only me" recipes: the list is
     * every finished recipe that is not an admin's own, which is exactly
     * what the cached facets' `total` counts (`isDraft: false, onlyMe:
     * false` in lib/collectionFacets). The busiest view of the busiest page
     * then does without its count query. Any other key on `where` — a
     * filter, a search, favourites — or an admin viewer, and it is counted.
     */
    const unfiltered = !admin && Object.keys(where).every((key) => key === 'isDraft' || key === 'onlyMe');
    const facetsQuery = collectionFacets();
    const [total, facets, recipes, myFavorites] = await Promise.all([
        unfiltered ? facetsQuery.then((all) => all.total) : prisma.recipe.count({ where }),
        facetsQuery,
        listRecipes(),
        earlyFavorites ?? favoritesQuery,
    ]);
    // One lookup of the viewer's favourites powers both the "favourites only"
    // filter and the filled-in heart on each card.
    const favoriteRecipeIds = new Set(myFavorites.map((favorite) => favorite.recipeId));

    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

    /** Paging must not drop the filters the visitor set. */
    const pageHref = (target: number) => {
        const params = new URLSearchParams();
        if (sort !== 'recent') params.set('sort', sort);
        if (category) params.set('category', category);
        if (nationality) params.set('nationality', nationality);
        if (search) params.set('search', search);
        if (have) params.set('have', have);
        if (showFavorites) params.set('favorites', 'true');
        if (tag) params.set('tag', tag);
        if (quick) params.set('quick', 'true');
        if (spicy) params.set('spicy', 'true');
        if (target > 1) params.set('page', String(target));
        const query = params.toString();
        return query ? `/?${query}` : '/';
    };

    // Only what a card draws: this object is serialised into the page for the
    // client component, and a spread sent every rating row along with it.
    const formattedRecipes = recipes.map((recipe) => ({
        id: recipe.id,
        title: recipe.translations[0]?.title || recipe.title,
        slug: recipe.slug,
        createdAt: recipe.createdAt,
        description: (recipe.translations[0] ? recipe.translations[0].description : recipe.description) ?? '',
        category: recipe.category ?? '',
        nationality: recipe.nationality ?? '',
        // Meat or fish and chillies as their icons, read at a glance on a
        // small tile; the diet with its word as well — a carrot alone did not
        // say "vegetarian" (work #43).
        marks: [
            ...recipe.tags
                .filter((tag: string) => KNOWN_TAGS.includes(tag))
                .map((tag: string) => (DIET_TAGS.includes(tag as (typeof DIET_TAGS)[number]) ? `${TAG_ICONS[tag]} ${tTags(tag)}` : TAG_ICONS[tag])),
            chillies(recipe.spiciness),
        ]
            .join(' ')
            .trim(),
        // The same in words, for a screen reader: the icons are hidden from it.
        marksLabel: [
            ...recipe.tags.filter((tag: string) => KNOWN_TAGS.includes(tag)).map((tag: string) => tTags(tag)),
            ...(recipe.spiciness > 0 ? [tTags('spicinessLevel', { level: recipe.spiciness })] : []),
        ].join(', '),
        imageUrl: recipe.images[0]?.url ?? '',
        rating: averageRating(recipe.ratings),
        isFavorited: favoriteRecipeIds.has(recipe.id),
        isLoggedIn,
    }));

    // The facets are shared by everybody and so leave out "only me" recipes;
    // an admin's list includes theirs, and "Alle Kategorien 4" sat above
    // "6 Rezepte". One count, for an admin only.
    const allCount = admin ? await prisma.recipe.count({ where: { isDraft: false } }) : facets.total;

    return (
        <main className={`${pageContainer} pb-32`}>
            {/*
                The navigation already says what this place is called, in the
                same words, forty pixels higher up. Saying it again in 48px was
                the whole first screen of a phone spent on the name of the site
                the person is already looking at — so the heading is now what
                the page is *about*, and the recipes start where the second
                "mo'scookbook" used to be.
            */}
            <header className="pb-6 pt-10 sm:pt-14">
                <h1 className="font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
                    {tSite('description')}
                </h1>
            </header>

            <div className="pb-6">
                <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
                    <FilterChips
                        categories={facets.categories}
                        cuisines={facets.cuisines}
                        tags={facets.tags}
                        quickCount={facets.quick}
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
            </div>

            {/* Search and filters change the list as one types, and nothing
                said so to a screen reader. One region, always there, whose
                words change — one that appears with its text is often not read. */}
            <p role="status" className="sr-only">
                {formattedRecipes.length > 0 ? t('resultCount', { count: total }) : t('noResults')}
            </p>

            {formattedRecipes.length > 0 ? (
                <>
                    <p aria-hidden className="border-t border-line pt-4 text-xs uppercase tracking-widest text-faint">
                        {t('resultCount', { count: total })}
                    </p>

                    {matchingPosts > 0 && (
                        <p className="mt-3 text-sm text-muted">
                            <Link
                                href={`/blog?search=${encodeURIComponent(search)}`}
                                className="underline underline-offset-4"
                            >
                                {tBlog('alsoInBlog', { count: matchingPosts })}
                            </Link>
                        </p>
                    )}
                    {/*
                        Two columns on a phone, three once there is room. Not
                        four: a tile that small stops being a photograph and
                        becomes a swatch.
                    */}
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                        {formattedRecipes.map((recipe, index) => (
                            <RecipeCard key={recipe.id} {...recipe} priority={index < 3} />
                        ))}
                    </div>

                    {pageCount > 1 && (
                        <nav
                            className="flex items-center justify-between border-t border-line pt-6 text-sm"
                            aria-label={t('pagination')}
                        >
                            {page > 1 ? (
                                <Link
                                    href={pageHref(page - 1)}
                                    rel="prev"
                                    className="underline underline-offset-4 hover:text-muted"
                                >
                                    {t('previousPage')}
                                </Link>
                            ) : (
                                <span />
                            )}

                            <span className="text-faint">
                                {t('pageOf', { page, pages: pageCount })}
                            </span>

                            {page < pageCount ? (
                                <Link
                                    href={pageHref(page + 1)}
                                    rel="next"
                                    className="underline underline-offset-4 hover:text-muted"
                                >
                                    {t('nextPage')}
                                </Link>
                            ) : (
                                <span />
                            )}
                        </nav>
                    )}
                </>
            ) : (
                <EmptyState
                    className="border-t border-line"
                    text={t('noResults')}
                    hint={total > 0 || filtered ? t('noResultsHint') : t('noRecipesHint')}
                    action={
                        // Past the end of a list that has recipes – an old link, or a filter narrowed on page five –
                        // the way back to its start; otherwise the way out of the search (D2 B2).
                        page > 1 && total > 0 ? (
                            <Link href={pageHref(1)} className={buttonSecondary}>
                                {t('toFirstPage')}
                            </Link>
                        ) : filtered ? (
                            <Link href="/" className={buttonSecondary}>
                                {t('resetAll')}
                            </Link>
                        ) : null
                    }
                />
            )}
        </main>
    );
}
