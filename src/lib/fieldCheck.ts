/**
 * What is wrong with one form field, in the terms the page explains it in (D2 B1, frontend F17/F22).
 *
 * The forms used to leave this to the browser: `required` and a bubble that the browser words in its own language,
 * that disappears after a moment, that a screen reader may or may not announce and that no screenshot shows. The
 * browser still decides *whether* a field is valid (its constraint checks are good); this only names *why*, so the
 * page can say it under the field in German or English (components/ui/useFieldCheck).
 */

export type FieldProblem = 'missing' | 'email' | 'tooShort' | 'tooLong' | 'range' | 'format';

type Validity = Pick<
    ValidityState,
    | 'valueMissing'
    | 'typeMismatch'
    | 'tooShort'
    | 'tooLong'
    | 'badInput'
    | 'rangeUnderflow'
    | 'rangeOverflow'
    | 'stepMismatch'
    | 'patternMismatch'
    | 'valid'
>;

/** `minLength`: as the element has it (-1 for none). */
export type FieldState = { required: boolean; minLength?: number; value: string; validity: Validity };

export function problemOf({ required, minLength = -1, value, validity }: FieldState): FieldProblem | null {
    // Spaces are an answer to the browser and not to anybody reading the form.
    if (validity.valueMissing || (required && value.trim() === '')) return 'missing';
    if (validity.typeMismatch) return 'email';
    // The browser only says "too short" about what a person typed, not about a value the page set.
    if (validity.tooShort || (minLength > 0 && value !== '' && value.length < minLength)) return 'tooShort';
    if (validity.tooLong) return 'tooLong';
    if (validity.rangeUnderflow || validity.rangeOverflow || validity.stepMismatch) return 'range';
    if (!validity.valid) return 'format';
    return null;
}

/** The words of a field's visible label, short enough to quote – or '' (then the plain sentence is used). */
export function fieldLabelName(text: string | null | undefined): string {
    const name = (text ?? '')
        .replace(/\s+/g, ' ')
        .replace(/[\s*:]+$/, '')
        .trim();
    return name.length > 0 && name.length <= 40 ? name : '';
}
