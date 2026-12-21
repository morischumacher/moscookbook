import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getSiteUrl } from '@/lib/siteUrl';
import { positiveIntId } from '@/lib/routeParams';
import { failed } from '@/lib/reportServerError';
import { qrCodeForCollection } from '@/lib/qrLinkDb';
import { qrUrl } from '@/lib/qrLink';

/**
 * The QR code for a collection's share link (LOOP-3): the address to print.
 *
 * Admin only, like the share link it points at — whoever has the code has
 * the collection with every recipe in it. Asking twice gives the same code
 * (lib/qrLinkDb), so the same collection is never on two different labels.
 * Without a share link there is nothing to point at: 409, and the dialog says
 * to make one first.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAdmin();
    if ('response' in auth) return auth.response;

    const { id: raw } = await params;
    const id = positiveIntId(raw);
    if (id === null) return NextResponse.json({ message: 'Invalid ID' }, { status: 400 });

    try {
        const code = await qrCodeForCollection(id);
        if (!code) return NextResponse.json({ message: 'Make a share link first.' }, { status: 409 });
        return NextResponse.json({ url: qrUrl(getSiteUrl(), code) });
    } catch (error) {
        failed('Collection QR failed:', error);
        return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
    }
}
