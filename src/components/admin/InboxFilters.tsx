'use client';

import { useTranslations } from 'next-intl';
import { INBOX_SORTS, INBOX_STATES, type InboxQuery } from '@/lib/inboxFilter';
import { chipCount } from '@/lib/ui';
import ScrollRail from '@/components/ui/ScrollRail';
import SearchField from '@/components/ui/SearchField';
import SortSelect from '@/components/ui/SortSelect';

const chip = (active: boolean) =>
    `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors ${
        active ? 'bg-ink text-page' : 'border border-control text-muted hover:border-ink hover:text-ink'
    }`;

/** Sideways on a phone, wrapping once there is room. */

/**
 * Search, source, state and order for the inbox. Only the sources and states
 * that are actually in the list are offered, each with its count.
 */
export default function InboxFilters({
    query,
    onChange,
    sources,
    states,
    total,
}: {
    query: InboxQuery;
    onChange: (next: InboxQuery) => void;
    sources: { value: string; count: number }[];
    states: { value: string; count: number }[];
    total: number;
}) {
    const t = useTranslations('Inbox');
    const set = (patch: Partial<InboxQuery>) => onChange({ ...query, ...patch });
    const stateCount = (state: string) => states.find((entry) => entry.value === state)?.count ?? 0;

    return (
        <div className="mb-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
                <SearchField
                    className="flex-1"
                    value={query.search}
                    onChange={(event) => set({ search: event.target.value })}
                    placeholder={t('searchPlaceholder')}
                    aria-label={t('searchPlaceholder')}
                />
                <SortSelect
                    label={t('sortLabel')}
                    value={query.sort}
                    onChange={(sort) => set({ sort: sort as InboxQuery['sort'] })}
                    options={INBOX_SORTS.map((sort) => ({ value: sort, label: t(`sort.${sort}`) }))}
                />
            </div>

            {sources.length > 1 && (
                <ScrollRail label={t('filterSource')}>
                    <button type="button" onClick={() => set({ source: '' })} aria-pressed={!query.source} className={chip(!query.source)}>
                        {t('filterAll')}
                        <span className={chipCount}>{total}</span>
                    </button>
                    {sources.map((source) => (
                        <button
                            key={source.value}
                            type="button"
                            aria-pressed={query.source === source.value}
                            onClick={() => set({ source: query.source === source.value ? '' : source.value })}
                            className={chip(query.source === source.value)}
                        >
                            {t.has(`source.${source.value}`) ? t(`source.${source.value}`) : source.value}
                            <span className={chipCount}>{source.count}</span>
                        </button>
                    ))}
                </ScrollRail>
            )}

            {states.length > 1 && (
                <ScrollRail label={t('filterStatus')}>
                    {INBOX_STATES.filter((state) => stateCount(state) > 0).map((state) => (
                        <button
                            key={state}
                            type="button"
                            aria-pressed={query.state === state}
                            onClick={() => set({ state: query.state === state ? '' : state })}
                            className={chip(query.state === state)}
                        >
                            {t(`status.${state}`)}
                            <span className={chipCount}>{stateCount(state)}</span>
                        </button>
                    ))}
                </ScrollRail>
            )}
        </div>
    );
}
