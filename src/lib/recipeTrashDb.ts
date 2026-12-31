import prisma from './prisma';
import { deleteBlobs } from './blobCleanup';
import { forgetCollectionFacets } from './collectionFacets';
import { originalSlug, trashedSlug } from './recipeTrash';
import { withFreeSlug } from './recipeRepo';

/** Into the trash. False when there is no such recipe; one that is in it already is fine. */
export async function trashRecipe(id: number): Promise<boolean> {
    const recipe = await prisma.recipe.findUnique({ where: { id }, select: { slug: true, isDraft: true, deletedAt: true } });
    if (!recipe) return false;
    if (recipe.deletedAt) return true;
    // `deletedAt: null` again in the write: two taps at once must not remember "was a draft" from the first.
    await prisma.recipe.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt: new Date(), deletedDraft: recipe.isDraft, isDraft: true, slug: trashedSlug(recipe.slug, id) },
    });
    forgetCollectionFacets();
    return true;
}

/** Back where it was, at its old address — or the next free one, if another recipe took it. Null when it is not in the trash. */
export async function restoreRecipe(id: number): Promise<{ slug: string } | null> {
    const recipe = await prisma.recipe.findUnique({ where: { id }, select: { slug: true, title: true, deletedAt: true, deletedDraft: true } });
    if (!recipe?.deletedAt) return null;
    const old = originalSlug(recipe.slug);
    const taken = await prisma.recipe.findUnique({ where: { slug: old }, select: { id: true } });
    const back = async (slug: string) => {
        await prisma.recipe.updateMany({ where: { id, deletedAt: { not: null } }, data: { deletedAt: null, deletedDraft: false, isDraft: recipe.deletedDraft, slug } });
        return { slug };
    };
    const restored = taken ? await withFreeSlug(recipe.title, back) : await back(old);
    forgetCollectionFacets();
    return restored;
}

/** Those of these files something else shows: a backup laid in after the recipe was deleted made it again, with the same pictures. */
async function stillUsed(urls: string[]): Promise<Set<string>> {
    if (urls.length === 0) return new Set();
    const [images, photos, posts, collections] = await Promise.all([
        prisma.image.findMany({ where: { url: { in: urls } }, select: { url: true } }),
        prisma.cookEntryPhoto.findMany({ where: { url: { in: urls } }, select: { url: true } }),
        prisma.post.findMany({ where: { imageUrl: { in: urls } }, select: { imageUrl: true } }),
        prisma.collection.findMany({ where: { imageUrl: { in: urls } }, select: { imageUrl: true } }),
    ]);
    return new Set([...images, ...photos].map((row) => row.url).concat([...posts, ...collections].flatMap((row) => row.imageUrl ?? [])));
}

/** Gone for good, with its pictures — only from the trash. */
export async function purgeRecipe(id: number): Promise<boolean> {
    // The addresses of the files are read before the rows go. Rows first,
    // files second: the other way round, a failure in between would leave a
    // recipe pointing at pictures that no longer exist.
    const doomed = await prisma.recipe.findFirst({
        where: { id, deletedAt: { not: null } },
        select: {
            images: { select: { url: true } },
            cookEntries: { select: { photos: { select: { url: true } } } },
        },
    });
    if (!doomed) return false;
    // Everything hanging on it cascades in the schema.
    const gone = await prisma.recipe.deleteMany({ where: { id, deletedAt: { not: null } } });
    if (gone.count === 0) return false;
    const files = [...doomed.images.map((image) => image.url), ...doomed.cookEntries.flatMap((entry) => entry.photos.map((photo) => photo.url))];
    const used = await stillUsed(files);
    await deleteBlobs(files.filter((url) => !used.has(url)));
    return true;
}
