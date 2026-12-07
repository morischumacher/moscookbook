import { suite, check } from './harness';
import { outboxPath } from '../src/lib/mailer';
import { passkeyAddedMail } from '../src/lib/authMail';

/**
 * PLAN L-7: a new passkey tells the account's own address; and the mail outbox
 * the E2E reads (MAIL_OUTBOX) can never take a deployment's mail.
 */
export default function passwordFallbackTests() {
    suite('mail outbox: only on a server whose own address is localhost');
    check('localhost writes', outboxPath('/tmp/x', 'http://localhost:3100') === '/tmp/x');
    check('127.0.0.1 writes', outboxPath('/tmp/x', 'http://127.0.0.1:3000') === '/tmp/x');
    check('the real site never writes', outboxPath('/tmp/x', 'https://moscookbook.com') === null);
    check('a look-alike host never writes', outboxPath('/tmp/x', 'https://localhost.example.com') === null);
    check('unset writes nothing', outboxPath(undefined, 'http://localhost:3100') === null);

    suite('passkey notice');
    const de = passkeyAddedMail('anna@example.test', 'Anna', 'iPhone · Safari', 'de');
    check('to the account', de.to === 'anna@example.test');
    check('German subject names the passkey', /Passkey/.test(de.subject) && /neuer/.test(de.subject));
    check('names the device', de.text.includes('iPhone · Safari'));
    check('says what to do if it was not you', de.text.includes('Mo'));
    check('nothing to press', !/https?:\/\//.test(de.text) && !(de.html ?? '').includes('<a '));
    const en = passkeyAddedMail('anna@example.test', 'Anna', 'Mac · Chrome', 'en');
    check('English otherwise', /new passkey/.test(en.subject));
}
