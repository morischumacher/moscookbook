import { asLanguage } from '@/lib/recipeTranslation';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { linkAllUnlinked } from '@/lib/ingredientCatalog';
import { forgetCollectionFacets } from '@/lib/collectionFacets';
import { menuStyle } from '@/lib/menu';
import { requireAdmin } from '@/lib/auth';
import { parseArchive, cookEntriesFrom, postRecipeSlugs, type ArchivePost, type ArchiveRecipe } from '@/lib/archive';
import { newRecipeData } from '@/lib/recipeRepo';
import { asChapter } from '@/lib/chapters';
import { normaliseTags } from '@/lib/tags';
import { describeWriteFailure } from '@/lib/prismaErrors';
import { postSearchFields } from '@/lib/searchText';
import { failed as reportFailure } from '@/lib/reportServerError';
import { keepRevisionOf } from '@/lib/revisionsDb';
import { snapshotOf } from '@/lib/revisions';

const MAX_BODY_BYTES = 20 * 1024 * 1024;

/**
 * A restore writes a row per recipe, per entry and per photograph, and the
 * default ceiling on a serverless function is short enough that a real
 * cookbook can reach it. Sixty seconds is what every Vercel plan allows; a
 * timeout at least now leaves each recipe whole (see below) rather than one of
 * them deleted.
 */
export const maxDuration = 60;

/**
 * A date from an archive, or null.
 *
 * `new Date('nonsense')` is an Invalid Date, and Prisma throws on one. That
 * threw inside the loop, which aborted the restore — and by then a recipe had
 * already been deleted to make room for the one that could not be written.
 */
function safeDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function recipeData(recipe: ArchiveRecipe) {
    return newRecipeData({
        title: recipe.title,
        slug: recipe.slug,
        description: recipe.description,
        instructions: recipe.instructions,
        tips: recipe.tips,
        category: recipe.category,
        nationality: recipe.nationality,
        servings: recipe.servings,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        // Restored as it was. Dropping it would quietly turn every published
        // recipe private, and the first anybody would know is a link they had
        // given somebody having stopped working. An archive from before this
        // field existed defaults to false, which is the safe direction.
        isPublic: recipe.isPublic,
        isDraft: recipe.isDraft,
        onlyMe: recipe.onlyMe,
        createdAt: safeDate(recipe.createdAt) ?? new Date(),
        imageUrls: recipe.images,
        ingredients: recipe.ingredients,
        tags: normaliseTags(recipe.tags),
        // An older archive has only the single fields; the lists follow them.
        categories: recipe.categories.length > 0 ? recipe.categories.slice(0, 5) : recipe.category ? [recipe.category] : [],
        cuisines: recipe.cuisines.length > 0 ? recipe.cuisines.slice(0, 5) : recipe.nationality ? [recipe.nationality] : [],
        spiciness: recipe.spiciness,
        chapter: asChapter(recipe.chapter),
        language: asLanguage(recipe.language),
        // One per recipe is what the form makes; the other language's.
        translation: recipe.translations.find((row) => row.locale !== recipe.language) ?? null,
    });
}

/**
 * Restores an archive.
 *
 * Existing recipes are left alone unless `replace` is set: a restore that
 * silently overwrites the version you have been editing is not a restore, it
 * is a second disaster. Views, ratings and favourites are not imported —
 * they belong to this installation, not to the recipes.
 *
 * Two rules make this safe to run, and both were missing:
 *
 * **Each recipe is replaced inside a transaction.** It used to delete the old
 * row and then create the new one as two separate statements. If the create
 * failed — a date that parsed to Invalid Date, a connection drop, the function
 * timing out — the recipe was gone and nothing took its place. The restore had
 * destroyed data. Delete and create now succeed or fail together.
 *
 * **One bad recipe does not stop the rest.** A single throw used to abort the
 * loop into the catch below, leaving everything after it unprocessed and the
 * admin looking at "the archive could not be imported" with no idea how much
 * of it had gone in. Each row is attempted on its own and the failures are
 * counted and named in the response.
 */
/** The one account with this name, or null when none or several have it. */
async function authorByName(name: string | null | undefined): Promise<number | null> {
    const wanted = (name ?? '').trim();
    if (!wanted) return null;
    const matches: { id: number }[] = await prisma.user.findMany({ where: { name: wanted }, select: { id: true }, take: 2 });
    return matches.length === 1 ? matches[0].id : null;
}

