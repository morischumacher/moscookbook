'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import { CHAPTERS, asChapter, type Chapter } from '@/lib/chapters';
import { logError } from '@/lib/log';
import { buttonPrimary } from '@/lib/ui';

interface Row {
    id: number;
    title: string;
    slug: string;
    /** Confirmed by somebody. */
    chapter: Chapter | null;
    suggestion: Chapter | null;
}

/**
 * The open recipes with what is suggested for them, and one button that accepts it all; below, the confirmed ones, to
 * change. Choosing in a row saves that row at once – a choice is a confirmation.
 *
 * What was chosen stays where it is until the page is opened anew: a row that jumps away from under the finger takes
 * the next one with it.
 */
export default function ChapterList({ recipes }: { recipes: Row[] }) {
    const t = useTranslations('Admin');
    const tChapter = useTranslations('Chapters');
    const router = useRouter();
    const [chosen, setChosen] = useState<Record<number, Chapter | null>>({});
    const [busy, setBusy] = useState(false);
    const [said, setSaid] = useState<'saved' | 'failed' | null>(null);

    const now = (row: Row) => (row.id in chosen ? chosen[row.id] : row.chapter);
    const open = recipes.filter((row) => row.chapter === null);
    const done = recipes.filter((row) => row.chapter !== null);
    const offered = open.filter((row) => now(row) === null && row.suggestion !== null);
    const openCount = recipes.filter((row) => now(row) === null).length;

    const save = async (chapters: { id: number; chapter: Chapter | null }[], onlyOpen: boolean) => {
        setBusy(true);
        setSaid(null);
        try {
            const res = await fetch('/api/recipes/chapters', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chapters, onlyOpen }),
            });
            if (res.ok) {
                setChosen((current) => ({ ...current, ...Object.fromEntries(chapters.map(({ id, chapter }) => [id, chapter])) }));
                setSaid('saved');
                // What another tab confirmed in the meantime was left alone; the page reads what is true now.
                if (onlyOpen) {
                    setChosen({});
                    router.refresh();
                }
                return;
            }
        } catch (error) {
            logError('Saving chapters failed', error);
        } finally {
            setBusy(false);
        }
        setSaid('failed');
    };

    const list = (rows: Row[]) => (
        <ul className="divide-y divide-line">
            {rows.map((row) => {
                const value = now(row);
                return (
                    <li key={row.id} className="grid items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                        <Link href={`/recipe/${row.slug}`} className="inline-flex min-h-11 min-w-0 items-center font-medium underline-offset-4 [overflow-wrap:anywhere] hover:underline">
                            {row.title}
                        </Link>
                        <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                            {value === null && <span>{row.suggestion ? t('chaptersSuggested') : t('chaptersLater')}</span>}
                            <select
                                aria-label={t('chapterOf', { title: row.title })}
                                value={value ?? ''}
                                disabled={busy}
                                onChange={(event) => void save([{ id: row.id, chapter: asChapter(event.target.value) }], false)}
                                className="min-h-11 max-w-full cursor-pointer rounded border border-control bg-surface px-3 text-ink"
                            >
                                {/* The suggestion is named here and not selected: a select that already shows it cannot be "chosen". */}
                                <option value="">{row.suggestion && value === null ? `${tChapter(row.suggestion)}?` : t('chaptersNone')}</option>
                                {CHAPTERS.map((chapter) => (
                                    <option key={chapter} value={chapter}>
                                        {tChapter(chapter)}
                                    </option>
                                ))}
                            </select>
                        </span>
                    </li>
                );
            })}
        </ul>
    );

    return (
        <>
            <p role="status" className={said === 'failed' ? 'mb-4 border-l-2 border-danger pl-3 text-sm text-danger' : 'text-sm text-muted'}>
                {said === 'failed' ? t('chaptersFailed') : said === 'saved' ? t('chaptersSaved') : ''}
            </p>
            {open.length > 0 && (
                <section aria-labelledby="open-chapters" className="pb-10">
                    <h2 id="open-chapters" className="text-xl font-semibold">
                        {openCount > 0 ? t('chaptersOpen', { count: openCount }) : t('chaptersAllDone')}
                    </h2>
                    {offered.length > 0 && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void save(offered.map((row) => ({ id: row.id, chapter: row.suggestion })), true)}
                            className={`${buttonPrimary} my-4`}
                        >
                            {t('chaptersAccept', { count: offered.length })}
                        </button>
                    )}
                    {list(open)}
                </section>
            )}
            {done.length > 0 && (
                <section aria-labelledby="done-chapters">
                    <h2 id="done-chapters" className="text-xl font-semibold">
                        {open.length > 0 ? t('chaptersDone') : t('chaptersAllDone')}
                    </h2>
                    {list(done)}
                </section>
            )}
        </>
    );
}
