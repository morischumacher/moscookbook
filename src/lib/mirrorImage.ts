import { put } from '@vercel/blob';
import { isSafePublicUrl } from './privateAddress';
import { readCapped, safeFetch } from './safeFetch';
import { isOurs } from './blobCleanup';
import { slugify } from './recipe';

/**
 * Copies an imported image into our own Blob store.
 *
 * Necessary, not just nice: next/image only renders hosts listed in
 * next.config, so a foreign image URL taken from an imported page would break
 * the recipe page. Mirroring also means recipes keep working when the source
 * site removes the file.
 *
 * Returns an empty string on any failure — an imported recipe without a
 * picture is fine, a failed import is not.
 */

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

const ALLOWED_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
]);

const EXTENSIONS: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
};

export async function mirrorImageToBlob(sourceUrl: string, title?: string): Promise<string> {
    // Already ours — a screenshot read by the model is its own picture. Copying
    // it wrote a second file and orphaned the first.
    if (sourceUrl && isOurs(sourceUrl)) return sourceUrl;
    if (!sourceUrl || !isSafePublicUrl(sourceUrl)) return '';

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        // Every hop re-checked; see lib/safeFetch.
        const response = await safeFetch(sourceUrl, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; moscookbook-import/1.0)' },
        });

        if (!response.ok) return '';

        const contentType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
        if (!ALLOWED_TYPES.has(contentType)) return '';

        const declaredLength = Number(response.headers.get('content-length') ?? '0');
        if (declaredLength > MAX_IMAGE_BYTES) return '';

        const { bytes: buffer, truncated } = await readCapped(response, MAX_IMAGE_BYTES);
        if (buffer.byteLength === 0 || truncated) return '';

        const safeTitle = title && title.trim() ? slugify(title.trim()) : '';
        const filename = safeTitle ? `${safeTitle}_${Date.now()}.${EXTENSIONS[contentType]}` : `imported_${Date.now()}.${EXTENSIONS[contentType]}`;

        const blob = await put(filename, buffer, {
            access: 'public',
            contentType,
            // Not guessable, and no two uploads in one millisecond overwrite each other (D3 #6).
            addRandomSuffix: true,
        });

        return blob.url;
    } catch {
        return '';
    } finally {
        clearTimeout(timeout);
    }
}
