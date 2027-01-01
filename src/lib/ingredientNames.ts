import { shoppingKey } from './shopping';

/**
 * The common ingredients by one name in both languages, so the shopping list
 * meets "Frühlingszwiebeln" and "green onions/scallions" as one thing and
 * shows it in the reader's language (the owner's wish: recipes in English and
 * German were listed twice).
 *
 * Deliberately conservative. A name counts as one of these only when all of
 * it is — after what is cut off anyway (a preparation after the comma, words
 * like "fresh" or "fein gehackt") — and when it names two things with "/" or
 * "or", both must be the same one. "chicken breast or firm tofu" is neither:
 * a wrong merge on a shopping list is worse than a missing one.
 *
 * `de` and `en` are [one, many]; `also` are further names in either
 * language, written in the singular — plurals are folded by `shoppingKey`.
 */
export interface Entry {
    id: string;
    de: [string, string];
    en: [string, string];
    also?: string[];
}

export const COMMON_INGREDIENTS: Entry[] = [
    { id: 'spring-onion', de: ['Frühlingszwiebel', 'Frühlingszwiebeln'], en: ['spring onion', 'spring onions'], also: ['green onion', 'scallion', 'Lauchzwiebel', 'salad onion'] },
    { id: 'onion', de: ['Zwiebel', 'Zwiebeln'], en: ['onion', 'onions'], also: ['yellow onion', 'gelbe Zwiebel', 'brown onion'] },
    { id: 'red-onion', de: ['rote Zwiebel', 'rote Zwiebeln'], en: ['red onion', 'red onions'] },
    { id: 'shallot', de: ['Schalotte', 'Schalotten'], en: ['shallot', 'shallots'] },
    { id: 'garlic', de: ['Knoblauch', 'Knoblauch'], en: ['garlic', 'garlic'], also: ['Knoblauchzehe', 'garlic clove', 'clove garlic', 'clove of garlic'] },
    { id: 'ginger', de: ['Ingwer', 'Ingwer'], en: ['ginger', 'ginger'], also: ['fresh ginger', 'ginger root', 'Ingwerwurzel', 'frischer Ingwer'] },
    { id: 'leek', de: ['Lauch', 'Lauch'], en: ['leek', 'leeks'], also: ['Porree'] },
    { id: 'carrot', de: ['Karotte', 'Karotten'], en: ['carrot', 'carrots'], also: ['Möhre', 'Mohrrübe', 'gelbe Rübe'] },
    { id: 'potato', de: ['Kartoffel', 'Kartoffeln'], en: ['potato', 'potatoes'] },
    { id: 'sweet-potato', de: ['Süßkartoffel', 'Süßkartoffeln'], en: ['sweet potato', 'sweet potatoes'] },
    { id: 'tomato', de: ['Tomate', 'Tomaten'], en: ['tomato', 'tomatoes'] },
    { id: 'cherry-tomato', de: ['Kirschtomate', 'Kirschtomaten'], en: ['cherry tomato', 'cherry tomatoes'], also: ['Cocktailtomate'] },
    { id: 'cucumber', de: ['Gurke', 'Gurken'], en: ['cucumber', 'cucumbers'], also: ['Salatgurke'] },
    { id: 'zucchini', de: ['Zucchini', 'Zucchini'], en: ['courgette', 'courgettes'], also: ['zucchini', 'zucchino'] },
    { id: 'aubergine', de: ['Aubergine', 'Auberginen'], en: ['aubergine', 'aubergines'], also: ['eggplant'] },
    { id: 'bell-pepper', de: ['Paprika', 'Paprika'], en: ['bell pepper', 'bell peppers'], also: ['Paprikaschote', 'capsicum', 'sweet pepper'] },
    { id: 'red-bell-pepper', de: ['rote Paprika', 'rote Paprika'], en: ['red bell pepper', 'red bell peppers'], also: ['red pepper', 'rote Paprikaschote'] },
    { id: 'chili', de: ['Chilischote', 'Chilischoten'], en: ['chili', 'chilies'], also: ['chilli', 'chile', 'chili pepper', 'Peperoni', 'chili'] },
    { id: 'mushroom', de: ['Champignon', 'Champignons'], en: ['mushroom', 'mushrooms'], also: ['Pilz', 'button mushroom'] },
    { id: 'spinach', de: ['Spinat', 'Spinat'], en: ['spinach', 'spinach'], also: ['baby spinach', 'Babyspinat', 'Blattspinat'] },
    { id: 'lettuce', de: ['Salat', 'Salat'], en: ['lettuce', 'lettuce'], also: ['Kopfsalat'] },
    { id: 'cabbage', de: ['Kohl', 'Kohl'], en: ['cabbage', 'cabbage'], also: ['Weißkohl', 'white cabbage'] },
    { id: 'napa-cabbage', de: ['Chinakohl', 'Chinakohl'], en: ['napa cabbage', 'napa cabbage'], also: ['chinese cabbage', 'nappa cabbage'] },
    { id: 'broccoli', de: ['Brokkoli', 'Brokkoli'], en: ['broccoli', 'broccoli'] },
    { id: 'cauliflower', de: ['Blumenkohl', 'Blumenkohl'], en: ['cauliflower', 'cauliflower'] },
    { id: 'celery', de: ['Staudensellerie', 'Staudensellerie'], en: ['celery', 'celery'], also: ['Stangensellerie', 'celery stalk'] },
    { id: 'pumpkin', de: ['Kürbis', 'Kürbisse'], en: ['pumpkin', 'pumpkins'], also: ['squash', 'hokkaido'] },
    { id: 'corn', de: ['Mais', 'Mais'], en: ['corn', 'corn'], also: ['sweetcorn', 'Maiskolben'] },
    { id: 'peas', de: ['Erbsen', 'Erbsen'], en: ['peas', 'peas'], also: ['Erbse', 'pea', 'green pea'] },
    { id: 'green-beans', de: ['grüne Bohnen', 'grüne Bohnen'], en: ['green beans', 'green beans'], also: ['green bean', 'grüne Bohne', 'Prinzessbohne', 'string bean'] },
    { id: 'avocado', de: ['Avocado', 'Avocados'], en: ['avocado', 'avocados'] },
    { id: 'lemon', de: ['Zitrone', 'Zitronen'], en: ['lemon', 'lemons'] },
    { id: 'lime', de: ['Limette', 'Limetten'], en: ['lime', 'limes'] },
    { id: 'orange', de: ['Orange', 'Orangen'], en: ['orange', 'oranges'], also: ['Apfelsine'] },
    { id: 'apple', de: ['Apfel', 'Äpfel'], en: ['apple', 'apples'] },
    { id: 'banana', de: ['Banane', 'Bananen'], en: ['banana', 'bananas'] },
    { id: 'parsley', de: ['Petersilie', 'Petersilie'], en: ['parsley', 'parsley'], also: ['glatte Petersilie', 'flat-leaf parsley', 'italian parsley'] },
    { id: 'basil', de: ['Basilikum', 'Basilikum'], en: ['basil', 'basil'] },
    { id: 'thai-basil', de: ['Thai-Basilikum', 'Thai-Basilikum'], en: ['thai basil', 'thai basil'], also: ['Thai Basilikum', 'Thaibasilikum'] },
    { id: 'coriander', de: ['Koriander', 'Koriander'], en: ['coriander', 'coriander'], also: ['cilantro', 'Koriandergrün', 'fresh coriander'] },
    { id: 'mint', de: ['Minze', 'Minze'], en: ['mint', 'mint'] },
    { id: 'dill', de: ['Dill', 'Dill'], en: ['dill', 'dill'] },
    { id: 'chives', de: ['Schnittlauch', 'Schnittlauch'], en: ['chives', 'chives'], also: ['chive'] },
    { id: 'rosemary', de: ['Rosmarin', 'Rosmarin'], en: ['rosemary', 'rosemary'] },
    { id: 'thyme', de: ['Thymian', 'Thymian'], en: ['thyme', 'thyme'] },
    { id: 'egg', de: ['Ei', 'Eier'], en: ['egg', 'eggs'], also: ['large egg'] },
    { id: 'butter', de: ['Butter', 'Butter'], en: ['butter', 'butter'], also: ['unsalted butter', 'ungesalzene Butter'] },
    { id: 'milk', de: ['Milch', 'Milch'], en: ['milk', 'milk'], also: ['Vollmilch', 'whole milk'] },
    { id: 'cream', de: ['Sahne', 'Sahne'], en: ['cream', 'cream'], also: ['Schlagsahne', 'heavy cream', 'double cream', 'whipping cream'] },
    { id: 'sour-cream', de: ['saure Sahne', 'saure Sahne'], en: ['sour cream', 'sour cream'], also: ['Sauerrahm'] },
    { id: 'schmand', de: ['Schmand', 'Schmand'], en: ['schmand', 'schmand'] },
    { id: 'creme-fraiche', de: ['Crème fraîche', 'Crème fraîche'], en: ['crème fraîche', 'crème fraîche'], also: ['creme fraiche'] },
    { id: 'yogurt', de: ['Joghurt', 'Joghurt'], en: ['yogurt', 'yogurt'], also: ['yoghurt', 'Naturjoghurt'] },
    { id: 'greek-yogurt', de: ['griechischer Joghurt', 'griechischer Joghurt'], en: ['greek yogurt', 'greek yogurt'], also: ['greek yoghurt', 'griechischen Joghurt'] },
    { id: 'parmesan', de: ['Parmesan', 'Parmesan'], en: ['parmesan', 'parmesan'], also: ['parmigiano', 'parmigiano reggiano', 'grated parmesan', 'geriebener Parmesan'] },
    { id: 'mozzarella', de: ['Mozzarella', 'Mozzarella'], en: ['mozzarella', 'mozzarella'] },
    { id: 'feta', de: ['Feta', 'Feta'], en: ['feta', 'feta'], also: ['Schafskäse'] },
    { id: 'flour', de: ['Mehl', 'Mehl'], en: ['flour', 'flour'], also: ['all-purpose flour', 'plain flour', 'Weizenmehl', 'Weizenmehl Type 405'] },
    { id: 'sugar', de: ['Zucker', 'Zucker'], en: ['sugar', 'sugar'], also: ['white sugar', 'granulated sugar', 'weißer Zucker'] },
    { id: 'brown-sugar', de: ['brauner Zucker', 'brauner Zucker'], en: ['brown sugar', 'brown sugar'] },
    { id: 'powdered-sugar', de: ['Puderzucker', 'Puderzucker'], en: ['icing sugar', 'icing sugar'], also: ['powdered sugar', "confectioners' sugar"] },
    { id: 'salt', de: ['Salz', 'Salz'], en: ['salt', 'salt'], also: ['sea salt', 'Meersalz', 'kosher salt'] },
    { id: 'black-pepper', de: ['Pfeffer', 'Pfeffer'], en: ['black pepper', 'black pepper'], also: ['pepper', 'schwarzer Pfeffer', 'ground black pepper'] },
    { id: 'olive-oil', de: ['Olivenöl', 'Olivenöl'], en: ['olive oil', 'olive oil'], also: ['extra virgin olive oil', 'natives Olivenöl'] },
    { id: 'neutral-oil', de: ['neutrales Öl', 'neutrales Öl'], en: ['neutral oil', 'neutral oil'], also: ['vegetable oil', 'Pflanzenöl', 'Sonnenblumenöl', 'sunflower oil', 'Rapsöl', 'canola oil', 'rapeseed oil'] },
    { id: 'sesame-oil', de: ['Sesamöl', 'Sesamöl'], en: ['sesame oil', 'sesame oil'], also: ['toasted sesame oil', 'geröstetes Sesamöl'] },
    { id: 'soy-sauce', de: ['Sojasauce', 'Sojasauce'], en: ['soy sauce', 'soy sauce'], also: ['Sojasoße', 'shoyu', 'light soy sauce', 'helle Sojasauce'] },
    { id: 'fish-sauce', de: ['Fischsauce', 'Fischsauce'], en: ['fish sauce', 'fish sauce'], also: ['Fischsoße'] },
    { id: 'rice-vinegar', de: ['Reisessig', 'Reisessig'], en: ['rice vinegar', 'rice vinegar'], also: ['rice wine vinegar'] },
    { id: 'vinegar', de: ['Essig', 'Essig'], en: ['vinegar', 'vinegar'] },
    { id: 'mirin', de: ['Mirin', 'Mirin'], en: ['mirin', 'mirin'] },
    { id: 'honey', de: ['Honig', 'Honig'], en: ['honey', 'honey'] },
    { id: 'mustard', de: ['Senf', 'Senf'], en: ['mustard', 'mustard'] },
    { id: 'tomato-paste', de: ['Tomatenmark', 'Tomatenmark'], en: ['tomato paste', 'tomato paste'], also: ['tomato purée'] },
    { id: 'canned-tomatoes', de: ['Dosentomaten', 'Dosentomaten'], en: ['canned tomatoes', 'canned tomatoes'], also: ['tinned tomatoes', 'stückige Tomaten', 'gehackte Tomaten', 'chopped tomatoes', 'diced tomatoes'] },
    { id: 'coconut-milk', de: ['Kokosmilch', 'Kokosmilch'], en: ['coconut milk', 'coconut milk'] },
    { id: 'stock', de: ['Brühe', 'Brühe'], en: ['stock', 'stock'], also: ['broth'] },
    { id: 'vegetable-stock', de: ['Gemüsebrühe', 'Gemüsebrühe'], en: ['vegetable stock', 'vegetable stock'], also: ['vegetable broth', 'Gemüsefond', 'Gemüsesuppe'] },
    { id: 'chicken-stock', de: ['Hühnerbrühe', 'Hühnerbrühe'], en: ['chicken stock', 'chicken stock'], also: ['chicken broth', 'Geflügelbrühe', 'Hühnerfond', 'Geflügelfond', 'Hühnersuppe'] },
    { id: 'beef-stock', de: ['Rinderbrühe', 'Rinderbrühe'], en: ['beef stock', 'beef stock'], also: ['beef broth', 'Rinderfond', 'Rindsuppe', 'Fleischbrühe'] },
    { id: 'fish-stock', de: ['Fischfond', 'Fischfond'], en: ['fish stock', 'fish stock'], also: ['fish broth', 'Fischbrühe'] },
    { id: 'rice', de: ['Reis', 'Reis'], en: ['rice', 'rice'] },
    { id: 'jasmine-rice', de: ['Jasminreis', 'Jasminreis'], en: ['jasmine rice', 'jasmine rice'] },
    { id: 'pasta', de: ['Nudeln', 'Nudeln'], en: ['pasta', 'pasta'] },
    { id: 'spaghetti', de: ['Spaghetti', 'Spaghetti'], en: ['spaghetti', 'spaghetti'] },
    { id: 'breadcrumbs', de: ['Semmelbrösel', 'Semmelbrösel'], en: ['breadcrumbs', 'breadcrumbs'], also: ['Paniermehl', 'bread crumbs'] },
    { id: 'panko', de: ['Panko', 'Panko'], en: ['panko', 'panko'], also: ['panko breadcrumbs', 'Pankomehl'] },
    { id: 'cornstarch', de: ['Speisestärke', 'Speisestärke'], en: ['cornstarch', 'cornstarch'], also: ['cornflour', 'Maisstärke', 'Stärke'] },
    { id: 'potato-starch', de: ['Kartoffelstärke', 'Kartoffelstärke'], en: ['potato starch', 'potato starch'], also: ['Kartoffelmehl'] },
    { id: 'baking-powder', de: ['Backpulver', 'Backpulver'], en: ['baking powder', 'baking powder'] },
    { id: 'yeast', de: ['Hefe', 'Hefe'], en: ['yeast', 'yeast'], also: ['Germ'] },
    { id: 'dry-yeast', de: ['Trockenhefe', 'Trockenhefe'], en: ['dry yeast', 'dry yeast'], also: ['instant yeast', 'active dry yeast', 'dried yeast', 'Trockengerm'] },
    { id: 'fresh-yeast', de: ['Frischhefe', 'Frischhefe'], en: ['fresh yeast', 'fresh yeast'], also: ['frische Hefe', 'Frischgerm'] },
    { id: 'chicken-breast', de: ['Hähnchenbrust', 'Hähnchenbrust'], en: ['chicken breast', 'chicken breasts'], also: ['Hühnerbrust', 'Hähnchenbrustfilet'] },
    { id: 'ground-beef', de: ['Rinderhackfleisch', 'Rinderhackfleisch'], en: ['ground beef', 'ground beef'], also: ['minced beef', 'beef mince', 'Rinderhack'] },
    { id: 'tofu', de: ['Tofu', 'Tofu'], en: ['tofu', 'tofu'], also: ['firm tofu', 'fester Tofu'] },
    { id: 'silken-tofu', de: ['Seidentofu', 'Seidentofu'], en: ['silken tofu', 'silken tofu'] },
    { id: 'chickpeas', de: ['Kichererbsen', 'Kichererbsen'], en: ['chickpeas', 'chickpeas'], also: ['chickpea', 'Kichererbse', 'garbanzo bean'] },
    { id: 'lentils', de: ['Linsen', 'Linsen'], en: ['lentils', 'lentils'], also: ['lentil', 'Linse'] },
    { id: 'cinnamon', de: ['Zimt', 'Zimt'], en: ['cinnamon', 'cinnamon'], also: ['ground cinnamon', 'Zimtpulver'] },
    { id: 'cumin', de: ['Kreuzkümmel', 'Kreuzkümmel'], en: ['cumin', 'cumin'], also: ['ground cumin', 'cumin seed'] },
    { id: 'paprika', de: ['Paprikapulver', 'Paprikapulver'], en: ['paprika', 'paprika'], also: ['sweet paprika', 'Paprika edelsüß'] },
    { id: 'smoked-paprika', de: ['geräuchertes Paprikapulver', 'geräuchertes Paprikapulver'], en: ['smoked paprika', 'smoked paprika'], also: ['Pimentón', 'Räucherpaprika'] },
    { id: 'chili-flakes', de: ['Chiliflocken', 'Chiliflocken'], en: ['chili flakes', 'chili flakes'], also: ['red pepper flakes', 'chilli flakes'] },
    { id: 'gochugaru', de: ['Gochugaru', 'Gochugaru'], en: ['gochugaru', 'gochugaru'], also: ['korean chili flakes', 'koreanische Chiliflocken'] },
    { id: 'sesame', de: ['Sesam', 'Sesam'], en: ['sesame seeds', 'sesame seeds'], also: ['sesame seed', 'Sesamsamen', 'sesame'] },
    { id: 'water', de: ['Wasser', 'Wasser'], en: ['water', 'water'] },
];

