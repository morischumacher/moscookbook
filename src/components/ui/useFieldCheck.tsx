'use client';

import { useCallback, useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { fieldLabelName, problemOf } from '@/lib/fieldCheck';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
/** Words for one field that say more than the general ones, e.g. "Gib deine E-Mail-Adresse ein." */
type Words = Partial<Record<'missing' | 'email', string>>;

function isControl(element: Element): element is Control {
    return (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement
    );
}

/**
 * The page's own check of a form before it is sent (D2 B1, frontend F17, F22, F24).
 *
 * The form gets `{...fields.formProps}` (its id and `noValidate`), and every way of sending it – the submit handler, a "save as draft"
 * button beside it – calls `check()` first. Every field the browser finds
 * wanting gets a sentence under it in the page's language (`message(id)`), is marked `aria-invalid` with the
 * sentence as its description (`field(id)`), and the first one gets the focus. Typing in a field takes its sentence
 * away again. The submit button stays pressable – a greyed-out button says nothing about what is missing, this
 * does. `scripts/check-forms.mjs` holds every form with a `required` field to it.
 */
function labelName(element: Control): string {
    const label = element.labels?.[0];
    if (!label) return '';
    // Only what is seen: a hidden counter or a screen-reader note inside the label is not part of its name.
    const copy = label.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.sr-only, [aria-hidden="true"], input, select, textarea').forEach((node) => node.remove());
    return fieldLabelName(copy.textContent);
}

export function useFieldCheck() {
    const t = useTranslations('Field');
    const [errors, setErrors] = useState<Record<string, string>>({});
    // Found by its id when it is checked, not held in a ref: nothing the render reads comes back out of the DOM.
    const formId = useId();

    const check = useCallback((): boolean => {
        const target = document.getElementById(formId);
        if (!(target instanceof HTMLFormElement)) return true;
        const found: Record<string, string> = {};
        let first: Control | null = null;
        for (const element of Array.from(target.elements)) {
            if (!isControl(element) || !element.id || !element.willValidate || element.disabled) continue;
            const problem = problemOf({
                required: element.required,
                minLength: 'minLength' in element ? element.minLength : -1,
                value: element.value,
                validity: element.validity,
            });
            if (!problem) continue;
            // A field's own words travel on the element (`field(id, { missing })`).
            const own = element.dataset;
            const minLength = 'minLength' in element ? element.minLength : 0;
            const maxLength = 'maxLength' in element ? element.maxLength : 0;
            // Without words of its own, a missing field is named by its visible label: "Bitte ausfüllen." under one
            // of several fields said less than the sentences of the forms that had their own (D6 R1-13).
            const name = problem === 'missing' ? labelName(element) : '';
            found[element.id] =
                (problem === 'missing' ? own.fieldMissing : problem === 'email' ? own.fieldEmail : undefined) ??
                (name ? t('missingNamed', { label: name }) : t(problem, { min: minLength, max: maxLength }));
            first ??= element;
        }
        setErrors(found);
        (first as Control | null)?.focus();
        return first === null;
    }, [t, formId]);

    const clear = useCallback((id: string) => {
        setErrors((current) => {
            if (!(id in current)) return current;
            const rest = { ...current };
            delete rest[id];
            return rest;
        });
    }, []);

    /**
     * Spread onto the control. `describedBy`: its own hint, kept alongside the error; `invalid`: a check of the
     * form's own that already found something (two passwords that differ).
     */
    const field = (id: string, own?: Words & { describedBy?: string; invalid?: boolean }) => {
        const describedBy = [errors[id] ? `${id}-error` : '', own?.describedBy ?? ''].filter(Boolean).join(' ');
        return {
            'aria-invalid': errors[id] || own?.invalid ? (true as const) : undefined,
            'aria-describedby': describedBy || undefined,
            'data-field-missing': own?.missing,
            'data-field-email': own?.email,
            onInput: () => clear(id),
        };
    };

    /** The sentence under the field, or nothing. */
    const message = (id: string) =>
        errors[id] ? (
            // basis-full: in a row of field and button it takes a line of its own (the row wraps).
            <p id={`${id}-error`} className="mt-2 basis-full text-sm font-medium text-danger">
                {errors[id]}
            </p>
        ) : null;

    return {
        formProps: { id: formId, noValidate: true },
        check,
        field,
        message,
        clear,
        hasErrors: Object.keys(errors).length > 0,
    };
}
