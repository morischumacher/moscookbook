'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

type Option = { value: string; label: string };

type Props = {
    label: string;
    value: string;
    options: Option[];
    /** Where the choice goes. Without it the choice is the address's `param`, as on a list a server page draws. */
    onChange?: (value: string) => void;
    param?: string;
    /** The value that needs no parameter in the address. */
    fallback?: string;
};

/**
 * The one way to sort a list (D2 B21): a labelled select. The start page had a select, the admin's list a row of
 * text links, the inbox a select without a visible label.
 */
export default function SortSelect({ label, value, options, onChange, param = 'sort', fallback }: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const choose = (next: string) => {
        if (onChange) return onChange(next);
        const params = new URLSearchParams(searchParams.toString());
        if (next && next !== fallback) params.set(param, next);
        else params.delete(param);
        // Another order is another list: page five of the old one says nothing about the new one.
        params.delete('page');
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname);
    };

    return (
        <label className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-muted">{label}</span>
            <select
                value={value}
                onChange={(event) => choose(event.target.value)}
                className="min-h-11 min-w-0 cursor-pointer rounded-full border border-control bg-transparent px-3 text-ink outline-none focus-visible:border-ink"
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}
