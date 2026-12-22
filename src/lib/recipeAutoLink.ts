/**
 * An ingredient that is another recipe of the cookbook ("Kimchi") links to it – without anyone having to link it by
 * hand (Loop 3, Moritz 2026-12-21). Worked out when the page is read, never written to the database: the link by
 * hand (`linkedRecipeId`, the recipe form) stays what it was and wins over this one.
 *
 * Only the same name counts. A part of a word is not the word ("Reis" is not "Klebreis"), a longer name is not the
 * recipe ("Kimchi-Saft"), and two recipes of the same name link neither – a wrong link is worse than none.
 */
import { alternativesOf, partsOf } from './ingredientShape';

export interface LinkCandidate {
    id: number;
    slug: string;
    title: string;
    language: string | null;
    isDraft: boolean;
    onlyMe: boolean;
    translations: { locale: string; title: string }[];
}

/** One spelling of a name: lower case, composed, single spaces, no trailing full stop. */
export function nameKey(text: string): string {
    return text
        .normalize('NFC')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[.\s]+$/, '')
        .trim();
}

/** The names a recipe goes by in `locale`: its title, the title up to a bracket or comma, and its translation's. */
function keysOf(recipe: LinkCandidate, locale: string): string[] {
    const titles = [
        recipe.title,
        ...recipe.translations.filter((entry) => entry.locale === locale).map((entry) => entry.title),
    ];
    return [
        ...new Set(
            titles
                .flatMap((title) => [title, title.split(/[(,]/)[0]])
                .map(nameKey)
                .filter(Boolean)
        ),
    ];
}

/** The ingredient itself: without its alternatives, preparation, notes and "optional" (lib/ingredientShape). */
function ingredientKey(name: string): string {
    return nameKey(partsOf(alternativesOf(name).main).base);
}

/**
 * For each ingredient name, the recipe it is – or null. `self` is the recipe being read (never its own link);
 * drafts never, "only me" recipes only for an admin.
 */
export function autoLinks(
    names: string[],
    candidates: LinkCandidate[],
    self: number,
    locale: string,
    isAdmin = false
): (LinkCandidate | null)[] {
    const byKey = new Map<string, LinkCandidate | 'several'>();
    for (const recipe of candidates) {
        if (recipe.id === self || recipe.isDraft || (recipe.onlyMe && !isAdmin)) continue;
        for (const key of keysOf(recipe, locale)) {
            const there = byKey.get(key);
            byKey.set(key, there && there !== recipe ? 'several' : recipe);
        }
    }
    return names.map((name) => {
        const key = ingredientKey(name);
        const hit = key ? byKey.get(key) : undefined;
        return hit && hit !== 'several' ? hit : null;
    });
}
