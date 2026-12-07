'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { sayable } from '@/lib/apiMessage';
import { useConfirm } from '@/components/ui/useConfirm';
import { BusyLabel } from '@/components/ui/Busy';
import Sheet from '@/components/ui/Sheet';
import { Link } from '@/i18n/routing';
import { buttonPrimarySmall, buttonSecondary } from '@/lib/ui';
import { CHOOSABLE_AISLES } from '@/lib/shopping';
import { unitLabel, type UnitUse } from '@/lib/ingredientUnits';
import { UNIT_CHOICES } from '@/lib/unitChoice';
import type { AiDecision, CardUnits } from '@/lib/ingredientDecideDb';
import Loading from '@/components/ui/Loading';

/** A further unit on a card, with its conversion to the main one ("7 Stück = 1 Bund"). */
interface CardUnit {
    family: string;
    unit: string;
    a: number | null;
    b: number | null;
}

interface Item {
    id: number;
    de: string;
    en: string;
    aliases: string[];
    enAliases: string[];
    /** What it is, per language, shown beside it in every recipe; '' for none. */
    infoDe: string;
    infoEn: string;
    /** What it is at more length, opened from the short one in a recipe. */
    aboutDe: string;
    aboutEn: string;
    uses: number;
    onLists: number;
    /** Part of the starting stock: kept even when no recipe uses it. */
    stock: boolean;
    createdAt: string;
    aisle: string | null;
    ruleAisle: string;
    /** The main unit ('g', 'bunch', '' for pieces), set or the most used; null with no recipe and none set. */
    main: string | null;
    mainChosen: boolean;
    units: CardUnit[];
    unitUses: UnitUse[];
}

interface DoubleQuestion {
    a: number;
    b: number;
    reason: 'sameName' | 'contained' | 'typo' | 'ai';
}

interface UnitQuestion {
    itemId: number;
    family: string;
    unit: string;
    main: string;
    keepable: boolean;
    proposal: { a: number; b: number } | null;
    rows: { rowId: number; amount: string; name: string; title: string; slug: string }[];
}

type View = 'decide' | 'newest' | 'used' | 'missing' | 'unused' | 'all';

/**
 * The cookbook's ingredients, one card each:
 *
 *     Frühlingszwiebeln        auch: Lauchzwiebel
 *     spring onions            auch: scallion, green onion
 *     Einheiten: Bund (main) · 7 Stück = 1 Bund · 100 g = 1 Bund
 *
 * and what there is to decide about them, in two kinds of question only —
 * "the same ingredient?" and "a new unit?" (lib/ingredientDecideDb) — each
 * with its two answers and "let the AI decide", and all of them at once
 * with one tap. The rest are views to browse: newest, most used, without a
 * translation, unused, all.
 */
