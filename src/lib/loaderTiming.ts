/**
 * When the loader shows (PLAN §5 L2, checklist E1): not for a wait under 300 ms – a flash is worse than nothing –
 * and once it shows, for at least 600 ms, so it is never a flicker. The numbers are the homebase's
 * (`--mos-loader-delay`, `--mos-loader-min` in vendor/mos-design/tokens.css; tests/loader.test.ts compares them).
 */
export const LOADER_DELAY_MS = 300;
export const LOADER_MIN_MS = 600;

/** Whether the loader is on screen at `now`, for work that started at `startedAt` and ended at `endedAt` (or not yet). */
export function loaderShown(startedAt: number, endedAt: number | null, now: number): boolean {
    if (now - startedAt < LOADER_DELAY_MS) return false;
    if (endedAt === null) return true;
    if (endedAt - startedAt < LOADER_DELAY_MS) return false;
    const hideAt = Math.max(endedAt, startedAt + LOADER_DELAY_MS + LOADER_MIN_MS);
    return now < hideAt;
}
