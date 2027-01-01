import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { tsGroup } from '@/lib/searchText';
import { otherNames } from '@/lib/foodWords';
import type { AskedWord } from '@/lib/searchReason';

/** How many results are ever ranked: nobody reads further, and the ones past it matched least. */
const SEARCH_MATCH_CAP = 600;

/**
 * The recipes a search matches, best first, as ids.
 *
 * Every word has to be met: by the recipe's text, or by how it is filed – its cuisine, kind of dish, diet or tag, which
 * have no place on the start page any more and are found by typing them.
 */
export async function rankedSearch(asked: readonly AskedWord[], admin: boolean): Promise<number[]> {
    if (asked.length === 0) return [];
    const met = asked.map(({ word, forms, cuisine, category, tag }) => {
        // A food with several names is looked for as it is spelled: the stemmer makes one word of "Topfen" and "Topf",
        // and a search for quark found every recipe that is cooked in a pot. Letters and digits only (lib/searchText).
        const spelled = `\\m(${forms.map(({ form, whole }) => (whole ? `${form}\\M` : form)).join('|')})`;
        const ways = [
            otherNames(word).length > 0
                ? Prisma.sql`("searchTitle" || ' ' || "searchBody") ~* ${spelled}`
                : Prisma.sql`"searchVector" @@ to_tsquery('german', ${tsGroup(forms)})`,
            Prisma.sql`${tag} = ANY("tags")`,
        ];
        if (cuisine) ways.push(Prisma.sql`${cuisine} = ANY("cuisines")`);
        if (category) ways.push(Prisma.sql`${category} = ANY("categories")`);
        return Prisma.sql`(${Prisma.join(ways, ' OR ')})`;
    });
    const all = asked.map(({ forms }) => tsGroup(forms)).join(' & ');
    const any = asked.map(({ forms }) => tsGroup(forms)).join(' | ');
    const rows = await prisma.$queryRaw<{ id: number }[]>`
        SELECT "id"
        FROM "Recipe"
        WHERE "isDraft" = false
          AND ("onlyMe" = false OR ${admin})
          AND ${Prisma.join(met, ' AND ')}
        ORDER BY ts_rank("searchVector", to_tsquery('german', ${all})) DESC,
                 ts_rank("searchVector", to_tsquery('german', ${any})) DESC,
                 "createdAt" DESC
        LIMIT ${SEARCH_MATCH_CAP}
    `;
    return rows.map((row) => row.id);
}
