import prisma from './prisma';
import { readSnapshot } from './revisions';
import { suspectKey, suspectsIn, type Suspect } from './suspectAmounts';

const SETTING = 'amounts-right';

export interface SuspectRecipe {
    id: number;
    title: string;
    slug: string;
    rows: Suspect[];
}

async function calledRight(): Promise<string[]> {
    const row = await prisma.appSetting.findUnique({ where: { key: SETTING }, select: { value: true } });
    try {
        const kept: unknown = JSON.parse(row?.value ?? '[]');
        return Array.isArray(kept) ? kept.filter((key): key is string => typeof key === 'string') : [];
    } catch {
        return [];
    }
}

/** Every recipe with an amount worth a second look (lib/suspectAmounts), those with the strongest sign first. Reads only. */
export async function suspectRecipes(): Promise<SuspectRecipe[]> {
    const [recipes, right] = await Promise.all([
        prisma.recipe.findMany({
            where: { deletedAt: null },
            orderBy: { title: 'asc' },
            select: {
                id: true,
                title: true,
                slug: true,
                ingredients: { orderBy: { position: 'asc' }, select: { raw: true, name: true } },
                revisions: { orderBy: { createdAt: 'desc' }, select: { snapshot: true } },
            },
        }),
        calledRight(),
    ]);
    const fine = new Set(right);
    const found = recipes.flatMap((recipe) => {
        const versions = recipe.revisions.flatMap((revision) => {
            const snapshot = readSnapshot(revision.snapshot);
            return snapshot ? [snapshot.ingredients] : [];
        });
        const rows = suspectsIn(recipe.ingredients, versions).filter((row) => !fine.has(suspectKey(recipe.id, row)));
        return rows.length ? [{ id: recipe.id, title: recipe.title, slug: recipe.slug, rows }] : [];
    });
    const strong = (recipe: SuspectRecipe) => (recipe.rows.some((row) => row.why === 'earlier') ? 0 : 1);
    return found.sort((a, b) => strong(a) - strong(b));
}

/** "That is right": this row, as it stands, is not listed again. */
export async function callRight(recipeId: number, row: { raw: string; name: string }): Promise<void> {
    const kept = await calledRight();
    const key = suspectKey(recipeId, row);
    if (kept.includes(key)) return;
    const value = JSON.stringify([...kept, key]);
    await prisma.appSetting.upsert({ where: { key: SETTING }, update: { value }, create: { key: SETTING, value } });
}
