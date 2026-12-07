/** Passkeys: the relying party, the device name, the challenge */
import { suite, equal } from './harness';
import { deviceName, keepChallenge, spendChallenge, relyingParty, CHALLENGE_MS, OPEN_CHALLENGES } from '../src/lib/passkeys';
import { apiAccess } from '../src/lib/accessRules';

export default function passkeyTests() {
    suite('passkeys: whose passkey it is');
    const saved = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.moscookbook.com';
    equal('the domain without www', relyingParty('https://evil.example').rpID, 'moscookbook.com');
    equal('both addresses of the site, and nothing a request claims', relyingParty('https://evil.example').origins, [
        'https://moscookbook.com',
        'https://www.moscookbook.com',
    ]);
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
    equal('locally, whichever port the server is on', relyingParty('http://localhost:3055'), { rpID: 'localhost', origins: ['http://localhost:3055'] });
    equal('but only a local one', relyingParty('https://evil.example').origins, ['http://localhost:3000']);
    if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = saved;

    suite('passkeys: telling them apart');
    equal('an iPhone', deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), 'iPhone · Safari');
    equal('a Mac with Chrome', deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'), 'Mac · Chrome');
    equal('nothing known', deviceName(null), 'Passkey');

    suite('passkeys: a challenge is spent once and soon');
    const now = 1_000_000;
    // What the browser sends back: the challenge inside clientDataJSON, base64url.
    const client = (challenge: string) => Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge })).toString('base64url');
    const one = keepChallenge(undefined, 'login', 'c1', now);
    equal('fresh and for this purpose', spendChallenge(one, 'login', client('c1'), now + 1000).challenge, 'c1');
    equal('spent once: it is gone afterwards', spendChallenge(one, 'login', client('c1'), now).rest.length, 0);
    equal('for the other purpose', spendChallenge(one, 'register', client('c1'), now).challenge, null);
    equal('too old', spendChallenge(one, 'login', client('c1'), now + CHALLENGE_MS + 1).challenge, null);
    equal('none at all', spendChallenge(undefined, 'login', client('c1'), now).challenge, null);
    equal('an answer to a challenge never given', spendChallenge(one, 'login', client('other'), now).challenge, null);
    equal('no client data', spendChallenge(one, 'login', undefined, now).challenge, null);

    suite('passkeys: a second tab does not spoil the first');
    // The login page's autofill holds one challenge, the button or another tab asks for the next (D3).
    const two = keepChallenge(one, 'login', 'c2', now + 10);
    equal('the first still answers', spendChallenge(two, 'login', client('c1'), now + 20).challenge, 'c1');
    equal('and the second', spendChallenge(two, 'login', client('c2'), now + 20).challenge, 'c2');
    equal('spending one keeps the other', spendChallenge(two, 'login', client('c1'), now + 20).rest.map((c) => c.challenge), ['c2']);
    const withRegister = keepChallenge(two, 'register', 'r1', now + 30);
    equal('adding a passkey does not drop a sign-in', spendChallenge(withRegister, 'login', client('c1'), now + 40).challenge, 'c1');
    let many = keepChallenge(undefined, 'login', 'x0', now);
    for (let i = 1; i < 10; i++) many = keepChallenge(many, 'login', `x${i}`, now + i);
    equal('only the newest few are kept (a small cookie)', many.length, OPEN_CHALLENGES);
    equal('the oldest go first', spendChallenge(many, 'login', client('x0'), now + 20).challenge, null);
    equal('expired ones are dropped when one is added', keepChallenge(one, 'login', 'late', now + CHALLENGE_MS + 1).map((c) => c.challenge), ['late']);

    suite('passkeys: who may call what');
    equal('signing in needs no session', apiAccess('/api/auth/passkey-login'), 'open');
    equal('nor does asking for a challenge', apiAccess('/api/auth/passkey-options'), 'open');
    equal('adding one does', apiAccess('/api/account/passkeys'), 'session');
    equal('and so does removing one', apiAccess('/api/account/passkeys/3'), 'session');
}
