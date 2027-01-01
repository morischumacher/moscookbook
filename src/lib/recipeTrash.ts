/**
 * The trash: a deleted recipe is put aside, not destroyed, until somebody
 * says "for good" there.
 *
 * In the trash a recipe is a draft with `deletedAt` set. Every page, search,
 * link and suggestion already leaves drafts out, so none of them can forget
 * the trash; only what works with drafts too has to ask for `deletedAt: null`
 * (tests/recipeTrash.test.ts goes through every query). What it was before is
 * kept in `deletedDraft`, and its rows — ingredients, pictures, cooking notes,
 * places in collections and menus — stay as they are.
 *
 * Its address is given back at once ("laksa" → "laksa~12"), so a new recipe
 * may have it. "~" cannot be in an address somebody chose.
 */
export const trashedSlug = (slug: string, id: number): string => (slug.includes('~') ? slug : `${slug}~${id}`);

export const originalSlug = (slug: string): string => slug.replace(/~\d+$/, '');
