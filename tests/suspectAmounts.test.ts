/** Amounts an earlier conversion may have got wrong: what is listed, what is not, and that nothing is changed */
import { readFileSync } from 'node:fs';
import { suite, check, equal } from './harness';
import { suspectKey, suspectsIn, type AmountRow } from '../src/lib/suspectAmounts';

const row = (raw: string, name: string): AmountRow => ({ raw, name });
const why = (raw: string, name: string, versions: AmountRow[][] = []) => suspectsIn([row(raw, name)], versions).map((found) => found.why).join();

export default function suspectAmountsTests() {
    suite('amounts to check: cups at the weight of something else');
    equal('2 cups of cream cheese as cheese', suspectsIn([row('200 g', 'cream cheese')], [])[0], { raw: '200 g', name: 'cream cheese', why: 'cup', cups: 2, grams: 454 });
    equal('almond flour as flour', why('125 g', 'almond flour'), 'cup');
    equal('puffed rice as rice', why('185 g', 'puffed rice'), 'cup');
    equal('butternut squash as butter', why('455 g', 'butternut squash'), 'cup');
    equal('half a cup', suspectsIn([row('50 g', 'Frischkäse')], [])[0]?.cups, 0.5);
    equal('in kilos too', why('1 kg', 'cream cheese'), '');
    for (const [raw, name] of [['250 g', 'Mehl'], ['200 g', 'Zucker'], ['227 g', 'Butter'], ['100 g', 'Parmesan, gerieben'], ['180 g', 'Frischkäse'], ['500 g', 'Rinderhack'], ['200 ml', 'Buttermilch']]) {
        equal(`not ${raw} ${name}`, why(raw, name), '');
    }

    suite('amounts to check: what stood there before');
    const before = [[row('2 cups', 'cream cheese'), row('1 tsp', 'coriander')]];
    equal('named with what it comes to', suspectsIn([row('200 g', 'cream cheese')], before)[0], { raw: '200 g', name: 'cream cheese', why: 'earlier', earlier: '2 cups cream cheese', grams: 454 });
    equal('right by today\'s weight', why('455 g', 'cream cheese', before), '');
    equal('the same as before', why('2 cups', 'cream cheese', before), '');
    equal('a spoon that became half a bunch', why('½ Bund', 'coriander', before), 'earlier');
    equal('metric before: somebody\'s own change', why('300 g', 'Mehl', [[row('200 g', 'Mehl')]]), '');
    equal('listed twice before: a guess, left out', why('300 g', 'Mehl', [[row('1 cup', 'Mehl'), row('2 cups', 'Mehl')]]), '');

    suite('amounts to check: bunches and spoons');
    equal('half a bunch of ground coriander', why('½ Bund', 'Koriander, gemahlen'), 'bunch');
    equal('a bunch of fresh coriander', why('1 Bund', 'Koriander'), '');
    equal('the spoon stuck to the name', why('2', 'T soy sauce'), 'spoon');
    equal('a name with a T', why('2', 'Tomaten'), '');

    suite('amounts to check: only a list');
    check('called right once, looked at again when changed', suspectKey(1, row('200 g', 'a')) !== suspectKey(1, row('250 g', 'a')));
    check('nothing there writes a recipe', !/prisma\.(recipe|ingredient)\.(update|create|delete|upsert)/.test(readFileSync('src/lib/suspectAmountsDb.ts', 'utf8')));
}
