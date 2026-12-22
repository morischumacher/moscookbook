import { getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import TranslationFresh from './TranslationFresh';
import { Link } from '@/i18n/routing';
import RatingDisplay from '@/components/RatingDisplay';
import FavoriteButton from '@/components/FavoriteButton';
import RecipeSource from '@/components/recipe/RecipeSource';
import ViewTracker from '@/components/ViewTracker';
import ReactMarkdown from 'react-markdown';
import { StorePicture } from '@/components/ui/InlinePicture';
import RecipeBody from '@/components/recipe/RecipeBody';
import { splitSteps } from '@/lib/steps';
import { withCelsius } from '@/lib/units';
import { KNOWN_TAGS } from '@/lib/tags';
import { autoLinks } from '@/lib/recipeAutoLink';
import Gallery from '@/components/recipe/Gallery';
import BackToList from '@/components/recipe/BackToList';
import RecipeNotes, { type RecipeNote } from '@/components/recipe/RecipeNotes';
import Cooked, { type CookedEntry } from '@/components/recipe/Cooked';
import SimilarRecipes from '@/components/recipe/SimilarRecipes';
import type { SimilarRecipe } from '@/lib/similarRecipes';
import type { StructuredIngredient } from '@/lib/ingredientParts';
import { formatMinutes } from '@/lib/amount';
import { buildRecipeJsonLd } from '@/lib/recipeJsonLd';
import { formatDate } from '@/lib/formatDate';
import { inLanguage, type StoredTranslation } from '@/lib/recipeTranslation';
import { averageOf, type RatingSummary } from '@/lib/ratingSummary';

export interface RecipeRow {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    category: string | null;
    nationality: string | null;
    /** Every category and cuisine; the first ones are the two fields above. */
    categories: string[];
    cuisines: string[];
    /** 0–3 chillies. */
    spiciness: number;
    instructions: string;
    /** Tips & notes, markdown; "" when there are none. Optional: a shared page builds its own row. */
    tips?: string;
    views: number;
    servings: number | null;
    prepMinutes: number | null;
    cookMinutes: number | null;
    tags: string[];
    createdAt: Date;
    /** Whether the recipe's own address works without an account. */
    isPublic: boolean;
    /**
     * Imported and tidied, but not yet one of this cookbook's own.
     *
     * Carried on the row rather than looked up where it is needed, because
     * every surface that renders a recipe has to be able to refuse a draft to
     * somebody without an account, and a field that has to be fetched
     * separately is a field somebody will forget to fetch.
     */
    isDraft: boolean;
    /** Only the admins see it. See lib/recipeVisibility. Optional: a shared page builds its own row. */
    onlyMe?: boolean;
    shareToken: string | null;
    /**
     * The recipe's own searchable wording. Not shown anywhere — it is what
     * "recipes like this one" is computed from, and it comes with the row
     * that is already being read rather than costing a second query.
     */
    searchTitle: string;
    searchBody: string;
    images: { url: string }[];
    /**
     * How many ratings and their total, not the ratings themselves: the page
     * shows an average and a count, and the viewer's own rating is looked up
     * on its own (lib/ratingSummary). Loaded beside the row, not in
     * recipeInclude, because Prisma cannot aggregate inside an include.
     */
    rating: RatingSummary;
    ingredients: (StructuredIngredient & { item?: IngredientExtras['item']; linkedRecipe?: IngredientExtras['linkedRecipe']; altItemIds?: number[] })[];
    /**
     * The share this recipe was made from, for its link and nothing else.
     * Optional: a recipe typed in by hand has no capture behind it, and the
     * surfaces that render a recipe without asking for one (the shared page
     * builds its own row) should not have to invent an empty array.
     */
    captures?: { sourceUrl: string | null }[];
    /** The language it was written in, and its translation. See lib/recipeTranslation. */
    language?: string | null;
    translations?: StoredTranslation[];
}

/** What the page needs from the database, in one place so both routes agree. */
export const recipeInclude = {
    images: { orderBy: { position: 'asc' } },
    ingredients: {
        orderBy: { position: 'asc' },
        // What the ingredient is ("Koreanisches Chilipulver"), and the recipe of ours a row is.
        include: {
            item: { select: { de: true, en: true, infoDe: true, infoEn: true, aboutDe: true, aboutEn: true } },
            linkedRecipe: { select: { slug: true, title: true, language: true, isDraft: true, onlyMe: true, translations: { select: { locale: true, title: true } } } },
        },
    },
    /*
     * The capture this recipe was made from, for the one field worth showing:
     * where it came from. One row, because a recipe is made from one share —
     * a merge attaches a second, and the first is the one that made it.
     *
     * Only ever read for the link. Everything else on a capture is the raw
     * material the recipe replaced.
     */
    captures: { orderBy: { id: 'asc' }, take: 1, select: { sourceUrl: true } },
    // Both, at most two rows; the page picks the reader's (lib/recipeTranslation).
    translations: { select: { locale: true, title: true, description: true, instructions: true, tips: true, ingredients: true, source: true } },
} as const;

export interface RecipeArticleProps {
    recipe: RecipeRow;
    locale: string;
    /**
     * `private` is the cookbook itself: signed in, everything works.
     * `shared` is somebody holding a link, who has no account and is not going
     * to make one — so nothing that needs an account is offered to them, rather
     * than offered and then refused.
     */
    mode: 'private' | 'shared';
    isLoggedIn: boolean;
    isAdmin: boolean;
    isFavorited: boolean;
    userRatingValue: number;
    views: number;
    /** The canonical address of whichever page is being rendered. */
    url: string;
    /** The public link, when one exists. Only ever shown to an admin. */
    publicUrl: string | null;
    /**
     * Entries written about this recipe. Empty on the shared page: a note is a
     * kitchen diary, and the person you sent a recipe to did not ask for it.
     */
    notes: RecipeNote[];
    /**
     * Who cooked this, when, what they would change and what it looked like.
     *
     * Empty on the shared page and on a public recipe: somebody who wrote a
     * note or put a photograph into a private cookbook did not agree to it
     * travelling out of it on a link.
     */
    cooked: CookedEntry[];
    /** Whose entries are whose. Null for a reader with no account. */
    currentUserId: number | null;
    /**
     * Four recipes like this one. Empty on the shared page: somebody holding a
     * link to one recipe was given that recipe, not a way into the rest of a
     * private cookbook.
     */
    similar: SimilarRecipe[];
}

export default async function RecipeArticle({
    recipe: written,
    locale,
    mode,
    isLoggedIn,
    isAdmin,
    isFavorited,
    userRatingValue,
    views,
    url,
    publicUrl,
    notes,
    cooked,
    currentUserId,
    similar,
}: RecipeArticleProps) {
    // In the reader's language when it has been translated into it.
    const recipe = inLanguage(written, locale);
    // Each row's explanation and recipe link, from the original's rows — a translation's are the same, row for row.
    // Not on a stale translation: its rows may no longer be the original's, row for row.
    // The alternatives' cards ("oder Hüfte"), for their few words and explanation beside the row's.
    const altIds = [...new Set(written.ingredients.flatMap((row) => row.altItemIds ?? []))];
    const altCards = new Map(
        (altIds.length ? await prisma.ingredientItem.findMany({ where: { id: { in: altIds } }, select: { id: true, de: true, en: true, infoDe: true, infoEn: true, aboutDe: true, aboutEn: true } }) : []).map((card) => [card.id, card])
    );
    // A row that names another recipe of ours links to it, even if nobody linked it by hand (Loop 4, lib/recipeAutoLink).
    // Only inside the cookbook, like the hand-made link, and only for rows without one – the hand-made link wins.
    const rows = mode === 'private' ? await withAutoLinks(written.ingredients, written.id, written.language ?? 'de', isAdmin) : written.ingredients;
    const extras = recipe.translated && recipe.stale ? undefined : rowExtras(rows, recipe.ingredients.length, locale, mode === 'private', isAdmin, altCards);
    const t = await getTranslations('Recipe');
    const tTags = await getTranslations('Tags');
    const tagLabel = (tag: string) => (KNOWN_TAGS.includes(tag) ? tTags(tag as 'vegan') : `#${tag}`);

    // The method one step each, with any Fahrenheit given in Celsius beside
    // it: the oven here has a Celsius dial.
    const stepTexts = splitSteps(withCelsius(recipe.instructions));
    const tCategory = await getTranslations('Categories');
    const tCuisine = await getTranslations('Cuisines');

    const averageRating = averageOf(recipe.rating);

    // Free text as well as the usual ones, so only the known values are
    // translated. At most three in the head, however many there are: a
    // recipe filed under nine must not push its own title down the page.
    const labels = [
        ...recipe.categories.map((value) => (tCategory.has(value) ? tCategory(value) : value)),
        ...recipe.cuisines.map((value) => (tCuisine.has(value) ? tCuisine(value) : value)),
    ];

    const totalMinutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
    const times = [
        recipe.prepMinutes ? { label: t('prepTime'), value: formatMinutes(recipe.prepMinutes, locale) } : null,
        recipe.cookMinutes ? { label: t('cookTime'), value: formatMinutes(recipe.cookMinutes, locale) } : null,
        recipe.prepMinutes && recipe.cookMinutes
            ? { label: t('totalTime'), value: formatMinutes(totalMinutes, locale) }
            : null,
        // Not the servings: the stepper below says how many, and changes;
        // a second, fixed number up here contradicted it (work #44).
    ].filter((entry): entry is { label: string; value: string } => entry !== null);


    return (
        // The page's main landmark: nothing around a recipe provides one.
        <main className="min-h-screen w-full bg-page pb-32">
        <article>
            {mode === 'private' && <ViewTracker recipeId={recipe.id} />}

            {/* The markup this application reads out of other people's pages,
                written for ours. Only on the shared page: the private one is
                behind a login, so nothing is there to read it, and emitting a
                machine-readable copy of a recipe that is supposed to need an
                account would be an odd thing to do.
                JSON.stringify escapes the content, and the only way out of a
                script block is the closing tag, so that one sequence is broken
                up. */}
            {mode === 'shared' && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(buildRecipeJsonLd({ ...recipe, url })).replace(
                            /</g,
                            '\\u003c'
                        ),
                    }}
                />
            )}

            {/*
                The photograph opens the page, full width and edge to edge, and
                the content rides up over its bottom edge on a rounded sheet.
                A recipe is a picture of a dish before it is a list of words,
                and this is the layout that says so.

                Not on paper: a printed recipe wants its method on the first
                page, not a photograph filling it.
            */}
            {/* No photograph, no hero: an empty grey block the height of a
                phone's first screen said "picture missing" louder than
                anything else on the page. The title starts the page instead. */}
            {recipe.images.length > 0 && (
                <div className="print:hidden">
                    {/* "hero": full width on a phone, the reading column's width on
                        a laptop. Without it the photograph spanned the whole
                        screen and was taller than the window. */}
                    <Gallery
                        variant="hero"
                        images={recipe.images.map((image) => image.url)}
                        title={recipe.title}
                    />
                </div>
            )}

            <header
                className={`relative z-10 mx-auto max-w-2xl bg-page px-5 sm:px-8 print:hidden ${
                    recipe.images.length > 0 ? '-mt-7 rounded-t-3xl pt-7 sm:-mt-10' : 'pt-8 sm:pt-12'
                }`}
            >
                {/* The print stylesheet hides the navigation, and the logo used
                    to go with it — a printed recipe came out unbranded. This is
                    the same mark, shown only on paper. */}

                {/* A link holder has no list to go back to. */}
                {mode === 'private' && <BackToList />}

                <p className="font-mono font-normal mt-2 text-xs uppercase tracking-widest text-faint">
                    {/* Every one: a "+1" that could not be opened hid what it counted (work #44). */}
                    {labels.join(' · ') || formatDate(recipe.createdAt, locale, 'short')}
                </p>

                <h1 className="mt-2 text-3xl font-extrabold leading-[1.12] tracking-tight text-ink sm:text-4xl">
                    {recipe.title}
                </h1>

                {/* For the admin only: a reader has nothing to do with where a text came from. */}
                {isAdmin && recipe.translated && written.language && (
                    <p lang={locale} className="mt-1 text-xs text-faint">
                        {t('translatedFrom', { language: written.language })}
                        {recipe.stale && (
                            <>
                                {' '}· {t('translationStale')}
                                <TranslationFresh recipeId={recipe.id} locale={locale === 'en' ? 'en' : 'de'} />
                            </>
                        )}
                    </p>
                )}

                {recipe.description && (
                    <p className="mt-3 text-lg text-muted">
                        {recipe.description}
                    </p>
                )}

                {/*
                    Times, servings and the rating as one row of pills. They are
                    the same kind of fact — small, countable, glanced at — and
                    they used to be spread over a bordered date line, a
                    definition list and a rating row, three typographic voices
                    for one paragraph's worth of information.
                */}
                {(times.length > 0 || recipe.rating.count > 0) && (
                    // Values, not chips (Loop 2): a label in the system's mono, the value in ink.
                    <div className="print:hidden mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
                        {times.map((entry) => (
                            <span key={entry.label} className="inline-flex items-baseline gap-2">
                                <span className="font-mono font-normal text-xs uppercase tracking-widest text-faint">{entry.label}</span>
                                <span className="text-base text-ink">{entry.value}</span>
                            </span>
                        ))}
                    </div>
                )}

                {/* What is in it and how hot, with their icons: the first thing
                    somebody vegetarian or chilli-shy looks for. */}
                {(recipe.tags.some((tag) => KNOWN_TAGS.includes(tag)) || recipe.spiciness > 0) && (
                    <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                        {recipe.tags
                            .filter((tag) => KNOWN_TAGS.includes(tag))
                            .map((tag) => (
                                <span key={tag}>{tagLabel(tag)}</span>
                            ))}
                        {recipe.spiciness > 0 && (
                            <span>{tTags('spicinessLevel', { level: recipe.spiciness })}</span>
                        )}
                    </p>
                )}

                {/* Tags lead back to the list, filtered — "what else is vegan".
                    Only for people with an account: the list is theirs. */}
                {recipe.tags.some((tag) => !KNOWN_TAGS.includes(tag)) && (
                    <div className="print:hidden mt-3 flex flex-wrap gap-2 text-sm">
                        {recipe.tags.filter((tag) => !KNOWN_TAGS.includes(tag)).map((tag) =>
                            mode === 'private' ? (
                                <Link
                                    key={tag}
                                    href={`/?tag=${encodeURIComponent(tag)}`}
                                    className="rounded-full border border-control px-3 py-1 text-muted hover:border-ink hover:text-ink"
                                >
                                    {tagLabel(tag)}
                                </Link>
                            ) : (
                                <span key={tag} className="rounded-full border border-line px-3 py-1 text-muted">
                                    {tagLabel(tag)}
                                </span>
                            )
                        )}
                    </div>
                )}

                {/* The heart shares the rating's row rather than taking one of
                    its own: they are the same gesture — what you thought of it —
                    and stacked they cost three lines between the facts above and
                    the recipe below. */}
                <div className="print:hidden mt-5 flex items-start justify-between gap-2">
                    <RatingDisplay
                        recipeId={recipe.id}
                        initialAverage={averageRating}
                        initialCount={recipe.rating.count}
                        initialUserRating={userRatingValue}
                        isLoggedIn={mode === 'private' && isLoggedIn}
                        views={views}
                        infoClassName="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted"
                    />

                    {mode === 'private' && (
                        // On paper, so it takes the page's own ink rather than
                        // the muted colour of the meta line it stands in: this
                        // is the heart somebody actually presses, and it
                        // should not look like a caption.
                        <span className="shrink-0 text-ink">
                            <FavoriteButton
                                recipeId={recipe.id}
                                initialFavorited={isFavorited}
                                disabled={!isLoggedIn}
                            />
                        </span>
                    )}
                </div>

                {/*
                    Where it came from, under the row about what people thought
                    of it — which is the same kind of fact: something about the
                    recipe rather than part of it.

                    Only visible to admins: non-admin users should never see
                    the external source link on recipe pages.
                */}
                {/* The admin edits from the recipe itself, not only from the list. */}
                {isAdmin && mode === 'private' && (
                    <div className="print:hidden mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <Link href={`/admin/edit/${recipe.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 hover:text-ink">
                            {t('edit')}
                        </Link>
                        {recipe.captures?.[0]?.sourceUrl && <RecipeSource url={recipe.captures[0].sourceUrl} />}
                    </div>
                )}

                {/*
                    The visibility panel that stood here is gone.
                    
                    It answered "who can see this" with two of the three
                    stages and a box, while the Share button further down
                    answered it a third way by minting a link without saying
                    so. One control now — the button opens it — and the one
                    thing the panel had that the button did not, a state you
                    could read without pressing anything, is the line beside
                    the button in the admin list.
                */}

            </header>

            <div className="h-10 w-full sm:h-14 print:hidden" aria-hidden="true" />

            <div className="container mx-auto max-w-2xl px-5 sm:px-8 print:max-w-none print:px-0">
                <RecipeBody
                    recipeId={recipe.id}
                    ingredients={recipe.ingredients}
                    extras={extras}
                    steps={stepTexts.map((step, index) => (
                        <ReactMarkdown key={index} components={{ img: StorePicture }}>
                            {step}
                        </ReactMarkdown>
                    ))}
                    stepTexts={stepTexts}
                    tips={
                        recipe.tips?.trim() ? (
                            <ReactMarkdown components={{ img: StorePicture }}>{withCelsius(recipe.tips)}</ReactMarkdown>
                        ) : undefined
                    }
                    canShop={mode === 'private' && isLoggedIn}
                    baseServings={recipe.servings}
                    title={recipe.title}
                    locale={locale}
                    /*
                     * Where this recipe stands, and whether this person may
                     * move it. The button opens the dialog for an admin and
                     * hands the address over directly for anybody else —
                     * somebody holding a shared link has no stages to choose
                     * between, so a dialog would only be three refusals.
                     */
                    share={{
                        isPublic: recipe.isPublic,
                        linkUrl: publicUrl,
                        ownUrl: url,
                        mayChange: mode === 'private' && isAdmin,
                        onlyMe: Boolean(written.onlyMe),
                    }}
                    print={{
                        eyebrow: labels.join(' · '),
                        description: recipe.description,
                        facts: times.filter((entry) => entry.label !== t('servings')),
                        url,
                    }}
                />

                {mode === 'private' && (
                    <div className="print:hidden">
                        {/* One section, not two. The fact, the note and the
                            pictures are one evening — see the component. */}
                        <Cooked
                            recipeId={recipe.id}
                            entries={cooked}
                            canLog={isLoggedIn}
                            isAdmin={isAdmin}
                            currentUserId={currentUserId}
                            locale={locale}
                        />

                        <RecipeNotes
                            notes={notes}
                            recipeId={recipe.id}
                            isAdmin={isAdmin}
                            locale={locale}
                        />

                        <SimilarRecipes recipes={similar} />
                    </div>
                )}
            </div>
        </article>
        </main>
    );
}

