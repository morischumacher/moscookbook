/**
 * German search.
 *
 * Postgres' `german` text search configuration does two useful things and
 * fails at a third, all of which were measured rather than assumed:
 *
 *     to_tsvector('german', 'Käse')     → 'kas'       umlauts are folded
 *     to_tsvector('german', 'Kase')     → 'kas'       so "Kase" finds "Käse"
 *     to_tsvector('german', 'Kaese')    → 'kaes'      but "Kaese" does not
 *     to_tsvector('german', 'Zwiebel')  → 'zwiebel'
 *     to_tsvector('german', 'Zwiebeln') → 'zwiebeln'  plurals are NOT reduced
 *
 * So this module adds the two things the database does not provide:
 *
 *   1. `searchableText` appends an ae/oe/ue/ss spelling of every word that
 *      carries an umlaut, so a recipe written "Käsespätzle" is also findable
 *      by someone typing "Kaesespaetzle" on a keyboard without umlauts.
 *
 *   2. `buildTsQuery` searches for each word as a prefix and adds a
 *      de-pluralised alternative, so "Zwiebeln" finds "Zwiebel" and the other
 *      way round.
 *
 * Both sides are symmetric: whatever is done to the recipe on the way in is
 * done to the query on the way out.
 */

import { foodNames, type Name, type Place } from './foodWords';

/** ä → ae, ö → oe, ü → ue, ß → ss. Lower case only; call after lowercasing. */
export function expandUmlauts(word: string): string {
    return word
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss');
}

const WORD = /[\p{L}\p{N}]+/gu;

function words(text: string): string[] {
    return text.toLowerCase().match(WORD) ?? [];
}

/**
 * German plural endings, longest first.
 *
 * `-s` is included for the loanwords a recipe collection is full of (Steaks,
 * Muffins, Tacos). `-innen` and friends are not: this is a cookbook.
 */
const PLURAL_ENDINGS = ['nen', 'en', 'er', 'n', 'e', 's'];

/**
 * The shortest word that may remain after an ending is removed.
 *
 * Four is not arbitrary. At three, "Eis" loses its -s and becomes "Ei", and a
 * a search for ice cream starts turning up eggs. Four keeps "Eier" → "Ei" from
 * happening too, at the cost of missing a few genuine short plurals. Missing a
 * result is recoverable; a wrong result is not.
 */
const MIN_STEM = 4;

/** "zwiebeln" → "zwiebel". Returns null when no ending applies safely. */
export function singular(word: string): string | null {
    for (const ending of PLURAL_ENDINGS) {
        if (!word.endsWith(ending)) continue;
        const stem = word.slice(0, -ending.length);
        if (stem.length >= MIN_STEM) return stem;
    }
    return null;
}

/**
 * Builds the text that gets indexed.
 *
 * The original wording comes first and is left intact — it is what the German
 * stemmer is good at. The ae-spellings are appended afterwards, only for the
 * words that actually carry an umlaut, so the column does not double in size
 * for nothing.
 */
export function searchableText(...parts: (string | null | undefined)[]): string {
    const original = parts
        .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

    const expansions = new Set<string>();
    for (const word of words(original)) {
        const expanded = expandUmlauts(word);
        if (expanded !== word) expansions.add(expanded);
    }

    return expansions.size === 0 ? original : `${original} ${[...expansions].join(' ')}`;
}

export interface SearchFields {
    /** Weighted A in the index: a title match should outrank a mention. */
    searchTitle: string;
    /** Weighted B: description, ingredient names and method. */
    searchBody: string;
}

/**
 * The single place the two indexed columns are built.
 *
 * Every writer — the create route, the edit route, the archive import and the
 * reindex script — goes through here, so the columns cannot drift apart
 * depending on which door a recipe came in through. `npm run check:search`
 * fails the build if a new writer forgets.
 */
export function searchFields(recipe: {
    title: string;
    description?: string | null;
    instructions?: string | null;
    ingredients?: readonly string[];
}): SearchFields {
    return {
        searchTitle: searchableText(recipe.title),
        searchBody: searchableText(
            recipe.description,
            recipe.ingredients?.join(' '),
            recipe.instructions
        ),
    };
}

/**
 * The same two columns for a written entry.
 *
 * Its own function rather than calling searchFields with `instructions: body`,
 * which would work and would read as a lie six months from now: a post has a
 * body, not a method, and the shape a caller passes should be the shape the
 * thing actually has.
 */
export function postSearchFields(post: { title: string; body?: string | null }): SearchFields {
    return {
        searchTitle: searchableText(post.title),
        searchBody: searchableText(post.body),
    };
}

/** One spelling to look for, and where in a word it may stand. */
export type SearchForm = Name;

