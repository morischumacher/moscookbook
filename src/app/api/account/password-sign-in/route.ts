import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { getSession, requireUser } from '@/lib/auth';
import { sessionUserFrom } from '@/lib/session';

const schema = z.object({ enabled: z.boolean() });

/**
 * Switching your own password sign-in off or on (PLAN L-7).
 *
 * Off only with a passkey to fall back on: an account with neither would be one
 * nobody can open. Off means sign-in, "forgot password" and reset refuse the
 * password, and every other signed-in device is signed out; on again works from
 * here while signed in, or by an admin when every passkey is lost.
 */
export async function PATCH(req: NextRequest) {
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: 'Invalid input data' }, { status: 400 });

    const outcome = await prisma.$transaction(async (tx) => {
        // The account row locked first, as in removing a passkey: otherwise "off" and "remove the last passkey" at
        // the same moment could both pass their check and leave an account nothing opens (D3).
        await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${auth.user.id} FOR UPDATE`;
        if (!parsed.data.enabled) {
            const keys = await tx.passkey.count({ where: { userId: auth.user.id } });
            if (keys === 0) return 'noPasskey' as const;
        }
        return tx.user.update({
            where: { id: auth.user.id },
            data: {
                passwordEnabled: parsed.data.enabled,
                // Off is the answer to "someone may know my password": every other device signs out, as with a new
                // password, so a session opened with it ends too. This one is re-sealed below and stays.
                ...(parsed.data.enabled ? {} : { sessionVersion: { increment: 1 } }),
            },
        });
    });

    if (outcome !== 'noPasskey' && !parsed.data.enabled) {
        const session = await getSession();
        session.user = sessionUserFrom(outcome);
        await session.save();
    }

    if (outcome === 'noPasskey') {
        return NextResponse.json(
            { message: 'Add a passkey first – otherwise nothing would open this account.', reason: 'noPasskey' },
            { status: 409 }
        );
    }
    return NextResponse.json({ passwordEnabled: parsed.data.enabled });
}