/** The rows, each without a hand-made link given the recipe its name is, if there is exactly one (lib/recipeAutoLink). */
async function withAutoLinks<T extends { name: string; linkedRecipe?: IngredientExtras['linkedRecipe'] }>(rows: T[], self: number, language: string, isAdmin: boolean): Promise<T[]> {
    if (rows.every((row) => row.linkedRecipe)) return rows;
    const candidates = await prisma.recipe.findMany({
        where: { isDraft: false, ...(isAdmin ? {} : { onlyMe: false }) },
        select: { id: true, slug: true, title: true, language: true, isDraft: true, onlyMe: true, translations: { select: { locale: true, title: true } } },
    });
    const hits = autoLinks(rows.map((row) => row.name), candidates, self, language, isAdmin);
    return rows.map((row, index) => {
        const hit = hits[index];
        if (row.linkedRecipe || !hit) return row;
        const { id: _id, ...linked } = hit;
        void _id;
        return { ...row, linkedRecipe: linked };
    });
}

interface IngredientExtras {
    item: { de: string; en: string; infoDe: string | null; infoEn: string | null; aboutDe: string | null; aboutEn: string | null } | null;
    linkedRecipe: { slug: string; title: string; language: string | null; isDraft: boolean; onlyMe: boolean; translations: { locale: string; title: string }[] } | null;
}

