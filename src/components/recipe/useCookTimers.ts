'use client';

import { useSyncExternalStore } from 'react';
import { readTimers, RING_EVERY, rings, settle, withTimer, type RunningTimer } from '@/lib/cookTimers';

/**
 * The app's one set of kitchen timers (lib/cookTimers), kept outside React so
 * that no page owns them: they count and ring whatever is open. Kept in
 * localStorage as well, so a reload — or a phone that threw the page away —
 * does not lose one, and a second tab shows the same.
 *
 * Counted from a fixed end time rather than by ticking down, so a phone that
 * throttled the page in the background still shows the right number when it
 * comes back, and rings then if it missed the moment.
 */
const KEY = 'moscookbook:timers:all';
/** When any tab last made itself heard: two open tabs ring as one. */
const RUNG = 'moscookbook:timers:rung';

interface Snapshot {
    timers: RunningTimer[];
    now: number;
    /** Cook mode is open and shows them itself. */
    inCookMode: boolean;
}

const EMPTY: Snapshot = { timers: [], now: 0, inCookMode: false };
let snapshot: Snapshot = EMPTY;
let loaded = false;
let interval: number | null = null;
let lastRing = 0;
let audio: AudioContext | null = null;
const listeners = new Set<() => void>();

function publish(next: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...next };
    for (const listener of listeners) listener();
}

/** Storage refused (blocked, full): this page's own copy is all there is. */
let alone = false;

/** The timers as they are now — read again each time, or a tab that slept would write back what another took away. */
function stored(): RunningTimer[] {
    if (alone) return snapshot.timers;
    try {
        return readTimers(window.localStorage.getItem(KEY), Date.now());
    } catch {
        return snapshot.timers;
    }
}

function change(timers: RunningTimer[]) {
    try {
        if (timers.length === 0) window.localStorage.removeItem(KEY);
        else window.localStorage.setItem(KEY, JSON.stringify(timers));
        alone = false;
    } catch {
        // They still run while the app is open.
        alone = true;
    }
    publish({ timers, now: Date.now() });
    run();
}

/** Made on a tap, where a browser allows sound to start later; also after a reload, by the first tap on anything. */
/** One rang while the page was not allowed to sound: made up for once, as soon as it is. */
let owed = false;

function unlock() {
    try {
        audio ??= new AudioContext();
        // A phone suspends the audio of a page that went to the background; without this one rang in silence.
        if (audio.state !== 'running') void audio.resume().then(catchUp, () => undefined);
    } catch {
        // No audio on this device: it still says "done" on screen.
    }
}

function anotherTabRang(now: number): boolean {
    try {
        const at = Number(window.localStorage.getItem(RUNG));
        return at <= now && now - at < RING_EVERY - 1000;
    } catch {
        return false;
    }
}

/** A phone that slept gets its sound back a moment after the page: the bell of what ran out meanwhile is rung then. */
function catchUp() {
    if (!owed || audio?.state !== 'running') return;
    owed = false;
    const now = Date.now();
    if (!stored().some((timer) => timer.done) || anotherTabRang(now)) return;
    lastRing = now;
    ring(now);
}

function ring(now: number) {
    unlock();
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    // Not allowed to sound yet (a reload, nothing tapped): notes made now would all wait and come out at once.
    if (audio?.state !== 'running') {
        owed = true;
        return;
    }
    try {
        window.localStorage.setItem(RUNG, String(now));
    } catch {
        // Then two tabs ring twice.
    }
    for (let beep = 0; beep < 3; beep += 1) {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, audio.currentTime + beep * 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + beep * 0.4 + 0.3);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(audio.currentTime + beep * 0.4);
        oscillator.stop(audio.currentTime + beep * 0.4 + 0.3);
    }
}

function look() {
    const now = Date.now();
    const before = stored();
    const timers = settle(before, now);
    // Just run out, also while nobody was looking: heard at least once, whenever that is noticed.
    const fresh = timers !== before;
    if ((fresh || (rings(timers, now) && now - lastRing >= RING_EVERY)) && !anotherTabRang(now)) {
        lastRing = now;
        try {
            ring(now);
        } catch {
            // A device that cannot: it still says "done" on screen.
        }
    }
    if (fresh) change(timers);
    else publish({ timers, now });
    if (!timers.some((timer) => !timer.done) && !rings(timers, now)) stop();
}

function run() {
    if (snapshot.timers.length === 0) return stop();
    interval ??= window.setInterval(look, 500);
}

function stop() {
    if (interval !== null) window.clearInterval(interval);
    interval = null;
}

/** Another tab changed them, or signing out cleared them (lib/offlineCopies). */
const onStorage = (event: Event) => {
    if (event instanceof StorageEvent && event.key !== null && event.key !== KEY) return;
    // Signed out: also the copy of a page that could store nothing.
    publish({ timers: event.type === 'moscookbook:forgotten' ? [] : stored(), now: Date.now() });
    run();
};
// A background tab's interval is slowed or stopped: look again the moment the page is back.
const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    look();
    run();
};
const onTap = () => snapshot.timers.length > 0 && unlock();

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    if (!loaded) {
        loaded = true;
        window.addEventListener('storage', onStorage);
        window.addEventListener('moscookbook:forgotten', onStorage);
        window.addEventListener('pointerdown', onTap);
        document.addEventListener('visibilitychange', onVisible);
        // Back from the browser's history, as it was when it was left.
        window.addEventListener('pageshow', onVisible);
        const timers = stored();
        if (timers.length > 0) {
            snapshot = { ...snapshot, timers, now: Date.now() };
            run();
            queueMicrotask(() => publish({}));
        }
    }
    return () => {
        listeners.delete(listener);
    };
}

const start = (label: string, seconds: number, step: number, recipe: { id: number; title: string }) => {
    unlock();
    change(
        withTimer(stored(), {
            id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`,
            label,
            step,
            endsAt: Date.now() + seconds * 1000,
            done: false,
            recipeId: recipe.id,
            title: recipe.title,
            href: window.location.pathname,
        })
    );
};
const dismiss = (id: string) => change(stored().filter((timer) => timer.id !== id));

/** Cook mode says when it is open; it shows every timer itself, and covers the page. */
export const setCookModeOpen = (inCookMode: boolean) => publish({ inCookMode });

export function useCookTimers() {
    const { timers, now, inCookMode } = useSyncExternalStore(
        subscribe,
        () => snapshot,
        () => EMPTY
    );
    return { timers, now, inCookMode, start, dismiss };
}