export async function POST(req: NextRequest) {
    const auth = await requireAdmin();
    if ('response' in auth) return auth.response;

    const length = Number(req.headers.get('content-length') ?? '0');
    if (length > MAX_BODY_BYTES) {
        return NextResponse.json({ message: 'That archive is too large to import here.' }, { status: 413 });
    }

    let payload: unknown;
    try {
        payload = await req.json();
    } catch {
        return NextResponse.json({ message: 'That file is not valid JSON.' }, { status: 400 });
    }

    const body = payload as { archive?: unknown; replace?: unknown };
    const replace = body?.replace === true;
    const result = parseArchive(body?.archive ?? payload);

    if (!result.ok || !result.archive) {
        return NextResponse.json({ message: result.error ?? 'Not a valid archive' }, { status: 400 });
    }

    try {
        const existing: { slug: string }[] = await prisma.recipe.findMany({ select: { slug: true } });
        const existingSlugs = new Set(existing.map((recipe) => recipe.slug));

        let created = 0;
        let replaced = 0;
        let skipped = 0;
        const failed: { slug: string; reason: string }[] = [];

        for (const recipe of result.archive.recipes) {
            const exists = existingSlugs.has(recipe.slug);

            if (exists && !replace) {
                skipped += 1;
                continue;
            }

            try {
                if (exists) {
                    /*
                     * In place, keeping the row and its id. Deleting and
                     * creating it again cascaded everything that points at a
                     * recipe: ratings, favourites, every cook entry since the
                     * backup with its photographs, its revisions, its place in
                     * collections and posts the archive does not carry, and
                     * the link from a menu's dish. Only what the archive
                     * describes is replaced — the text, pictures, ingredients
                     * and translation.
                     */
                    const data = recipeData(recipe);
                    // What is about to be replaced goes into the history
                    // first, as an edit would: a restore over newer work was
                    // otherwise the one change with no way back.
                    const current = await prisma.recipe.findUnique({
                        where: { slug: recipe.slug },
                        select: {
                            id: true, title: true, slug: true, description: true, category: true, nationality: true,
                            instructions: true, tips: true, servings: true, prepMinutes: true, cookMinutes: true, tags: true, isDraft: true,
                            ingredients: { orderBy: { position: 'asc' }, select: { raw: true, name: true, section: true } },
                        },
                    });
                    if (current) await keepRevisionOf(current.id, snapshotOf(current), auth.user.name);
                    await prisma.recipe.update({
                        where: { slug: recipe.slug },
                        data: {
                            ...data,
                            // Finishing a draft is one-way: an older archive
                            // must not turn a finished recipe back into one.
                            ...(current && !current.isDraft ? { isDraft: false } : {}),
                            // An archive from before the chapters must not take back what somebody confirmed.
                            ...(data.chapter ? {} : { chapter: undefined }),
                            images: { deleteMany: {}, ...data.images },
                            ingredients: { deleteMany: {}, ...data.ingredients },
                            translations: { deleteMany: {}, ...('translations' in data ? data.translations : {}) },
                        },
                    });
                } else {
                    await prisma.recipe.create({ data: recipeData(recipe) });
                }

                if (exists) replaced += 1;
                else created += 1;
            } catch (error) {
                // Named, so the admin knows which recipe to look at rather than
                // being told a number.
                failed.push({
                    slug: recipe.slug,
                    reason: describeWriteFailure(error),
                });
                reportFailure(`Archive import: recipe ${recipe.slug} failed`, error);
            }
        }

        // Every recipe's ingredients into the catalogue (lib/ingredientCatalog), as a save by hand does.
        await linkAllUnlinked(5000).catch(() => undefined);

        // Entries and photographs come after every recipe exists, because both
        // point at one by slug. A slug the archive does not carry — a note
        // about a recipe that was skipped, say — leaves the entry standing on
        // its own rather than dropping it: losing writing to a missing link
        // would be worse than an entry with nothing attached.
        const slugToId = new Map<string, number>(
            (
                await prisma.recipe.findMany({ select: { id: true, slug: true } })
            ).map((recipe: { id: number; slug: string }) => [recipe.slug, recipe.id])
        );

        let posts = 0;
        const postCollections: ArchivePost[] = [];
        for (const post of result.archive.posts) {
            const taken = await prisma.post.findUnique({
                where: { slug: post.slug },
                // Its link too: the archive does not carry secret links, and
                // replacing the entry in place of itself must not end one
                // somebody was sent.
                select: { id: true, shareToken: true },
            });

            // Same rule as a recipe: what is already here is not overwritten
            // unless that was asked for.
            if (taken && !replace) continue;

            // The search columns are written here too: the restore in the
            // browser never runs `npm run reindex`, and entries restored
            // without them could not be found by the blog's search.
            try {
                // Same transaction rule as a recipe: the old entry only goes
                // away if the new one arrives.
                await prisma.$transaction([
                    ...(taken ? [prisma.post.deleteMany({ where: { slug: post.slug } })] : []),
                    prisma.post.create({
                        data: {
                            shareToken: taken?.shareToken ?? null,
                            title: post.title,
                            slug: post.slug,
                            body: post.body,
                            imageUrl: post.imageUrl,
                            publishedAt: safeDate(post.publishedAt),
                            ...postSearchFields({ title: post.title, body: post.body }),
                            // Only a published entry can be on the open web.
                            isPublic: post.isPublic && safeDate(post.publishedAt) !== null,
                            createdAt: safeDate(post.createdAt) ?? new Date(),
                            // The recipes it is about, those the archive has.
                            recipes: {
                                create: postRecipeSlugs(post)
                                    .map((slug) => slugToId.get(slug))
                                    .filter((id): id is number => id !== undefined)
                                    .map((recipeId, index) => ({ recipeId, position: index })),
                            },
                            // Authorship is by name in an archive and accounts
                            // are not in one, so a restored entry has no author
                            // rather than a wrong one.
                            authorId: null,
                        },
                    }),
                ]);
                posts += 1;
                if (post.collectionSlugs.length > 0) postCollections.push(post);
            } catch (error) {
                failed.push({
                    slug: post.slug,
                    reason: describeWriteFailure(error),
                });
                reportFailure(`Archive import: post ${post.slug} failed`, error);
            }
        }

        // Cookings, with their pictures.
        //
        // `cookEntriesFrom` is what makes an archive written before the merge
        // restore into the shape that exists now: a version-5 archive already
        // has entries, and an older one is folded from its two lists using the
        // same rule the database migration used. A backup that only its own
        // build can read is not a backup.
        //
        // Authorship is dropped, like everywhere else here — accounts are not
        // in an archive, and a note attributed to the wrong person is worse
        // than one attributed to nobody. An entry needs somebody to own it,
        // and the admin doing the restoring is the only account this code can
        // be sure exists.
        let entries = 0;
        let photos = 0;

        for (const entry of cookEntriesFrom(result.archive)) {
            const recipeId = slugToId.get(entry.recipeSlug);
            // Unlike a blog post, a cooking has nowhere to be shown without
            // its recipe — the same reason its foreign key cascades.
            if (recipeId === undefined) continue;

            // Without a readable date there is nothing to recognise it by
            // next time, and "now" made a new copy on every restore.
            const cookedAt = safeDate(entry.cookedAt);
            if (!cookedAt) continue;

            try {
                // The recipe and the moment are what make an entry unique, so
                // restoring the same archive twice does not double it.
                const already: { id: number } | null = await prisma.cookEntry.findFirst({
                    // Whoever wrote it: an entry by somebody else was not found
                    // under the admin's name and was created again each time.
                    where: { recipeId, cookedAt },
                    select: { id: true },
                });

                const target: { id: number } = already
                    ? already
                    : await prisma.cookEntry.create({
                          // Its author by name when exactly one account has
                          // it; otherwise nobody ("Someone") rather than the
                          // admin restoring, who wrote none of these.
                          data: { recipeId, userId: await authorByName(entry.author), cookedAt, note: entry.note },
                          select: { id: true },
                      });

                if (!already) entries += 1;

                for (const [index, url] of entry.photos.entries()) {
                    // The url is what makes a picture unique; the same archive
                    // imported twice should not double every photograph.
                    const seen: { id: number } | null = await prisma.cookEntryPhoto.findFirst({
                        where: { url, entryId: target.id },
                        select: { id: true },
                    });
                    if (seen) continue;

                    await prisma.cookEntryPhoto.create({
                        data: { url, position: index, entryId: target.id },
                    });
                    photos += 1;
                }
            } catch (error) {
                reportFailure(`Archive import: cooking for ${entry.recipeSlug} failed`, error);
            }
        }

        // A restore can bring in a whole cookbook's worth of categories.
        forgetCollectionFacets();

        // Collections last: they point at recipes by slug, so the recipes
        // have to exist. A collection whose recipes are not all in the archive
        // is restored with the ones that are rather than skipped — half a menu
        // is more use than none, and the missing ones are missing either way.
        let collections = 0;
        for (const collection of result.archive.collections) {
            const recipeIds = collection.recipeSlugs
                .map((slug) => slugToId.get(slug))
                .filter((id): id is number => id !== undefined);

            try {
                const taken = await prisma.collection.findUnique({
                    where: { slug: collection.slug },
                    select: { id: true, shareToken: true },
                });

                if (taken && !replace) continue;

                await prisma.$transaction([
                    ...(taken
                        ? [prisma.collection.deleteMany({ where: { slug: collection.slug } })]
                        : []),
                    prisma.collection.create({
                        data: {
                            shareToken: taken?.shareToken ?? null,
                            title: collection.title,
                            slug: collection.slug,
                            description: collection.description,
                            imageUrl: collection.imageUrl,
                            isPublic: collection.isPublic,
                            createdAt: safeDate(collection.createdAt) ?? new Date(),
                            recipes: {
                                create: recipeIds.map((recipeId, index) => ({
                                    recipeId,
                                    position: index,
                                })),
                            },
                        },
                    }),
                ]);

                collections += 1;
            } catch (error) {
                failed.push({
                    slug: collection.slug,
                    reason: describeWriteFailure(error),
                });
                reportFailure(`Archive import: collection ${collection.slug} failed`, error);
            }
        }

        // Which collections each entry is about, now that the collections
        // exist. Positions follow the archive's order.
        for (const post of postCollections) {
            const [row, found] = await Promise.all([
                prisma.post.findUnique({ where: { slug: post.slug }, select: { id: true } }),
                prisma.collection.findMany({
                    where: { slug: { in: post.collectionSlugs } },
                    select: { id: true, slug: true },
                }),
            ]);
            if (!row) continue;

            const idBySlug = new Map(found.map((collection) => [collection.slug, collection.id]));
            await prisma.postCollection
                .createMany({
                    data: post.collectionSlugs
                        .map((slug) => idBySlug.get(slug))
                        .filter((id): id is number => id !== undefined)
                        .map((collectionId, index) => ({ postId: row.id, collectionId, position: index })),
                    skipDuplicates: true,
                })
                .catch((error) => reportFailure(`Archive import: collections of ${post.slug}`, error));
        }

        // Menus after the recipes, for the same reason as collections. A dish
        // whose recipe is not here stays on the card as words.
        let menus = 0;
        for (const menu of result.archive.menus) {
            try {
                const taken = await prisma.menu.findUnique({ where: { slug: menu.slug }, select: { id: true, shareToken: true } });
                if (taken && !replace) continue;

                await prisma.$transaction([
                    ...(taken ? [prisma.menu.deleteMany({ where: { slug: menu.slug } })] : []),
                    prisma.menu.create({
                        data: {
                            shareToken: taken?.shareToken ?? null,
                            title: menu.title,
                            slug: menu.slug,
                            occasion: menu.occasion,
                            date: menu.date ? safeDate(menu.date) : null,
                            guests: menu.guests,
                            style: menuStyle(menu.style),
                            intro: menu.intro,
                            createdAt: safeDate(menu.createdAt) ?? new Date(),
                            items: {
                                create: menu.items.map((item, index) => ({
                                    position: index,
                                    course: item.course,
                                    title: item.title,
                                    description: item.description,
                                    recipeId: item.recipeSlug ? (slugToId.get(item.recipeSlug) ?? null) : null,
                                })),
                            },
                        },
                    }),
                ]);
                menus += 1;
            } catch (error) {
                failed.push({ slug: menu.slug, reason: describeWriteFailure(error) });
                reportFailure(`Archive import: menu ${menu.slug} failed`, error);
            }
        }

        return NextResponse.json({
            created,
            replaced,
            skipped,
            total: result.archive.recipes.length,
            posts,
            entries,
            photos,
            collections,
            menus,
            // Reported rather than thrown: the rest of the archive is in, and
            // the admin needs to know exactly what is not.
            failed,
        });
    } catch (error) {
        reportFailure('Archive import error:', error);
        return NextResponse.json({ message: 'The archive could not be imported.' }, { status: 500 });
    }
}
