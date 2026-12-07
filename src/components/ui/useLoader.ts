'use client';

import { useEffect, useRef, useState } from 'react';
import { LOADER_DELAY_MS, LOADER_MIN_MS } from '@/lib/loaderTiming';

/**
 * Whether the loader for `active` work is on screen: from 300 ms after it started, then at least 600 ms
 * (lib/loaderTiming, whose loaderShown is the same rule as a pure function). The one timing rule for every waiting
 * sign that the client ends – <BusyLabel busy> and <PendingPill> read it, and components that swap a <Loading> for
 * their content keep it with useLoaderHold.
 */
export function useLoader(active: boolean): boolean {
    const [shown, setShown] = useState(false);
    const shownAt = useRef<number | null>(null);

    useEffect(() => {
        if (active) {
            // Still on screen from the last run: it simply carries on.
            if (shownAt.current !== null) return;
            const timer = window.setTimeout(() => {
                shownAt.current = performance.now();
                setShown(true);
            }, LOADER_DELAY_MS);
            return () => window.clearTimeout(timer);
        }
        if (shownAt.current === null) return;
        const remaining = shownAt.current + LOADER_MIN_MS - performance.now();
        const timer = window.setTimeout(
            () => {
                shownAt.current = null;
                setShown(false);
            },
            Math.max(0, remaining)
        );
        return () => window.clearTimeout(timer);
    }, [active]);

    return shown;
}

/** Whether a <Loading> that stands in for content should still stand: while the work runs, and its minimum time. */
export function useLoaderHold(active: boolean): boolean {
    const shown = useLoader(active);
    return active || shown;
}
