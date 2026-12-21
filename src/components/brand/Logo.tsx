import AppMark from '@/components/brand/AppMark';
import { APP_NAME } from '@/lib/brand';

/**
 * The app's sign in the momacher system (Loop 2): its mark – "Auster mit Dampf" on a white tile – and its name,
 * like `.m-head` (skill momacher-design §1: in an app, the mark and the name stand at the top; the wordmark
 * "momacher" goes small in the footer). Replaces the old picture logo. `height` is kept for the callers and picks
 * the size of the tile.
 */
export default function Logo({
    height = 28,
    className,
    inherit = false,
}: {
    height?: number;
    className?: string;
    priority?: boolean;
    /** On paper with its own ink (the menu card): take that colour instead of the page's. */
    inherit?: boolean;
}) {
    return (
        <span className={`inline-flex items-center gap-3 ${inherit ? '' : 'text-ink'} ${className ?? ''}`}>
            <AppMark size={height >= 56 ? 'm' : 's'} />
            <span className="text-xl font-semibold tracking-tight">{APP_NAME}</span>
        </span>
    );
}