/** A preparation or a size, not the thing: dropped before the name is looked up. */
export const NOISE = /\b(fresh|frisch(e|er|es|en)?|chopped|gehackt(e|er|es)?|fein|finely|grated|gerieben(e|er|es)?|minced|sliced|diced|gewürfelt(e|er|es)?|small|large|medium|klein(e|er|es)?|groß(e|er|es)?|mittelgroß(e|er|es)?|ripe|reif(e|er|es)?|bio|organic|cooked|gekocht(e|er|es)?|melted|geschmolzen(e|er|es)?|softened|weich(e|er|es)?|zerlassen(e|er|es)?|peeled|geschält(e|er|es)?)\b/gi;

// Built on first use: lib/shopping imports this file and this file uses its
// `shoppingKey`, so nothing may run at load time.
let byKey: Map<string, Entry> | null = null;
function keys(): Map<string, Entry> {
    if (byKey) return byKey;
    byKey = new Map();
    for (const entry of COMMON_INGREDIENTS) {
        for (const name of [entry.de[0], entry.de[1], entry.en[0], entry.en[1], ...(entry.also ?? [])]) {
            const key = shoppingKey(name);
            if (key && !byKey.has(key)) byKey.set(key, entry);
        }
    }
    return byKey;
}
const BY_ID = new Map(COMMON_INGREDIENTS.map((entry) => [entry.id, entry]));

