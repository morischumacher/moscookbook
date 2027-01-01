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

/** Where in the list a recipe was opened from, and the sign that "← Rezepte" was pressed and not a link to the start. */
export const LIST_SPOT_KEY = 'cookbook:list-spot';
export const LIST_RETURN_KEY = 'cookbook:list-return';

/** The remembered spot, if it is one in the list at `path`. Read with the same mistrust as the path. */
export function listSpot(value: string | null, path: string): { top: number; row: string } | null {
    if (!value) return null;
    try {
        const spot: unknown = JSON.parse(value);
        if (typeof spot !== 'object' || spot === null) return null;
        const { path: of, top, row } = spot as Record<string, unknown>;
        if (of !== path || typeof top !== 'number' || !Number.isFinite(top) || top < 0) return null;
        return { top, row: typeof row === 'string' ? row : '' };
    } catch {
        return null;
    }
}
