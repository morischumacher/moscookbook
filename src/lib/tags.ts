/**
 * Tags: free words on a recipe ("grillen", "weihnachten", "meal prep"), and
 * two with a fixed meaning — vegetarian and vegan — that the front page
 * filters on. They are only ever set by hand; the form says which
 * ingredients speak against one.
 *
 * Stored as they are written, trimmed and in lower case, so "Grillen" and
 * "grillen " are one tag. The two diet tags are stored under English keys and
 * translated for display, so a filter works whichever language added them.
 */

import { speaksAgainstVegan, speaksAgainstVegetarian } from './dietWords';

export const DIET_TAGS = ['vegetarian', 'vegan'] as const;
export type DietTag = (typeof DIET_TAGS)[number];

/** What meat or fish is in it — tags with fixed names, so they filter and show an icon. */
export const PROTEIN_TAGS = ['beef', 'pork', 'poultry', 'lamb', 'game', 'fish', 'seafood'] as const;
export type ProteinTag = (typeof PROTEIN_TAGS)[number];

/** The tags the cookbook knows by name: shown in words, picked from a list, never typed. */
export const KNOWN_TAGS: readonly string[] = [...DIET_TAGS, ...PROTEIN_TAGS];

/** 0 = not hot, 1–3 chillies. */
export const MAX_SPICINESS = 3;

export const MAX_TAGS = 12;

export function normaliseTags(tags: string[]): string[] {
    const seen = new Set<string>();
    for (const raw of tags) {
        const tag = raw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 30);
        if (!tag) continue;
        seen.add(DIET_ALIASES[tag] ?? tag);
    }
    return [...seen].slice(0, MAX_TAGS);
}

/** What people type for the two diet tags, in either language. */
const DIET_ALIASES: Record<string, DietTag | ProteinTag> = {
    vegetarisch: 'vegetarian',
    veggie: 'vegetarian',
    vegetarian: 'vegetarian',
    vegan: 'vegan',
    rind: 'beef',
    rindfleisch: 'beef',
    beef: 'beef',
    schwein: 'pork',
    schweinefleisch: 'pork',
    pork: 'pork',
    geflügel: 'poultry',
    gefluegel: 'poultry',
    huhn: 'poultry',
    hähnchen: 'poultry',
    haehnchen: 'poultry',
    chicken: 'poultry',
    pute: 'poultry',
    ente: 'poultry',
    poultry: 'poultry',
    lamm: 'lamb',
    lamb: 'lamb',
    wild: 'game',
    game: 'game',
    fisch: 'fish',
    fish: 'fish',
    meeresfrüchte: 'seafood',
    meeresfruechte: 'seafood',
    garnelen: 'seafood',
    seafood: 'seafood',
};

/**
 * The ingredients that speak against each diet tag, as they are written.
 * Empty says only that no word was recognised — never that a recipe is
 * vegetarian or vegan. That is for the person who cooks it to say.
 */
export function dietConflicts(ingredientNames: string[]): Record<DietTag, string[]> {
    const names = ingredientNames.map((name) => name.trim()).filter(Boolean);
    return { vegetarian: names.filter(speaksAgainstVegetarian), vegan: names.filter(speaksAgainstVegan) };
}

/** A recipe counts as quick when its times add up to half an hour or less. */
export const QUICK_MINUTES = 30;
