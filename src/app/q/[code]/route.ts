import { resolveQrCode } from '@/lib/qrLinkDb';
import { qrLocale } from '@/lib/qrLink';
import { logError, logInfo } from '@/lib/log';

/**
 * `/q/<code>`: what a printed QR code opens (LOOP-3, lib/qrLink).
 *
 * Outside the localised pages on purpose: the address in the code is as short
 * as it can be, and the language is chosen here from the browser's.
 *
 * Answers with a relative 307 — to the share page, or to the localised page
 * that says the code is no longer valid — so the target is always this site,
 * whatever the request's Host says. Sets no cookie and reads no session: a
 * scan is a stranger with a phone.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
    const { code } = await params;
    const locale = qrLocale(req.headers.get('accept-language'));

    let path: string;
    try {
        const destination = await resolveQrCode(code);
        path = destination ? `/${locale}/${destination}` : `/${locale}/q/${encodeURIComponent(code)}`;
        // The outcome only: never the code, which is as good as the link.
        logInfo('qr scan', { kind: destination ? 'found' : 'gone' });
    } catch (error) {
        logError('qr scan', error);
        path = `/${locale}/q/${encodeURIComponent(code)}`;
    }

    return new Response(null, {
        status: 307,
        headers: { Location: path, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
}
