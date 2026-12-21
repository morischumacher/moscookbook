import prisma from './prisma';
import { newRecipeData, withFreeSlug } from './recipeRepo';
import { toStructuredIngredients } from './ingredientParts';
import { sourceKey } from './recipeTranslation';
import { freeSlug } from './collectionAddress';
import { generateShareToken } from './shareToken';
import { qrCodeForCollection } from './qrLinkDb';
import { linkRecipe } from './ingredientCatalog';
import { forgetCollectionFacets } from './collectionFacets';
import { pickKey, type GiftPackage, type PackageRecipe } from './giftPackage';

/**
 * Lays a package into the cookbook (lib/giftPackage has the format).
 *
 * For each collection in the file: the collection with its text, its recipes
 * in order, a share link and the QR code for it — everything a jar needs.
 *
 * Harmless to run twice, because the second time is the likely one (a file
 * fixed after the first try):
 * - a collection whose title is already here is left exactly as it is and
 *   reported as such;
 * - a recipe from the file whose title is already here is not made again —
 *   the one that is here is placed, unchanged.
 *
 * Recipes made from the file are finished and private: not drafts (they are
 * the giver's own, checked in the repo), not public (the share link is what
 * opens them), not "only me" (a collection never shows those).
 */

export interface LaidCollection {
    key: string;
    title: string;
    status: 'created' | 'exists';
    slug: string;
    /** Entries left empty: a recipe to pick that was not picked, or picked and not usable. */
    missing: number;
    /** The address in the QR code, when one was made. */
    qrCode: string | null;
}

export interface LaidPackage {
    collections: LaidCollection[];
    recipesCreated: number;
}

async function recipeByTitle(title: string): Promise<number | null> {
    const found = await prisma.recipe.findFirst({
        where: { title: { equals: title, mode: 'insensitive' }, isDraft: false, onlyMe: false },
        select: { id: true },
    });
    return found?.id ?? null;
}

async function makeRecipe(recipe: PackageRecipe): Promise<number> {
    const translation = recipe.translation
        ? {
              ...recipe.translation,
              // Stamped with the original as written, so the translation counts as current.
              source: sourceKey({
                  title: recipe.title,
                  description: recipe.description,
                  instructions: recipe.instructions,
                  tips: recipe.tips,
                  ingredients: recipe.ingredients,
              }),
          }
        : null;

    const made = await withFreeSlug(recipe.title, (slug) =>
        prisma.recipe.create({
            data: newRecipeData({
                isDraft: false,
                isPublic: false,
                title: recipe.title,
                slug,
                description: recipe.description || null,
                category: recipe.category,
                nationality: recipe.nationality,
                instructions: recipe.instructions,
                tips: recipe.tips,
                servings: recipe.servings,
                prepMinutes: recipe.prepMinutes,
                cookMinutes: recipe.cookMinutes,
                language: recipe.language,
                ingredients: toStructuredIngredients(recipe.ingredients),
                translation,
                imageUrls: [],
            }),
            select: { id: true },
        })
    );
    // Into the ingredient catalogue, as every other new recipe (lib/ingredientCatalog).
    await linkRecipe(made.id).catch(() => 0);
    return made.id;
}

/** A picked recipe counts only if it is one a collection may show. */
async function usablePick(id: number | undefined): Promise<number | null> {
    if (!id || !Number.isInteger(id) || id < 1) return null;
    const found = await prisma.recipe.findFirst({ where: { id, isDraft: false, onlyMe: false }, select: { id: true } });
    return found?.id ?? null;
}

export async function layPackage(pack: GiftPackage, picks: Record<string, number>): Promise<LaidPackage> {
    const recipeIds = new Map<string, number>();
    let recipesCreated = 0;
    const laid: LaidCollection[] = [];

    for (const collection of pack.collections) {
        const existing = await prisma.collection.findFirst({
            where: { title: { equals: collection.title, mode: 'insensitive' } },
            select: { slug: true },
        });
        if (existing) {
            laid.push({ key: collection.key, title: collection.title, status: 'exists', slug: existing.slug, missing: 0, qrCode: null });
            continue;
        }

        const ids: number[] = [];
        let missing = 0;
        for (const [index, entry] of collection.entries.entries()) {
            let id: number | null = null;
            if ('pick' in entry) {
                id = await usablePick(picks[pickKey(collection.key, index)]);
            } else {
                id = recipeIds.get(entry.recipe) ?? null;
                if (id === null) {
                    const recipe = pack.recipes.find((candidate) => candidate.key === entry.recipe)!;
                    id = await recipeByTitle(recipe.title);
                    if (id === null) {
                        id = await makeRecipe(recipe);
                        recipesCreated += 1;
                    }
                    recipeIds.set(entry.recipe, id);
                }
            }
            if (id === null || ids.includes(id)) missing += 1;
            else ids.push(id);
        }

        const made = await prisma.collection.create({
            data: {
                title: collection.title,
                slug: await freeSlug(collection.title),
                description: collection.description || null,
                shareToken: generateShareToken(),
                recipes: { create: ids.map((recipeId, position) => ({ recipeId, position })) },
            },
            select: { id: true, slug: true },
        });
        const qrCode = await qrCodeForCollection(made.id);
        laid.push({ key: collection.key, title: collection.title, status: 'created', slug: made.slug, missing, qrCode });
    }

    // A new category or cuisine shows in the filter rail at once.
    forgetCollectionFacets();
    return { collections: laid, recipesCreated };
}
