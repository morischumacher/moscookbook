/** "Sign in with Mo's account": when it is on, who it trusts, and whose account it opens */
import { suite, equal } from './harness';
import {
    accountFor,
    attemptStillGood,
    confirmedEmail,
    mosIssuer,
    mosLoginEnabled,
    MOS_CALLBACK,
    MOS_ROUND_TRIP_MS,
} from '../src/lib/mosLogin';
import { apiAccess } from '../src/lib/accessRules';

export default function mosLoginTests() {
    suite('central sign-in: on and off');
    equal('off without a secret', mosLoginEnabled({}), false);
    equal('on with one', mosLoginEnabled({ MOS_CLIENT_SECRET: 'fake' }), true);

    suite('central sign-in: whom it trusts');
    const real = 'https://auth.momacher.com';
    const local = 'http://localhost:3199';
    equal('the real one', mosIssuer('https://moscookbook.com', undefined), real);
    equal('no setting changes that on a deployment', mosIssuer('https://moscookbook.com', local), real);
    equal('locally only another local one', mosIssuer('http://localhost:3100', 'https://evil.example'), real);
    equal('locally a local one', mosIssuer('http://localhost:3100', local), local);

    suite('central sign-in: an answer is good for a while');
    const attempt = { state: 's', nonce: 'n', verifier: 'v', next: null, locale: 'de' as const, at: 1000 };
    equal('in time', attemptStillGood(attempt, 1000 + MOS_ROUND_TRIP_MS - 1), true);
    equal('too late', attemptStillGood(attempt, 1000 + MOS_ROUND_TRIP_MS), false);
    equal('never asked', attemptStillGood(undefined, 1000), false);

    suite('central sign-in: whose account');
    equal(
        'a confirmed address',
        confirmedEmail({ email: ' Ann@Mobile.test ', email_verified: true }),
        'ann@mobile.test'
    );
    equal('not an unconfirmed one', confirmedEmail({ email: 'ann@mobile.test', email_verified: false }), null);
    equal(
        'not a claim that only looks true',
        confirmedEmail({ email: 'ann@mobile.test', email_verified: 'true' }),
        null
    );
    equal('nothing said', confirmedEmail(undefined), null);
    const row = (email: string, admin: boolean, confirmed: boolean) => ({
        email,
        admin,
        emailVerifiedAt: confirmed ? new Date(0) : null,
    });
    equal(
        'the one account, whatever its capitals',
        accountFor([row('Ann@mobile.test', false, true)], 'ann@mobile.test')?.email,
        'Ann@mobile.test'
    );
    equal(
        'not one that only matches as a pattern',
        accountFor([row('aXb@mobile.test', true, true)], 'a_b@mobile.test'),
        null
    );
    equal(
        'not an address nobody confirmed',
        accountFor([row('ann@mobile.test', false, false)], 'ann@mobile.test'),
        null
    );
    equal(
        'the admin was made by hand',
        accountFor([row('ann@mobile.test', true, false)], 'ann@mobile.test')?.admin,
        true
    );
    equal(
        'not two of them',
        accountFor([row('ann@mobile.test', true, true), row('ANN@mobile.test', true, true)], 'ann@mobile.test'),
        null
    );

    suite('central sign-in: its addresses need no session');
    equal('the start', apiAccess('/api/auth/mos'), 'open');
    equal('the way back', apiAccess(MOS_CALLBACK), 'open');
}
