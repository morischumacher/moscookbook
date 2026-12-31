import { NextResponse } from 'next/server';
import { idFrom, refuse, route } from '@/lib/route';
import { restoreRecipe } from '@/lib/recipeTrashDb';

/** Out of the trash again, as it was. */
export const POST = route<'admin', undefined, { id: string }>({ access: 'admin', label: 'Restoring a deleted recipe' }, async ({ params }) => {
    const restored = await restoreRecipe(idFrom(params.id, 'recipe ID'));
    if (!restored) refuse(404, 'That recipe is not in the trash.');
    return NextResponse.json(restored);
});
