import type { InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & {
    /** For the line around the field: its width and spacing. */
    className?: string;
    /** As the first thing on a page: a box with a strong edge instead of a line. */
    boxed?: boolean;
};

/**
 * The one search field (D2 B21): a line with a magnifier. The start page had it, the admin's list had a box with
 * none, the shopping list a pill – the same thing in three shapes. Without hooks, so a server page can use it too.
 */
export default function SearchField({ className = '', boxed = false, ...input }: Props) {
    return (
        <label
            className={`flex min-w-0 items-center gap-3 ${boxed ? 'rounded border-2 border-ink bg-surface px-4 py-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink' : 'border-b border-line pb-2'} ${className}`}
        >
            <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className={boxed ? 'h-5 w-5 shrink-0 text-ink' : 'h-4 w-4 shrink-0 text-faint'}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
            >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
            </svg>
            <input
                type="search"
                {...input}
                className="w-full min-w-0 bg-transparent py-1 text-base outline-none placeholder:text-faint"
            />
        </label>
    );
}
