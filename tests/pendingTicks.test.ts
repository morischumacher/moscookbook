/** Ticks on the shopping list: none lost, whatever the line does */
import { suite, check, equal } from './harness';
import { keep, outcomeOf, sendAll, settled, type Sent, type Ticks, type TickStore } from '../src/lib/pendingTicks';

function memory(ticks: Ticks = {}): TickStore & { now: () => Ticks } {
    let kept = JSON.stringify(ticks);
    return { read: () => JSON.parse(kept), write: (next) => void (kept = JSON.stringify(next)), now: () => JSON.parse(kept) };
}

export default async function pendingTicksTests() {
    suite('ticks: three in a row without signal');
    const store = memory();
    const offline = async () => 'offline' as Sent;
    for (const id of [1, 2, 3]) {
        keep(store, id, true);
        await sendAll(store, offline);
    }
    equal('all three are kept', store.now(), { 1: true, 2: true, 3: true });

    suite('ticks: ticked while another is on its way');
    const slow = memory();
    keep(slow, 1, true);
    const server: Ticks = {};
    const result = await sendAll(slow, async (id, checked) => {
        if (id === 1 && checked) {
            keep(slow, 2, true);
            // And the first one taken back before the answer is there.
            keep(slow, 1, false);
        }
        server[id] = checked;
        return 'sent';
    });
    equal('the server ends with the last tap of each', server, { 1: false, 2: true });
    equal('nothing is left', slow.now(), {});
    equal('and nothing to say', result, { stopped: null, refused: [] });

    suite('ticks: what an answer means');
    equal('done', outcomeOf(200), 'sent');
    equal('a line somebody removed', outcomeOf(404), 'sent');
    equal('a link that may not', outcomeOf(403), 'refused');
    equal('signed out is not "no signal"', outcomeOf(401), 'login');
    for (const status of [429, 500, 503]) equal(`${status} is tried again`, outcomeOf(status), 'offline');

    suite('ticks: kept or let go');
    const login = memory({ 1: true, 2: true });
    equal('signed out: it stops', (await sendAll(login, async () => 'login')).stopped, 'login');
    equal('and keeps all', login.now(), { 1: true, 2: true });
    const refused = memory({ 1: true });
    equal('refused is named', (await sendAll(refused, async () => 'refused')).refused, [{ id: 1, checked: true }]);
    equal('and gone', refused.now(), {});
    const newer = memory({ 1: false });
    settled(newer, 1, true);
    equal('an old answer does not take a newer tick', newer.now(), { 1: false });
    let asked = 0;
    const stuck: TickStore = { read: () => ({ 1: true }), write: () => undefined };
    await sendAll(stuck, async () => (++asked, 'sent'));
    check('a store that cannot forget is not asked for ever', asked === 1, asked);
}