/**
 * How something is kept that makes it another thing to buy: "Koriander,
 * gemahlen" is not in the vegetable aisle, dried tomatoes are not tomatoes.
 * Written after the comma, where a preparation ("gehackt") would stand.
 */
const KEPT_AS = /(?<!\p{L})(gemahlen|getrocknet|gerebelt|tiefgekühlt|geräuchert|eingelegt|ground|dried|powdered|frozen|smoked|pickled)(e|er|es|en)?(?!\p{L})/iu;
/** Always bought like that, so saying it changes nothing: "Zimt, gemahlen" is Zimt. */
const ALWAYS_DRY = new Set(['cinnamon', 'cumin', 'black-pepper', 'paprika', 'smoked-paprika', 'chili-flakes', 'gochugaru', 'dry-yeast', 'lentils', 'pasta', 'spaghetti']);

/** "gemahlen" for "Koriander, gemahlen"; null for "Koriander, gehackt", "Zimt, gemahlen" and a name with no comma. */
export function keptAs(name: string): string | null {
    const plain = name.replace(/\([^)]*\)/g, ' ');
    const comma = plain.search(/[,;]/);
    if (comma === -1) return null;
    const word = KEPT_AS.exec(plain.slice(comma))?.[0].toLowerCase() ?? null;
    if (word === null) return null;
    const entry = commonIngredient(plain.slice(0, comma));
    // Ground or dried says nothing new about these; smoked does ("Paprikapulver, geräuchert").
    const usual = entry && ALWAYS_DRY.has(entry.id) && (/^(gemahlen|getrocknet|gerebelt|ground|dried|powdered)/.test(word) || entry.id === 'smoked-paprika');
    return usual ? null : word;
}

