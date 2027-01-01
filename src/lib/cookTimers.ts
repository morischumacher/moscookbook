/**
 * The kitchen timers of the whole app: started from a recipe's step, counting
 * and ringing on every page. They used to belong to the recipe's page, and one
 * started for the soup was silent once the salad was open.
 *
 * Only the thinking, with no browser in it; the clock, the sound and the
 * storage are in components/recipe/useCookTimers.
 */

export interface RunningTimer {
    id: string;
    label: string;
    /** Which step it was started from, 0-based. */
    step: number;
    endsAt: number;
    done: boolean;
    recipeId: number;
    /** The dish, so two timers can be told apart away from its page. */
    title: string;
    /** The page it was started on. */
    href: string;
}

/** One that ran out this long ago is no news to anybody. */
const FORGOTTEN = 12 * 3600_000;
/** How long one that ran out keeps ringing, and how often, until somebody taps it. */
export const RING_FOR = 60_000;
export const RING_EVERY = 6_000;

/** What was stored, as far as it can be read; anything long over is left out. */
export function readTimers(raw: string | null, now: number): RunningTimer[] {
    try {
        const stored: unknown = JSON.parse(raw ?? '[]');
        if (!Array.isArray(stored)) return [];
        return (stored as RunningTimer[]).filter(
            (timer) =>
                Boolean(timer) &&
                typeof timer.id === 'string' &&
                typeof timer.endsAt === 'number' &&
                typeof timer.recipeId === 'number' &&
                typeof timer.title === 'string' &&
                // A page of this site, whatever was put into the storage.
                /^\/(?!\/)/.test(String(timer.href)) &&
                now - timer.endsAt < FORGOTTEN
        );
    } catch {
        return [];
    }
}

/** One more. The same one tapped twice (same dish, step and time, still running) stays one. */
export function withTimer(timers: RunningTimer[], timer: RunningTimer): RunningTimer[] {
    const twice = timers.some((other) => !other.done && other.recipeId === timer.recipeId && other.step === timer.step && other.label === timer.label);
    return twice ? timers : [...timers, timer];
}

/** Those that have run out marked so; the same array when nothing changed. */
export function settle(timers: RunningTimer[], now: number): RunningTimer[] {
    return timers.some((timer) => !timer.done && timer.endsAt <= now) ? timers.map((timer) => (timer.endsAt <= now ? { ...timer, done: true } : timer)) : timers;
}

/** Whether anything should be heard right now: one that ran out, not yet tapped away, within its minute. */
export function rings(timers: RunningTimer[], now: number): boolean {
    return timers.some((timer) => timer.endsAt <= now && now - timer.endsAt < RING_FOR);
}

/** The order they are shown in: what is over first, then what is over soonest. */
export const inOrder = (timers: RunningTimer[]): RunningTimer[] => [...timers].sort((a, b) => a.endsAt - b.endsAt);
