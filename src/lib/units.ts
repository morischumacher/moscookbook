import type { AmountParts } from './ingredientParts';

/**
 * Units: what they are, what they are in grams or millilitres, and how they
 * are written.
 *
 * Recipes arrive from everywhere — German blogs in EL and TL, American ones in
 * cups and ounces, British ones in grams and pints — and the ingredient rows
 * keep the unit exactly as it was written, which is right for storage and
 * wrong for cooking in a European kitchen with a scale and a measuring jug.
 * This module knows the units well enough to:
 *
 * - show an American recipe in grams and millilitres (`toMetric`), a cup of
 *   flour as its weight rather than its volume where the ingredient is known;
 * - tidy an amount after scaling (1000 g → 1 kg, 0.25 l → 250 ml);
 * - say which amounts can be added up, so the shopping list can turn "200 g
 *   Mehl" and "0.5 kg Mehl" into "700 g Mehl" (`toBase`, `fromBase`).
 *
 * EL, TL and a pinch are left alone. They are European units, every kitchen
 * has the spoons, and "15 ml Olivenöl" is a worse instruction than "1 EL".
 */

export type Dimension = 'mass' | 'volume' | 'spoon' | 'count';

interface UnitDef {
    id: string;
    dimension: Dimension;
    /** In grams for mass, millilitres for volume and spoons, 1 for a count. */
    base: number;
    metric: boolean;
    aliases: string[];
    label: { en: string; de: string };
}

const UNITS: UnitDef[] = [
    { id: 'mg', dimension: 'mass', base: 0.001, metric: true, aliases: ['mg', 'milligramm', 'milligram', 'milligrams'], label: { en: 'mg', de: 'mg' } },
    { id: 'g', dimension: 'mass', base: 1, metric: true, aliases: ['g', 'gr', 'gramm', 'gram', 'grams', 'gramme', 'grammes'], label: { en: 'g', de: 'g' } },
    { id: 'kg', dimension: 'mass', base: 1000, metric: true, aliases: ['kg', 'kilo', 'kilogramm', 'kilogram', 'kilograms', 'kilos'], label: { en: 'kg', de: 'kg' } },
    { id: 'oz', dimension: 'mass', base: 28.35, metric: false, aliases: ['oz', 'ounce', 'ounces', 'unze', 'unzen'], label: { en: 'oz', de: 'oz' } },
    { id: 'lb', dimension: 'mass', base: 453.6, metric: false, aliases: ['lb', 'lbs', 'pound', 'pounds'], label: { en: 'lb', de: 'lb' } },
    // A German pound is half a kilo, and a German recipe that says Pfund means that.
    { id: 'pfund', dimension: 'mass', base: 500, metric: true, aliases: ['pfund', 'pfd'], label: { en: 'Pfund', de: 'Pfund' } },

    { id: 'ml', dimension: 'volume', base: 1, metric: true, aliases: ['ml', 'milliliter', 'millilitre', 'milliliters', 'millilitres'], label: { en: 'ml', de: 'ml' } },
    { id: 'cl', dimension: 'volume', base: 10, metric: true, aliases: ['cl', 'zentiliter', 'centiliter', 'centilitre'], label: { en: 'cl', de: 'cl' } },
    { id: 'dl', dimension: 'volume', base: 100, metric: true, aliases: ['dl', 'deziliter', 'deciliter', 'decilitre'], label: { en: 'dl', de: 'dl' } },
    { id: 'l', dimension: 'volume', base: 1000, metric: true, aliases: ['l', 'ltr', 'liter', 'litre', 'liters', 'litres'], label: { en: 'l', de: 'l' } },
    { id: 'cup', dimension: 'volume', base: 240, metric: false, aliases: ['cup', 'cups', 'c', 'tasse', 'tassen', 'cup(s)'], label: { en: 'cup', de: 'Tasse' } },
    { id: 'floz', dimension: 'volume', base: 29.57, metric: false, aliases: ['fl oz', 'fl. oz', 'floz', 'fluid ounce', 'fluid ounces'], label: { en: 'fl oz', de: 'fl oz' } },
    { id: 'pint', dimension: 'volume', base: 473, metric: false, aliases: ['pint', 'pints', 'pt'], label: { en: 'pint', de: 'Pint' } },
    { id: 'quart', dimension: 'volume', base: 946, metric: false, aliases: ['quart', 'quarts', 'qt'], label: { en: 'quart', de: 'Quart' } },

    { id: 'tsp', dimension: 'spoon', base: 5, metric: true, aliases: ['tl', 'teelöffel', 'teeloeffel', 'tsp', 'teaspoon', 'teaspoons', 'tsp.'], label: { en: 'tsp', de: 'TL' } },
    { id: 'tbsp', dimension: 'spoon', base: 15, metric: true, aliases: ['el', 'esslöffel', 'essloeffel', 'tbsp', 'tbs', 'tablespoon', 'tablespoons', 'tbl'], label: { en: 'tbsp', de: 'EL' } },
];