function lookUp(part: string): Entry | null {
    // "frische Hefe" is a thing of its own, not Hefe that is fresh: whole names first.
    const BY_KEY = keys();
    const exact = BY_KEY.get(shoppingKey(part));
    if (exact) return exact;
    const plain = part.replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
    return plain ? (BY_KEY.get(shoppingKey(plain)) ?? null) : null;
}

/** The ingredient a name is, when all of it is one of the common ones; null otherwise. */
export function commonIngredient(name: string): Entry | null {
    if (keptAs(name) !== null) return null;
    // "frische Hefe" as an import writes it: what comes after the comma is which one it is, not how it is cut.
    if (/^\s*(hefe|germ|yeast)\s*,\s*(frisch|fresh)/i.test(name)) return BY_ID.get('fresh-yeast') ?? null;
    const core = name
        .replace(/\([^)]*\)/g, ' ')
        .split(/[,;]/)[0]
        .trim();
    if (!core) return null;
    const parts = core.split(/\s*\/\s*|\s+(?:or|oder)\s+/i).filter(Boolean);
    const found = parts.map(lookUp);
    if (found.some((entry) => entry === null)) return null;
    const first = found[0]!;
    return found.every((entry) => entry!.id === first.id) ? first : null;
}

/** What a shopping line is merged on: the common ingredient when it is one, else its folded name. */
export function ingredientKey(name: string): string {
    const kept = keptAs(name);
    if (kept) return `${shoppingKey(name)}, ${kept}`;
    const entry = commonIngredient(name);
    return entry ? `ing:${entry.id}` : shoppingKey(name);
}

