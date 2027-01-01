import { buildTsQuery, hasWord, searchForms } from '../src/lib/searchText';
import { askedWords, searchReason, type Searched } from '../src/lib/searchReason';
import { check, equal, suite } from './harness';

const finds = (typed: string, text: string) => hasWord(text, searchForms(typed.toLowerCase()));

export default function searchReasonTests() {
    suite('search: one food, several names');
    for (const [typed, text] of [
        ['Aprikose', 'Marillenknödel'], ['Aprikosen', 'Marillen'], ['Marille', '300 g Aprikosen'], ['Quark', 'Topfenknödel'],
        ['Topfen', 'Magerquark oder Quark'], ['Huhn', 'Hähnchenkeulen'], ['Huhn', 'Hühnerbrühe'], ['Hendl', 'Chicken Wings'],
        ['Erdäpfel', 'Kartoffeln'], ['Kartoffel', 'Erdaepfelsalat'], ['Sahne', 'Obers'], ['Karfiol', 'Blumenkohl'], ['Ei', '2 Eier'], ['Eier', '1 Ei'],
        ['Hefe', 'Germ'], ['Semmel', 'Brötchen'],
        ['Knödel', 'Topfenknödel'], ['Nudeln', 'Bandnudeln'], ['Curry', 'Hähnchencurry'], ['Tomaten', 'Kirschtomaten'], ['Topfen', 'Magertopfen'],
        ['Fisolen', 'grüne Bohnen'], ['Sauerrahm', 'saure Sahne'], ['Karotten', 'Möhren'], ['Lauch', 'Porree'], ['Palatschinken', 'Pfannkuchen'],
        ['Pilze', 'Champignons'], ['Hack', 'Faschiertes'], ['Erdaepfel', 'Kartoffeln'], ['Haehnchen', 'Huhn'], ['Weisskohl', 'Weißkraut'],
        ['Pilze', 'Steinpilze'], ['Hackfleisch', 'Rinderhack'], ['Hefe', 'Frischhefe'], ['Huhn', 'Suppenhuhn'], ['Wein', 'Reiswein'], ['Apfel', '2 Äpfel'],
        ['Rind', 'Rinderbrust'], ['Beeren', 'Himbeeren'],
        ['Kase', 'Käsespätzle'], ['Mais', 'Maiskolben'], ['Obers', 'Schlagobers'],
    ]) check(`"${typed}" finds "${text}"`, finds(typed, text));
    for (const [typed, text] of [
        ['Ei', 'Eiernudeln'], ['Ei', 'einlegen'], ['Ei', 'Eis'], ['Eis', '2 Eier'], ['Sahne', 'Hähnchenoberschenkel, Oberschenkel'],
        ['Hefe', 'German potato salad'], ['Brötchen', 'Semmelbrösel'], ['Mais', 'Cornflakes'],
        ['Topfen', 'in einem großen Topf'], ['Topf', '250 g Topfen'], ['Eier', 'Eiernudeln'], ['Eier', 'Eierschwammerl'], ['egg', 'eggplant'],
        ['Obers', 'Oberschenkel'], ['Germ', 'German'], ['Semmel', 'Semmelbrösel'], ['corn', 'cornstarch'], ['Mais', 'Maisstärke'],
        ['Äpfel', 'Erdäpfelsalat'], ['Apfel', 'Erdapfel'], ['Rind', 'Tamarinde'], ['Rind', 'Zitronenrinde'], ['Beeren', 'Lorbeer'],
        ['Lauch', 'Knoblauch'], ['Champignons', 'Steinpilze'],
    ]) check(`"${typed}" does not find "${text}"`, !finds(typed, text));
    check('nothing carries the syntax of the query', /^[\p{L}\p{N}:*|&() ]+$/u.test(buildTsQuery('Aprikose Ei Huhn Öl')!));


    equal('words that say nothing are not asked for', askedWords('Huhn mit Reis und ohne Salz').map(({ word }) => word), ['huhn', 'reis', 'salz']);
    equal('nor do they make a search', buildTsQuery('mit und'), null);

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
