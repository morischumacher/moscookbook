import { suite, equal, check } from './harness';
import { formatLog } from '../src/lib/log';

/**
 * Mo's Standard M6: the platform log (Vercel) sees labels, error kinds and
 * counts — never what a person wrote, never an address, never a message that
 * could carry either. A Prisma error quotes the arguments of the call that
 * failed; a mail error quotes the recipient. Both end up here.
 */
export default function logTests() {
    suite('log: nothing from the error message reaches the platform log');

    class PrismaClientKnownRequestError extends Error {
        code = 'P2002';
    }
    const leaky = new PrismaClientKnownRequestError(
        'Invalid `prisma.user.create()` invocation: { data: { email: "Anna.Probe@Example.test", name: "Anna Probe" } }'
    );
    const line = formatLog('error', 'Register error', leaky);
    const lower = line.toLowerCase();

    check('no e-mail address', !lower.includes('anna.probe@example.test'), line);
    check('no name, in any case', !lower.includes('anna probe') && !lower.includes('probe'), line);
    check('no part of the message', !lower.includes('invocation'), line);
    check('keeps the label', line.includes('Register error'), line);
    check('keeps the error kind', line.includes('PrismaClientKnownRequestError'), line);
    check('keeps the error code', line.includes('P2002'), line);

    const errno = Object.assign(new Error('connect ECONNREFUSED 10.0.0.1:5432 user=anna'), { code: 'ECONNREFUSED' });
    const errnoLine = formatLog('error', 'Could not send mail', errno);
    check('an errno code survives', errnoLine.includes('ECONNREFUSED'), errnoLine);
    check(
        'the address in the message does not',
        !errnoLine.includes('10.0.0.1') && !errnoLine.includes('anna'),
        errnoLine
    );

    suite('log: codes and kinds that are not codes are dropped');

    const odd = Object.assign(new Error('x'), { code: 'anna@example.test' });
    check('a code that is not a code is dropped', !formatLog('error', 'Odd', odd).includes('anna'));
    check('a thrown string is not printed', !formatLog('error', 'Odd', 'anna@example.test').includes('anna'));

    suite('log: labels and fields are an allowlist');

    check(
        'a label built from data is replaced',
        !formatLog('warn', 'mail for anna@example.test failed').includes('anna')
    );
    check('a label with digits is replaced', !formatLog('warn', 'mail for user 42').includes('42'));
    equal(
        'a constant label stays',
        JSON.parse(formatLog('warn', '[auth] Mail not sent')).label,
        '[auth] Mail not sent'
    );

    const fields = JSON.parse(
        formatLog('info', 'Swept rate limits', undefined, {
            count: 3,
            // A string where a number belongs: the type says no, and so must the code.
            status: 'anna@example.test' as unknown as number,
            kind: 'reset',
        })
    );
    equal('a number field stays', fields.count, 3);
    equal('a string in a number field is dropped', fields.status, undefined);
    equal('a code-like kind stays', fields.kind, 'reset');
    check(
        'a kind that is not a code is dropped',
        !formatLog('info', 'x', undefined, { kind: 'Anna Probe' }).includes('Anna')
    );
    check(
        'an unknown field is dropped',
        !formatLog('info', 'x', undefined, { email: 'anna@example.test' } as never).includes('anna')
    );
}