/**
 * Words that say nothing about a dish. Each word of a search has to be met, and the database keeps none of these:
 * "Huhn mit Reis" found nothing for its "mit".
 */
const FILLER = new Set(
    (
        'und oder mit ohne für fuer im in am an auf aus bei zu zum zur vom von nach wie als ' +
        'der die das den dem des ein eine einen einem einer eines etwas ' +
        'and or with without for from the a an of on to some'
    ).split(' ')
);

/**
 * What one typed word is searched as. A food with several names: those (lib/foodWords), and nothing made up from the
 * word itself. Any other word: itself and without its plural ending, each also in its ae spelling.
 */
export function searchForms(word: string): SearchForm[] {
    const forms = new Map<string, Place>();
    const add = (form: string, place: Place) => {
        for (const one of [form, expandUmlauts(form)]) if (!forms.has(one)) forms.set(one, place);
    };

    const names = foodNames(word);
    if (names) {
        for (const { form, place } of names) add(form, place);
    } else {
        // Two letters are a word or the start of one still being typed: as a beginning they find everything. Four
        // also end a word ("Milchreis") but are not looked for in the middle of one ("Preiselbeere").
        const place = (form: string): Place => (form.length < 3 ? 'whole' : form.length < 4 ? 'start' : form.length < 5 ? 'edge' : 'inside');
        add(word, place(word));
        // The stem is taken from the original spelling, never from the expanded one: "käse" → "käs" is refused by
        // MIN_STEM, "kaese" → "kaes" would not be.
        const stem = singular(word);
        // A short one only as a beginning: "Beeren" → "beer" is the end of "Lorbeer".
        if (stem) add(stem, stem.length < 5 ? 'start' : 'inside');
    }
    return [...forms].map(([form, place]) => ({ form, place }));
}

/** The words of a search that mean something, each with everything it is searched as. */
export function searchWords(input: string): { word: string; forms: SearchForm[] }[] {
    return words(input)
        .filter((word) => word.length >= 2 && !FILLER.has(word))
        .slice(0, 12)
        .map((word) => ({ word, forms: searchForms(word) }));
}

/** One word of a search as a tsquery. Only letters and digits reach this point, so nothing can carry its syntax. */
export function tsGroup(forms: readonly SearchForm[]): string {
    const group = forms
        .filter(({ form }) => !form.includes(' '))
        .map(({ form, place }) => (place === 'whole' || place === 'end' ? form : `${form}:*`));
    return group.length === 1 ? group[0] : `(${group.join(' | ')})`;
}

/** What may follow a word's end and still be that word: its plural. */
const ENDING = '(e|n|en|s)?';

/**
 * The same as a regular expression, for Postgres or – `script` – for here. `inText` is for running text, where only
 * the beginnings of words count: "backen" is no ingredient of "Hefegebäck".
 */
export function wordPattern(forms: readonly SearchForm[], { inText = false, script = false } = {}): string {
    const from = script ? '(?<![\\p{L}\\p{N}])' : '\\m';
    const to = script ? '(?![\\p{L}\\p{N}])' : '\\M';
    return forms
        .map(({ form, place }) => {
            if (place === 'whole') return from + form + to;
            if (place === 'end') return form + to;
            if (place === 'start' || inText) return from + form;
            if (place === 'edge') return `${from}${form}|${form}${ENDING}${to}`;
            return form;
        })
        .join('|');
}

/**
 * Turns what someone typed into a tsquery string.
 *
 * Every word becomes a prefix search, because "zwiebel" should find
 * "Zwiebelsuppe", and is OR-ed with its other forms (`searchForms`). The words
 * themselves are AND-ed: typing more words narrows the result, which is what
 * people expect from a search box.
 *
 * Returns null when nothing usable is left, so the caller can decide what an
 * empty search means rather than being handed a query that matches nothing.
 */
export function buildTsQuery(input: string): string | null {
    const groups = searchWords(input).map(({ forms }) => tsGroup(forms));
    return groups.length === 0 ? null : groups.join(' & ');
}

/** "Käse" → "kase", as the database's stemmer folds it. */
const withoutMarks = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Whether a title or the name of an ingredient has a word this search word means, as the database would find it. */
export function hasWord(text: string, forms: readonly SearchForm[]): boolean {
    const own = text.toLowerCase();
    const pattern = new RegExp(wordPattern(forms, { script: true }), 'u');
    if (pattern.test(own) || pattern.test(expandUmlauts(own))) return true;
    const starts = forms.filter(({ place }) => place !== 'whole' && place !== 'end').map(({ form }) => withoutMarks(form));
    return words(withoutMarks(own)).some((word) => starts.some((form) => word.startsWith(form)));
}
