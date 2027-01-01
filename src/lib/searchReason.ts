/**
 * Why a recipe is among the results: "mit Kokosmilch" under a recipe whose title says nothing of coconut.
 *
 * Also what a search asks for beyond the text: a word that names a cuisine, a kind of dish or a diet finds the recipes
 * filed under it, now that those filters are no longer on the start page.
 */
import { CATEGORY_PRESETS, CUISINE_PRESETS, canonicalCategory, canonicalCuisine } from './recipeLabels';
import { hasWord, searchWords, type SearchForm } from './searchText';
import { KNOWN_TAGS, normaliseTags } from './tags';

export interface AskedWord {
    word: string;
    forms: SearchForm[];
    cuisine: string | null;
    category: string | null;
    /** A tag by its key: "vegetarisch" → "vegetarian"; a tag of one's own as typed. */
    tag: string;
}

const known = (list: readonly string[], value: string) => (list.includes(value) ? value : null);

/** "thailändische" means "thailändisch". */
const plain = (word: string) => word.replace(/(isch)e[nrsm]?$/, '$1');

export function askedWords(search: string): AskedWord[] {
    return searchWords(search).map(({ word, forms }) => ({
        word,
        forms,
        cuisine: known(CUISINE_PRESETS, canonicalCuisine(plain(word))),
        category: known(CATEGORY_PRESETS, canonicalCategory(word)),
        tag: normaliseTags([plain(word)])[0] ?? word,
    }));
}

export interface Searched {
    title: string;
    ingredients: readonly string[];
    cuisines: readonly string[];
    categories: readonly string[];
    tags: readonly string[];
}

export type Reason =
    | { kind: 'ingredient'; names: string[] }
    | { kind: 'cuisine' | 'category' | 'tag'; value: string }
    | { kind: 'text' };

/** Nothing when the title already says it. Otherwise the ingredients first, then how it is filed, then "in the text". */
export function searchReason(asked: readonly AskedWord[], recipe: Searched): Reason | null {
    const open = asked.filter(({ forms }) => !hasWord(recipe.title, forms));
    if (open.length === 0) return null;

    const names = open.map(({ forms }) => recipe.ingredients.find((name) => hasWord(name, forms)));
    // Without how it is cut: "Topfen, gut abgetropft" is topfen.
    const found = [...new Set(names.filter((name): name is string => name !== undefined).map((name) => name.split(/[,(]/)[0].trim() || name))];
    if (found.length > 0) return { kind: 'ingredient', names: found.slice(0, 3) };

    for (const word of open) {
        if (word.cuisine && recipe.cuisines.includes(word.cuisine)) return { kind: 'cuisine', value: word.cuisine };
        if (recipe.tags.includes(word.tag)) return { kind: 'tag', value: KNOWN_TAGS.includes(word.tag) ? word.tag : `#${word.tag}` };
        if (word.category && recipe.categories.includes(word.category)) return { kind: 'category', value: word.category };
    }
    return { kind: 'text' };
}
