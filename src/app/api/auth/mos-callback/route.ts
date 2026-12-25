import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getMosAttempt, getSession } from '@/lib/auth';
import { destinationFrom } from '@/lib/loginDestination';
import { accountFor, attemptStillGood, finishMosLogin, mosLoginEnabled } from '@/lib/mosLogin';
import { clientKey, rateLimitShared } from '@/lib/rateLimitShared';
import { failed } from '@/lib/reportServerError';
import { sessionUserFrom } from '@/lib/session';
import { getSiteUrl } from '@/lib/siteUrl';

/** Back from the central sign-in: the answer is checked, and the session made as a password sign-in makes it. */
export async function GET(req: NextRequest) {
    const away = await getMosAttempt();
    const attempt = away.attempt;
    away.destroy(); // one attempt, one answer
    const locale = attempt?.locale ?? 'en';
    const refused = () => NextResponse.redirect(`${getSiteUrl()}/${locale}/login?mos=failed`, 303);

    // Only an answer to a question asked from this browser: nobody can sign somebody else in to their own account.
    if (!mosLoginEnabled() || !attemptStillGood(attempt, Date.now())) return refused();
    // Its own count: wrong passwords and passkeys must not use up the way in that is meant to replace them.
    const limit = await rateLimitShared(clientKey(req, 'login-mos'), 20, 15 * 60 * 1000);
    if (!limit.ok) return refused();

    try {
        const email = await finishMosLogin(req.nextUrl.search, attempt);
        const user =
            email === null
                ? null
                : accountFor(
                      await prisma.user.findMany({ where: { email: { equals: email, mode: 'insensitive' } }, take: 5 }),
                      email
                  );
        if (!user) return refused();

        const session = await getSession();
        session.user = sessionUserFrom(user);
        session.checkedAt = undefined;
        await session.save();
        const path = destinationFrom(attempt.next, user.admin ? '/admin' : '/');
        const target = new URL(`/${locale}${path === '/' ? '' : path}`, getSiteUrl());
        return NextResponse.redirect(target, 303);
    } catch (error) {
        failed('Central sign-in failed:', error);
        return refused();
    }
}
