'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import { BusyLabel } from '@/components/ui/Busy';
import { buttonPrimarySmall, chipCount } from '@/lib/ui';
import type { ListSummary } from '@/lib/shoppingDb';
import { listLabel } from './listLabel';
import { useFieldCheck } from '@/components/ui/useFieldCheck';
import ScrollRail from '@/components/ui/ScrollRail';

/**
 * The person's lists as a row of chips — the main list first, then their own
 * named ones, then the ones they joined — and "+ Neue Liste" at the end.
 */
export default function ShoppingLists({ lists, current }: { lists: ListSummary[]; current: number }) {
    const t = useTranslations('Shopping');
    const fields = useFieldCheck();
    const router = useRouter();
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    const create = async () => {
        if (!name.trim()) return;
        setBusy(true);
        const res = await fetch('/api/shopping/lists', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        }).catch(() => null);
        setBusy(false);
        if (!res?.ok) {
            setFailed(true);
            return;
        }
        const { id } = (await res.json()) as { id: number };
        setCreating(false);
        setName('');
        router.push(`/shopping?list=${id}`);
    };

    const chip = (active: boolean) =>
        `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-colors ${
            active ? 'border-ink bg-ink text-page' : 'border-control text-muted hover:border-ink hover:text-ink'
        }`;

    return (
        <div className="mb-6">
            <ScrollRail as="nav" wrap={false} label={t('listsLabel')}>
                {lists.map((list) => (
                    <Link
                        key={list.id}
                        href={list.owner && list.name === null ? '/shopping' : `/shopping?list=${list.id}`}
                        aria-current={list.id === current ? 'page' : undefined}
                        className={chip(list.id === current)}
                    >
                        {listLabel(list, t)}
                        {list.count > 0 && <span className={chipCount}>{list.count}</span>}
                    </Link>
                ))}
                {!creating && lists.filter((l) => l.owner).length < 3 && (
                    <button type="button" onClick={() => setCreating(true)} className={chip(false)}>
                        {t('newList')}
                    </button>
                )}
                {!creating && lists.filter((l) => l.owner).length >= 3 && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs text-faint">
                        {t('maxLists', { count: 3 })}
                    </span>
                )}
            </ScrollRail>
            {creating && (
                <form {...fields.formProps}
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!fields.check()) return;
                        void create();
                    }}
                    className="mt-3 flex flex-wrap items-center gap-2"
                >
                    <label htmlFor="new-list" className="sr-only">
                        {t('listName')}
                    </label>
                    <input
                        id="new-list"
                        // Opened by a tap on "new list": the field is what was asked for.
                        autoFocus
                        value={name}
                        maxLength={60}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={t('listNamePlaceholder')}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                setCreating(false);
                                setName('');
                            }
                        }}
                        // Its own line on a phone, so the example in it is not cut off (UI-Prüfer, Loop 2).
                        className="min-w-0 basis-full rounded-full border border-control bg-transparent px-4 py-2 outline-none focus:border-ink sm:basis-0 sm:flex-1"
                        required
                        {...fields.field('new-list')}
                    />
                    <button type="submit" disabled={busy} className={buttonPrimarySmall}>
                        <BusyLabel busy={busy}>{t('createList')}</BusyLabel>
                    </button>
                    {/* Changed their mind: the field goes again. */}
                    <button
                        type="button"
                        onClick={() => {
                            setCreating(false);
                            setName('');
                            setFailed(false);
                        }}
                        aria-label={t('cancelNewList')}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-muted hover:bg-surface hover:text-ink"
                    >
                        ×
                    </button>
                    {fields.message('new-list')}
                </form>
            )}
            {failed && <p role="alert" className="mt-2 text-sm text-danger">{t('failed')}</p>}
        </div>
    );
}
