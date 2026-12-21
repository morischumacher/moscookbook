/** The package format (LOOP-3 G7/G8): what is read, what is refused. */
import { readFileSync } from 'node:fs';
import { suite, check, equal } from './harness';
import { readPackage, amountReadable, pickKey } from '../src/lib/giftPackage';

const fake = readFileSync('tests/fixtures/paket-fake.json', 'utf8');
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tests break the file on purpose, field by field
type Loose = any;
const changed = (change: (json: Loose) => void) => {
    const json = JSON.parse(fake);
    change(json);
    return readPackage(JSON.stringify(json));
};

export default function giftPackageTests() {
    suite('package: reading');
    const read = readPackage(fake);
    check('the fake package reads', read.ok, read.ok ? '' : read.problem);
    if (read.ok) {
        equal('two collections', read.value.collections.length, 2);
        equal('one recipe, with its translation', read.value.recipes[0].translation?.locale, 'en');
    }
    check('not JSON', !readPackage('{').ok);
    check('another version', !changed((json) => (json.version = 2)).ok);
    check('a collection without entries', !changed((json) => (json.collections[0].entries = [])).ok);
    check(
        'an entry naming a recipe the file does not have',
        !changed((json) => (json.collections[0].entries[0] = { recipe: 'gibt-es-nicht' })).ok
    );
    check('an entry that is neither', !changed((json) => (json.collections[0].entries[0] = { title: 'x' })).ok);
    check('two recipes with one key', !changed((json) => json.recipes.push(json.recipes[0])).ok);
    check('two collections with one key', !changed((json) => (json.collections[1].key = json.collections[0].key)).ok);
    check('a translation into the same language', !changed((json) => (json.recipes[0].translation.locale = 'de')).ok);
    check('a recipe without steps', !changed((json) => (json.recipes[0].instructions = '')).ok);
    check('an amount in words only', !changed((json) => (json.recipes[0].ingredients[0].amount = 'etwas')).ok);
    check(
        'nor in the translation',
        !changed((json) => (json.recipes[0].translation.ingredients[0].amount = 'a dash')).ok
    );
    check('a key with capitals', !changed((json) => (json.collections[0].key = 'Isaan')).ok);

    suite('package: amounts');
    for (const amount of ['200 g', '1 EL', '2', '1 ½ EL', '2–3', '1/2 TL', '0,5 l', '1 Prise', ''])
        check(`readable: "${amount}"`, amountReadable(amount));
    for (const amount of ['etwas', 'nach Geschmack']) check(`not readable: "${amount}"`, !amountReadable(amount));

    suite('package: the gifts');
    const gifts = readPackage(readFileSync('content/geschenke-2026.json', 'utf8'));
    check('content/geschenke-2026.json is a package', gifts.ok, gifts.ok ? '' : gifts.problem);
    if (gifts.ok) {
        equal(
            'three jars',
            gifts.value.collections.map((collection) => collection.key),
            ['salzzitronen', 'chilioel', 'furikake']
        );
        equal('furikake: the recipe and onigiri', gifts.value.collections[2].entries, [
            { recipe: 'furikake' },
            { recipe: 'onigiri-furikake' },
        ]);
        for (const recipe of gifts.value.recipes)
            check(`${recipe.key} also in English`, recipe.translation?.locale === 'en');
    }
    equal('the key of a pick', pickKey('chilioel', 1), 'chilioel.1');
}
