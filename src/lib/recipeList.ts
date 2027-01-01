/** How the list of recipes may be ordered. Anything else in an old address ("views", "forgotten") is the book's own order. */
export const LIST_ORDERS = ['recent', 'rating'] as const;
export type ListOrder = (typeof LIST_ORDERS)[number];

export function listOrder(value: string): ListOrder | null {
    return LIST_ORDERS.find((order) => order === value) ?? null;
}

/** How many of the newest stand above the chapters, and from how many recipes on that is worth a section. */
export const NEWEST = 3;
export const NEWEST_FROM = 8;
