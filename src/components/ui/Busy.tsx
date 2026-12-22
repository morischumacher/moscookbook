'use client';

import LoaderMark from './LoaderMark';
import { useLoader } from './useLoader';

/** The loading mark at the size of a word, for inside a button. */
export function BusyMark({ size = 16 }: { size?: number }) {
    return <LoaderMark size={size} tone="inherit" />;
}

/**
 * A button's label, and the same button while it works (checklist E1): after 300 ms the L2 mark and the verb in
 * progress ("Speichert …" for "Speichern"), at least 600 ms, and the button keeps its width – both labels sit in
 * the same grid cell and the wider one sets it, so nothing beside the button jumps. A screen reader hears the verb
 * once through the status inside (the drawn copy is hidden from it, so it is not said twice).
 *
 * The caller still disables the button the moment it is pressed; this only says so.
 */
export function BusyLabel({
    busy,
    busyText,
    children,
    align = 'center',
}: {
    busy: boolean;
    busyText?: string;
    children: React.ReactNode;
    /** `start` for a text button set left in a line: centred, the label stood 12 px in (UI-Prüfer, Loop 2). */
    align?: 'center' | 'start';
}) {
    const shown = useLoader(busy);
    return (
        // text-decoration inherited: a grid is not underlined by its parent, so a text button's underline vanished
        // under its label (D6 R1-15).
        <span
            className={`inline-grid items-center ${align === 'start' ? 'justify-items-start' : 'justify-items-center'} [text-decoration:inherit]`}
            data-busy={shown ? '' : undefined}
        >
            <span className={`col-start-1 row-start-1 ${shown ? 'invisible' : ''}`}>{children}</span>
            <span
                aria-hidden="true"
                className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${shown ? '' : 'invisible'}`}
            >
                <BusyMark />
                <span>{busyText ?? children}</span>
            </span>
            <span role="status" className="sr-only">
                {shown ? (busyText ?? children) : null}
            </span>
        </span>
    );
}
