'use client';

import LoaderMark from './LoaderMark';
import { useLoader } from './useLoader';

/**
 * The waiting sign for work that has no place of its own on the page – the next page on its way, the recipe list
 * answering a search: a small pill under the top bar, fixed so nothing below it shifts. The same L2 oyster and the
 * same rule as everywhere (after 300 ms, at least 600 ms), and the same words a screen reader hears.
 */
export default function PendingPill({ active, label }: { active: boolean; label: string }) {
    const shown = useLoader(active);
    return (
        <div
            role="status"
            className="pointer-events-none fixed inset-x-0 top-[calc(var(--m-target)+var(--m-s4)+var(--m-s3))] z-[100] flex justify-center print:hidden"
        >
            {shown && (
                <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted ">
                    <LoaderMark size={18} />
                    {label}
                </span>
            )}
        </div>
    );
}
