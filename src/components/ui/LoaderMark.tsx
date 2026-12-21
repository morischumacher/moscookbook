/**
 * The one waiting sign (M16 E1, PLAN §5 L2): the moving mark, and the still one for reduced motion. Ink, not orange
 * – orange is the square in the mark, and nothing else in it (skill momacher-design §1).
 */
import MarkGrow, { MarkStill } from '@/components/brand/MarkGrow';
import styles from './Loading.module.css';

export default function LoaderMark({ size, tone = 'ink' }: { size: number; tone?: 'ink' | 'inherit' }) {
    return (
        <span className={`inline-flex shrink-0 ${tone === 'ink' ? 'text-ink' : ''}`} aria-hidden="true" data-loader="">
            <span className={styles.anim}>
                <MarkGrow size={size} />
            </span>
            <span className={styles.still} data-loader-still="">
                <MarkStill size={size} />
            </span>
        </span>
    );
}
