/**
 * Ticks on a shopping list that have not reached the server yet.
 *
 * Written down before anything is sent, one entry per line of the list, and
 * taken away only when the server has that very tick. They used to be written
 * after the answer, from a copy read before the wait: ticking three things in
 * a row on a slow line kept only the last one.
 */
export type Ticks = Record<number, boolean>;

/** 'login' — the session ran out; 'offline' — no answer, or the server is having trouble: both keep the tick. */
export type Sent = 'sent' | 'refused' | 'login' | 'offline';

export interface TickStore {
    read: () => Ticks;
    write: (ticks: Ticks) => void;
}

export function outcomeOf(status: number): Sent {
    // A line somebody else removed: nothing left to tick. A link that may no longer tick: it did not count.
    if (status === 404) return 'sent';
    if (status === 403) return 'refused';
    if (status === 401) return 'login';
    return status >= 200 && status < 300 ? 'sent' : 'offline';
}

export function keep(store: TickStore, id: number, checked: boolean): void {
    store.write({ ...store.read(), [id]: checked });
}

/** Read again now, not from before the wait — and only if it still says what was sent: a newer tick waits for its own turn. */
export function settled(store: TickStore, id: number, checked: boolean): void {
    const now = store.read();
    if (now[id] !== checked) return;
    delete now[id];
    store.write(now);
}

/**
 * Sends what is waiting, one after the other, until nothing is or the line is
 * dead. A tick changed while it was on its way is sent again with what it says
 * now, so the last tap is what the server ends up with.
 */
export async function sendAll(
    store: TickStore,
    send: (id: number, checked: boolean) => Promise<Sent>
): Promise<{ stopped: null | 'login' | 'offline'; refused: { id: number; checked: boolean }[] }> {
    const refused: { id: number; checked: boolean }[] = [];
    for (;;) {
        const next = Object.entries(store.read())[0];
        if (!next) return { stopped: null, refused };
        const [id, checked] = [Number(next[0]), next[1]];
        const outcome = await send(id, checked);
        if (outcome === 'login' || outcome === 'offline') return { stopped: outcome, refused };
        if (outcome === 'refused') refused.push({ id, checked });
        settled(store, id, checked);
        // A store that cannot forget (blocked, full) would send the same one for ever.
        if (store.read()[id] === checked) return { stopped: 'offline', refused };
    }
}
