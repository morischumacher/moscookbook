'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BusyLabel } from '@/components/ui/Busy';
import type { WorkKind } from '@/lib/workItems';
import { buttonSecondary } from '@/lib/ui';

export interface WorkState {
    id: number;
    auto: boolean;
    closed: boolean;
    /** Reported done by the AI, waiting for the admin. */
    done?: boolean;
}

/**
 * The work list, from the row's side: put it on (with an optional note), or
 * take it back off — including when the application put it there by itself.
 * For whoever does the fixing, a person or an assistant.
 */
export default function ShareToWorkList({
    kind,
    id,
    work = null,
    photoCount = 0,
    className = '',
    withHint = false,
    buttonClassName,
    onChange,
}: {
    kind: WorkKind;
    id: number;
    /** Whether the row is on the list already, as the list API reports it. */
    work?: WorkState | null;
    /** Screenshots on the row; offered to publish along, off by default. */
    photoCount?: number;
    className?: string;
    /** The one-line explanation under the button too (in a menu of choices). */
    withHint?: boolean;
    /** Shown as a real button (a class from lib/ui) instead of a text link. */
    buttonClassName?: string;
    /** After it went on the list or came off it, for a list that sorts by that. */
    onChange?: () => void;
}) {
    const t = useTranslations('Work');
    // Says what happens, per kind: a ticket is to be implemented, an inbox
    // item's reading to be improved, an error to be fixed.
    const label = kind === 'ticket' ? t('shareTicket') : kind === 'capture' ? t('shareCapture') : t('share');
    const explain = kind === 'ticket' ? t('shareExplainTicket') : kind === 'capture' ? t('shareExplainCapture') : t('shareExplainError');
    const [state, setState] = useState<WorkState | null>(work);
    const [open, setOpen] = useState(false);
    const [note, setNote] = useState('');
    const [withPhotos, setWithPhotos] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    const share = async () => {
        setBusy(true);
        setFailed(false);
        try {
            const res = await fetch('/api/work-items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind, id, note, withPhotos }),
            });
            if (!res.ok) throw new Error();
            const data = await res.json();
            setState({ id: data.id, auto: false, closed: false, done: false });
            setOpen(false);
            onChange?.();
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    const withdraw = async () => {
        if (!state) return;
        setBusy(true);
        const res = await fetch(`/api/work-items/${state.id}`, { method: 'DELETE' }).catch(() => null);
        setBusy(false);
        if (res?.ok) {
            setState(null);
            onChange?.();
        } else setFailed(true);
    };

    if (state && !state.closed) {
        return (
            <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${className}`}>
                <span className="text-muted">{state.done ? t('sharedDone') : state.auto ? t('sharedAuto') : t('shared')}</span>
                <button type="button" onClick={() => void withdraw()} disabled={busy} className="underline underline-offset-4 text-danger">
                    <BusyLabel busy={busy} align="start">{t('withdraw')}</BusyLabel>
                </button>
            </span>
        );
    }

    if (!open && buttonClassName) {
        return (
            <button type="button" onClick={() => setOpen(true)} className={buttonClassName}>
                {label}
            </button>
        );
    }

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} className={`text-left text-sm ${withHint ? '' : 'underline underline-offset-4'} ${className}`}>
                <span className="block">{label}</span>
                {withHint && <span className="block text-xs text-muted">{explain}</span>}
            </button>
        );
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                void share();
            }}
            className={`flex w-full flex-col gap-2 ${className}`}
        >
            <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t('notePlaceholder')}
                maxLength={1000}
                autoFocus
                className="w-full min-w-0 rounded-lg border border-control bg-transparent px-3 py-2 text-base outline-none focus:border-ink"
            />
            {photoCount > 0 && (
                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={withPhotos} onChange={(event) => setWithPhotos(event.target.checked)} />
                    {t('withPhotos', { count: photoCount })}
                </label>
            )}
            <p className="text-xs text-muted">{explain}</p>
            <p className="text-xs text-faint">{t('publicHint')}</p>
            {buttonClassName ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                    <button type="submit" disabled={busy} className={buttonClassName}>
                        <BusyLabel busy={busy}>{t('shareNow')}</BusyLabel>
                    </button>
                    <button type="button" onClick={() => setOpen(false)} className={buttonSecondary}>
                        {t('cancel')}
                    </button>
                </div>
            ) : (
                <div className="flex gap-4 text-sm">
                    <button type="submit" disabled={busy} className="font-medium underline underline-offset-4">
                        <BusyLabel busy={busy} align="start">{t('shareNow')}</BusyLabel>
                    </button>
                    <button type="button" onClick={() => setOpen(false)} className="text-muted underline underline-offset-4">
                        {t('cancel')}
                    </button>
                </div>
            )}
            {failed && <p className="text-xs text-danger">{t('failed')}</p>}
        </form>
    );
}
