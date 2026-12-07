'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import PendingPill from './PendingPill';

/**
 * The next page on its way.
 *
 * Every page is rendered on request, so between the tap and the new page nothing on screen changes – and a moment
 * with no answer reads as a tap that did not register. This used to be its own sign, a line across the top after
 * 120 ms; it is now the one L2 loader (PendingPill), after 300 ms like every other wait, and the page's own
 * `loading.tsx` takes over once the server starts sending it.
 *
 * It listens for clicks on ordinary links rather than wrapping the router, because every link on the site is already
 * a link: nothing has to remember to opt in.
 */
function isPlainNavigation(event: MouseEvent): URL | null {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;

    const anchor = (event.target as Element | null)?.closest?.('a');
    if (!anchor || !anchor.href) return null;
    if (anchor.target && anchor.target !== '_self') return null;
    if (anchor.hasAttribute('download')) return null;

    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return null;

    // A link to where we already are, or to a spot on this page, loads nothing.
    if (url.pathname === window.location.pathname && url.search === window.location.search) return null;

    return url;
}

export default function NavigationProgress() {
    const t = useTranslations('Loading');
    const pathname = usePathname();
    const searchParams = useSearchParams();
    // Where we were when a link was followed: waiting until the address is somewhere else.
    const here = `${pathname}?${searchParams.toString()}`;
    const [leaving, setLeaving] = useState<string | null>(null);

    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            if (isPlainNavigation(event)) setLeaving(here);
        };
        // Capture: Next's <Link> cancels the click to route it itself, so by the time it bubbles up it looks like
        // nothing happened.
        document.addEventListener('click', onClick, true);
        return () => document.removeEventListener('click', onClick, true);
    }, [here]);

    return <PendingPill active={leaving === here} label={t('page')} />;
}
