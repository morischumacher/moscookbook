import { conventionalRows } from './ingredientShape';

/**
 * Rows as the form shows them, wherever they come from — an inbox draft, the
 * form's own import, a translation, the archive: each ingredient written the
 * cookbook's one way ("minced garlic" → "Garlic, minced", lib/ingredientShape).
 *
 * The amounts stay exactly as the source wrote them, cups and ounces too: the
 * recipe page shows them in grams and millilitres (lib/units toMetric), and
 * the form offers to convert a row — what was written is never lost to a
 * conversion nobody asked for. Headings stay as they are; safe to run twice.
 */
export function formReadyRows<T extends { amount: string; item: string }>(rows: T[]): T[] {
    return conventionalRows(rows);
}
