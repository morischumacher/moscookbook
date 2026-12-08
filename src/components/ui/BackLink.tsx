import { Link } from '@/i18n/routing';

/**
 * "← Sammlungen" at the top of a page one level down (D6 R1-4, frontend F11). The recipe had its way back; the
 * collection, the menu and the blog entry had only the browser's. Same look as the recipe's BackToList.
 */
export default function BackLink({ href, label }: { href: string; label: string }) {
    return (
        <Link
            href={href}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline print:hidden"
        >
            <span aria-hidden="true">←</span> {label}
        </Link>
    );
}
