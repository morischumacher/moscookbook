'use client';

import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { canonicalCategory, canonicalCuisine } from '@/lib/recipeLabels';
import { useTranslations } from 'next-intl';
import PendingPill from '@/components/ui/PendingPill';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { KNOWN_TAGS } from '@/lib/tags';
import { chipCount } from '@/lib/ui';
import { LIST_KEY } from '@/lib/listMemory';
import ScrollRail from '@/components/ui/ScrollRail';
import SearchField from '@/components/ui/SearchField';
import SortSelect from '@/components/ui/SortSelect';
import { asChapter, chapterChoices } from '@/lib/chapters';
import { listOrder } from '@/lib/recipeList';

export interface FacetValue {
    value: string;
    count: number;
}

/**
 * The search and the filters of the recipe list.
 *
 * In sight are the three that are asked at the stove: the chapter, your own favourites, and what is quick. The search
 * finds cuisines, diets and tags by typing them; for looking through them there is "All filters", closed until wanted –
 * or until an address brings one along, so that nothing narrows the list unseen.
 *
 * Every control re-runs the page on the server. Each navigation is a transition, and while one is in flight the page
 * says so; the old results stay, because they are still true until the new ones arrive.
 */
/** Diet, meat and fish: named tags with an icon, first in the row. */
const isDiet = (tag: string) => KNOWN_TAGS.includes(tag);

