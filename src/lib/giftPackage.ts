import { z } from 'zod';
import { toStructuredIngredients } from './ingredientParts';

/**
 * A package: collections with their texts and new recipes, in one file, laid
 * in with one press (LOOP-3, admin page "Paket einspielen").
 *
 * Made for the Christmas jars — three collections, each with a share link and
 * a QR code — and kept general, because next year there are other jars. The
 * file lives in the repo (`content/…`), written and checked there; agents never
 * see the production database, so this is how content they prepared reaches it.
 *
 * Each collection lists its entries in order. An entry is either a recipe from
 * the file (`recipe: <key>`) or a recipe that is already in the cookbook and
 * is chosen on the page (`pick: <what to choose>`) — the file cannot know its
 * id. Recipes already in the cookbook are never changed, only placed.
 */

const text = (max: number) => z.string().trim().max(max);

const ingredientRow = z.object({
    /** "200 g", "1 EL", "2" or "" — a number first, then the measure (lib/amount). */
    amount: text(120).default(''),
    item: text(200).min(1),
});

const translation = z.object({
    locale: z.enum(['de', 'en']),
    title: text(200).min(1),
    description: text(4000).default(''),
    instructions: text(50_000).min(1),
    tips: text(10_000).default(''),
    ingredients: z.array(ingredientRow).min(1).max(100),
});

const KEY = /^[a-z0-9][a-z0-9-]{0,59}$/;

export const packageRecipeSchema = z.object({
    key: z.string().regex(KEY),
    language: z.enum(['de', 'en']),
    title: text(200).min(1),
    description: text(4000).default(''),
    category: text(100).nullable().default(null),
    nationality: text(100).nullable().default(null),
    servings: z.number().int().min(1).max(100).nullable().default(null),
    prepMinutes: z.number().int().min(0).max(10_000).nullable().default(null),
    cookMinutes: z.number().int().min(0).max(10_000).nullable().default(null),
    ingredients: z.array(ingredientRow).min(1).max(100),
    /** Numbered steps, "1. …\n\n2. …", as the recipe form writes them. */
    instructions: text(50_000).min(1),
    /** "So verwendest du es" and the like: shown under the recipe. */
    tips: text(10_000).default(''),
    /** The same recipe in the other language. */
    translation: translation.optional(),
});

const entry = z.union([
    z.object({ recipe: z.string().regex(KEY) }).strict(),
    z.object({ pick: text(120).min(1) }).strict(),
]);

export const packageSchema = z
    .object({
        version: z.literal(1),
        name: z.string().regex(KEY),
        recipes: z.array(packageRecipeSchema).max(30).default([]),
        collections: z
            .array(
                z.object({
                    key: z.string().regex(KEY),
                    title: text(200).min(1),
                    description: text(4000).default(''),
                    entries: z.array(entry).min(1).max(30),
                })
            )
            .min(1)
            .max(10),
    })
    .superRefine((value, context) => {
        const keys = new Set<string>();
        value.recipes.forEach((recipe, index) => {
            if (keys.has(recipe.key)) context.addIssue({ code: 'custom', path: ['recipes', index, 'key'], message: `twice: ${recipe.key}` });
            keys.add(recipe.key);
            if (recipe.translation && recipe.translation.locale === recipe.language) {
                context.addIssue({ code: 'custom', path: ['recipes', index, 'translation'], message: 'translation in the same language' });
            }
            for (const [rowIndex, row] of [...recipe.ingredients, ...(recipe.translation?.ingredients ?? [])].entries()) {
                if (!amountReadable(row.amount)) {
                    context.addIssue({ code: 'custom', path: ['recipes', index, 'ingredients', rowIndex], message: `amount not readable: ${row.amount}` });
                }
            }
        });
        const collectionKeys = new Set<string>();
        value.collections.forEach((collection, index) => {
            if (collectionKeys.has(collection.key)) context.addIssue({ code: 'custom', path: ['collections', index, 'key'], message: `twice: ${collection.key}` });
            collectionKeys.add(collection.key);
            collection.entries.forEach((item, entryIndex) => {
                if ('recipe' in item && !keys.has(item.recipe)) {
                    context.addIssue({ code: 'custom', path: ['collections', index, 'entries', entryIndex], message: `no recipe ${item.recipe}` });
                }
            });
        });
    });

export type GiftPackage = z.infer<typeof packageSchema>;
export type PackageRecipe = z.infer<typeof packageRecipeSchema>;

/**
 * Whether an amount is one the cookbook can scale: empty ("Salz"), or a number
 * first ("200 g", "1 ½ EL", "2–3"), never words only ("etwas").
 */
export function amountReadable(amount: string): boolean {
    const value = amount.trim();
    if (value === '') return true;
    // Read the way a saved recipe reads it (lib/ingredientParts): number, then measure.
    const [row] = toStructuredIngredients([{ amount: value, item: 'x' }]);
    return row?.quantity !== null && row?.quantity !== undefined;
}

/** The key under which the page sends what was picked for an entry. */
export function pickKey(collectionKey: string, entryIndex: number): string {
    return `${collectionKey}.${entryIndex}`;
}

/** Reads a file's text; the first problem, in words, or the package. */
export function readPackage(raw: string): { ok: true; value: GiftPackage } | { ok: false; problem: string } {
    let json: unknown;
    try {
        json = JSON.parse(raw);
    } catch {
        return { ok: false, problem: 'not JSON' };
    }
    const parsed = packageSchema.safeParse(json);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return { ok: false, problem: `${issue.path.join('.')}: ${issue.message}` };
    }
    return { ok: true, value: parsed.data };
}
