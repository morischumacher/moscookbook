import { after, NextRequest, NextResponse } from 'next/server';
import { verifyRegistrationResponse, type RegistrationResponseJSON } from '@simplewebauthn/server';
import prisma from '@/lib/prisma';
import { getSession, requireUser } from '@/lib/auth';
import { deviceName, spendChallenge, relyingParty } from '@/lib/passkeys';
import { failed } from '@/lib/reportServerError';
import { sendMail } from '@/lib/mailer';
import { passkeyAddedMail } from '@/lib/authMail';

/** Your passkeys, for the list on the account page. */
export async function GET() {
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    const passkeys = await prisma.passkey.findMany({
        where: { userId: auth.user.id },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, backedUp: true, createdAt: true, lastUsedAt: true },
    });
    const user = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { passwordEnabled: true } });
    return NextResponse.json({ passkeys, passwordEnabled: user?.passwordEnabled ?? true });
}

/**
 * The second half of adding a passkey: the browser's answer, checked against
 * the challenge the first half put in the cookie, and the public key kept.
 */
export async function POST(req: NextRequest) {
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    const session = await getSession();
    const response = (await req.json().catch(() => null)) as RegistrationResponseJSON | null;
    const { challenge, rest } = spendChallenge(session.passkeys, 'register', response?.response?.clientDataJSON);
    session.passkeys = rest;
    session.passkey = undefined;
    await session.save();
    if (!challenge) {
        return NextResponse.json({ message: 'That took too long. Please try again.', reason: 'stale' }, { status: 400 });
    }

    if (!response) return NextResponse.json({ message: 'Nothing was sent.' }, { status: 400 });

    const { rpID, origins } = relyingParty(req.headers.get('origin'));

    try {
        const verification = await verifyRegistrationResponse({
            response,
            expectedChallenge: challenge,
            expectedOrigin: origins,
            expectedRPID: rpID,
            requireUserVerification: true,
        });
        if (!verification.verified) {
            return NextResponse.json({ message: 'The passkey could not be checked.' }, { status: 400 });
        }

        const { credential, credentialBackedUp } = verification.registrationInfo;
        const saved = await prisma.passkey.create({
            data: {
                userId: auth.user.id,
                credentialId: credential.id,
                publicKey: Buffer.from(credential.publicKey),
                counter: credential.counter,
                transports: credential.transports ?? [],
                name: deviceName(req.headers.get('user-agent')),
                backedUp: credentialBackedUp,
            },
            select: { id: true, name: true, backedUp: true, createdAt: true, lastUsedAt: true },
        });
        // The account's own address is told (PLAN L-7): a passkey is a key to the
        // account, and one added by somebody else must not go unnoticed.
        const locale = req.nextUrl.searchParams.get('locale') === 'de' ? 'de' : 'en';
        const owner = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { email: true, name: true } });
        if (owner) {
            after(() =>
                sendMail(passkeyAddedMail(owner.email, owner.name, saved.name, locale)).catch((error) =>
                    failed('account/passkeys: notice', error)
                )
            );
        }
        return NextResponse.json({ passkey: saved }, { status: 201 });
    } catch (error) {
        failed('Adding a passkey failed:', error);
        return NextResponse.json({ message: 'The passkey could not be saved.' }, { status: 400 });
    }
}
