import { NextRequest, NextResponse } from 'next/server';
import { getMosAttempt } from '@/lib/auth';
import { mosLoginEnabled, startMosLogin } from '@/lib/mosLogin';
import { failed } from '@/lib/reportServerError';
import { getSiteUrl } from '@/lib/siteUrl';

/** Sends the browser to the central sign-in. Changes nothing but this visitor's own cookie. */
export async function GET(req: NextRequest) {
    const query = req.nextUrl.searchParams;
    const locale = query.get('locale') === 'de' ? 'de' : 'en';
    const login = `${getSiteUrl()}/${locale}/login`;
    if (!mosLoginEnabled()) return NextResponse.redirect(login, 303);
    try {
        const { url, attempt } = await startMosLogin({ next: query.get('next')?.slice(0, 500) ?? null, locale });
        const away = await getMosAttempt();
        away.attempt = attempt;
        await away.save();
        return NextResponse.redirect(url, 303);
    } catch (error) {
        failed('Central sign-in unreachable:', error);
        return NextResponse.redirect(`${login}?mos=failed`, 303);
    }
}
