'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A row that scrolls sideways on a phone, and says so (D2 B5, B23; frontend F25, F9).
 *
 * The chip rows and the admin tabs scrolled already, with nothing to tell: a chip cut at the screen's edge read as a
 * layout fault ("Hauptgerich…"), and four of ten admin sections lay unseen to the right. Here an edge fades only
 * while something lies beyond it, and an arrow on that side scrolls on by most of a width – a tap target for those
 * who do not think of swiping. The arrows are not in the tab order: every item in the row is, and the browser
 * scrolls a focused one into view. From `md` up the row wraps (`wrap`) or simply fits.
 */
export default function ScrollRail({
    children,
    label,
    role = 'group',
    as: Tag = 'div',
    className = '',
    railClassName = '',
    wrap = true,
}: {
    children: ReactNode;
    /** Its name for a screen reader; none when a surrounding <nav> has one. */
    label?: string;
    /** `null`: no role of its own (the items are links in a list). */
    role?: 'group' | 'tablist' | null;
    as?: 'div' | 'nav';
    /** Around the row: margins. */
    className?: string;
    /** On the row itself: gaps, alignment. */
    railClassName?: string;
    /** Wrap into lines from `md` up instead of scrolling. */
    wrap?: boolean;
}) {
    const rail = useRef<HTMLDivElement>(null);
    const [more, setMore] = useState({ left: false, right: false });

    const measure = useCallback(() => {
        const el = rail.current;
        if (!el) return;
        const left = el.scrollLeft > 4;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
        setMore((now) => (now.left === left && now.right === right ? now : { left, right }));
    }, []);

    useEffect(() => {
        const el = rail.current;
        if (!el) return;
        // The selected one in view, rather than the start of the row.
        const here = el.querySelector<HTMLElement>(
            '[aria-current="page"], [aria-pressed="true"], [aria-selected="true"]'
        );
        if (here && el.scrollWidth > el.clientWidth && here.offsetLeft + here.offsetWidth > el.clientWidth) {
            el.scrollLeft = Math.max(0, here.offsetLeft - (el.clientWidth - here.offsetWidth) / 2);
        }
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [measure]);

    const by = (direction: 1 | -1) =>
        rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.75, behavior: 'smooth' });

    const fade =
        more.left && more.right
            ? '[mask-image:linear-gradient(to_right,transparent,black_3rem,black_calc(100%-3rem),transparent)]'
            : more.right
              ? '[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]'
              : more.left
                ? '[mask-image:linear-gradient(to_right,transparent,black_3rem)]'
                : '';
    const arrow =
        'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-control bg-page text-lg text-ink md:hidden';

    // A row of choices (`wrap`) wraps on every screen: all of them visible, nothing under an arrow (Moritz,
    // 2026-12-22 – the arrow lay over a cut-off chip). Only a row that must stay one line (tabs, `wrap={false}`)
    // scrolls sideways, with its fade and arrows.
    if (wrap) {
        return (
            <div className={className}>
                <Tag
                    role={Tag === 'nav' || role === null ? undefined : role}
                    aria-label={label}
                    className={`flex flex-wrap gap-2 ${railClassName}`}
                >
                    {children}
                </Tag>
            </div>
        );
    }

    return (
        <div className={`relative ${className}`}>
            <Tag
                ref={rail}
                role={Tag === 'nav' || role === null ? undefined : role}
                aria-label={label}
                onScroll={measure}
                className={`-mx-5 flex gap-2 overflow-x-auto overscroll-x-contain px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fade} ${railClassName}`}
            >
                {children}
            </Tag>
            {more.left && (
                <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => by(-1)}
                    className={`${arrow} -left-2`}
                >
                    ‹
                </button>
            )}
            {more.right && (
                <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => by(1)}
                    className={`${arrow} -right-2`}
                >
                    ›
                </button>
            )}
        </div>
    );
}