export default function IngredientCatalog() {
    const t = useTranslations('Ingredients');
    const locale = useLocale() === 'en' ? 'en' : 'de';
    const [ask, dialog] = useConfirm();
    const router = useRouter();

    const [items, setItems] = useState<Item[] | null>(null);
    const [doubles, setDoubles] = useState<DoubleQuestion[]>([]);
    const [unitQuestions, setUnitQuestions] = useState<UnitQuestion[]>([]);
    const [aiAvailable, setAiAvailable] = useState(false);
    const [unlinked, setUnlinked] = useState(0);
    const [query, setQuery] = useState('');
    const [view, setView] = useState<View | null>(null);
    // Cards answered under "Zu entscheiden" stay there, open, until another view is chosen: a decision does not take the card away mid-edit.
    const [touched, setTouched] = useState<Set<number>>(new Set());
    const touch = (id: number) => setTouched((now) => (now.has(id) ? now : new Set(now).add(id)));
    const [shown, setShown] = useState(60);
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [mergeSheet, setMergeSheet] = useState<number[] | null>(null);
    const [decisions, setDecisions] = useState<AiDecision[] | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [note, setNote] = useState('');
    // A card just made by hand: shown open, to fill in.
    const [created, setCreated] = useState<number | null>(null);

    const load = useCallback(async () => {
        const res = await fetch('/api/ingredients', { cache: 'no-store' }).catch(() => null);
        if (!res?.ok) {
            setNote(t('loadFailed'));
            return;
        }
        const data = (await res.json()) as {
            items: Item[];
            questions: { doubles: DoubleQuestion[]; units: UnitQuestion[] };
            aiAvailable: boolean;
            unlinked: number;
        };
        setItems(data.items);
        setDoubles(data.questions.doubles);
        setUnitQuestions(data.questions.units);
        setAiAvailable(data.aiAvailable);
        setUnlinked(data.unlinked);
    }, [t]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once, from the server
        void load();
    }, [load]);

    const byId = useMemo(() => new Map((items ?? []).map((item) => [item.id, item])), [items]);
    const label = (item: Item | undefined) => (item ? (locale === 'de' ? item.de || item.en : item.en || item.de) : '');

    const request = async (key: string, init: RequestInit) => {
        setBusy(key);
        setNote('');
        const res = await fetch('/api/ingredients', { headers: { 'Content-Type': 'application/json' }, ...init }).catch(
            () => null
        );
        setBusy(null);
        if (!res?.ok) {
            setNote(sayable((await res?.json().catch(() => ({})))?.message, t('failed')));
            return null;
        }
        return res.json();
    };
    const post = (key: string, body: object) => request(key, { method: 'POST', body: JSON.stringify(body) });
    /**
     * A card's names saved. A name another card has is answered at the card, with that card: the two are
     * probably one, and merging them is the way (the note at the top of the page is out of sight there).
     */
    const save = async (id: number, next: object): Promise<SaveProblem | null> => {
        setBusy(`save-${id}`);
        const res = await fetch('/api/ingredients', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...next }),
        }).catch(() => null);
        setBusy(null);
        if (res?.ok) {
            await refresh();
            return null;
        }
        const body = (await res?.json().catch(() => ({}))) as
            | { message?: string; clash?: { id: number; de: string; en: string } }
            | undefined;
        if (res?.status === 409 && body?.clash) return { clash: body.clash };
        return { message: sayable(body?.message, t('failed')) };
    };
    // After every change: the list again, and the admin menu's count of questions (counted by the server).
    const refresh = async () => {
        await load();
        router.refresh();
    };

    const merge = async (into: number, from: number[]) => {
        if (!(await post(`merge-${into}`, { action: 'merge', into, from }))) return;
        setMergeSheet(null);
        setSelected(new Set());
        setNote(t('merged', { name: label(byId.get(into)) }));
        await refresh();
    };

    const act = async (key: string, body: object, done?: string) => {
        const answer = (await post(key, body)) as { recipes?: number; skipped?: number } | null;
        if (!answer) return;
        if (done) setNote(done);
        else if (answer.recipes) setNote(t('rowsConverted', { count: answer.recipes, skipped: answer.skipped ?? 0 }));
        await refresh();
    };

    /** Questions left to the AI: all of them, or one; and with all, the missing translations too. */
    const aiResolve = async (body: object, key: string) => {
        const done = (await post(key, { action: 'aiResolve', ...body })) as {
            decisions: AiDecision[];
            left: number;
        } | null;
        if (!done) return;
        if (key === 'ai-all' && (items ?? []).some((item) => !item.de || !item.en))
            await post('ai-all', { action: 'aiTranslate' });
        setDecisions((current) => [...done.decisions, ...(key === 'ai-all' ? [] : (current ?? []))]);
        if (done.left > 0) setNote(t('aiLeft', { count: done.left }));
        await refresh();
    };

    const undo = async (decision: AiDecision, index: number) => {
        // A unit decision: the card's units back as they were (main unit, conversions), and the rows it converted.
        const restore = (card: CardUnits | null, itemId: number) =>
            card ? post(`undo-${index}`, { action: 'restoreCard', id: itemId, card }) : null;
        if (decision.kind === 'kept') {
            if (!(await restore(decision.card, decision.itemId)))
                await post(`undo-${index}`, { action: 'removeUnit', id: decision.itemId, family: decision.family });
        } else if (decision.kind === 'different')
            await post(`undo-${index}`, { action: 'sameAgain', a: decision.a, b: decision.b });
        else if (decision.kind === 'converted') {
            for (const row of decision.undo)
                await post(`undo-${index}`, { action: 'setRowAmount', rowId: row.rowId, amount: row.amount });
            await restore(decision.card, decision.itemId);
        }
        setDecisions((current) => (current ?? []).filter((_, at) => at !== index));
        await refresh();
    };

    const remove = async (item: Item) => {
        if (
            !(await ask({
                title: t('deleteQuestion', { name: label(item) }),
                confirmLabel: t('delete'),
                destructive: true,
            }))
        )
            return;
        setBusy(`delete-${item.id}`);
        const res = await fetch(`/api/ingredients?id=${item.id}`, { method: 'DELETE' }).catch(() => null);
        setBusy(null);
        if (!res?.ok) setNote(sayable((await res?.json().catch(() => ({})))?.message, t('failed')));
        else await refresh();
    };

    /** "+ Neue Zutat": a card named from the search (or empty), opened to fill in. */
    const create = async (typed: string) => {
        const text = typed.trim();
        const done = (await post('create', {
            action: 'create',
            de: locale === 'de' ? text || t('newName') : '',
            en: locale === 'en' ? text || t('newName') : '',
        })) as { id: number } | null;
        if (!done) return;
        setCreated(done.id);
        setQuery('');
        setView('newest');
        await refresh();
    };

    const removeUnused = async (count: number) => {
        if (!(await ask({ title: t('deleteUnusedQuestion', { count }), confirmLabel: t('delete'), destructive: true })))
            return;
        const done = (await post('deleteUnused', { action: 'deleteUnused' })) as { deleted: number } | null;
        if (done) {
            setNote(t('deletedUnused', { count: done.deleted }));
            await refresh();
        }
    };

    const all = items ?? [];
    const missing = all.filter((item) => !item.de || !item.en).length;
    const unused = all.filter((item) => item.uses === 0 && item.onLists === 0 && !item.stock);
    const questionCount = doubles.length + unitQuestions.length;
    const views: { id: View; count: number | null; attention?: boolean }[] = [
        { id: 'decide', count: questionCount, attention: true },
        { id: 'newest', count: null },
        { id: 'used', count: null },
        { id: 'missing', count: missing, attention: true },
        { id: 'unused', count: unused.length, attention: true },
        { id: 'all', count: all.length },
    ];
    // First what needs a decision; with nothing to decide, the newest.
    const current: View = view ?? (questionCount > 0 || touched.size > 0 ? 'decide' : 'newest');
    const viewHint =
        current === 'missing'
            ? t('hint_missing')
            : current === 'unused'
              ? t('hint_unused')
              : current === 'newest'
                ? t('hint_newest')
                : '';

    const q = query.trim().toLowerCase();
    const byName = (a: Item, b: Item) => label(a).localeCompare(label(b), locale);
    const visible = q
        ? all
              .filter((item) =>
                  [item.de, item.en, ...item.aliases, ...item.enAliases].some((name) => name.toLowerCase().includes(q))
              )
              .sort(byName)
        : current === 'missing'
          ? all.filter((item) => !item.de || !item.en).sort((a, b) => b.uses - a.uses)
          : current === 'newest'
            ? [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
            : current === 'used'
              ? [...all].sort((a, b) => b.uses - a.uses || byName(a, b))
              : current === 'unused'
                ? [...unused].sort(byName)
                : [...all].sort(byName);

    const toggle = (id: number) =>
        setSelected((now) => {
            const next = new Set(now);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });

    // Each card's open unit questions, and the cards that have any.
    const pendingFor = (id: number) => unitQuestions.filter((question) => question.itemId === id);
    const pendingItems = [...new Set([...unitQuestions.map((question) => question.itemId), ...touched])]
        .map((id) => byId.get(id))
        .filter((item): item is Item => Boolean(item));
    const handlers: PendingHandlers = {
        busy,
        aiAvailable,
        onResolve: (question, choice, a, b) => {
            touch(question.itemId);
            void act(`uq-${question.itemId}`, {
                action: 'resolveUnit',
                id: question.itemId,
                unit: question.unit,
                a,
                b,
                choice,
            });
        },
        onRow: (rowId, amount, name) =>
            void act(
                `row-${rowId}`,
                { action: 'setRowAmount', rowId, amount, ...(name ? { name } : {}) },
                t('rowReplaced')
            ),
        onAi: (question, key) => {
            touch(question.itemId);
            void aiResolve({ unit: { itemId: question.itemId, family: question.family } }, key);
        },
    };
    // One card, the same everywhere: in the lists closed, under "Zu entscheiden" open.
    const rowFor = (item: Item, open: boolean) => (
        <ItemRow
            // The same card across a refresh: open stays open, and what is typed and not saved stays (ItemRow follows saved changes itself).
            key={item.id}
            item={item}
            locale={locale}
            detail={current === 'newest' && !q ? 'date' : 'uses'}
            selected={selected.has(item.id)}
            busy={busy !== null}
            onSelect={() => toggle(item.id)}
            onSave={(next) => save(item.id, next)}
            onMergeInto={(into) => void merge(into, [item.id])}
            onMain={(unit) => void act(`main-${item.id}`, { action: 'setMain', id: item.id, unit })}
            onUnits={(main, rows) =>
                void act(`units-${item.id}`, { action: 'saveUnits', id: item.id, main, rows }, t('unitsSaved'))
            }
            onDelete={() => void remove(item)}
            pending={pendingFor(item.id)}
            handlers={handlers}
            defaultOpen={open || item.id === created}
        />
    );

    if (items === null) return note ? <p className="text-muted">{note}</p> : <Loading label={t('loading')} />;

    return (
        <div>
            {dialog}
            <p className="font-serif text-muted">{t('introCard')}</p>

            <p role="status" className={note ? 'mt-4 rounded-lg bg-surface px-3 py-2 text-sm' : 'sr-only'}>
                {note}
            </p>

            {unlinked > 0 && (
                <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void act('link', { action: 'linkAll' })}
                    className={`mt-5 ${buttonPrimarySmall}`}
                >
                    <BusyLabel busy={busy === 'link'}>{t('linkAll', { count: unlinked })}</BusyLabel>
                </button>
            )}

            <section className="mt-8">
                <label htmlFor="ingredient-search" className="sr-only">
                    {t('search')}
                </label>
                <div className="flex gap-2">
                    <input
                        id="ingredient-search"
                        type="search"
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setShown(60);
                        }}
                        placeholder={t('searchAll', { count: items.length })}
                        className="min-w-0 flex-1 rounded-full border border-control bg-transparent px-4 py-2 outline-none focus:border-ink"
                    />
                    <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void create(query)}
                        className={`shrink-0 ${buttonSecondary}`}
                    >
                        {t('newIngredient')}
                    </button>
                </div>
                {!q && (
                    <div
                        role="tablist"
                        aria-label={t('views')}
                        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
                    >
                        {views.map((entry) => (
                            <button
                                key={entry.id}
                                type="button"
                                role="tab"
                                aria-selected={current === entry.id}
                                onClick={() => {
                                    setView(entry.id);
                                    setTouched(new Set());
                                    setShown(60);
                                }}
                                className={`flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm ${
                                    current === entry.id
                                        ? 'border-ink bg-ink text-page'
                                        : 'border-control text-muted hover:border-ink hover:text-ink'
                                }`}
                            >
                                {t(`view_${entry.id}`)}
                                {entry.count !== null && (
                                    <span
                                        className={`text-xs ${entry.count > 0 && entry.attention ? 'font-semibold' : 'opacity-70'}`}
                                    >
                                        {entry.count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                )}

                {!q && current === 'decide' ? (
                    <div className="mt-4">
                        {/* What the AI decided last, each undoable where that is possible. */}
                        {decisions && decisions.length > 0 && (
                            <section className="mb-6 rounded-xl border border-ink p-4">
                                <h2 className="font-bold">{t('aiDecided')}</h2>
                                <ul className="mt-2 divide-y divide-line text-sm">
                                    {decisions.map((decision, index) => (
                                        <li
                                            key={index}
                                            className="flex flex-wrap items-center justify-between gap-2 py-2"
                                        >
                                            <span>{describe(decision, t, locale)}</span>
                                            {decision.kind !== 'merged' && decision.kind !== 'open' && (
                                                <button
                                                    type="button"
                                                    disabled={busy !== null}
                                                    onClick={() => void undo(decision, index)}
                                                    className="min-h-11 px-2 text-muted underline underline-offset-4 hover:text-ink"
                                                >
                                                    {t('undo')}
                                                </button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    onClick={() => setDecisions(null)}
                                    className="mt-1 min-h-11 text-sm text-muted underline underline-offset-4"
                                >
                                    {t('close')}
                                </button>
                            </section>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-muted">
                                {questionCount === 0 ? t('nothingToDecide') : t('decideExplain')}
                            </p>
                            {questionCount > 0 && (
                                <button
                                    type="button"
                                    disabled={busy !== null || !aiAvailable}
                                    title={aiAvailable ? undefined : t('noAiShort')}
                                    onClick={() => void aiResolve({}, 'ai-all')}
                                    className={buttonPrimarySmall}
                                >
                                    <BusyLabel busy={busy === 'ai-all'}>
                                        {t('aiAll', { count: questionCount })}
                                    </BusyLabel>
                                </button>
                            )}
                        </div>
                        {!aiAvailable && questionCount > 0 && (
                            <p className="mt-1 text-xs text-faint">{t('noAiShort')}</p>
                        )}

                        <ul className="mt-3 flex flex-col gap-3">
                            {doubles.slice(0, shown).map((pair) => {
                                const a = byId.get(pair.a);
                                const b = byId.get(pair.b);
                                if (!a || !b) return null;
                                // Each card with its own "keep this one": the other is taken into it, its names become further names.
                                const side = (item: Item, other: Item) => (
                                    <div className="flex flex-col gap-2">
                                        <MiniCard item={item} locale={locale} />
                                        <button
                                            type="button"
                                            disabled={busy !== null}
                                            onClick={() => void merge(item.id, [other.id])}
                                            className={buttonSecondary}
                                        >
                                            {t('qKeepThis')}
                                        </button>
                                    </div>
                                );
                                // One card with only its German name, one with only its English: the two halves of one card.
                                const halves = Boolean(
                                    (a.de && !a.en && b.en && !b.de) || (a.en && !a.de && b.de && !b.en)
                                );
                                if (halves) {
                                    const [into, from] = a.uses >= b.uses ? [a, b] : [b, a];
                                    const de = a.de || b.de;
                                    const en = a.en || b.en;
                                    return (
                                        <li key={`d-${pair.a}-${pair.b}`} className="rounded-xl border border-line p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                                {t('qTranslation')}
                                            </p>
                                            <p className="mt-1 text-sm">{t('qTranslationExplain', { de, en })}</p>
                                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                <MiniCard item={a} locale={locale} />
                                                <MiniCard item={b} locale={locale} />
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                                                <button
                                                    type="button"
                                                    disabled={busy !== null}
                                                    onClick={() => void merge(into.id, [from.id])}
                                                    className={buttonSecondary}
                                                >
                                                    {t('qTranslationYes')}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busy !== null}
                                                    onClick={() =>
                                                        void act(`nd-${pair.a}`, {
                                                            action: 'notDouble',
                                                            a: pair.a,
                                                            b: pair.b,
                                                        })
                                                    }
                                                    className={buttonSecondary}
                                                >
                                                    {t('qTranslationNo')}
                                                </button>
                                                <AiButton
                                                    busy={busy}
                                                    id={`ai-d-${pair.a}-${pair.b}`}
                                                    available={aiAvailable}
                                                    onClick={(key) => void aiResolve({ double: [pair.a, pair.b] }, key)}
                                                />
                                            </div>
                                        </li>
                                    );
                                }
                                return (
                                    <li key={`d-${pair.a}-${pair.b}`} className="rounded-xl border border-line p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                            {t('qSame')}
                                        </p>
                                        <p className="mt-1 text-sm text-muted">{t('qSameExplain')}</p>
                                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                            {side(a, b)}
                                            {side(b, a)}
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                                            <button
                                                type="button"
                                                disabled={busy !== null}
                                                onClick={() =>
                                                    void act(`nd-${pair.a}`, {
                                                        action: 'notDouble',
                                                        a: pair.a,
                                                        b: pair.b,
                                                    })
                                                }
                                                className={buttonSecondary}
                                            >
                                                {t('qBoth')}
                                            </button>
                                            <AiButton
                                                busy={busy}
                                                id={`ai-d-${pair.a}-${pair.b}`}
                                                available={aiAvailable}
                                                onClick={(key) => void aiResolve({ double: [pair.a, pair.b] }, key)}
                                            />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>

                        {/* The cards with a unit to decide, open, the same card as everywhere — the question inside its list of units. */}
                        {pendingItems.length > 0 && (
                            <ul className="mt-3 divide-y divide-line border-y border-line">
                                {pendingItems.slice(0, shown).map((item) => rowFor(item, true))}
                            </ul>
                        )}

                        {/* The rules find doubles by spelling; the AI also sees "Frühlingszwiebeln" and "green onions". */}
                        {aiAvailable && (
                            <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => void act('aiCheck', { action: 'aiCheck' }, t('aiChecked'))}
                                className="mt-4 min-h-11 text-sm text-muted underline underline-offset-4 hover:text-ink"
                            >
                                <BusyLabel busy={busy === 'aiCheck'}>{t('aiCheck')}</BusyLabel>
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        {(q || viewHint) && (
                            <p className="mt-3 text-sm text-muted">
                                {q ? t('count', { count: visible.length, total: items.length }) : viewHint}
                            </p>
                        )}
                        {!q && current === 'missing' && missing > 0 && aiAvailable && (
                            <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => void act('aiTranslate', { action: 'aiTranslate' }, t('translatedDone'))}
                                className={`mt-2 ${buttonSecondary}`}
                            >
                                <BusyLabel busy={busy === 'aiTranslate'}>
                                    {t('aiTranslate', { count: missing })}
                                </BusyLabel>
                            </button>
                        )}
                        {!q && current === 'all' && aiAvailable && (
                            <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => void act('aiInfo', { action: 'aiInfo' }, t('infoDone'))}
                                className={`mt-2 ${buttonSecondary}`}
                            >
                                <BusyLabel busy={busy === 'aiInfo'}>{t('aiInfo')}</BusyLabel>
                            </button>
                        )}
                        {!q && current === 'unused' && unused.length > 0 && (
                            <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => void removeUnused(unused.length)}
                                className={`mt-2 ${buttonSecondary}`}
                            >
                                <BusyLabel busy={busy === 'deleteUnused'}>
                                    {t('deleteUnused', { count: unused.length })}
                                </BusyLabel>
                            </button>
                        )}
                        {visible.length === 0 ? (
                            <div className="mt-6 text-muted">
                                <p>{q ? t('nothingFound') : t('nothingHere')}</p>
                                {q && (
                                    <button
                                        type="button"
                                        disabled={busy !== null}
                                        onClick={() => void create(query)}
                                        className={`mt-3 ${buttonSecondary}`}
                                    >
                                        {t('createNamed', { name: query.trim() })}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <ul className="mt-3 divide-y divide-line border-y border-line">
                                {visible.slice(0, shown).map((item) => rowFor(item, false))}
                            </ul>
                        )}
                    </>
                )}
                {((current === 'decide' && !q && questionCount > shown) ||
                    ((current !== 'decide' || q) && visible.length > shown)) && (
                    <button
                        type="button"
                        onClick={() => setShown((count) => count + 60)}
                        className={`mt-4 ${buttonSecondary}`}
                    >
                        {t('more')}
                    </button>
                )}
            </section>

            {selected.size > 1 && (
                <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-3 rounded-full border border-line bg-page px-4 py-2 shadow-lg">
                    <span className="text-sm">{t('selected', { count: selected.size })}</span>
                    <span className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setSelected(new Set())}
                            className="min-h-11 px-2 text-sm text-muted underline underline-offset-4"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setMergeSheet([...selected])}
                            className={buttonPrimarySmall}
                        >
                            {t('mergeSelected')}
                        </button>
                    </span>
                </div>
            )}

            {mergeSheet && (
                <Sheet title={t('mergeTitle')} onClose={() => setMergeSheet(null)}>
                    <p className="text-sm text-muted">{t('mergeExplain')}</p>
                    <ul className="mt-3 flex flex-col gap-2">
                        {mergeSheet
                            .map((id) => byId.get(id))
                            .filter((item): item is Item => Boolean(item))
                            .map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        disabled={busy !== null}
                                        onClick={() =>
                                            void merge(
                                                item.id,
                                                mergeSheet.filter((id) => id !== item.id)
                                            )
                                        }
                                        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line px-3 text-left hover:border-ink disabled:opacity-50"
                                    >
                                        <span>
                                            {item.de || '—'} · {item.en || '—'}
                                            <span className="block text-xs text-faint">
                                                {t('uses', { count: item.uses })}
                                            </span>
                                        </span>
                                        <span className="text-sm font-medium">{t('keepThis')}</span>
                                    </button>
                                </li>
                            ))}
                    </ul>
                </Sheet>
            )}
        </div>
    );
}

/** What the AI decided, in a sentence. */
function describe(decision: AiDecision, t: ReturnType<typeof useTranslations>, locale: 'de' | 'en'): string {
    switch (decision.kind) {
        case 'merged':
            return t('aiMerged', { from: decision.from, into: decision.into });
        case 'different':
            return t('aiDifferent', { a: decision.names[0], b: decision.names[1] });
        case 'kept':
            return t('aiKept', {
                name: decision.name,
                conversion: `${decision.a} ${unitLabel(decision.unit, locale, decision.a > 1)} = ${decision.b} ${unitLabel(decision.main, locale, decision.b > 1)}`,
            });
        case 'converted':
            return t('aiConverted', {
                name: decision.name,
                count: decision.recipes,
                conversion: `${decision.a} ${unitLabel(decision.unit, locale, decision.a > 1)} = ${decision.b} ${unitLabel(decision.main, locale, decision.b > 1)}`,
            });
        default:
            return t('aiOpen', { name: decision.name });
    }
}

/** "Let the AI decide", on every question; greyed out without an AI. */
function AiButton({
    busy,
    id,
    available,
    onClick,
}: {
    busy: string | null;
    id: string;
    available: boolean;
    onClick: (key: string) => void;
}) {
    const t = useTranslations('Ingredients');
    return (
        <button
            type="button"
            disabled={busy !== null || !available}
            title={available ? undefined : t('noAiShort')}
            onClick={() => onClick(id)}
            className={buttonSecondary}
        >
            <BusyLabel busy={busy === id}>{t('aiDecide')}</BusyLabel>
        </button>
    );
}

/** A card in short, to compare two of them. */
function MiniCard({ item, locale }: { item: Item; locale: 'de' | 'en' }) {
    const t = useTranslations('Ingredients');
    const line = (code: string, name: string, also: string[]) => (
        <p className="flex gap-2">
            <span className="w-7 shrink-0 text-xs font-semibold uppercase text-faint">{code}</span>
            <span className="min-w-0">
                {name ? (
                    <span className="font-medium">{name}</span>
                ) : (
                    <span className="text-danger">{t('missing')}</span>
                )}
                {also.length > 0 && (
                    <span className="block text-xs text-muted">{t('also', { names: also.join(', ') })}</span>
                )}
            </span>
        </p>
    );
    return (
        <div className="flex flex-1 flex-col gap-1 rounded-lg bg-surface p-3 text-sm">
            {line('DE', item.de, item.aliases)}
            {line('EN', item.en, item.enAliases)}
            <p className="mt-1 text-xs text-faint">
                {item.main !== null ? `${t('mainUnit')}: ${unitLabel(item.main, locale)} · ` : ''}
                {t('uses', { count: item.uses })}
            </p>
        </div>
    );
}

/** What a card needs to answer its "new unit?" questions in place. */
interface PendingHandlers {
    busy: string | null;
    aiAvailable: boolean;
    onResolve: (question: UnitQuestion, choice: 'convert' | 'keep', a: number, b: number) => void;
    /** A recipe's row written anew: its amount, and its name when that changed. */
    onRow: (rowId: number, amount: string, name?: string) => void;
    onAi: (question: UnitQuestion, key: string) => void;
}

/**
 * A unit the card does not know yet, inside the card's own list of units,
 * marked amber: the recipe rows that write it (each a link, each
 * replaceable), its conversion (proposed where known), and its two answers —
 * take it onto the card, or remove it (those recipes in the main unit) — or
 * the AI. Cups and oz can only be removed.
 */
function PendingUnit({
    question,
    locale,
    handlers,
}: {
    question: UnitQuestion;
    locale: 'de' | 'en';
    handlers: PendingHandlers;
}) {
    const t = useTranslations('Ingredients');
    const { busy, aiAvailable } = handlers;
    const [a, setA] = useState(question.proposal ? String(question.proposal.a) : '1');
    const [b, setB] = useState(question.proposal ? String(question.proposal.b).replace('.', ',') : '');
    const [all, setAll] = useState(false);
    const [editing, setEditing] = useState<number | null>(null);
    const [draft, setDraft] = useState('');
    // The row's name, editable too: an import that read "2 Inches daikon radish" put the unit into it.
    const [draftName, setDraftName] = useState('');
    const number = (text: string) => Number(text.replace(',', '.'));
    const ready = number(a) > 0 && number(b) > 0;
    const unit = unitLabel(question.unit, locale);
    const main = unitLabel(question.main, locale);
    const field = 'w-16 rounded-lg border border-control bg-page px-2 py-1 text-base outline-none focus:border-ink';
    const inline = 'inline-flex min-h-6 items-center';
    const chip =
        'min-h-9 rounded-full border border-control bg-page px-3 text-xs text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40';
    const key = `ai-u-${question.itemId}-${question.family}`;
    return (
        <li className="rounded-xl border border-line bg-surface p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium text-warning">
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-current" />
                {t('pendingUnit', { unit })}
            </p>
            <p className="mt-1 text-xs text-muted">{t('qUnitRecipes', { count: question.rows.length, unit })}:</p>
            <ul className="mt-1 flex flex-col gap-1 text-sm">
                {(all ? question.rows : question.rows.slice(0, 3)).map((row) => (
                    <li key={row.rowId} className="flex flex-wrap items-center gap-x-2">
                        {editing === row.rowId ? (
                            <form
                                className="flex w-full flex-wrap items-center gap-2 py-1"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    if (!draft.trim()) return;
                                    handlers.onRow(
                                        row.rowId,
                                        draft.trim(),
                                        draftName.trim() && draftName.trim() !== row.name ? draftName.trim() : undefined
                                    );
                                    setEditing(null);
                                }}
                            >
                                <input
                                    value={draft}
                                    onChange={(event) => setDraft(event.target.value)}
                                    aria-label={t('rowAmount', { recipe: row.title })}
                                    placeholder={t('rowAmountPlaceholder')}
                                    autoFocus
                                    className={`${field} w-32`}
                                />
                                <input
                                    value={draftName}
                                    onChange={(event) => setDraftName(event.target.value)}
                                    aria-label={t('rowName', { recipe: row.title })}
                                    className={`${field} min-w-0 flex-1 basis-48`}
                                />
                                {/* loader-ok: the form closes on submit; the row's own status says when it is saved. */}
                                <button
                                    type="submit"
                                    disabled={busy !== null || !draft.trim()}
                                    className={buttonPrimarySmall}
                                >
                                    {t('save')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditing(null)}
                                    className="min-h-11 px-2 text-sm text-muted underline underline-offset-4"
                                >
                                    {t('cancel')}
                                </button>
                            </form>
                        ) : (
                            <>
                                <span className={inline}>
                                    <span className="font-medium">{row.amount || '—'}</span>&nbsp;{row.name}
                                </span>
                                <span aria-hidden className={`${inline} text-faint`}>
                                    ·
                                </span>
                                <Link
                                    href={`/recipe/${row.slug}`}
                                    target="_blank"
                                    className={`${inline} text-muted underline underline-offset-4 hover:text-ink`}
                                >
                                    {row.title}
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditing(row.rowId);
                                        setDraft(row.amount);
                                        setDraftName(row.name);
                                    }}
                                    className={`${inline} px-1 text-muted underline underline-offset-4 hover:text-ink`}
                                >
                                    {t('replaceRow')}
                                </button>
                            </>
                        )}
                    </li>
                ))}
            </ul>
            {question.rows.length > 3 && (
                <button
                    type="button"
                    aria-expanded={all}
                    onClick={() => setAll((on) => !on)}
                    className="mt-1 min-h-9 text-xs text-muted underline underline-offset-4 hover:text-ink"
                >
                    {all ? t('fewer') : t('moreRows', { count: question.rows.length - 3 })}
                </button>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <input
                    value={a}
                    onChange={(event) => setA(event.target.value)}
                    inputMode="decimal"
                    aria-label={t('convA', { unit })}
                    className={field}
                />
                <span>{unit} =</span>
                <input
                    value={b}
                    onChange={(event) => setB(event.target.value)}
                    inputMode="decimal"
                    aria-label={t('convB', { unit: main })}
                    placeholder="?"
                    className={field}
                />
                <span>{main}</span>
                {!ready && <span className="text-xs text-faint">{t('convMissing')}</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
                {question.keepable && (
                    <button
                        type="button"
                        disabled={busy !== null || !ready}
                        onClick={() => handlers.onResolve(question, 'keep', number(a), number(b))}
                        className={chip}
                    >
                        {t('qKeep', { unit })}
                    </button>
                )}
                <button
                    type="button"
                    disabled={busy !== null || !ready}
                    onClick={() => handlers.onResolve(question, 'convert', number(a), number(b))}
                    className={chip}
                >
                    {t('qRemove', { unit, main })}
                </button>
                <button
                    type="button"
                    disabled={busy !== null || !aiAvailable}
                    title={aiAvailable ? undefined : t('noAiShort')}
                    onClick={() => handlers.onAi(question, key)}
                    className={chip}
                >
                    <BusyLabel busy={busy === key}>{t('aiDecide')}</BusyLabel>
                </button>
            </div>
            {!question.keepable && <p className="mt-2 text-xs text-faint">{t('qNotEuropean', { unit })}</p>}
        </li>
    );
}

/** One card: its names in both languages, its units, its aisle — saved when changed. */
function ItemRow({
    item,
    locale,
    detail,
    selected,
    busy,
    onSelect,
    onSave,
    onMergeInto,
    onMain,
    onUnits,
    onDelete,
    pending = [],
    handlers,
    defaultOpen = false,
}: {
    item: Item;
    locale: 'de' | 'en';
    detail: 'uses' | 'date';
    selected: boolean;
    busy: boolean;
    onSelect: () => void;
    onSave: (next: {
        de: string;
        en: string;
        aliases: string[];
        enAliases: string[];
        infoDe?: string;
        infoEn?: string;
        aboutDe?: string;
        aboutEn?: string;
        aisle?: string | null;
    }) => Promise<SaveProblem | null>;
    /** This card merged into another one (the one that already has a name typed here). */
    onMergeInto: (into: number) => void;
    onMain: (unit: string | null) => void;
    onUnits: (main: string, rows: { unit: string; a: number; b: number }[]) => void;
    onDelete: () => void;
    /** Units its recipes write that the card does not know: answered in its list of units. */
    pending?: UnitQuestion[];
    handlers: PendingHandlers;
    /** Open from the start: under "Zu entscheiden", where the card is the question. */
    defaultOpen?: boolean;
}) {
    const t = useTranslations('Ingredients');
    const tShop = useTranslations('Shopping');
    const [open, setOpen] = useState(defaultOpen);
    const [de, setDe] = useState(item.de);
    const [en, setEn] = useState(item.en);
    const [deAlso, setDeAlso] = useState(item.aliases.join(', '));
    const [enAlso, setEnAlso] = useState(item.enAliases.join(', '));
    const [infoDe, setInfoDe] = useState(item.infoDe);
    const [infoEn, setInfoEn] = useState(item.infoEn);
    const [aboutDe, setAboutDe] = useState(item.aboutDe);
    const [aboutEn, setAboutEn] = useState(item.aboutEn);
    const [saving, setSaving] = useState(false);
    const [problem, setProblem] = useState<SaveProblem | null>(null);
    // The saved names and explanations changed (a save, a merge, the AI): taken over where nothing is typed and not saved.
    const saved = {
        de: item.de,
        en: item.en,
        deAlso: item.aliases.join(', '),
        enAlso: item.enAliases.join(', '),
        infoDe: item.infoDe,
        infoEn: item.infoEn,
        aboutDe: item.aboutDe,
        aboutEn: item.aboutEn,
    };
    const [seen, setSeen] = useState(saved);
    if (JSON.stringify(saved) !== JSON.stringify(seen)) {
        const follow = <T,>(now: T, before: T, after: T, set: (value: T) => void) => now === before && set(after);
        follow(de, seen.de, saved.de, setDe);
        follow(en, seen.en, saved.en, setEn);
        follow(deAlso, seen.deAlso, saved.deAlso, setDeAlso);
        follow(enAlso, seen.enAlso, saved.enAlso, setEnAlso);
        follow(infoDe, seen.infoDe, saved.infoDe, setInfoDe);
        follow(infoEn, seen.infoEn, saved.infoEn, setInfoEn);
        follow(aboutDe, seen.aboutDe, saved.aboutDe, setAboutDe);
        follow(aboutEn, seen.aboutEn, saved.aboutEn, setAboutEn);
        setSeen(saved);
    }
    const list = (text: string) =>
        text
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean);
    const aliases = list(deAlso);
    const enAliases = list(enAlso);
    const dirty =
        de !== item.de ||
        en !== item.en ||
        aliases.join('|') !== item.aliases.join('|') ||
        enAliases.join('|') !== item.enAliases.join('|') ||
        infoDe !== item.infoDe ||
        infoEn !== item.infoEn ||
        aboutDe !== item.aboutDe ||
        aboutEn !== item.aboutEn;
    const field = 'w-full rounded-lg border border-control bg-transparent px-3 py-2 outline-none focus:border-ink';

    const first = locale === 'de' ? item.de : item.en;
    const second = locale === 'de' ? item.en : item.de;
    const head = (
        <div className="flex items-center gap-2">
            <button
                type="button"
                role="checkbox"
                aria-checked={selected}
                aria-label={t('selectName', { name: first || second })}
                onClick={onSelect}
                className="flex h-11 w-9 shrink-0 items-center justify-center"
            >
                <span
                    aria-hidden
                    className={`flex h-5 w-5 items-center justify-center rounded-md border text-xs ${selected ? 'border-transparent bg-ink text-page' : 'border-control'}`}
                >
                    {selected ? '✓' : ''}
                </span>
            </button>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((on) => !on)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 text-left"
            >
                <span className="min-w-0 flex-1">
                    <span className="block truncate">
                        {first || (
                            <span className="text-danger">
                                {t(locale === 'de' ? 'germanMissing' : 'englishMissing')}
                            </span>
                        )}
                        {item.stock && (
                            <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs text-muted">
                                {t('stock')}
                            </span>
                        )}
                    </span>
                    <span className="block truncate text-xs text-faint">
                        {second || (
                            <span className="text-danger">
                                {t(locale === 'de' ? 'englishMissing' : 'germanMissing')}
                            </span>
                        )}
                        {item.main !== null && ` · ${unitLabel(item.main, locale)}`}
                    </span>
                </span>
                <span className="shrink-0 text-xs text-faint">
                    {detail === 'date'
                        ? new Intl.DateTimeFormat(locale, {
                              day: 'numeric',
                              month: 'short',
                              timeZone: 'Europe/Berlin',
                          }).format(new Date(item.createdAt))
                        : t('usesShort', { count: item.uses })}
                </span>
                <span aria-hidden className={`shrink-0 text-faint transition-transform ${open ? 'rotate-90' : ''}`}>
                    ›
                </span>
            </button>
        </div>
    );
    if (!open) return <li className={selected ? 'bg-surface' : ''}>{head}</li>;

    return (
        <li className={`pb-4 ${selected ? 'bg-surface' : ''}`}>
            {head}
            <div className="flex flex-col gap-3 pl-11">
                {/* One column per language — each with its name, further names, few words and explanation —
                    so it is always the column that says which language a field is in. */}
                <div className="grid gap-4 sm:grid-cols-2">
                    {(
                        [
                            {
                                code: 'de',
                                heading: t('german'),
                                name: [de, setDe],
                                also: [deAlso, setDeAlso, t('germanAlsoPlaceholder')],
                                info: [infoDe, setInfoDe, t('infoDePlaceholder')],
                                about: [aboutDe, setAboutDe, t('aboutDePlaceholder')],
                            },
                            {
                                code: 'en',
                                heading: t('english'),
                                name: [en, setEn],
                                also: [enAlso, setEnAlso, t('englishAlsoPlaceholder')],
                                info: [infoEn, setInfoEn, t('infoEnPlaceholder')],
                                about: [aboutEn, setAboutEn, t('aboutEnPlaceholder')],
                            },
                        ] as const
                    ).map((side) => (
                        <fieldset key={side.code} className="flex min-w-0 flex-col gap-2">
                            <legend className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted">
                                {side.heading}
                            </legend>
                            <label className="text-xs text-muted">
                                {t('fieldName')}
                                <input
                                    value={side.name[0]}
                                    onChange={(event) => side.name[1](event.target.value)}
                                    className={`${field} mt-1 text-base text-ink`}
                                    placeholder={t('missing')}
                                />
                            </label>
                            <label className="text-xs text-muted">
                                {t('fieldAlso')}
                                <input
                                    value={side.also[0]}
                                    onChange={(event) => side.also[1](event.target.value)}
                                    className={`${field} mt-1 text-base text-ink`}
                                    placeholder={side.also[2]}
                                />
                            </label>
                            {/* What it is in a few words: under it in every recipe, and found when typed in the form. */}
                            <label className="text-xs text-muted">
                                {t('fieldInfo')}
                                <input
                                    value={side.info[0]}
                                    onChange={(event) => side.info[1](event.target.value)}
                                    maxLength={300}
                                    className={`${field} mt-1 text-base text-ink`}
                                    placeholder={side.info[2]}
                                />
                            </label>
                            {/* And at more length: opened with "mehr" in a recipe. */}
                            <label className="text-xs text-muted">
                                {t('fieldAbout')}
                                <textarea
                                    value={side.about[0]}
                                    onChange={(event) => side.about[1](event.target.value)}
                                    maxLength={1000}
                                    rows={4}
                                    className={`${field} mt-1 text-base text-ink`}
                                    placeholder={side.about[2]}
                                />
                            </label>
                        </fieldset>
                    ))}
                </div>
                {dirty && (
                    <button
                        type="button"
                        disabled={saving || (!de.trim() && !en.trim())}
                        onClick={async () => {
                            setSaving(true);
                            setProblem(null);
                            // The explanations only when changed: an untouched empty one stays "never looked at", for the AI.
                            const answer = await onSave({
                                de: de.trim(),
                                en: en.trim(),
                                aliases,
                                enAliases,
                                ...(infoDe !== item.infoDe ? { infoDe: infoDe.trim() } : {}),
                                ...(infoEn !== item.infoEn ? { infoEn: infoEn.trim() } : {}),
                                ...(aboutDe !== item.aboutDe ? { aboutDe: aboutDe.trim() } : {}),
                                ...(aboutEn !== item.aboutEn ? { aboutEn: aboutEn.trim() } : {}),
                            });
                            setProblem(answer);
                            setSaving(false);
                        }}
                        className={`self-start ${buttonPrimarySmall}`}
                    >
                        <BusyLabel busy={saving}>{t('save')}</BusyLabel>
                    </button>
                )}
                {/* Why it did not save, at the button: another card has the name — merge into it — or what went wrong. */}
                {problem && (
                    <div role="alert" className="rounded-xl border border-line bg-surface p-3 text-sm">
                        {'clash' in problem ? (
                            <>
                                <p className="text-warning">
                                    {t('saveClash', {
                                        name:
                                            locale === 'de'
                                                ? problem.clash.de || problem.clash.en
                                                : problem.clash.en || problem.clash.de,
                                    })}
                                </p>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onMergeInto(problem.clash.id)}
                                    className={`mt-2 ${buttonSecondary}`}
                                >
                                    {t('saveClashMerge', {
                                        name:
                                            locale === 'de'
                                                ? problem.clash.de || problem.clash.en
                                                : problem.clash.en || problem.clash.de,
                                    })}
                                </button>
                            </>
                        ) : (
                            <p className="text-danger">{problem.message}</p>
                        )}
                    </div>
                )}

                {/* Its units started afresh when they change: the conversions as saved. */}
                <CardUnits
                    key={`${item.main}-${JSON.stringify(item.units)}-${pending.length}`}
                    item={item}
                    locale={locale}
                    busy={busy}
                    onMain={onMain}
                    onUnits={onUnits}
                    pending={pending}
                    handlers={handlers}
                />

                {/* Where it goes on the shopping list; beats every rule. */}
                <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    {t('aisle')}
                    <select
                        value={item.aisle ?? ''}
                        onChange={(event) =>
                            void onSave({
                                de: item.de,
                                en: item.en,
                                aliases: item.aliases,
                                enAliases: item.enAliases,
                                aisle: event.target.value || null,
                            })
                        }
                        className="min-h-9 rounded-lg border border-control bg-transparent px-2 text-sm text-ink"
                    >
                        <option value="">{t('aisleAuto', { aisle: tShop(`aisle.${item.ruleAisle}`) })}</option>
                        {CHOOSABLE_AISLES.map((aisle) => (
                            <option key={aisle} value={aisle}>
                                {tShop(`aisle.${aisle}`)}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {item.uses > 0 ? (
                        // Where it is used, opened when wanted: each recipe a link, with its rows.
                        <UsedIn id={item.id} label={t('uses', { count: item.uses })} />
                    ) : (
                        <span className="text-xs text-faint">{t('uses', { count: item.uses })}</span>
                    )}
                    {item.stock && <span className="text-xs text-faint">{t('stockExplain')}</span>}
                    {item.uses === 0 && (
                        <button
                            type="button"
                            onClick={onDelete}
                            className="ml-auto min-h-11 px-2 text-sm text-muted underline underline-offset-4 hover:text-danger"
                        >
                            {t('delete')}
                        </button>
                    )}
                </div>
            </div>
        </li>
    );
}

/**
 * A card's units, one list: the main unit, then every further unit with its
 * conversion to the main one ("7 Stück = 1 Bund"). The main unit changes at
 * once (the old one stays as a further unit); the rows are saved together.
 */
function CardUnits({
    item,
    locale,
    busy,
    onMain,
    onUnits,
    pending,
    handlers,
}: {
    item: Item;
    locale: 'de' | 'en';
    busy: boolean;
    onMain: (unit: string | null) => void;
    onUnits: (main: string, rows: { unit: string; a: number; b: number }[]) => void;
    pending: UnitQuestion[];
    handlers: PendingHandlers;
}) {
    const t = useTranslations('Ingredients');
    const choices = [
        ...new Set([
            ...UNIT_CHOICES,
            ...item.unitUses.map((use) => use.unit),
            ...item.units.map((row) => row.unit),
            ...(item.main !== null ? [item.main] : []),
        ]),
    ];
    const initial = item.units.map((row) => ({
        unit: row.unit,
        a: row.a === null ? '' : String(row.a),
        b: row.b === null ? '' : String(row.b).replace('.', ','),
    }));
    const [rows, setRows] = useState(initial);
    const number = (text: string) => Number(text.replace(',', '.'));
    const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
    const valid = rows.every((row) => number(row.a) > 0 && number(row.b) > 0);
    const select = 'min-h-9 rounded-lg border border-control bg-transparent px-2 text-sm text-ink';
    const field =
        'w-16 rounded-lg border border-control bg-transparent px-2 py-1 text-base outline-none focus:border-ink';
    const main = item.main;
    return (
        <div className="text-sm">
            <p className="text-xs text-muted">{t('units')}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
                <select
                    // "—" has a value of its own: '' is "Stück", which can be chosen too.
                    value={main ?? '__none'}
                    onChange={(event) => event.target.value !== '__none' && onMain(event.target.value)}
                    disabled={busy}
                    aria-label={t('mainUnit')}
                    className={select}
                >
                    {main === null && <option value="__none">—</option>}
                    {choices.map((unit) => (
                        <option key={unit} value={unit}>
                            {unitLabel(unit, locale)}
                        </option>
                    ))}
                </select>
                <span className="text-xs text-muted">{item.mainChosen ? t('mainUnit') : t('mainUnitAuto')}</span>
            </div>
            {main !== null && (
                <ul className="mt-2 flex flex-col gap-2">
                    {rows.map((row, index) => (
                        <li key={index} className="flex flex-wrap items-center gap-2">
                            <input
                                value={row.a}
                                onChange={(event) =>
                                    setRows((now) =>
                                        now.map((other, at) =>
                                            at === index ? { ...other, a: event.target.value } : other
                                        )
                                    )
                                }
                                inputMode="decimal"
                                aria-label={t('convA', { unit: unitLabel(row.unit, locale) })}
                                className={field}
                            />
                            <select
                                value={row.unit}
                                onChange={(event) =>
                                    setRows((now) =>
                                        now.map((other, at) =>
                                            at === index ? { ...other, unit: event.target.value } : other
                                        )
                                    )
                                }
                                aria-label={t('furtherUnit')}
                                className={select}
                            >
                                {choices
                                    .filter((unit) => unit !== main)
                                    .map((unit) => (
                                        <option key={unit} value={unit}>
                                            {unitLabel(unit, locale)}
                                        </option>
                                    ))}
                            </select>
                            <span>=</span>
                            <input
                                value={row.b}
                                onChange={(event) =>
                                    setRows((now) =>
                                        now.map((other, at) =>
                                            at === index ? { ...other, b: event.target.value } : other
                                        )
                                    )
                                }
                                inputMode="decimal"
                                placeholder="?"
                                aria-label={t('convB', { unit: unitLabel(main, locale) })}
                                className={field}
                            />
                            <span>{unitLabel(main, locale)}</span>
                            <button
                                type="button"
                                onClick={() => setRows((now) => now.filter((_, at) => at !== index))}
                                aria-label={t('removeUnit', { unit: unitLabel(row.unit, locale) })}
                                className="flex h-9 w-9 items-center justify-center text-faint hover:text-danger"
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {/* Units its recipes write that the card does not know yet: decided right here. */}
            {pending.length > 0 && (
                <ul className="mt-3 flex flex-col gap-2">
                    {pending.map((question) => (
                        <PendingUnit
                            key={`${question.itemId}-${question.family}`}
                            question={question}
                            locale={locale}
                            handlers={handlers}
                        />
                    ))}
                </ul>
            )}
            {main !== null && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() =>
                            setRows((now) => [
                                ...now,
                                {
                                    unit:
                                        choices.find(
                                            (unit) => unit !== main && !now.some((row) => row.unit === unit)
                                        ) ?? '',
                                    a: '1',
                                    b: '',
                                },
                            ])
                        }
                        className="min-h-9 rounded-full border border-control px-3 text-xs hover:border-ink"
                    >
                        {t('addUnit')}
                    </button>
                    {dirty && (
                        <button
                            type="button"
                            disabled={busy || !valid}
                            onClick={() =>
                                onUnits(
                                    main,
                                    rows.map((row) => ({ unit: row.unit, a: number(row.a), b: number(row.b) }))
                                )
                            }
                            className={buttonPrimarySmall}
                        >
                            {t('save')}
                        </button>
                    )}
                    {dirty && !valid && <span className="text-xs text-faint">{t('convMissing')}</span>}
                </div>
            )}
        </div>
    );
}

/** Why a card's names were not saved: another card has one of them, or something else went wrong. */
type SaveProblem = { clash: { id: number; de: string; en: string } } | { message: string };

/** The recipes a card is in, loaded when the list is opened: each a link to the recipe and to its edit page, with its rows. */
function UsedIn({ id, label }: { id: number; label: string }) {
    const t = useTranslations('Ingredients');
    const [recipes, setRecipes] = useState<
        { id: number; slug: string; title: string; draft: boolean; rows: string[] }[] | null
    >(null);
    const [failed, setFailed] = useState(false);
    const load = () => {
        if (recipes !== null) return;
        fetch(`/api/ingredients?usesOf=${id}`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
            .then((data: { recipes: { id: number; slug: string; title: string; draft: boolean; rows: string[] }[] }) =>
                setRecipes(data.recipes)
            )
            .catch(() => setFailed(true));
    };
    return (
        <details className="w-full text-sm" onToggle={(event) => (event.currentTarget.open ? load() : undefined)}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-xs text-muted underline underline-offset-4 hover:text-ink [&::-webkit-details-marker]:hidden">
                {label}
            </summary>
            {failed ? (
                <p className="text-xs text-danger">{t('failed')}</p>
            ) : recipes === null ? (
                <p className="text-xs text-faint">…</p>
            ) : (
                <ul className="flex flex-col gap-2 pb-2">
                    {recipes.map((recipe) => (
                        <li key={recipe.id}>
                            <span className="flex flex-wrap items-baseline gap-x-3">
                                <Link
                                    href={`/recipe/${recipe.slug}`}
                                    className="font-medium underline underline-offset-4 hover:text-ink"
                                >
                                    {recipe.title}
                                </Link>
                                {recipe.draft && <span className="text-xs text-faint">{t('draft')}</span>}
                                <Link
                                    href={`/admin/edit/${recipe.id}`}
                                    className="text-xs text-muted underline underline-offset-4 hover:text-ink"
                                >
                                    {t('editRecipe')}
                                </Link>
                            </span>
                            <span className="block text-xs text-muted">{recipe.rows.join(' · ')}</span>
                        </li>
                    ))}
                </ul>
            )}
        </details>
    );
}
