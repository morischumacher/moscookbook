/**
 * Where the recipe list was, filters and search included, so "← Rezepte" on a recipe goes back to it (D2 B15,
 * frontend F11). Per tab (sessionStorage), and only a path of this site: what is read back is checked again, because
 * anything in storage can have been written by something else.
 */
export const LIST_KEY = 'cookbook:list';

/** A path on this site in the form the list has – `/de`, `/en?search=…` – or null. */
export function listPath(value: string | null): string | null {
    if (!value) return null;
    // One leading slash and a locale: never `//host`, never a scheme, never a path elsewhere on the site.
    return /^\/(de|en)(\?[^#\s]*)?$/.test(value) ? value : null;
}
