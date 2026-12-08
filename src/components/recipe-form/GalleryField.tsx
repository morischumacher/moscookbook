'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sayable } from '@/lib/apiMessage';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { looksLikeImage } from '@/lib/imageCompression';
import { uploadPicture } from '@/lib/uploadClient';
import { labelClass } from './formStyles';
import { buttonSecondary } from '@/lib/ui';
import { BusyLabel } from '@/components/ui/Busy';
import Loading from '@/components/ui/Loading';

/** As many as a recipe may have: see `imageUrls` in lib/recipeSchema. */
const MAX_PICTURES = 12;

export default function GalleryField({
    imageUrls,
    title,
    onChange,
    onError,
    ai,
}: {
    imageUrls: string[];
    /** The recipe's name: the stored files are named after it. */
    title?: string;
    onChange: (next: string[]) => void;
    onError: (message: string) => void;
    /**
     * What a picture painted by the AI is of (work #32). Absent when the AI
     * is off: then there is no button at all.
     */
    ai?: { title: string; ingredients: string[] };
}) {
    const t = useTranslations('RecipeForm');
    const [uploading, setUploading] = useState(0);
    const [dragging, setDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    /**
     * Uploads a batch and appends what succeeded.
     *
     * The list is read from a ref rather than from `imageUrls`, because several
     * uploads finish at different moments and each would otherwise append to
     * the list as it was when the batch started — losing every picture but the
     * last.
     */
    const current = useRef(imageUrls);
    current.current = imageUrls;

    const upload = useCallback(
        async (files: File[]) => {
            // Not `type.startsWith('image/')`: an iPhone hands over a HEIC
            // with an empty type often enough that the test on its own dropped
            // real photographs without saying anything.
            // The server takes twelve; more were uploaded and then refused
            // with the whole save.
            const room = Math.max(0, MAX_PICTURES - current.current.length);
            const pictures = files.filter(looksLikeImage);
            const usable = pictures.slice(0, room);
            if (pictures.length > usable.length) onError(t('tooManyPictures', { max: MAX_PICTURES }));
            if (usable.length === 0) return;

            setUploading((count) => count + usable.length);
            if (pictures.length === usable.length) onError('');

            for (const file of usable) {
                try {
                    const result = await uploadPicture(file, '/api/upload', title);

                    if (result.ok) {
                        const next = [...current.current, result.url];
                        current.current = next;
                        onChange(next);
                    } else {
                        onError(
                            result.reason === 'too-large'
                                ? t('uploadTooLarge')
                                : sayable(result.message, t('uploadFailed'))
                        );
                    }
                } finally {
                    setUploading((count) => count - 1);
                }
            }
        },
        [onChange, onError, t, title]
    );

    // Pasting a screenshot straight into the page is the fastest path of all.
    useEffect(() => {
        const onPaste = (event: ClipboardEvent) => {
            const files = Array.from(event.clipboardData?.files ?? []);
            if (files.some((file) => file.type.startsWith('image/'))) {
                event.preventDefault();
                upload(files);
            }
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, [upload]);

    const move = (from: number, to: number) => {
        if (to < 0 || to >= imageUrls.length) return;
        const next = [...imageUrls];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        onChange(next);
    };

    const remove = (index: number) => onChange(imageUrls.filter((_, i) => i !== index));

    const [painting, setPainting] = useState(false);
    const paint = async () => {
        if (!ai || !ai.title.trim()) return;
        if (current.current.length >= MAX_PICTURES) return onError(t('tooManyPictures', { max: MAX_PICTURES }));
        setPainting(true);
        onError('');
        try {
            const res = await fetch('/api/ai/picture', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: ai.title.trim().slice(0, 200), ingredients: ai.ingredients.slice(0, 100) }),
            });
            const data: { url?: string; message?: string } = await res.json().catch(() => ({}));
            if (!res.ok || !data.url) return onError(sayable(data.message, t('uploadFailed')));
            // Read again: an upload may have finished while this was painting.
            if (current.current.length >= MAX_PICTURES) return onError(t('tooManyPictures', { max: MAX_PICTURES }));
            const next = [...current.current, data.url];
            current.current = next;
            onChange(next);
        } catch {
            onError(t('uploadFailed'));
        } finally {
            setPainting(false);
        }
    };

    return (
        <div>
            <label className={labelClass}>{t('images')}</label>

            {imageUrls.length > 0 && (
                <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {imageUrls.map((url, index) => (
                        <li key={url} className="overflow-hidden rounded-lg border border-line">
                            <div className="relative aspect-[4/3]">
                                <Image
                                    src={url}
                                    alt={t('imageNumber', { number: index + 1 })}
                                    fill
                                    className="object-cover"
                                    sizes="200px"
                                />
                                {index === 0 && (
                                    <span className="absolute left-1 top-1 rounded bg-ink px-1.5 py-0.5 text-xs text-page">
                                        {t('coverImage')}
                                    </span>
                                )}
                            </div>

                            {/* Buttons rather than drag handles: dragging a
                                thumbnail with a thumb, on a phone, inside a
                                scrolling form, is a fight nobody wins. */}
                            <div className="flex items-center justify-between px-1 py-1 text-sm">
                                <span className="flex">
                                    <button
                                        type="button"
                                        onClick={() => move(index, index - 1)}
                                        disabled={index === 0}
                                        // disabled-ok: the first picture cannot move earlier
                                        aria-label={t('moveImageEarlier', { number: index + 1 })}
                                        className="px-2 py-1 text-muted disabled:text-faint"
                                    >
                                        ←
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => move(index, index + 1)}
                                        disabled={index === imageUrls.length - 1}
                                        // disabled-ok: the last picture cannot move later
                                        aria-label={t('moveImageLater', { number: index + 1 })}
                                        className="px-2 py-1 text-muted disabled:text-faint"
                                    >
                                        →
                                    </button>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => remove(index)}
                                    aria-label={t('removeImageNumber', { number: index + 1 })}
                                    className="px-2 py-1 text-muted hover:text-danger"
                                >
                                    ✕
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {/*
                A <label> wrapping the file input, not a <div onClick>.
                The drop zone used to be a div with a click handler and a
                `display: none` input inside it — a div cannot be focused, and
                a hidden input cannot either, so adding a picture to a recipe
                was reachable with a mouse or a finger and by nothing else. A
                label is focusable through the control it labels, and `sr-only`
                keeps that control in the accessibility tree instead of
                removing it from the page.

                The drag handlers stay: dropping a file is a pointer gesture by
                nature, and nothing else depends on them.
            */}
            <label
                onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    upload(Array.from(event.dataTransfer.files ?? []));
                }}
                className={`block cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-colors focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/20 ${dragging ? 'border-ink bg-surface' : 'border-control'
                    }`}
            >
                {uploading > 0 ? (
                    <Loading label={t('imageUploading')} className="justify-center py-5" />
                ) : (
                    <p className="py-6 text-sm text-muted">{t('imageDropHint')}</p>
                )}

                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                        upload(Array.from(event.target.files ?? []));
                        event.target.value = '';
                    }}
                />
            </label>

            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
                {/* On a phone this opens the camera directly. */}
                <label className="cursor-pointer text-muted underline underline-offset-4 focus-within:text-ink">
                    {t('takePhoto')}
                    <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(event) => {
                            upload(Array.from(event.target.files ?? []));
                            event.target.value = '';
                        }}
                    />
                </label>
            </div>

            {ai && (
                <div className="mt-3">
                    <button
                        type="button"
                        onClick={() => void paint()}
                        disabled={painting || !ai.title.trim() || imageUrls.length >= MAX_PICTURES}
                        className={buttonSecondary}
                    >
                        <BusyLabel busy={painting} busyText={t('aiPictureBusy')}>
                            {t('aiPicture')}
                        </BusyLabel>
                    </button>
                    {!ai.title.trim() && <p className="mt-1 text-xs text-muted">{t('aiPictureNeedsTitle')}</p>}
                </div>
            )}
        </div>
    );
}
