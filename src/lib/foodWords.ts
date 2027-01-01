/**
 * One food, several names: what is written "Topfen" here is "Quark" there and "curd" in an English recipe.
 *
 * Each entry is the stem a search looks for, and says where in a word it may stand:
 *
 *   "marille"   anywhere: "Marillenknödel", "Dosenmarillen"
 *   "obers."    only the word itself, because as a beginning it would find "Oberschenkel"
 *   "^apfel"    only at the beginning of a word: "Erdäpfel" are no apples
 *   "*öl."      only at the end of a word: "Olivenöl", not "Ölsardinen"
 *   "+champignon"  found by the others of its group, but asking for it does not ask for them: mushrooms are
 *                  champignons too, champignons are not every mushroom
 */
const GROUPS: readonly (readonly string[])[] = [
    ['ei.', 'eier.', 'egg.', 'eggs.'],
    ['*öl.', 'oil.'],
    ['^apfel', '^äpfel', 'bratapfel', 'bratäpfel', 'apple.', 'apples.'],
    // Not the rind of a lemon, nor tamarind.
    ['^rind', 'beef.'],
    ['aprikose', 'marille', 'apricot'],
    ['quark', 'topfen'],
    // Its own word, so that the pot finds no Topfen.
    ['topf.', 'töpfe.', 'eintopf', 'eintöpfe'],
    ['kartoffel', 'erdapfel', 'erdäpfel', 'potato'],
    ['tomate', 'paradeiser', 'tomato'],
    ['karotte', 'möhre', 'mohrrübe', 'carrot'],
    ['fisole', 'buschbohne', 'grüne bohne', 'green bean'],
    ['blumenkohl', 'karfiol', 'cauliflower'],
    ['pfifferling', 'eierschwammerl', 'chanterelle'],
    ['sahne', 'obers.', 'schlagobers', 'süßobers', 'rahm.', 'schlagrahm', 'süßrahm', 'cream.'],
    ['sauerrahm', 'saure sahne', 'sour cream'],
    ['hackfleisch', 'faschierte', '*hack.', 'ground beef', 'ground pork'],
    ['meerrettich', 'kren.', 'horseradish'],
    ['aubergine', 'melanzani', 'eggplant'],
    ['johannisbeere', 'ribisel', 'currant'],
    ['pflaume', 'zwetschke', 'zwetschge', 'plum.', 'plums.'],
    ['rosenkohl', 'kohlsprosse', 'sprossenkohl'],
    ['hefe', 'trockenhefe', 'germ.', 'trockengerm', 'germteig', 'yeast'],
    ['brötchen', 'semmel.', 'semmeln.'],
    // Not the starch, which is in every sauce.
    ['mais.', 'babymais', 'maiskolben', 'maiskörner', 'dosenmais', 'zuckermais', 'kukuruz', 'corn.', 'sweetcorn'],
    ['feldsalat', 'vogerlsalat'],
    ['huhn', 'hühner', 'hühnchen', 'hähnchen', 'hendl', 'chicken', 'poulet'],
    ['frühlingszwiebel', 'jungzwiebel', 'lauchzwiebel', 'scallion'],
    // Whole: "Knoblauch" ends in it and "Lauchzwiebel" begins with it.
    ['lauch.', 'lauchstange', 'porree', 'leek.', 'leeks.'],
    ['puderzucker', 'staubzucker'],
    ['zucchini', 'courgette'],
    ['garnele', 'shrimp', 'prawn'],
    ['koriander', 'coriander', 'cilantro'],
    ['rotkohl', 'blaukraut', 'rotkraut'],
    ['weißkohl', 'weißkraut'],
    ['palatschinke', 'pfannkuchen', 'pancake'],
    // "Schwein" ends in it.
    ['wein.', 'weißwein', 'rotwein', 'reiswein', 'portwein', 'kochwein', 'wine.'],
    ['pilz', 'schwammerl', 'mushroom', '+champignon', '+pfifferling', '+chanterelle', '+shiitake', '+shitake'],
];

/** Where in a word a spelling may stand. `edge`: at its beginning or its end. */
export type Place = 'whole' | 'end' | 'edge' | 'start' | 'inside';
export interface Name {
    form: string;
    place: Place;
}

/** "ä" as it is typed without one. Lower case. */
const plainUmlauts = (word: string) => word.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

/** "erdäpfeln" → "erdäpfel": endings off, so that a plural finds its group. */
const bare = (word: string) => word.replace(/(nen|en|n|s|e)$/, '');

function read(entry: string): Name {
    const form = entry.replace(/^[+*^]/, '').replace(/\.$/, '');
    if (entry.startsWith('*')) return { form, place: 'end' };
    if (entry.endsWith('.')) return { form, place: 'whole' };
    if (entry.startsWith('^')) return { form, place: 'start' };
    // Four letters turn up inside words that have nothing to do with them; at the end they are "Suppenhuhn".
    return { form, place: form.length < 5 ? 'edge' : 'inside' };
}

const INDEX = new Map<string, readonly Name[]>();
for (const group of GROUPS) {
    const names = group.map(read);
    for (const entry of group) {
        if (entry.startsWith('+')) continue;
        const { form } = read(entry);
        // A whole-word name only as it is, and never "Topf" for "Topfen".
        const keys = form.length > 4 && !entry.endsWith('.') && form !== 'topfen' ? [form, bare(form)] : [form];
        for (const key of keys) for (const one of [key, plainUmlauts(key)]) if (!INDEX.has(one)) INDEX.set(one, names);
    }
}

/** Every name of the food somebody typed, its own included, or null when it is not one with several. Lower case. */
export function foodNames(word: string): readonly Name[] | null {
    return INDEX.get(word) ?? (word.length > 4 && word !== 'topfe' ? INDEX.get(bare(word)) : undefined) ?? null;
}
