import { suite, equal, check } from './harness';
import { parseIngredientQuery } from '../src/lib/ingredientSearch';
import { hasWord, searchForms } from '../src/lib/searchText';

export default function ingredientSearchTests() {
    suite('parseIngredientQuery');

    equal('splits on commas', parseIngredientQuery('Zucchini, Feta'), ['zucchini', 'feta']);
    equal('splits on spaces', parseIngredientQuery('Zucchini Feta'), ['zucchini', 'feta']);
    equal('splits on "und"', parseIngredientQuery('Zucchini und Feta'), ['zucchini', 'feta']);
    equal('splits on "and"', parseIngredientQuery('zucchini and feta'), ['zucchini', 'feta']);
    equal('handles a mixture', parseIngredientQuery('Zucchini, Feta und Olivenöl'), [
        'zucchini',
        'feta',
        'olivenöl',
    ]);

    equal('strips punctuation around a word', parseIngredientQuery('"Feta".'), ['feta']);
    equal('keeps a hyphenated word whole enough to match', parseIngredientQuery('Crème-fraîche').length, 2);

    // Words that would match every recipe in the book.
    equal('drops filler', parseIngredientQuery('etwas frische Petersilie'), ['petersilie']);
    // Both are ingredients, and as whole words they no longer match everything.
    equal('keeps the two-letter foods', parseIngredientQuery('Ei und Öl'), ['ei', 'öl']);
    equal('drops a single letter', parseIngredientQuery('a, b'), []);
    equal('returns nothing for an empty query', parseIngredientQuery('   '), []);
    equal('returns nothing for punctuation', parseIngredientQuery('!!! ,,,'), []);

    // Asking for the same thing twice must not be harder to satisfy than
    // asking once.
    equal('deduplicates', parseIngredientQuery('Feta, feta, FETA'), ['feta']);

    // One paste must not turn into forty joins.
    const many = parseIngredientQuery(
        'eins zwei drei vier fuenf sechs sieben acht neun zehn elf zwoelf'
    );
    check('caps how many words it will ask about', many.length <= 6, many.length);

    suite('which ingredient a word means');
    const has = (typed: string, name: string) => hasWord(name, searchForms(typed.toLowerCase()));
    for (const [typed, name] of [
        ['FETA', 'Feta'], ['Zwiebeln', 'rote Zwiebel'], ['Zwiebel', 'Frühlingszwiebeln'], ['Kräuter', 'Wildkraeuter'], ['Kaese', 'Bergkäse'],
        ['Mehl', 'Weizenmehl'], ['Reis', 'Milchreis'], ['Öl', 'Olivenöl'], ['Ei', 'Eier'],
    ]) check(`"${typed}" is "${name}"`, has(typed, name));
    for (const [typed, name] of [['Eis', 'Eier'], ['Ei', 'Reis'], ['Reis', 'Preiselbeeren'], ['Öl', 'Ölsardinen'], ['Wein', 'Schweinefilet']])
        check(`"${typed}" is not "${name}"`, !has(typed, name));
}