/**
 * Grams in one US cup, for the things a cup is used to measure, by their
 * whole name in English or German. Never by a word inside a name: "cream
 * cheese" weighs more than twice what grated cheese does, "butternut squash"
 * is no butter, and puffed rice no rice. What is not here is shown in
 * millilitres, which is what a cup is and a jug can measure.
 */
const GRAMS_PER_CUP: Array<[grams: number, names: string]> = [
    [125, 'flour|wheat flour|bread flour|mehl|weizenmehl|dinkelmehl|weizenmehl type 405|weizenmehl type 550'],
    [113, 'whole wheat flour|vollkornmehl|weizenvollkornmehl|cornstarch|cornflour|speisestärke|maisstärke'],
    [105, 'rye flour|roggenmehl'],
    [96, 'almond flour|almond meal|mandelmehl|ground almonds|gemahlene mandeln|mandeln gemahlen'],
    [114, 'powdered sugar|icing sugar|confectioners sugar|puderzucker|staubzucker'],
    [213, 'brown sugar|brauner zucker|rohrzucker|muscovado sugar'],
    [200, 'sugar|zucker|kristallzucker|feinkristallzucker'],
    [227, 'butter'],
    [227, 'cream cheese|frischkäse|doppelrahmfrischkäse|mascarpone|ricotta|cottage cheese|körniger frischkäse|hüttenkäse'],
    [270, 'peanut butter|almond butter|erdnussbutter|erdnussmus|mandelmus'],
    [85, 'cocoa|cocoa powder|unsweetened cocoa powder|kakao|kakaopulver|backkakao'],
    [90, 'oats|oatmeal|haferflocken'],
    [185, 'rice|reis|jasmine rice|jasminreis|basmati rice|basmatireis|arborio rice|risottoreis|langkornreis'],
    [340, 'honey|honig|maple syrup|ahornsirup|corn syrup|golden syrup|zuckerrübensirup|agave syrup|agavensirup'],
    [100, 'cheese|parmesan|cheddar|parmesan cheese|cheddar cheese|mozzarella cheese|käse|geriebener käse|gruyère|gruyere|bergkäse|emmentaler'],
    [120, 'almonds|walnuts|pecans|hazelnuts|nuts|mandeln|walnüsse|haselnüsse|nüsse|pekannüsse'],
    [170, 'chocolate chips|schokotropfen|schokostückchen|schokoladentropfen'],
    [110, 'breadcrumbs|bread crumbs|semmelbrösel|paniermehl'],
];
const CUP_WEIGHTS = new Map(GRAMS_PER_CUP.flatMap(([grams, names]) => names.split('|').map((name) => [name, grams] as const)));

