import { suite, equal } from './harness';
import { autoLinks, type LinkCandidate } from '../src/lib/recipeAutoLink';

/**
 * Loop 3 (Moritz, 2026-12-21): an ingredient that is the name of a recipe in the cookbook links to it. Written
 * before the code; the cases are the rules in loop/LOOP-3.md T1.
 */
export default function recipeAutoLinkTests() {
    const c = (
        id: number,
        title: string,
        translations: { locale: string; title: string }[] = [],
        language = 'de'
    ): LinkCandidate => ({
        id,
        slug: `r-${id}`,
        title,
        language,
        isDraft: false,
        onlyMe: false,
        translations,
    });
    const book = [
        c(1, 'Kimchi'),
        c(2, 'Kimchi-Pfannkuchen (Kimchijeon)'),
        c(3, 'Klebreis'),
        c(4, 'Chilipaste, scharf'),
        c(5, 'Gochujang', [{ locale: 'en', title: 'Korean chili paste' }]),
        c(6, 'Pesto'),
        c(7, 'Pesto'),
    ];
    const ids = (names: string[], self = 99, locale = 'de') =>
        autoLinks(names, book, self, locale).map((hit) => hit?.id ?? null);

    suite('recipe auto-link: the same name');
    equal('exact', ids(['Kimchi']), [1]);
    equal('upper or lower case', ids(['kimchi']), [1]);
    equal('preparation, note and optional do not count', ids(['Kimchi, gehackt (optional)']), [1]);
    equal('the title up to a bracket', ids(['Kimchi-Pfannkuchen']), [2]);
    equal('the title up to a comma', ids(['Chilipaste']), [4]);
    equal('the whole title with its bracket too', ids(['Kimchi-Pfannkuchen (Kimchijeon)']), [2]);
    equal('a translated title in its language', ids(['Korean chili paste'], 99, 'en'), [5]);
    equal('… and not in the other', ids(['Korean chili paste'], 99, 'de'), [null]);
    equal('the original title in any language', ids(['Gochujang'], 99, 'en'), [5]);
    equal('alternatives: the row’s own ingredient', ids(['Kimchi oder Sauerkraut']), [1]);

    suite('recipe auto-link: no wrong hits');
    equal('part of a word is not the word', ids(['Reis']), [null]);
    equal('a longer name is not the recipe', ids(['Kimchi-Saft']), [null]);
    equal('never the recipe itself', ids(['Kimchi'], 1), [null]);
    equal('two recipes of the same name: neither', ids(['Pesto']), [null]);
    equal('an empty row', ids(['']), [null]);
    equal('row for row', ids(['Salz', 'Kimchi', 'Klebreis']), [null, 1, 3]);

    suite('recipe auto-link: only what may be read');
    const hidden = [
        { ...c(8, 'Dashi'), isDraft: true },
        { ...c(9, 'Ponzu'), onlyMe: true },
    ];
    equal(
        'not a draft',
        autoLinks(['Dashi'], hidden, 99, 'de', false).map((h) => h?.id ?? null),
        [null]
    );
    equal(
        'not an only-me recipe for a member',
        autoLinks(['Ponzu'], hidden, 99, 'de', false).map((h) => h?.id ?? null),
        [null]
    );
    equal(
        'an only-me recipe for an admin',
        autoLinks(['Ponzu'], hidden, 99, 'de', true).map((h) => h?.id ?? null),
        [9]
    );
}