/**
 * Per row: what the ingredient is, in the reader's language, and where the
 * recipe a row is ("Kimchi") can be read — only in the cookbook itself and
 * only to a recipe the reader may see. Nothing when the rows shown are not
 * the original's one for one.
 */
type AltCard = { id: number; de: string; en: string; infoDe: string | null; infoEn: string | null; aboutDe: string | null; aboutEn: string | null };

function rowExtras(rows: (Partial<IngredientExtras> & { altItemIds?: number[] })[], shown: number, locale: string, inside: boolean, isAdmin: boolean, altCards: Map<number, AltCard>) {
    if (rows.length !== shown) return undefined;
    const en = locale === 'en';
    return rows.map((row) => {
        // Each alternative with what is known about it, named in the reader's language.
        const alternatives = (row.altItemIds ?? []).flatMap((id) => {
            const card = altCards.get(id);
            const info = (en ? card?.infoEn : card?.infoDe)?.trim() || undefined;
            const about = (en ? card?.aboutEn : card?.aboutDe)?.trim() || undefined;
            return card && (info || about) ? [{ name: (en ? card.en || card.de : card.de || card.en) || '', info, about }] : [];
        });
        const info = (locale === 'en' ? row.item?.infoEn : row.item?.infoDe)?.trim() || undefined;
        const about = (locale === 'en' ? row.item?.aboutEn : row.item?.aboutDe)?.trim() || undefined;
        const linked = row.linkedRecipe;
        const visible = inside && linked && !linked.isDraft && (!linked.onlyMe || isAdmin);
        const title = linked ? (linked.language !== locale && linked.translations.find((entry) => entry.locale === locale)?.title) || linked.title : '';
        // With alternatives beside it, the row's own explanation says whose it is too ("Rinderfilet: …").
        const name = alternatives.length && row.item ? (en ? row.item.en || row.item.de : row.item.de || row.item.en) : undefined;
        return { info, about, link: visible && linked ? { slug: linked.slug, title } : undefined, ...(alternatives.length ? { alternatives, name } : {}) };
    });
}
