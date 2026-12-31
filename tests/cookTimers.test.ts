/** The kitchen timers of the whole app: what is kept, what is over, what is heard */
import { suite, check, equal } from './harness';
import { inOrder, readTimers, RING_FOR, rings, settle, withTimer, type RunningTimer } from '../src/lib/cookTimers';

const timer = (over: Partial<RunningTimer>): RunningTimer => ({ id: 'a', label: '15 Minuten', step: 0, endsAt: 1000, done: false, recipeId: 1, title: 'Laksa', href: '/de/recipe/laksa', ...over });

export default function cookTimersTests() {
    suite('timers: two dishes at once');
    const both = withTimer(withTimer([], timer({})), timer({ id: 'b', recipeId: 2, title: 'Mapo Tofu' }));
    equal('the same step and time of two dishes are two', both.length, 2);
    equal('the same one tapped twice is one', withTimer(both, timer({ id: 'c' })).length, 2);
    equal('one that is over can be started again', withTimer([timer({ done: true })], timer({ id: 'c' })).length, 2);
    equal('the next one over comes first', inOrder([timer({ id: 'late', endsAt: 9 }), timer({ id: 'soon', endsAt: 3 })])[0].id, 'soon');

    suite('timers: over is over, and heard');
    const running = [timer({ endsAt: 5000 })];
    check('nothing changes before the time', settle(running, 4999) === running);
    equal('done at the time', settle(running, 5000)[0].done, true);
    equal('silent while it runs', rings(running, 4999), false);
    equal('rings when it is over', rings(settle(running, 5000), 5000), true);
    equal('and still after half a minute', rings(settle(running, 35_000), 35_000), true);
    equal('but not for ever', rings(settle(running, 5000 + RING_FOR), 5000 + RING_FOR), false);

    suite('timers: what a reload finds');
    equal('all of them', readTimers(JSON.stringify(both), 0), both);
    equal('one that ran out while the page was away', readTimers(JSON.stringify([timer({})]), 60_000).length, 1);
    equal('not one from yesterday', readTimers(JSON.stringify([timer({})]), 24 * 3600_000), []);
    equal('nothing', readTimers(null, 0), []);
    equal('rubbish', readTimers('{"a":1', 0), []);
    equal('nor a way out of the site', readTimers(JSON.stringify([timer({ href: '//elsewhere.example' }), timer({ href: 'javascript:1' })]), 0), []);
}
