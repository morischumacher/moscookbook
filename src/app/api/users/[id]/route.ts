import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isPrismaError } from '@/lib/prismaErrors';
import prisma from '@/lib/prisma';
import { deleteBlobs } from '@/lib/blobCleanup';
import { requireAdmin } from '@/lib/auth';
import { positiveIntId } from '@/lib/routeParams';
import { failed } from '@/lib/reportServerError';
import { ownerId } from '@/lib/userProtection';
import { handOverLists } from '@/lib/shoppingDb';

const patchSchema = z.object({ passwordSignIn: z.literal(true) });

/**
 * Recovery (PLAN L-7): an admin switches somebody's password sign-in back on,
 * for the person who switched it off and then lost every passkey. Only "on":
 * switching it off is the person's own choice, made where they hold a passkey.
 * Their sessions end, as after a reset – the account is being handed back.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAdmin();
    if ('response' in auth) return auth.response;

    const targetUserId = positiveIntId((await params).id);
    if (targetUserId === null) return NextResponse.json({ message: 'Invalid user ID' }, { status: 400 });

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: 'Invalid input data' }, { status: 400 });

    try {
        await prisma.user.update({
            where: { id: targetUserId },
            data: { passwordEnabled: true, sessionVersion: { increment: 1 } },
        });
        return NextResponse.json({ success: true });
    } catch (error) {
        if (isPrismaError(error, 'P2025')) return NextResponse.json({ message: 'User not found' }, { status: 404 });
        failed('Password sign-in recovery error:', error);
        return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
    }
}

export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requireAdmin();
    if ('response' in auth) return auth.response;

    try {
        const { id } = await params;
        const targetUserId = positiveIntId(id);

        if (targetUserId === null) {
            return NextResponse.json({ message: 'Invalid user ID' }, { status: 400 });
        }

        if (auth.user.id === targetUserId) {
            return NextResponse.json(
                { message: 'Cannot delete your own account.' },
                { status: 403 }
            );
        }
        if (targetUserId === (await ownerId())) {
            return NextResponse.json({ message: 'The owner of the cookbook cannot be deleted.' }, { status: 403 });
        }

        const gone = await prisma.$transaction(async (tx) => {
            await handOverLists(tx, targetUserId);
            return tx.user.delete({ where: { id: targetUserId }, select: { avatarUrl: true } });
        });
        await deleteBlobs([gone.avatarUrl]);

        return NextResponse.json({ success: true });
    } catch (error) {
        if (isPrismaError(error, 'P2025')) {
            return NextResponse.json({ message: 'User not found' }, { status: 404 });
        }

        failed('Delete user error:', error);
        return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
    }
}
