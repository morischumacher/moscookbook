'use client';

import { useEffect } from 'react';

/** How many dialogs are open: a question asked over a sheet must not free the page when it closes. */
let holders = 0;
let release = () => {};

/** Whether a drag that starts here moves something inside the dialog: a part that scrolls, a slider, a text field. */
function movesInside(target: EventTarget | null): boolean {
    for (let node = target instanceof Element ? target : null; node && node !== document.body; node = node.parentElement) {
        if (node.matches('input, textarea, select')) return true;
        const { overflowY, overflowX } = getComputedStyle(node);
        if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) return true;
        if (/auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
    }
    return false;
}

function hold(): () => void {
    const root = document.documentElement;
    const before = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
    // The room of a visible scrollbar stays, or the page behind shifts sideways.
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    // iOS lets a finger drag the page all the same when nothing under it can scroll. Two fingers are a zoom.
    const onMove = (event: TouchEvent) => {
        if (event.touches.length === 1 && event.cancelable && !movesInside(event.target)) event.preventDefault();
    };
    document.addEventListener('touchmove', onMove, { passive: false });
    return () => {
        document.removeEventListener('touchmove', onMove);
        root.style.overflow = before.overflow;
        root.style.scrollbarGutter = before.gutter;
    };
}

/**
 * Holds the page still while something lies over it.
 *
 * On <html> and not on <body>: a browser takes <body>'s `overflow` for the page only while <html> has none of its
 * own, and ours clips sideways (globals.css). So every dialog said "hidden" and the recipe scrolled behind it.
 */
export function useScrollLock(active = true) {
    useEffect(() => {
        if (!active) return;
        if (holders++ === 0) release = hold();
        return () => {
            if (--holders === 0) release();
        };
    }, [active]);
}
