import { suite, equal } from './harness';
import { fieldLabelName, problemOf } from '../src/lib/fieldCheck';

const valid = {
    valueMissing: false,
    typeMismatch: false,
    tooShort: false,
    tooLong: false,
    badInput: false,
    rangeUnderflow: false,
    rangeOverflow: false,
    stepMismatch: false,
    patternMismatch: false,
    valid: true,
};

function field(
    over: Partial<{ required: boolean; minLength: number; value: string; validity: Partial<typeof valid> }>
) {
    return { required: false, value: '', ...over, validity: { ...valid, ...over.validity } };
}

export default function fieldCheckTests() {
    suite('problemOf');

    equal('a filled field is fine', problemOf(field({ required: true, value: 'Mia' })), null);
    equal('an optional empty field is fine', problemOf(field({ value: '' })), null);
    equal(
        'a required empty field is missing',
        problemOf(field({ required: true, validity: { valueMissing: true, valid: false } })),
        'missing'
    );
    // The browser counts spaces as an answer; a ticket of three spaces is not one.
    equal('spaces alone are missing too', problemOf(field({ required: true, value: '   ' })), 'missing');
    equal(
        'a mail address without @ says so',
        problemOf(field({ required: true, value: 'mo', validity: { typeMismatch: true, valid: false } })),
        'email'
    );
    equal('too short', problemOf(field({ value: 'ab', validity: { tooShort: true, valid: false } })), 'tooShort');
    // A value the page filled in is never "too short" to the browser; it is to us.
    equal('too short when the browser did not notice', problemOf(field({ minLength: 8, value: 'abc' })), 'tooShort');
    equal('long enough', problemOf(field({ minLength: 8, value: 'abcdefgh' })), null);
    equal('an empty optional field is not too short', problemOf(field({ minLength: 8, value: '' })), null);
    equal('too long', problemOf(field({ value: 'ab', validity: { tooLong: true, valid: false } })), 'tooLong');
    equal(
        'a number out of range',
        problemOf(field({ value: '-1', validity: { rangeUnderflow: true, valid: false } })),
        'range'
    );
    equal('not a number', problemOf(field({ value: '', validity: { badInput: true, valid: false } })), 'format');
    equal(
        'anything else the browser objects to',
        problemOf(field({ value: 'x', validity: { patternMismatch: true, valid: false } })),
        'format'
    );

    suite('fieldLabelName: the missing-field sentence names the field (D6 R1-13)');
    equal('a plain label', fieldLabelName('Titel'), 'Titel');
    equal('spaces folded', fieldLabelName('  Name \n des   Gangs  '), 'Name des Gangs');
    equal('a required star dropped', fieldLabelName('E-Mail *'), 'E-Mail');
    equal('a trailing colon dropped', fieldLabelName('Titel:'), 'Titel');
    equal('no label: the plain sentence', fieldLabelName(''), '');
    equal('no label element', fieldLabelName(null), '');
    equal('too long to quote', fieldLabelName('x'.repeat(41)), '');
}