export default function FilterChips({
    chapters,
    categories,
    cuisines,
    tags,
    spicyCount = 0,
    isLoggedIn,
    total,
}: {
    /** The chapters in use. */
    chapters: string[];
    categories: FacetValue[];
    cuisines: FacetValue[];
    tags: FacetValue[];
    /** Recipes with at least one chilli. */
    spicyCount?: number;
    isLoggedIn: boolean;
    total: number;
}) {
    const t = useTranslations('Home');
    const tLoading = useTranslations('Loading');
    const tCategory = useTranslations('Categories');
    const tCuisine = useTranslations('Cuisines');
    const tTags = useTranslations('Tags');
    const tChapter = useTranslations('Chapters');

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // `isPending` is true from the moment a navigation starts until the server
    // has sent the new page — which is exactly the window that was silent.
    const [isPending, startTransition] = useTransition();

    // One field for both questions: a word searches, a list with commas ("Zucchini, Feta") asks for the
    // recipes with all of them (`have`). An old link with either parameter fills it.
    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') ?? searchParams.get('have') ?? '');
    const listMode = searchTerm.includes(',');
    // What this field wrote into the address and has not seen arrive there yet.
    const [sent, setSent] = useState<string[]>([]);
    const inAddress = searchParams.get('search') ?? searchParams.get('have') ?? '';
    const [seen, setSeen] = useState(inAddress);

    // The address changed by another hand – the logo, "Rezepte" in the menu, back: the field follows. It used to keep
    // its word and write it straight back.
    if (inAddress !== seen) {
        setSeen(inAddress);
        const mine = sent.indexOf(inAddress);
        setSent(mine >= 0 ? sent.slice(mine + 1) : []);
        if (mine < 0) setSearchTerm(inAddress);
    }

    // By their keys, as the list filters: an old "?category=Appetizer" lights up "Vorspeise".
    const activeCategory = canonicalCategory(searchParams.get('category') ?? '');
    const activeCuisine = canonicalCuisine(searchParams.get('nationality') ?? '');
    const searching = Boolean(searchParams.get('search'));
    const activeSort = listOrder(searchParams.get('sort') ?? '') ?? '';
    const activeChapter = asChapter(searchParams.get('chapter'));
    const favoritesOnly = searchParams.get('favorites') === 'true';
    const activeTag = searchParams.get('tag') ?? '';
    const quickOnly = searchParams.get('quick') === 'true';
    const spicyOnly = searchParams.get('spicy') === 'true';

    // Behind "All filters", and how many of them are on.
    const hidden = [activeCategory, activeCuisine, activeTag, spicyOnly, activeSort].filter(Boolean).length;
    // Open from the start when one is on; after that it is the reader's, and switching the last one off closes nothing.
    const [open, setOpen] = useState(hidden > 0);
    const hasFilters = Boolean(
        hidden || activeChapter || favoritesOnly || quickOnly || searchParams.get('search') || searchParams.get('have')
    );

    // Where the list is, filters included, for "← Rezepte" on a recipe (lib/listMemory).
    useEffect(() => {
        try {
            sessionStorage.setItem(LIST_KEY, window.location.pathname + window.location.search);
        } catch {
            // Storage refused: the link goes to the plain list.
        }
    }, [searchParams]);

    /*
     * What was asked for last, which on a slow line is ahead of the address. Every change builds on this one: built on
     * the address, a word typed while a filter was still loading took the filter away again.
     */
    const asked = useRef(searchParams.toString());
    const underway = useRef<string[]>([]);
    useEffect(() => {
        const arrived = searchParams.toString();
        const mine = underway.current.indexOf(arrived);
        if (mine >= 0) underway.current = underway.current.slice(mine + 1);
        else {
            underway.current = [];
            asked.current = arrived;
        }
    }, [searchParams]);

    const go = (params: URLSearchParams) => {
        // Another filter is another list: page five of the old one was often
        // past the end of the new one, which then said "nothing found".
        params.delete('page');
        const query = params.toString();
        if (query === asked.current) return;
        asked.current = query;
        underway.current.push(query);
        startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname));
    };
    const goLatest = useEffectEvent(go);

    useEffect(() => {
        const timer = setTimeout(() => {
            const params = new URLSearchParams(asked.current);
            const key = listMode ? 'have' : 'search';
            const other = listMode ? 'search' : 'have';
            if (searchTerm === (params.get(key) ?? '') && !params.get(other)) return;

            if (searchTerm) params.set(key, searchTerm);
            else params.delete(key);
            params.delete(other);
            setSent((before) => [...before, searchTerm]);
            goLatest(params);
        }, 200);

        return () => clearTimeout(timer);
    }, [searchTerm, listMode, searchParams]);

    const setParam = (key: string, value: string) => {
        const params = new URLSearchParams(asked.current);
        if (value) params.set(key, value);
        else params.delete(key);
        go(params);
    };

    const clearAll = () => {
        setSearchTerm('');
        if (inAddress) setSent((before) => [...before, '']);
        go(new URLSearchParams());
    };

    /**
     * One shape for every filter.
     *
     * Categories were pills and cuisines were underlined words, which read as
     * two unrelated controls stacked on top of each other. They do the same
     * thing, so they look the same.
     */
    const chipClass = (active: boolean) =>
        `flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm transition-colors ${active
            ? 'border border-ink bg-ink text-page'
            : 'border border-control bg-surface text-ink hover:border-ink'
        }`;

    /** A row of chips that scrolls sideways rather than wrapping on a phone. */

    const label = (
        translate: ReturnType<typeof useTranslations>,
        value: string
    ) => (translate.has(value) ? translate(value) : value);

    return (
        <div
            className="flex flex-col gap-4"
            // Announced as well as drawn, because the person who most needs to
            // know the page is working cannot see the pill.
            aria-busy={isPending}
        >
            {/* Fixed rather than in the flow, so nothing below shifts on every keystroke. */}
            <PendingPill active={isPending} label={tLoading('searching')} />

            <SearchField
                boxed
                className={`transition-opacity ${isPending ? 'opacity-60' : ''}`}
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchPlaceholder')}
            />

            {/* What the one field is doing: a list with commas asks for the recipes with all of it. */}
            {listMode && <p className="-mt-1 text-xs text-muted">{t('haveMode')}</p>}

            <div className="flex flex-wrap gap-2">
                <label className="relative min-w-0 flex-[1_1_6rem] sm:flex-none">
                    <select
                        aria-label={t('chapter')}
                        value={activeChapter ?? ''}
                        onChange={(event) => setParam('chapter', event.target.value)}
                        className={`min-h-11 w-full cursor-pointer appearance-none text-ellipsis rounded border py-0 pl-3 pr-8 text-sm ${activeChapter ? 'border-ink bg-ink text-page' : 'border-control bg-surface text-ink'}`}
                    >
                        <option value="">{t('allChapters')}</option>
                        {chapterChoices(chapters, activeChapter).map((chapter) => (
                            <option key={chapter} value={chapter}>
                                {tChapter(chapter)}
                            </option>
                        ))}
                    </select>
                    <svg viewBox="0 0 24 24" aria-hidden="true" className={`pointer-events-none absolute right-2.5 top-3.5 h-4 w-4 ${activeChapter ? 'text-page' : 'text-ink'}`} fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </label>
                {isLoggedIn && (
                    <button type="button" onClick={() => setParam('favorites', favoritesOnly ? '' : 'true')} aria-pressed={favoritesOnly} className={chipClass(favoritesOnly)}>
                        {t('favoritesChip')}
                    </button>
                )}
                <button type="button" onClick={() => setParam('quick', quickOnly ? '' : 'true')} aria-pressed={quickOnly} className={chipClass(quickOnly)}>
                    {t('quickChip')}
                </button>
            </div>

            <div className="relative -my-2">
                {hasFilters && (
                    <button
                        type="button"
                        onClick={clearAll}
                        className="absolute right-0 top-0 min-h-11 text-sm text-muted underline underline-offset-4 hover:text-ink"
                    >
                        {t('clearFilters')}
                    </button>
                )}
            <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-muted underline underline-offset-4 hover:text-ink">
                    {hidden > 0 ? t('allFiltersOn', { count: hidden }) : t('allFilters')}
                </summary>
                <div className="flex flex-col gap-4 pt-2">
            {/* Horizontal scroll rather than wrapping, so a long list stays one line on a phone. */}
            {categories.length > 0 && (
                <ScrollRail label={t('category')}>
                    <button type="button" onClick={() => setParam('category', '')} aria-pressed={!activeCategory} className={chipClass(!activeCategory)}>
                        {t('allCategories')}
                        <span className={chipCount}>{total}</span>
                    </button>
                    {categories.map((facet) => (
                        <button
                            key={facet.value}
                            type="button"
                            onClick={() => setParam('category', activeCategory === facet.value ? '' : facet.value)}
                            aria-pressed={activeCategory === facet.value}
                            className={chipClass(activeCategory === facet.value)}
                        >
                            {label(tCategory, facet.value)}
                            <span className={chipCount}>{facet.count}</span>
                        </button>
                    ))}
                </ScrollRail>
            )}

            {/*
                No "all cuisines" chip. The category rail has one because its
                count says how big the collection is; a second filled pill
                directly underneath only competed with it. An active chip
                switches itself off when tapped, and "clear filters" appears
                below as soon as anything is set.
            */}
            {cuisines.length > 0 && (
                <ScrollRail label={t('nationality')}>
                    {cuisines.map((facet) => (
                        <button
                            key={facet.value}
                            type="button"
                            onClick={() =>
                                setParam('nationality', activeCuisine === facet.value ? '' : facet.value)
                            }
                            aria-pressed={activeCuisine === facet.value}
                            className={chipClass(activeCuisine === facet.value)}
                        >
                            {label(tCuisine, facet.value)}
                            <span className={chipCount}>{facet.count}</span>
                        </button>
                    ))}
                </ScrollRail>
            )}

            {/*
                How it is cooked rather than what it is: quick, vegetarian,
                vegan first — the questions asked most on a weeknight — then
                the cookbook's own tags, busiest first.
            */}
            {(spicyCount > 0 || tags.length > 0) && (
                <ScrollRail label={t('tagsLabel')}>
                    {spicyCount > 0 && (
                        <button
                            type="button"
                            onClick={() => setParam('spicy', spicyOnly ? '' : 'true')}
                            aria-pressed={spicyOnly}
                            className={chipClass(spicyOnly)}
                        >
                            {tTags('spicy')}
                            <span className={chipCount}>{spicyCount}</span>
                        </button>
                    )}
                    {[...tags]
                        .sort((a, b) => Number(isDiet(b.value)) - Number(isDiet(a.value)))
                        .slice(0, 14)
                        .map((facet) => (
                            <button
                                key={facet.value}
                                type="button"
                                onClick={() => setParam('tag', activeTag === facet.value ? '' : facet.value)}
                                aria-pressed={activeTag === facet.value}
                                className={chipClass(activeTag === facet.value)}
                            >
                                {isDiet(facet.value) ? (
                                    <>
                                        {tTags(facet.value as 'vegan')}
                                    </>
                                ) : (
                                    `#${facet.value}`
                                )}
                                <span className={chipCount}>{facet.count}</span>
                            </button>
                        ))}
                </ScrollRail>
            )}

            <SortSelect
                label={t('sortBy')}
                value={activeSort}
                onChange={(sort) => setParam('sort', sort)}
                options={[
                    { value: '', label: searching ? t('sortRelevance') : t('sortChapters') },
                    { value: 'recent', label: t('sortRecent') },
                    { value: 'rating', label: t('sortRating') },
                ]}
            />
                </div>
            </details>
            </div>
        </div>
    );
}
