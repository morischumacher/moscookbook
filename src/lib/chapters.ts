/**
 * The chapters of the cookbook, in the order of the book. A recipe stands in exactly one.
 *
 * A chapter is set by a person. The categories only suggest one (`suggestChapter`), and a recipe nobody has
 * confirmed yet is listed under "no chapter yet" rather than filed where a guess puts it.
 */
import { canonicalCategory } from './recipeLabels';

export const CHAPTERS = ['breakfast', 'starters', 'soups', 'mains', 'sides', 'sauces', 'desserts', 'bread', 'drinks'] as const;
export type Chapter = (typeof CHAPTERS)[number];

/** In the picker even while empty; the others appear once something stands in them. */
const ALWAYS: readonly Chapter[] = ['starters', 'soups', 'mains', 'sides', 'desserts', 'bread'];

/** What is read from an address, a request or a backup: a chapter this build knows, or none. */
export function asChapter(value: unknown): Chapter | null {
    return CHAPTERS.find((chapter) => chapter === value) ?? null;
}

const FROM_CATEGORY: Record<string, Chapter> = {
    Breakfast: 'breakfast',
    Starter: 'starters',
    Snack: 'starters',
    Soup: 'soups',
    Main: 'mains',
    Side: 'sides',
    Salad: 'sides',
    Sauce: 'sauces',
    Seasoning: 'sauces',
    Dessert: 'desserts',
    Baking: 'desserts',
    Bread: 'bread',
    Drink: 'drinks',
};

/** A time of day rather than a kind of dish: only asked when nothing else says more. */
const MEALS: Record<string, Chapter> = { Lunch: 'mains', Dinner: 'mains' };

/**
 * The chapter its categories speak for, or null when they say nothing.
 *
 * The first one that names a kind of dish – except that a soup is a soup and a bread a bread, whatever they were
 * filed under first ("Main, Soup"; "Baking, Bread").
 */
export function suggestChapter(categories: readonly string[]): Chapter | null {
    const keys = categories.map(canonicalCategory);
    if (keys.includes('Soup')) return 'soups';
    if (keys.includes('Bread')) return 'bread';
    for (const from of [FROM_CATEGORY, MEALS]) {
        const key = keys.find((one) => Object.hasOwn(from, one));
        if (key) return from[key];
    }
    return null;
}

/** The chapters to choose from: the six every cookbook has, and any other that is in use. */
export function chapterChoices(used: readonly string[], chosen: Chapter | null = null): Chapter[] {
    return CHAPTERS.filter((chapter) => ALWAYS.includes(chapter) || used.includes(chapter) || chapter === chosen);
}

/** The recipes by chapter, in the order of the book and of `recipes`; those without one last, under null. */
export function byChapter<T extends { chapter: string | null }>(recipes: readonly T[]): { chapter: Chapter | null; recipes: T[] }[] {
    return [...CHAPTERS, null]
        .map((chapter) => ({ chapter, recipes: recipes.filter((recipe) => asChapter(recipe.chapter) === chapter) }))
        .filter((group) => group.recipes.length > 0);
}
