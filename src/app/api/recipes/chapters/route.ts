import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { CHAPTERS } from '@/lib/chapters';
import { forgetCollectionFacets } from '@/lib/collectionFacets';
import { route } from '@/lib/route';

const body = z.object({
    chapters: z
        .array(z.object({ id: z.number().int().positive(), chapter: z.enum(CHAPTERS).nullable() }))
        .min(1)
        .max(2000),
    /** Only where nobody has chosen one in the meantime: accepting suggestions never overwrites a choice. */
    onlyOpen: z.boolean().default(false),
});

/** The chapter of one recipe, or of several at once. Nothing else about a recipe is touched. */
export const PATCH = route({ access: 'admin', body, label: 'Chapters' }, async ({ body: { chapters, onlyOpen } }) => {
    const ids = new Map<string | null, number[]>();
    for (const { id, chapter } of chapters) ids.set(chapter, [...(ids.get(chapter) ?? []), id]);

    const results = await prisma.$transaction(
        [...ids].map(([chapter, of]) =>
            prisma.recipe.updateMany({ where: { id: { in: of }, ...(onlyOpen ? { chapter: null } : {}) }, data: { chapter } })
        )
    );
    forgetCollectionFacets();
    return NextResponse.json({ success: true, count: results.reduce((sum, result) => sum + result.count, 0) });
});
