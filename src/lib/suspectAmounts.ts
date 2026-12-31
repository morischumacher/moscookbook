import { splitAmount } from './ingredientParts';
import { ingredientKey, keptAs } from './ingredientNames';
import { gramsPerCup, unitOf } from './units';

/**
 * Amounts already in the cookbook that an earlier conversion may have got
 * wrong. Only ever a list to look at: nothing here changes a recipe.
 *
 * - `earlier`: an older version of the recipe had American measures or spoons
 *   here, and today's amount is not what they come to. The strongest sign.
 * - `cup`: the grams are a round number of cups at the old table's weight for
 *   a word inside the name ("cream cheese" as cheese), and not at its own.
 * - `bunch`: a bunch of something dried or ground.
 * - `spoon`: "T soy sauce" — the spoon stuck to the name.
 */
export type SuspectWhy = 'earlier' | 'cup' | 'bunch' | 'spoon';

export interface AmountRow {
    raw: string;
    name: string;
}

export interface Suspect extends AmountRow {
    why: SuspectWhy;
    /** What stood there in an older version. */
    earlier?: string;
    /** How many cups the grams once were, probably. */
    cups?: number;
    /** What it would come to today, in grams. */
    grams?: number;
}

/** The weights cups were converted with before, by a word anywhere in the name. Frozen: it says what went wrong then. */
const OLD_WEIGHTS: [RegExp, number][] = [
    [/powdered sugar|icing sugar|puderzucker/i, 120],
    [/brown sugar|brauner zucker|rohrzucker/i, 220],
    [/sugar|zucker/i, 200],
    [/flour|mehl/i, 125],
    [/butter(?!milch|milk)/i, 227],
    [/cocoa|kakao/i, 85],
    [/oats|haferflocken/i, 90],
    [/\brice\b(?!\s*(vinegar|wine))|reis(?!essig|wein|mehl|elbeer)/i, 185],
    [/honey|honig|syrup|sirup/i, 340],
    [/cheese|käse|parmesan/i, 100],
    [/almonds|mandeln|walnuts|walnüsse|nuts|nüsse|pecans/i, 120],
    [/chocolate chips|schokostückchen|schokotropfen/i, 170],
    [/breadcrumbs|semmelbrösel|paniermehl/i, 110],
];

/** Closer than this is rounding, or a cup filled a little differently. */
const CLOSE = 0.15;
const near = (a: number, b: number, share: number) => Math.abs(a - b) <= Math.max(a, b) * share;

const BUNCH = /^(bund|bunde|bünde|bunch|bunches)$/i;
const POWDER = /(?<![\p{L}-])(gemahlen\p{L}*|getrocknet\p{L}*|ground|dried|powder|pulver)(?![\p{L}-])|pulver$/iu;

/** 250 as "how many cups of 125", when that is a number a measuring cup has: quarters and thirds, up to six. */
function cupsIn(grams: number, perCup: number): number | null {
    for (const parts of [4, 3]) {
        const cups = Math.round((grams / perCup) * parts) / parts;
        // Amounts were rounded to 5 g above 100 and to 1 g below.
        if (cups > 0 && cups <= 6 && Math.abs(cups * perCup - grams) <= (grams >= 100 ? 2.6 : 0.6)) return cups;
    }
    return null;
}

/** An amount in grams or millilitres, with what a cup of the thing weighs; null for "2 Zehen". */
function measured(row: AmountRow): { amount: number; dimension: 'mass' | 'volume'; american: boolean } | null {
    const parts = splitAmount(row.raw);
    const unit = unitOf(parts.unit);
    if (!unit || parts.quantity === null) return null;
    const perCup = gramsPerCup(row.name);
    const spoonLike = unit.dimension === 'volume' || unit.dimension === 'spoon';
    if (spoonLike && perCup) return { amount: (parts.quantity * unit.base * perCup) / 240, dimension: 'mass', american: !unit.metric || unit.dimension === 'spoon' };
    return { amount: parts.quantity * unit.base, dimension: unit.dimension === 'mass' ? 'mass' : 'volume', american: !unit.metric || unit.dimension === 'spoon' };
}

function againstEarlier(row: AmountRow, versions: AmountRow[][]): Suspect | null {
    const key = ingredientKey(row.name);
    const now = measured(row);
    for (const version of versions) {
        const same = version.filter((old) => ingredientKey(old.name) === key);
        // Twice in the recipe: which one became which is a guess.
        if (same.length !== 1) continue;
        const old = same[0];
        const before = measured(old);
        if (!before?.american || old.raw.trim() === row.raw.trim()) continue;
        const grams = before.dimension === 'mass' ? Math.round(before.amount) : undefined;
        // Spoons or cups that became pieces or bunches, or the other way of measuring with nothing to compare it by.
        const unlike = now ? now.dimension === before.dimension && !near(now.amount, before.amount, CLOSE) : row.raw.trim() !== '';
        if (unlike) return { ...row, why: 'earlier', earlier: `${old.raw} ${old.name}`.trim(), grams };
    }
    return null;
}

function againstOldWeights(row: AmountRow): Suspect | null {
    const parts = splitAmount(row.raw);
    const unit = unitOf(parts.unit);
    if (unit?.dimension !== 'mass' || !unit.metric || parts.quantity === null) return null;
    const old = OLD_WEIGHTS.find(([word]) => word.test(row.name))?.[1];
    if (!old) return null;
    const own = gramsPerCup(row.name);
    if (own !== undefined && near(own, old, CLOSE)) return null;
    const cups = cupsIn(parts.quantity * unit.base, old);
    return cups === null ? null : { ...row, why: 'cup', cups, grams: own === undefined ? undefined : Math.round(cups * own) };
}

/** What is worth a second look in one recipe. `versions`: its earlier ones. One reason per row, the strongest. */
export function suspectsIn(rows: AmountRow[], versions: AmountRow[][]): Suspect[] {
    return rows.flatMap((row): Suspect[] => {
        const earlier = againstEarlier(row, versions);
        if (earlier) return [earlier];
        const cup = againstOldWeights(row);
        if (cup) return [cup];
        const unit = splitAmount(row.raw).unit;
        if (unit && BUNCH.test(unit) && (keptAs(row.name) !== null || POWDER.test(row.name))) return [{ ...row, why: 'bunch' }];
        if (/^[tT]\.?\s+\p{L}/u.test(row.name) || /^\s*[\d½¼¾⅓⅔./ -]+\s*[tT]\.?\s*$/.test(row.raw)) return [{ ...row, why: 'spoon' }];
        return [];
    });
}

/** Under which "that is right" is remembered: the row as it stands, so a changed one is looked at again. */
export const suspectKey = (recipeId: number, row: AmountRow): string => `${recipeId}|${row.raw}|${row.name}`;