/** Words that leave the weight as it is: "unsalted butter", "all-purpose flour", "Parmesan, gerieben". */
const SAME_WEIGHT =
    /(?<![\p{L}-])(unsalted|salted|softened|melted|soft|cold|granulated|white|caster|cane|organic|bio|all-purpose|all purpose|plain|sifted|packed|light|dark|fine|finely|coarse|coarsely|freshly|roughly|grated|shredded|chopped|toasted|raw|uncooked|dry|long-grain|rolled|old-fashioned|quick|semi-sweet|semisweet|firmly|lightly|full-fat|low-fat|room temperature|at|ungesalzene?|gesalzene?|weiche?|kalte?|flüssige?|zerlassene?|geschmolzene?|weiße[rs]?|feine?[rs]?|fein|frisch|grob|geriebene?[rs]?|gerieben|gehackte?|gehackt|gesiebte?|gesiebt|geröstete?|geröstet|kernige?|zarte?|ungekochte?[rs]?|roher?)(?![\p{L}-])/giu;

/** What a US cup of this weighs, or undefined: only for a whole name known above, however it is cut or salted. */
export function gramsPerCup(ingredient: string): number | undefined {
    // Fresh crumbs weigh half of dry ones, and how much half is depends on the bread.
    if (/(?<!\p{L})(soft|fresh|frisch\p{L}*|weich\p{L}*)(?!\p{L}).*(bread ?crumbs|brösel)|(bread ?crumbs|brösel).*(soft|fresh|frisch)/iu.test(ingredient)) return undefined;
    const name = ingredient
        .toLowerCase()
        .replace(/\([^)]*\)/g, ' ')
        .replace(/[’']/g, '')
        .replace(SAME_WEIGHT, ' ')
        .replace(/[,;.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return CUP_WEIGHTS.get(name);
}

const BY_ALIAS = new Map<string, UnitDef>();
for (const unit of UNITS) for (const alias of unit.aliases) BY_ALIAS.set(alias, unit);

/** The unit a written unit means, or null for "Stück", "Zehe", a word we do not know. */
export function unitOf(written: string | null | undefined): UnitDef | null {
    if (!written) return null;
    // American shorthand, told apart by its case alone: t is a teaspoon, T three of them.
    const short = /^([tT])\.?$/.exec(written.trim());
    if (short) return BY_ALIAS.get(short[1] === 't' ? 'tsp' : 'tbsp')!;
    const key = written.trim().toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ');
    return BY_ALIAS.get(key) ?? null;
}

/** Grams and millilitres, or American cups, ounces and pounds — every recipe either way. */
export type UnitSystem = 'metric' | 'us';
type Locale = 'en' | 'de';

/** A number, rounded the way a kitchen would say it. */
function kitchenRound(value: number, unit: string): number {
    const norm = unit.toLowerCase().trim();
    if (norm === 'g' || norm === 'ml' || norm === 'gramm' || norm === 'gram' || norm === 'grams') {
        if (value >= 100) return Math.round(value / 5) * 5;
        if (value >= 10) return Math.round(value);
        return Math.round(value * 10) / 10;
    }
    if (norm === 'kg' || norm === 'l') {
        if (value >= 10) return Math.round(value * 10) / 10;
        return Math.round(value * 100) / 100;
    }
    return Math.round(value * 100) / 100;
}

/** 1000 g → 1 kg, 0.25 kg → 250 g, 1500 ml → 1.5 l, 6 TL → 2 EL. */
export function tidy(parts: AmountParts, locale: Locale = 'de'): AmountParts {
    const unit = unitOf(parts.unit);
    if (!unit || parts.quantity === null) return parts;

    const top = parts.quantityMax ?? parts.quantity;
    const inBase = (value: number | null) => (value === null ? null : value * unit.base);

    const express = (target: UnitDef): AmountParts => ({
        quantity: kitchenRound(inBase(parts.quantity)! / target.base, target.id),
        quantityMax: parts.quantityMax === null ? null : kitchenRound(inBase(parts.quantityMax)! / target.base, target.id),
        unit: target.label[locale],
    });

    const def = (id: string) => UNITS.find((candidate) => candidate.id === id)!;

    // Chosen after rounding: 999 g rounds to 1000, and read "1.000 g".
    if (unit.dimension === 'mass' && unit.metric) {
        return express(kitchenRound(top * unit.base, 'g') >= 1000 ? def('kg') : def('g'));
    }
    if (unit.dimension === 'volume' && unit.metric) {
        return express(kitchenRound(top * unit.base, 'ml') >= 1000 ? def('l') : def('ml'));
    }
    // Three teaspoons are a tablespoon, but only when it comes out even.
    if (unit.id === 'tsp' && parts.quantity >= 3 && Number.isInteger(parts.quantity / 3) && parts.quantityMax === null) {
        return { quantity: parts.quantity / 3, quantityMax: null, unit: def('tbsp').label[locale] };
    }
    // Spoons in the page's abbreviation (EL/tbsp say the same for one or
    // three); anything else as it was written: the label is singular, and
    // "2 1/4 Tasse" replaced a correct "2 1/4 cups".
    if (unit.id === 'tbsp' || unit.id === 'tsp') return { ...parts, unit: unit.label[locale] };
    return parts;
}

/**
 * The amount in European units: cups, ounces, pounds, pints into grams and
 * millilitres. Metric amounts and spoons come back tidied and otherwise as
 * they were; anything else ("2 Zehen", "1 Dose") untouched.
 */
export function toMetric(parts: AmountParts, ingredient: string, locale: Locale = 'de'): AmountParts {
    const unit = unitOf(parts.unit);
    if (!unit || parts.quantity === null) return parts;
    if (unit.metric) return tidy(parts, locale);

    const perCup = unit.id === 'cup' ? gramsPerCup(ingredient) : undefined;

    const convert = (value: number | null) => {
        if (value === null) return null;
        if (perCup !== undefined) return value * perCup;
        return value * unit.base;
    };

    const asGrams = unit.dimension === 'mass' || perCup !== undefined;
    return tidy(
        { quantity: convert(parts.quantity), quantityMax: convert(parts.quantityMax), unit: asGrams ? 'g' : 'ml' },
        locale
    );
}

/**
 * The amount in American kitchen units: grams of a dry thing a cup measures
 * (flour, sugar, butter …) and millilitres in cups, or in tablespoons and
 * teaspoons when less than a quarter cup; other weights in ounces and pounds.
 * Rounded to what the measuring cups and spoons in a drawer can do — a
 * quarter or a third of a cup, half a tablespoon. Amounts that are American
 * already, spoons, and anything else ("2 Zehen") come back as they were.
 */
export function toUS(parts: AmountParts, ingredient: string, locale: Locale = 'de'): AmountParts {
    const unit = unitOf(parts.unit);
    if (!unit || parts.quantity === null) return parts;
    if (unit.dimension === 'spoon') return tidy(parts, locale);
    if (!unit.metric) return parts;

    const perCup = gramsPerCup(ingredient);
    const top = (parts.quantityMax ?? parts.quantity) * unit.base;
    const both = (convert: (base: number) => number, label: string): AmountParts => ({
        quantity: convert(parts.quantity! * unit.base),
        quantityMax: parts.quantityMax === null ? null : convert(parts.quantityMax * unit.base),
        unit: label,
    });

    // A weight nobody measures in cups: ounces, and pounds from one up.
    if (unit.dimension === 'mass' && perCup === undefined) {
        if (top / 453.6 >= 1) return both((grams) => roundTo(grams / 453.6, 4), 'lb');
        return both((grams) => Math.max(0.25, roundTo(grams / 28.35, grams / 28.35 < 4 ? 4 : 2)), 'oz');
    }

    // In cups: grams through the ingredient's weight per cup, millilitres as they are.
    const cupsOf = (base: number) => (unit.dimension === 'mass' ? base / perCup! : base / 240);
    const cups = cupsOf(top);
    if (cups >= 0.25 - 0.01) {
        const label = (amount: number) => (locale === 'de' ? (amount > 1 ? 'Tassen' : 'Tasse') : amount > 1 ? 'cups' : 'cup');
        const shown = both((base) => cupFraction(cupsOf(base)), '');
        return { ...shown, unit: label(shown.quantityMax ?? shown.quantity ?? 0) };
    }
    const tablespoons = cups * 16;
    if (tablespoons >= 1) return both((base) => Math.max(0.5, roundTo(cupsOf(base) * 16, 2)), locale === 'de' ? 'EL' : 'tbsp');
    return both((base) => Math.max(0.125, roundTo(cupsOf(base) * 48, 4)), locale === 'de' ? 'TL' : 'tsp');
}

/** Rounded to a 1/step: roundTo(1.3, 4) is 1.25. */
function roundTo(value: number, step: number): number {
    return Math.round(value * step) / step;
}

/** The nearest amount a set of measuring cups makes: quarters and thirds. */
function cupFraction(cups: number): number {
    const quarters = roundTo(cups, 4);
    const thirds = roundTo(cups, 3);
    const best = Math.abs(thirds - cups) < Math.abs(quarters - cups) - 0.001 ? thirds : quarters;
    return Math.max(0.25, Math.round(best * 1000) / 1000);
}

/** Whether a recipe has weights or volumes to show in the other system — so the switch is only offered where it changes anything. */
export function hasMeasures(rows: AmountParts[]): boolean {
    return rows.some((row) => {
        const unit = unitOf(row.unit);
        return row.quantity !== null && unit !== null && unit.dimension !== 'spoon';
    });
}

/**
 * One spelling per unit and page language, whatever the source wrote: "Tbsp",
 * "Essl." and "tablespoon" are "EL" on the German page and "tbsp" on the
 * English one; a cup agrees with its number. Units nobody listed ("Dose",
 * "Bund", "kleine") come back as they were written.
 *
 *   de: g, kg, ml, l, EL, TL, Tasse/Tassen, Prise/Prisen, Zehe/Zehen
 *   en: g, kg, ml, l, tbsp, tsp, cup/cups, oz, lb, pinch/pinches, clove/cloves
 */
const SPELLED: Record<string, { de: [string, string]; en: [string, string] }> = {
    tbsp: { de: ['EL', 'EL'], en: ['tbsp', 'tbsp'] },
    tsp: { de: ['TL', 'TL'], en: ['tsp', 'tsp'] },
    cup: { de: ['Tasse', 'Tassen'], en: ['cup', 'cups'] },
    oz: { de: ['oz', 'oz'], en: ['oz', 'oz'] },
    lb: { de: ['lb', 'lb'], en: ['lb', 'lb'] },
    floz: { de: ['fl oz', 'fl oz'], en: ['fl oz', 'fl oz'] },
    pint: { de: ['Pint', 'Pints'], en: ['pint', 'pints'] },
    quart: { de: ['Quart', 'Quarts'], en: ['quart', 'quarts'] },
    prise: { de: ['Prise', 'Prisen'], en: ['pinch', 'pinches'] },
    zehe: { de: ['Zehe', 'Zehen'], en: ['clove', 'cloves'] },
    bund: { de: ['Bund', 'Bund'], en: ['bunch', 'bunches'] },
    dose: { de: ['Dose', 'Dosen'], en: ['can', 'cans'] },
    scheibe: { de: ['Scheibe', 'Scheiben'], en: ['slice', 'slices'] },
};
const SPELLED_COUNT: Record<string, string> = {
    prise: 'prise', pinch: 'prise', zehe: 'zehe', clove: 'zehe',
    bund: 'bund', bunch: 'bund', dose: 'dose', can: 'dose', scheibe: 'scheibe', slice: 'scheibe',
};

export function unitSpelling(unit: string | null, amount: number, locale: Locale): string | null {
    if (!unit) return unit;
    const def = unitOf(unit);
    const many = amount > 1;
    if (def) {
        const spelled = SPELLED[def.id];
        if (spelled) return spelled[locale][many ? 1 : 0];
        // g, kg, ml, l and the rest of the metric ones: their symbol.
        return def.metric ? def.label[locale] : unit;
    }
    const counted = SPELLED_COUNT[countUnitKey(unit)];
    return counted ? SPELLED[counted][locale][many ? 1 : 0] : unit;
}

/** What the shopping list adds up: a dimension and an amount in its base, or a named unit. */
export interface Measured {
    /** 'mass' in g, 'volume' in ml, 'spoon' in ml, or `count:<unit>` for named units. */
    key: string;
    amount: number;
}

/**
 * Named units in both numbers, so "1 Zehe" and "2 Zehen" are one line on the
 * shopping list: the key holds the singular, and `fromBase` writes whichever
 * the amount asks for.
 */
const COUNT_UNITS: Array<[singular: string, plural: string]> = [
    ['zehe', 'zehen'], ['dose', 'dosen'], ['scheibe', 'scheiben'], ['packung', 'packungen'],
    ['stange', 'stangen'], ['tasse', 'tassen'], ['flasche', 'flaschen'], ['knolle', 'knollen'],
    ['prise', 'prisen'], ['becher', 'becher'], ['glas', 'gläser'], ['stück', 'stück'], ['bund', 'bund'], ['handvoll', 'handvoll'], ['zweig', 'zweige'], ['blatt', 'blätter'],
    ['clove', 'cloves'], ['can', 'cans'], ['slice', 'slices'], ['pinch', 'pinches'], ['bunch', 'bunches'],
];
const ENGLISH_COUNT_UNITS = new Set(['clove', 'can', 'slice', 'pinch', 'bunch']);
// English units meet their German twins on the shopping list ("1 bunch" and
// "2 Bund" are 3 Bund) and are spelled in the reader's language (unitSpelling).
const COUNT_ALIASES: Record<string, string> = {
    stk: 'stück', 'stk.': 'stück', pck: 'packung', 'pck.': 'packung', päckchen: 'packung',
    clove: 'zehe', cloves: 'zehe', can: 'dose', cans: 'dose', slice: 'scheibe', slices: 'scheibe', pinch: 'prise', pinches: 'prise', bunch: 'bund', bunches: 'bund',
};

/**
 * A named unit agreeing with its number: "1 Zehe" for three is "3 Zehen",
 * not "3 Zehe". Anything that is not one of the named units comes back as it
 * was written.
 */
export function countUnitLabel(unit: string | null, amount: number): string | null {
    if (!unit || !isCountUnit(unit)) return unit;
    const word = countUnitFor(countUnitKey(unit), amount);
    // An English unit stays English here: its key is the German twin's.
    const english = /^(clove|can|slice|pinch|bunch)(e?s)?$/i.test(unit.trim());
    return english ? (unitSpelling(word, amount, 'en') ?? word) : word;
}

/** A word that is a unit of its own ("Zehe", "Dosen", "Stk"), not part of the name. */
export function isCountUnit(word: string): boolean {
    const lower = word.trim().toLowerCase();
    const aliased = COUNT_ALIASES[lower] ?? lower;
    return COUNT_UNITS.some(([one, many]) => aliased === one || aliased === many);
}

function countUnitKey(unit: string): string {
    const lower = unit.trim().toLowerCase();
    const aliased = COUNT_ALIASES[lower] ?? lower;
    return COUNT_UNITS.find(([one, many]) => aliased === one || aliased === many)?.[0] ?? aliased;
}

function countUnitFor(key: string, amount: number): string {
    const pair = COUNT_UNITS.find(([one]) => one === key);
    if (!pair) return key;
    const word = amount > 1 ? pair[1] : pair[0];
    // German nouns are capitalised; the English ones are not.
    return ENGLISH_COUNT_UNITS.has(key) ? word : word[0].toUpperCase() + word.slice(1);
}

export function toBase(parts: AmountParts, ingredient: string): Measured | null {
    if (parts.quantity === null) return null;
    const value = parts.quantityMax ?? parts.quantity;
    const unit = unitOf(parts.unit);

    // "Stück" is no unit at all: "2 Stück Paprika" and "1 Paprika" are three
    // peppers, and were two lines.
    if (!unit) {
        const count = countUnitKey(parts.unit ?? '');
        return { key: `count:${count === 'stück' ? '' : count}`, amount: value };
    }

    // A metric amount as it is, not tidied: tidying rounds (1234 g → 1,23 kg),
    // and the list added up the rounded numbers — 1230 g of flour.
    const metric = unit.metric
        ? { quantity: value, quantityMax: null, unit: parts.unit }
        : toMetric({ quantity: value, quantityMax: null, unit: parts.unit }, ingredient, 'en');
    const metricUnit = unitOf(metric.unit);
    if (!metricUnit || metric.quantity === null) return null;

    if (metricUnit.dimension === 'mass') return { key: 'mass', amount: metric.quantity * metricUnit.base };
    // Spoons add up among themselves, and stay spoons: "4 EL" on a shopping
    // list, not "60 ml".
    // Butter is bought by weight, not by the spoon: a tablespoon is about
    // 14 g, and "85 g Butter" is what the packet says.
    if (metricUnit.dimension === 'spoon' && /butter/i.test(ingredient)) {
        return { key: 'mass', amount: ((metric.quantity * metricUnit.base) / 15) * 14 };
    }
    if (metricUnit.dimension === 'spoon') return { key: 'spoon', amount: metric.quantity * metricUnit.base };
    return { key: 'volume', amount: metric.quantity * metricUnit.base };
}

/** A base amount, as it would be written: 1250 g → "1.25 kg", 3 count:zehe → "3 Zehe". */
export function fromBase(measured: Measured, locale: Locale = 'de'): AmountParts {
    if (measured.key === 'mass') return tidy({ quantity: measured.amount, quantityMax: null, unit: 'g' }, locale);
    if (measured.key === 'volume') return tidy({ quantity: measured.amount, quantityMax: null, unit: 'ml' }, locale);
    if (measured.key === 'spoon') {
        const tablespoons = measured.amount / 15;
        // Halves, and thirds below ten: 2 EL and 1 TL is "2 1/3 EL", not
        // "7 TL". (Above ten a third is not printed, so it stays teaspoons.)
        const even = (step: number) => Math.abs(tablespoons - Math.round(tablespoons * step) / step) < 0.01;
        const inTablespoons = tablespoons >= 1 && (even(2) || (tablespoons < 10 && even(3)));
        return inTablespoons
            ? { quantity: Math.round(tablespoons * (even(2) ? 2 : 3)) / (even(2) ? 2 : 3), quantityMax: null, unit: locale === 'de' ? 'EL' : 'tbsp' }
            : {
                  // Never "0 TL": a pinch of cinnamon scaled down is still some.
                  quantity: Math.max(0.125, Math.round((measured.amount / 5) * 4) / 4),
                  quantityMax: null,
                  unit: locale === 'de' ? 'TL' : 'tsp',
              };
    }

    const unit = measured.key.slice('count:'.length);
    return { quantity: measured.amount, quantityMax: null, unit: unit ? countUnitFor(unit, measured.amount) : null };
}

/** Whether a recipe has anything `toMetric` would change — so the switch is only offered where it matters. */
export function hasNonMetric(rows: AmountParts[]): boolean {
    return rows.some((row) => {
        const unit = unitOf(row.unit);
        return unit !== null && !unit.metric;
    });
}

/**
 * Oven temperatures in Fahrenheit get their Celsius beside them: "350°F"
 * becomes "350 °F (175 °C)". Rounded to 5, the way an oven dial is marked.
 */
export function withCelsius(text: string): string {
    return text.replace(/(\d{3})\s*°\s*F\b(?!\s*\()/g, (_, fahrenheit: string) => {
        const celsius = Math.round(((Number(fahrenheit) - 32) * 5) / 9 / 5) * 5;
        return `${fahrenheit} °F (${celsius} °C)`;
    });
}

/**
 * An amount as a line shows it. Weights and volumes as decimals — "1,5 kg",
 * as a scale reads — spoons and pieces as fractions — "1 1/2 EL".
 */
export function formatMeasured(parts: AmountParts, locale: Locale, format: (parts: AmountParts) => string): string {
    const unit = unitOf(parts.unit);
    if (parts.quantity !== null && unit && (unit.dimension === 'mass' || unit.dimension === 'volume') && unit.metric) {
        const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
        const range = parts.quantityMax !== null ? `–${number(parts.quantityMax)}` : '';
        return `${number(parts.quantity)}${range} ${parts.unit}`;
    }
    return format(parts);
}
