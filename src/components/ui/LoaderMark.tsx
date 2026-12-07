import Oyster from '@/components/brand/Oyster';
import OysterGrow from '@/components/brand/OysterGrow';
import styles from './Loading.module.css';

/** The moving oyster and, for reduced motion, the still one; decorative – the words beside it say what happens. */
/**
 * `accent` where it stands alone; `inherit` inside a button, whose own text colour is the one with contrast on it
 * (an orange mark on a greyed-out button was barely there).
 */
export default function LoaderMark({ size, tone = 'accent' }: { size: number; tone?: 'accent' | 'inherit' }) {
    return (
        <span
            className={`inline-flex shrink-0 ${tone === 'accent' ? 'text-accent' : ''}`}
            aria-hidden="true"
            data-loader=""
        >
            <span className={`${styles.anim} inline-flex`}>
                <OysterGrow size={size} />
            </span>
            <span className={styles.still} data-loader-still="">
                <Oyster size={size} />
            </span>
        </span>
    );
}
