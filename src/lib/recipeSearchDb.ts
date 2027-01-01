import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { searchForms, tsGroup, wordPattern, type SearchForm } from '@/lib/searchText';
import { foodNames } from '@/lib/foodWords';
import type { AskedWord } from '@/lib/searchReason';

/** How many results are ever ranked: nobody reads further, and the ones past it matched least. */
const SEARCH_MATCH_CAP = 600;

/** One of the recipe's ingredients is this. Its name as written and in the ae spelling. */
function hasIngredient(forms: readonly SearchForm[]) {
    return Prisma.sql`EXISTS (
        SELECT 1 FROM "Ingredient" i
        WHERE i."recipeId" = "Recipe"."id"
          AND (i."name" || ' ' || replace(replace(replace(replace(lower(i."name"), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss')) ~* ${wordPattern(forms)}
    )`;
}

/** The recipes that have every one of these ingredients ("Zucchini, Feta": lib/ingredientSearch). */
export async function recipesWithAll(wanted: readonly string[], admin: boolean): Promise<number[]> {
    if (wanted.length === 0) return [];
    const rows = await prisma.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "Recipe"
        WHERE "isDraft" = false
          AND ("onlyMe" = false OR ${admin})
          AND ${Prisma.join(wanted.map((word) => hasIngredient(searchForms(word))), ' AND ')}
    `;
    return rows.map((row) => row.id);
}

/**
 * The recipes a search matches, best first, as ids.
 *
 * Every word has to be met: by the recipe's text, or by how it is filed – its cuisine, kind of dish, diet or tag, which
 * have no place on the start page any more and are found by typing them. First what the title says, then what is an
 * ingredient, then what stands somewhere in the text.
 */
export async function rankedSearch(asked: readonly AskedWord[], admin: boolean): Promise<number[]> {
    if (asked.length === 0) return [];
    const met: Prisma.Sql[] = [];
    const weight: Prisma.Sql[] = [];
    for (const { word, forms, cuisine, category, tag } of asked) {
        const inTitle = Prisma.sql`"searchTitle" ~* ${wordPattern(forms)}`;
        const ways = [
            inTitle,
            hasIngredient(forms),
            // A food with several names is looked for as it is spelled: the stemmer makes one word of "Topfen" and
            // "Topf", and a search for quark found every recipe that is cooked in a pot.
            foodNames(word)
                ? Prisma.sql`"searchBody" ~* ${wordPattern(forms, { inText: true })}`
                : Prisma.sql`"searchVector" @@ to_tsquery('german', ${tsGroup(forms)})`,
            Prisma.sql`${tag} = ANY("tags")`,
        ];
        if (cuisine) ways.push(Prisma.sql`${cuisine} = ANY("cuisines")`);
        if (category) ways.push(Prisma.sql`${category} = ANY("categories")`);
        // A word the database keeps nothing of ("sehr") asks for nothing.
        ways.push(Prisma.sql`numnode(to_tsquery('german', ${tsGroup(forms)})) = 0`);
        met.push(Prisma.sql`(${Prisma.join(ways, ' OR ')})`);
        weight.push(Prisma.sql`CASE WHEN ${inTitle} THEN 3 WHEN ${hasIngredient(forms)} THEN 1 ELSE 0 END`);
    }
    const any = asked.map(({ forms }) => tsGroup(forms)).join(' | ');
    const rows = await prisma.$queryRaw<{ id: number }[]>`
        SELECT "id"
        FROM "Recipe"
        WHERE "isDraft" = false
          AND ("onlyMe" = false OR ${admin})
          AND ${Prisma.join(met, ' AND ')}
        ORDER BY ${Prisma.join(weight, ' + ')} DESC,
                 ts_rank("searchVector", to_tsquery('german', ${any})) DESC,
                 "createdAt" DESC
        LIMIT ${SEARCH_MATCH_CAP}
    `;
    return rows.map((row) => row.id);
}
