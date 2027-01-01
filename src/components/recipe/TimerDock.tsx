'use client';

import { usePathname } from 'next/navigation';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';
import { inOrder } from '@/lib/cookTimers';
import { clock } from '@/lib/cookSteps';
import { useCookTimers } from './useCookTimers';

/**
 * The running timers on every page, in the corner: which dish, how long
 * still, the way back to it, and a way to stop it. Part of the layout, so
 * going from one page to another never takes it down.
 */
export default function TimerDock() {
    const t = useTranslations('Recipe');
    const { timers, now, inCookMode, dismiss } = useCookTimers();
    const pathname = usePathname();

    return (
        <>
            {/* What a screen reader hears: one running out, once — not the ticking. Cook mode covers the page and says it itself. */}
            <p role="status" className="sr-only">
                {!inCookMode &&
                    timers
                        .filter((timer) => timer.done)
                        .map((timer) => `${timer.title}: ${t('timerDoneSaid', { label: timer.label })}`)
                        .join(' ')}
            </p>
            {!inCookMode && timers.length > 0 && (
                <ul
                    aria-label={t('timersRunning')}
                    // Above a form's own bar at the bottom: "Save" stays in reach.
                    className="fixed bottom-4 right-4 [body:has([data-bottom-bar])_&]:bottom-40 md:[body:has([data-bottom-bar])_&]:bottom-24 z-50 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 print:hidden"
                >
                    {inOrder(timers).map((timer) => (
                        <li
                            key={timer.id}
                            className={`flex max-w-full items-stretch rounded border border-ink ${
                                // loader-ok: the pulse is an alarm (a timer is done), not a wait.
                                timer.done ? 'animate-pulse bg-accent text-page motion-reduce:animate-none' : 'bg-ink text-page'
                            }`}
                        >
                            <NextLink
                                href={timer.href}
                                // Already there: a tap opens cook mode, where the steps are (RecipeBody listens).
                                onClick={(event) => {
                                    if (pathname !== timer.href) return;
                                    event.preventDefault();
                                    window.dispatchEvent(new Event('moscookbook:cook'));
                                }}
                                aria-label={t('timerOpen', { title: timer.title, label: timer.label })}
                                className="inline-flex min-h-12 min-w-0 items-center gap-2 pl-4 pr-1"
                            >
                                <span aria-hidden="true">⏱</span>
                                <span className="font-mono text-lg tabular-nums">{timer.done ? t('timerDone') : clock((timer.endsAt - now) / 1000)}</span>
                                <span className="truncate text-sm">{timer.title}</span>
                            </NextLink>
                            <button
                                type="button"
                                onClick={() => dismiss(timer.id)}
                                aria-label={timer.done ? t('timerDoneDismiss', { label: timer.label }) : t('timerStop', { label: timer.label })}
                                className="inline-flex min-h-12 w-12 shrink-0 items-center justify-center text-xl"
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
