import type { ReactNode } from 'react';

/**
 * A list with nothing in it, and what to do about that (D2 B11; frontend F20, checklist K8).
 *
 * "Noch keine Sammlungen." on its own was a dead end: nobody could tell whether something was broken, whether they
 * were meant to make one, or who does. So the sentence that says it is empty comes with a second one that says what
 * happens next, and – where there is one – the way there. `hint` is required for that reason.
 * `npm run check:ui-rules` refuses a bare empty sentence styled as one of these.
 */
export default function EmptyState({
    text,
    hint,
    action,
    className = '',
}: {
    text: string;
    /** What happens next, or who does it. */
    hint: string;
    /** A link or button that gets there. */
    action?: ReactNode;
    className?: string;
}) {
    return (
        // The system's empty state (.m-empty): left, one sentence what is next, no confetti.
        <div className={`m-empty ${className}`}>
            <p className="font-medium">{text}</p>
            <p className="m-empty__text">{hint}</p>
            {action && <div className="m-actions">{action}</div>}
        </div>
    );
}
