import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { positiveIntId } from '@/lib/routeParams';

/**
 * Removing one of your own passkeys. The device keeps its half until it is
 * deleted there too; it simply stops opening anything here.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    // Strict: "1abc" was passkey 1, and a number past INT4 a 500.
    const id = positiveIntId((await params).id);
    if (id === null) return NextResponse.json({ message: 'Not found' }, { status: 404 });

    /*
     * With the password switched off, the passkeys are the only way in: the last
     * one stays until the password is on again (PLAN L-7). Checked and deleted in
     * one transaction with the account row locked, so two removals at once cannot take
 * both of the last two.
     */
    const outcome = await prisma.$transaction(async (tx) => {
        // The account row locked first: in Postgres' default isolation two transactions would otherwise both count
        // "one other" and delete both, or race "password off" (D3). The second waits and then counts again.
        await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${auth.user.id} FOR UPDATE`;
        const user = await tx.user.findUnique({ where: { id: auth.user.id }, select: { passwordEnabled: true } });
        if (!user?.passwordEnabled) {
            const others = await tx.passkey.count({ where: { userId: auth.user.id, id: { not: id } } });
            if (others === 0) return 'last' as const;
        }
        // Scoped to the owner in the query itself: someone else's id deletes nothing.
        await tx.passkey.deleteMany({ where: { id, userId: auth.user.id } });
        return 'ok' as const;
    });
    if (outcome === 'last') {
        return NextResponse.json(
            { message: 'This is your last passkey. Switch password sign-in on first.', reason: 'lastPasskey' },
            { status: 409 }
        );
    }
    return NextResponse.json({ ok: true });
}
