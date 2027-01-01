import { buildTsQuery, hasWord, searchForms } from '../src/lib/searchText';
import { askedWords, searchReason, type Searched } from '../src/lib/searchReason';
import { variantsOf } from '../src/lib/ingredientSearch';
import { check, equal, suite } from './harness';

const finds = (typed: string, text: string) => hasWord(text, searchForms(typed.toLowerCase()));

export default function searchReasonTests() {
    suite('search: one food, several names');
    for (const [typed, text] of [
        ['Aprikose', 'Marillenknödel'], ['Aprikosen', 'Marillen'], ['Marille', '300 g Aprikosen'], ['Quark', 'Topfenknödel'],
        ['Topfen', 'Magerquark oder Quark'], ['Huhn', 'Hähnchenkeulen'], ['Huhn', 'Hühnerbrühe'], ['Hendl', 'Chicken Wings'],
        ['Erdäpfel', 'Kartoffeln'], ['Kartoffel', 'Erdaepfelsalat'], ['Sahne', 'Obers'], ['Karfiol', 'Blumenkohl'], ['Ei', '2 Eier'], ['Eier', '1 Ei'],
        ['Hefe', 'Germ'], ['Semmel', 'Brötchen'],
    ]) check(`"${typed}" finds "${text}"`, finds(typed, text));
    for (const [typed, text] of [
        ['Ei', 'Eiernudeln'], ['Ei', 'einlegen'], ['Ei', 'Eis'], ['Eis', '2 Eier'], ['Sahne', 'Hähnchenoberschenkel, Oberschenkel'],
        ['Hefe', 'German potato salad'], ['Brötchen', 'Semmelbrösel'], ['Mais', 'Cornflakes'],
    ]) check(`"${typed}" does not find "${text}"`, !finds(typed, text));
    check('nothing carries the syntax of the query', /^[\p{L}\p{N}:*|&() ]+$/u.test(buildTsQuery('Aprikose Ei Huhn Öl')!));

    check('what is in the house, by its other name too', variantsOf('quark').includes('topfen'));
    check('but never a part that means something else', !variantsOf('sahne').includes('obers'));

    suite('search: why it is a result');
    const laksa: Searched = {
        title: 'Laksa mit Garnelen', ingredients: ['Kokosmilch', 'Garnelen', 'Reisnudeln', 'Hühnerbrühe'],
        cuisines: ['Thai'], categories: ['Main', 'Soup'], tags: ['seafood', 'grillen'],
    };
    const why = (search: string, recipe = laksa) => searchReason(askedWords(search), recipe);
    equal('the title says it: no reason', why('laksa'), null);
    equal('an ingredient, as the recipe writes it', why('kokos'), { kind: 'ingredient', names: ['Kokosmilch'] });
    equal('without how it is cut', why('quark', { ...laksa, ingredients: ['Topfen, gut abgetropft'] }), { kind: 'ingredient', names: ['Topfen'] });
    equal('by its other name', why('huhn'), { kind: 'ingredient', names: ['Hühnerbrühe'] });
    equal('only what the title leaves open', why('laksa kokosmilch'), { kind: 'ingredient', names: ['Kokosmilch'] });
    equal('a cuisine', why('thailändische'), { kind: 'cuisine', value: 'Thai' });
    equal('a kind of dish', why('suppe'), { kind: 'category', value: 'Soup' });
    equal('a tag of one\'s own', why('grillen'), { kind: 'tag', value: '#grillen' });
    equal('a diet, only where somebody set it', why('vegetarisch', { ...laksa, tags: ['vegetarian'] }), { kind: 'tag', value: 'vegetarian' });
    equal('and never guessed', why('vegetarisch'), { kind: 'text' });
    equal('somewhere in the method', why('rühren'), { kind: 'text' });
}
