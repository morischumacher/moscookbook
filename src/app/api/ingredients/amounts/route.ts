import { NextResponse } from 'next/server';
import { z } from 'zod';
import { route } from '@/lib/route';
import { callRight } from '@/lib/suspectAmountsDb';

const body = z.object({ recipeId: z.number().int().positive().max(2_147_483_647), raw: z.string().max(200), name: z.string().max(500) });

/** An amount on the list to check is right as it is. The recipe is not touched. */
export const POST = route({ access: 'admin', body, label: 'Calling an amount right' }, async ({ body }) => {
    await callRight(body.recipeId, body);
    return NextResponse.json({ ok: true });
});
