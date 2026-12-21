import type { Prisma } from '@prisma/client';

/**
 * A recipe read through a collection's share link: `/c/<token>/r/<slug>`.
 *
 * The link to a collection is a permission to read what is in it — the whole
 * recipe, not only its name and picture. That is what a jar with a QR code on
 * it needs: whoever got the chilli oil should be able to read how it is made
 * and what to cook with it, without an account, while the recipe's own address
 * stays as private as it was.
 *
 * The permission is the pair (token, membership), checked in one query:
 *
 * - the token is the collection's current one — a revoked or replaced link
 *   finds nothing;
 * - the recipe is in *that* collection right now — taken out, it is gone from
 *   the link too, and a slug from somewhere else in the cookbook finds nothing;
 * - never a draft, never an "only me" recipe, the same two the collection page
 *   leaves out (lib/collectionQuery).
 *
 * Everything that does not pass is the same 404, so the link cannot be used to
 * find out which other recipes exist.
 */

/** The shape a share token has (lib/shareToken: 16 random bytes, base64url). */
export const SHARE_TOKEN_SHAPE = /^[A-Za-z0-9_-]{16,64}$/;

/** The shape a recipe slug has (lib/recipeSchema writes lowercase words and hyphens). */
const SLUG_SHAPE = /^[a-z0-9][a-z0-9-]{0,199}$/;

/**
 * The filter for the one recipe, or null when the address cannot be one — in
 * which case the database is not asked.
 */
export function recipeViaCollectionWhere(token: string, slug: string): Prisma.RecipeWhereInput | null {
    if (!SHARE_TOKEN_SHAPE.test(token) || !SLUG_SHAPE.test(slug)) return null;
    return {
        slug,
        isDraft: false,
        onlyMe: false,
        collections: { some: { collection: { shareToken: token } } },
    };
}

/** The address of a recipe inside a shared collection, without the site and locale. */
export function collectionRecipePath(token: string, slug: string): string {
    return `c/${token}/r/${slug}`;
}
