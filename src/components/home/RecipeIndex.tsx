'use client';

import { useLayoutEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import Oyster from '@/components/brand/Oyster';
import { LIST_RETURN_KEY, LIST_SPOT_KEY, listSpot } from '@/lib/listMemory';

export interface IndexRecipe {
    id: number;
    title: string;
    slug: string;
    image: string;
    /** "35 Min.", or nothing when nobody wrote one down. */
    time: string;
    favorite: boolean;
    /** Why it is a result, in words. */
    reason: string;
    description: string;
    /** "1 Std. 15 Min., für 4 Portionen" */
    facts: string;
    ingredients: string;
    note: { text: string; by: string } | null;
}

export interface IndexSection {
    key: string;
    title: string;
    recipes: number[];
    /** Something to do about this section, for an admin. */
    action?: { href: string; label: string };
}

/**
 * The quiet list: a name, how long it takes, a small picture. Beside it, where there is room, the recipe under the
 * pointer or the keyboard – its picture large, what is in it, what somebody noted last.
 *
 * A recipe can stand in two sections (the newest also have a chapter), so the sections hold ids and the recipes are
 * sent once.
 */
export default function RecipeIndex({
    sections,
    recipes,
    favoriteWord,
    children,
    empty,
}: {
    sections: IndexSection[];
    recipes: IndexRecipe[];
    favoriteWord: string;
    /** What stands above the list: the heading, the search, the filters. In here so that the preview begins beside it. */
    children: ReactNode;
    /** Instead of a list, when there is none. */
    empty: ReactNode;
}) {
    const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
    const first = byId.get(sections[0]?.recipes[0] ?? -1) ?? recipes[0];
    const [shownId, setShownId] = useState<number | null>(null);
    const shown = byId.get(shownId ?? -1) ?? first;

    // Back from a recipe by "← Rezepte": to the row it was opened from (lib/listMemory). Before the first paint, so the
    // top of the list is not shown in between.
    useLayoutEffect(() => {
        try {
            if (sessionStorage.getItem(LIST_RETURN_KEY) === null) return;
            sessionStorage.removeItem(LIST_RETURN_KEY);
            const spot = listSpot(sessionStorage.getItem(LIST_SPOT_KEY), window.location.pathname + window.location.search);
            window.scrollTo({ top: spot?.top ?? 0, behavior: 'instant' });
            if (spot) document.getElementById(spot.row)?.focus({ preventScroll: true });
        } catch {
            // Storage refused: the list starts at its top.
        }
    }, []);

    const remember = (row: string) => {
        try {
            const path = window.location.pathname + window.location.search;
            sessionStorage.setItem(LIST_SPOT_KEY, JSON.stringify({ path, top: Math.round(window.scrollY), row }));
        } catch {
            // As above.
        }
    };

    return (
        <div className="lg:grid lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-12">
            <div>
                {children}
                {sections.length === 0 && empty}
                {sections.map((section) => (
                    <section key={section.key} aria-labelledby={`s-${section.key}`} className="pt-6">
                        <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-ink pb-2">
                            <h2 id={`s-${section.key}`} className="text-xl font-semibold text-ink">
                                {section.title}
                            </h2>
                            {section.action && (
                                <Link
                                    href={section.action.href}
                                    className="-my-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                                >
                                    {section.action.label}
                                </Link>
                            )}
                        </div>
                        <ul>
                            {section.recipes.map((id) => {
                                const recipe = byId.get(id);
                                if (!recipe) return null;
                                const row = `r-${section.key}-${id}`;
                                return (
                                    <li key={id} className="border-b border-line">
                                        <Link
                                            id={row}
                                            href={`/recipe/${recipe.slug}`}
                                            onClick={() => remember(row)}
                                            onMouseEnter={() => setShownId(id)}
                                            onFocus={() => setShownId(id)}
                                            className="group press grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-1"
                                        >
                                            <span className="min-w-0">
                                                <span className="block hyphens-auto text-base font-semibold leading-tight text-ink [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">
                                                    {recipe.title}
                                                </span>
                                                {(recipe.time || recipe.favorite || recipe.reason) && (
                                                    <span className="block text-sm text-muted">
                                                        {[recipe.time, recipe.favorite ? favoriteWord : '', recipe.reason]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="relative flex h-14 w-12 items-center justify-center overflow-hidden bg-surface text-control">
                                                {recipe.image ? (
                                                    <Image src={recipe.image} alt="" fill sizes="48px" className="object-cover" />
                                                ) : (
                                                    <Oyster size={22} />
                                                )}
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
            </div>

            {/* What the row already leads to, larger: nothing to press, and nothing a screen reader needs twice. */}
            {shown && (
                <aside aria-hidden="true" data-preview className="sticky top-24 mt-10 hidden self-start lg:block">
                    {shown.image && <PreviewImage key={shown.image} src={shown.image} />}
                    <p className="mt-4 hyphens-auto text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]">{shown.title}</p>
                    {shown.description && <p className="mt-2 line-clamp-3 max-w-xl text-base">{shown.description}</p>}
                    {shown.facts && <p className="mt-2 text-sm text-muted">{shown.facts}</p>}
                    {shown.ingredients && <p className="mt-3 line-clamp-4 max-w-xl text-base text-muted">{shown.ingredients}</p>}
                    {shown.note && (
                        <div className="mt-4 max-w-xl border-l border-ink pl-4">
                            <p className="line-clamp-3 text-base">{shown.note.text}</p>
                            <p className="mt-1 text-sm text-muted">{shown.note.by}</p>
                        </div>
                    )}
                </aside>
            )}
        </div>
    );
}

/** The picture in its own shape, never higher than half the window. */
function PreviewImage({ src }: { src: string }) {
    return (
        <Image
            src={src}
            alt=""
            width={640}
            height={640}
            sizes="(min-width: 1024px) 640px, 1px"
            className="h-auto max-h-[50dvh] w-auto max-w-full"
        />
    );
}
