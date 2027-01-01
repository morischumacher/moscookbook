'use client';

import { useTranslations } from 'next-intl';
import { clock, type StepTimer } from '@/lib/cookSteps';
import type { RunningTimer } from '@/lib/cookTimers';

/**
 * The times in a step, each as a timer one can start: it says so ("Timer starten"), and once it runs the clock stands
 * where the button was, so nothing on the page moves. Stopping is a button of its own – the clock itself used to be
 * one, and a second tap threw the timer away.
 */
export default function StepTimers({
    times,
    running,
    now,
    onStart,
    onDismiss,
    className = '',
}: {
    times: StepTimer[];
    /** Those started from this step. */
    running: RunningTimer[];
    now: number;
    onStart: (label: string, seconds: number) => void;
    onDismiss: (id: string) => void;
    className?: string;
}) {
    const t = useTranslations('Recipe');
    if (times.length === 0) return null;
    return (
        <ul className={`flex flex-wrap gap-2 ${className}`}>
            {times.map((time, index) => {
                const timer = running.find((one) => one.label === time.label);
                if (!timer)
                    return (
                        <li key={index}>
                            <button
                                type="button"
                                onClick={() => onStart(time.label, time.seconds)}
                                className="inline-flex min-h-12 items-center rounded-full border border-control px-4 text-left text-base"
                            >
                                <span>
                                    {t('startTimer')} <span className="text-muted">{time.label}</span>
                                </span>
                            </button>
                        </li>
                    );
                return (
                    <li
                        key={index}
                        // loader-ok: the pulse is an alarm (a timer is done), not a wait.
                        className={`flex min-h-12 items-stretch rounded border ${timer.done ? 'animate-pulse border-accent bg-accent text-page motion-reduce:animate-none' : 'border-ink'}`}
                    >
                        <span className="inline-flex items-center px-4 font-mono text-lg tabular-nums">
                            {timer.done ? t('timerDone') : clock((timer.endsAt - now) / 1000)}
                        </span>
                        <button
                            type="button"
                            onClick={() => onDismiss(timer.id)}
                            aria-label={timer.done ? t('timerDoneDismiss', { label: timer.label }) : t('timerStop', { label: timer.label })}
                            className={`border-l px-4 text-base ${timer.done ? 'border-page' : 'border-line text-muted'}`}
                        >
                            {timer.done ? t('timerOk') : t('timerStopShort')}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