/**
 * Whether a line named `name` may be shown and added up as this card of the
 * catalogue. Not when the two are different common ingredients — a card
 * "Brühe" from before knows "Hühnerbrühe" as one of its names — nor when the
 * name says it is dried or ground and the card does not.
 */
export function sameThing(name: string, item: { de: string; en: string }): boolean {
    if (keptAs(name) !== null) return false;
    const own = commonIngredient(name);
    const card = commonIngredient(item.de) ?? commonIngredient(item.en);
    return !own || !card || own.id === card.id;
}

/** A common ingredient's name in a language, agreeing with its number; null for any other key. */
export function ingredientLabel(key: string, locale: 'de' | 'en', amount: number | null): string | null {
    if (!key.startsWith('ing:')) return null;
    const entry = BY_ID.get(key.slice(4));
    if (!entry) return null;
    return entry[locale][amount !== null && amount > 1 ? 1 : 0];
}

/**
 * A line's name as the reader reads it: the common ingredient in their
 * language, anything else as written. Singular only for one piece ("1
 * Zwiebel"); "1 Bund Frühlingszwiebeln" and "200 g Zwiebeln" are plural.
 */
export function displayName(name: string, locale: 'de' | 'en', amount: number | null, measure: string | null = null): string {
    const one = measure === 'count:' && amount !== null && amount <= 1;
    return ingredientLabel(ingredientKey(name), locale, one ? 1 : 2) ?? name;
}

/**
 * A catalogue item's name for a reader: their language, else the other one
 * (lib/ingredientCatalog). One piece in the singular, where the common list
 * knows it: "1 Zitrone", not "1 Zitronen".
 */
export function itemName(item: { de: string; en: string }, locale: 'de' | 'en', amount: number | null = null, measure: string | null = null): string {
    const name = (locale === 'de' ? item.de || item.en : item.en || item.de).trim();
    return measure === 'count:' && amount !== null && amount <= 1 ? displayName(name, locale, amount, measure) : name;
}
