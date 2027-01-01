/**
 * One food, several names: what is written "Topfen" here is "Quark" there and "curd" in an English recipe.
 *
 * Written as the stem a search looks for. A stem finds every word that begins with it ("marille" finds
 * "Marillenknödel"); one ending in "." only the word itself, because as a beginning it would find something else –
 * "obers" begins "Oberschenkel", "ei" begins "einlegen" and "Eiernudeln".
 */
const GROUPS: readonly (readonly string[])[] = [
    ['ei.', 'eier.', 'egg.', 'eggs.'],
    ['aprikose', 'marille', 'apricot'],
    ['quark', 'topfen'],
    ['kartoffel', 'erdapfel', 'erdäpfel', 'potato'],
    ['tomate', 'paradeiser', 'tomato'],
    ['fisole', 'buschbohne'],
    ['blumenkohl', 'karfiol', 'cauliflower'],
    ['pfifferling', 'eierschwammerl', 'chanterelle'],
    ['sahne', 'schlagsahne', 'obers.', 'schlagobers', 'rahm.', 'schlagrahm'],
    ['hackfleisch', 'faschierte'],
    ['meerrettich', 'kren.', 'horseradish'],
    ['aubergine', 'melanzani', 'eggplant'],
    ['johannisbeere', 'ribisel', 'currant'],
    ['pflaume', 'zwetschke', 'zwetschge', 'plum.', 'plums.'],
    ['rosenkohl', 'kohlsprosse', 'sprossenkohl'],
    ['hefe', 'germ.', 'germteig', 'yeast'],
    ['brötchen', 'semmel.', 'semmeln.'],
    ['mais', 'kukuruz', 'corn.', 'sweetcorn'],
    ['feldsalat', 'vogerlsalat'],
    ['huhn', 'hühner', 'hühnchen', 'hähnchen', 'hendl', 'chicken', 'poulet'],
    ['frühlingszwiebel', 'jungzwiebel', 'lauchzwiebel', 'scallion'],
    ['puderzucker', 'staubzucker'],
    ['zucchini', 'courgette'],
    ['garnele', 'shrimp', 'prawn'],
    ['koriander', 'coriander', 'cilantro'],
    ['rotkohl', 'blaukraut', 'rotkraut'],
    ['weißkohl', 'weißkraut'],
    ['pilz', 'schwammerl', 'mushroom'],
];

/** "erdäpfeln" → "erdäpfel": endings off, so that a plural finds its group. */
const bare = (word: string) => word.replace(/(nen|en|n|s|e)$/, '');

const stemOf = (entry: string) => entry.replace(/\.$/, '');

const INDEX = new Map<string, readonly string[]>();
for (const group of GROUPS) {
    for (const entry of group) {
        const name = stemOf(entry);
        // Very short names only as they are: "ei" must not be reached from "eine" or "eis".
        for (const key of name.length > 4 ? [name, bare(name)] : [name]) INDEX.set(key, group);
    }
}

/** The other names of what somebody typed, or none. `word` is in lower case. */
export function otherNames(word: string): readonly string[] {
    return INDEX.get(word) ?? (word.length > 4 ? INDEX.get(bare(word)) : undefined) ?? [];
}
