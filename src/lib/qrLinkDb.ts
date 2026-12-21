import prisma from './prisma';
import { isPrismaError } from './prismaErrors';
import { generateQrCode, qrDestination, QR_CODE_SHAPE, type QrFacts } from './qrLink';

/**
 * The database side of `/q/<code>` (lib/qrLink has the decision).
 */

/** Where a code goes, without the locale, or null. */
export async function resolveQrCode(code: string): Promise<string | null> {
    if (!QR_CODE_SHAPE.test(code)) return null;

    const link = await prisma.qrLink.findUnique({
        where: { code },
        select: { kind: true, mode: true, shareToken: true, targetId: true },
    });
    if (!link) return null;

    const facts: QrFacts = { link, collection: null };
    if (link.kind === 'collection') {
        const collection = await prisma.collection.findUnique({
            where: { id: link.targetId },
            select: {
                shareToken: true,
                // The same rows the shared page shows (lib/collectionQuery).
                recipes: {
                    where: { recipe: { isDraft: false, onlyMe: false } },
                    orderBy: { position: 'asc' },
                    select: { recipe: { select: { slug: true } } },
                },
            },
        });
        if (collection) {
            facts.collection = {
                shareToken: collection.shareToken,
                recipeSlugs: collection.recipes.map((row) => row.recipe.slug),
            };
        }
    }
    return qrDestination(facts);
}

/**
 * The code for a collection's current share link: the one made before, or a
 * new one. Null when the collection has no share link (nothing to point at).
 */
export async function qrCodeForCollection(collectionId: number): Promise<string | null> {
    const collection = await prisma.collection.findUnique({ where: { id: collectionId }, select: { shareToken: true } });
    if (!collection?.shareToken) return null;

    const key = { kind: 'collection', targetId: collectionId, mode: 'share', shareToken: collection.shareToken };
    const existing = await prisma.qrLink.findFirst({ where: key, select: { code: true } });
    if (existing) return existing.code;

    // A clash on the random code is all but impossible; a clash on the key means
    // a second request made the same code first, and that one is the answer.
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const made = await prisma.qrLink.create({ data: { ...key, code: generateQrCode() }, select: { code: true } });
            return made.code;
        } catch (error) {
            if (!isPrismaError(error, 'P2002')) throw error;
            const raced = await prisma.qrLink.findFirst({ where: key, select: { code: true } });
            if (raced) return raced.code;
        }
    }
    return null;
}

/** How many printed codes point at this collection's current link — for the warning before taking it back. */
export async function qrCodesForCollection(collectionId: number, shareToken: string | null): Promise<number> {
    if (!shareToken) return 0;
    return prisma.qrLink.count({ where: { kind: 'collection', targetId: collectionId, mode: 'share', shareToken } });
}
