import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

const schema = z.object({ enabled: z.boolean() });

/**
 * Switching your own password sign-in off or on (PLAN L-7).
 *
 * Off only with a passkey to fall back on: an account with neither would be one
 * nobody can open. Off means sign-in, "forgot password" and reset refuse the
 * password; on again works from here while signed in, or by an admin when every
 * passkey is lost.
 */
export async function PATCH(req: NextRequest) {
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: 'Invalid input data' }, { status: 400 });

    const outcome = await prisma.$transaction(async (tx) => {
        if (!parsed.data.enabled) {
            const keys = await tx.passkey.count({ where: { userId: auth.user.id } });
            if (keys === 0) return 'noPasskey' as const;
        }
        await tx.user.update({ where: { id: auth.user.id }, data: { passwordEnabled: parsed.data.enabled } });
        return 'ok' as const;
    });

    if (outcome === 'noPasskey') {
        return NextResponse.json(
            { message: 'Add a passkey first – otherwise nothing would open this account.', reason: 'noPasskey' },
            { status: 409 }
        );
    }
    return NextResponse.json({ passwordEnabled: parsed.data.enabled });
}
