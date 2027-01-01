import { CHAPTERS, asChapter, byChapter, chapterChoices, suggestChapter } from '../src/lib/chapters';
import { CATEGORY_PRESETS } from '../src/lib/recipeLabels';
import { buildArchive, parseArchive, type ExportableRecipe } from '../src/lib/archive';
import { recipeColumns } from '../src/lib/recipeRepo';
import de from '../messages/de.json';
import en from '../messages/en.json';
import { check, equal, suite } from './harness';

export default function chaptersTests() {
    suite('chapters: what the categories suggest');
    for (const category of CATEGORY_PRESETS) check(`${category} suggests one`, suggestChapter([category]) !== null);
    equal('the first kind of dish', suggestChapter(['Main', 'Salad']), 'mains');
    equal('a soup is a soup, even filed under a main first', suggestChapter(['Main', 'Soup']), 'soups');
    equal('a bread is a bread', suggestChapter(['Baking', 'Bread']), 'bread');
    equal('a cake is with the desserts', suggestChapter(['Baking']), 'desserts');
    equal('a meal says less than a dish', suggestChapter(['Lunch', 'Salad']), 'sides');
    equal('but more than nothing', suggestChapter(['Dinner']), 'mains');
    equal('a typed category counts by its key', suggestChapter(['Vorspeise']), 'starters');
    equal('an unknown one suggests nothing', suggestChapter(['Hund']), null);
    equal('nor does a name every object has', suggestChapter(['constructor']), null);
    equal('no category, no suggestion', suggestChapter([]), null);

    suite('chapters: the list');
    const rows = [
        { id: 1, chapter: 'soups' },
        { id: 2, chapter: null },
        { id: 3, chapter: 'starters' },
        { id: 4, chapter: 'soups' },
        { id: 5, chapter: 'nonsense' },
    ];
    equal(
        'in the order of the book, nothing lost, the open ones last',
        byChapter(rows).map((group) => [group.chapter, group.recipes.map((row) => row.id)]),
        [['starters', [3]], ['soups', [1, 4]], [null, [2, 5]]]
    );
    equal('only what it knows', [asChapter('soups'), asChapter('Soups'), asChapter(['soups']), asChapter(undefined)], ['soups', null, null, null]);
    equal('six to choose from', chapterChoices([]), ['starters', 'soups', 'mains', 'sides', 'desserts', 'bread']);
    equal('a seventh once it is used', chapterChoices(['drinks']).at(-1), 'drinks');
    check('or chosen', chapterChoices([], 'breakfast').includes('breakfast'));

    suite('chapters: words and backup');
    for (const [name, file] of [['de', de], ['en', en]] as const) {
        equal(`every chapter has a name (${name})`, CHAPTERS.filter((chapter) => !(file.Chapters as Record<string, string>)[chapter]), []);
    }
    const row = {
        title: 'A', slug: 'a', description: null, instructions: '1.', tips: '', category: null, nationality: null,
        servings: null, prepMinutes: null, cookMinutes: null, views: 0, isPublic: false, isDraft: false, onlyMe: false,
        createdAt: new Date('2026-09-01T00:00:00Z'), images: [], tags: [], categories: [], cuisines: [], spiciness: 0,
        chapter: 'soups', ingredients: [], language: null, translations: [],
    } as ExportableRecipe;
    const back = (from: ExportableRecipe) => parseArchive(JSON.parse(JSON.stringify(buildArchive([from], new Date())))).archive?.recipes[0];
    equal('through a backup', back(row)?.chapter, 'soups');
    equal('an unconfirmed one stays unconfirmed', back({ ...row, chapter: null })?.chapter, null);
    const fields = {
        title: 'A', slug: 'a', description: null, category: 'Soup', nationality: null, instructions: '1.',
        servings: null, prepMinutes: null, cookMinutes: null, ingredients: [],
    };
    check('saving a recipe never sets one by itself', !('chapter' in recipeColumns(fields)));
}
