import LoaderMark from './LoaderMark';
import styles from './Loading.module.css';

/**
 * Something is happening, said in one place: the L2 oyster growing (components/brand/OysterGrow) and what is
 * loading, in words – "loading" alone is the least useful word available.
 *
 * It shows after 300 ms (Loading.module.css), so a fast answer never flashes it; a client component that swaps it
 * for content keeps it at least 600 ms with useLoaderHold. Pages' loading.tsx use it unchanged.
 *
 * `role="status"` rather than `aria-live` by hand: announced once when it appears, which is right for something
 * that says one thing and then goes away.
 */
export default function Loading({
    label,
    /** What is doing the work, when it is not us – a provider's wait costs money and can come back empty. */
    model,
    size = 28,
    className,
}: {
    label: string;
    model?: string | null;
    size?: number;
    className?: string;
}) {
    return (
        <div role="status" className={`${styles.appear} flex items-center gap-3 text-muted ${className ?? ''}`}>
            <LoaderMark size={size} />
            <span className="text-sm leading-snug">
                {label}
                {model && (
                    <span className="font-mono font-normal mt-0.5 block text-xs uppercase tracking-widest text-faint">
                        {model}
                    </span>
                )}
            </span>
        </div>
    );
}
