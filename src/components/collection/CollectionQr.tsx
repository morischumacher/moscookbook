'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import Sheet from '@/components/ui/Sheet';
import { messageFrom } from '@/lib/apiMessage';
import { qrLabelSvg, qrSvg, CAPTION_MAX, labelHeight, LABEL_CODE_SHARE } from '@/lib/qrSvg';
import { QR_FORMS, QR_SIZES_CM, pngWidth, type QrForm, type QrSizeCm } from '@/lib/qrOptions';
import { buttonPrimarySmall, chip, hint } from '@/lib/ui';

/**
 * The QR code for a shared collection: a label or a bare code, to download or
 * print (LOOP-3). Admin only, and only while the collection has a share link —
 * the code opens that link.
 *
 * The code itself comes from the server (`/api/collections/<id>/qr`, the same
 * one every time); the drawing is made here from it with lib/qrSvg, so the
 * preview, the SVG, the PNG and the printed page are one and the same picture.
 * `check:qr` reads every combination offered here back.
 */
export default function CollectionQr({ id, title }: { id: number; title: string }) {
    const t = useTranslations('Qr');
    const [open, setOpen] = useState(false);

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className="text-sm underline underline-offset-4">
                {t('button')}
            </button>
            {open && <QrSheet id={id} title={title} onClose={() => setOpen(false)} />}
        </>
    );
}

function fileName(title: string, extension: string): string {
    const base = title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return `qr-${base || 'sammlung'}.${extension}`;
}

function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function QrSheet({ id, title, onClose }: { id: number; title: string; onClose: () => void }) {
    const t = useTranslations('Qr');
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [form, setForm] = useState<QrForm>('label');
    const [caption, setCaption] = useState(title.slice(0, CAPTION_MAX));
    const [showKind, setShowKind] = useState(true);
    const [logo, setLogo] = useState(true);
    const [size, setSize] = useState<QrSizeCm>(5);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const res = await fetch(`/api/collections/${id}/qr`, { method: 'POST' });
                if (!res.ok) {
                    if (!cancelled) setError(await messageFrom(res, t('failed')));
                    return;
                }
                const body = (await res.json()) as { url: string };
                if (!cancelled) setUrl(body.url);
            } catch {
                if (!cancelled) setError(t('failed'));
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [id, t]);

    const options = useMemo(
        () => ({
            logo,
            caption: form === 'label' ? caption.trim() : '',
            kind: form === 'label' && showKind ? t('kind') : '',
        }),
        [logo, caption, form, showKind, t]
    );

    /** The drawing at its printed size (mm): the size names the code's side. */
    const svgAt = (widthMm?: number) =>
        url
            ? form === 'label'
                ? qrLabelSvg(url, { ...options, widthMm, title })
                : qrSvg(url, { logo, widthMm, title })
            : '';

    const preview = svgAt();

    const saveSvg = () =>
        download(new Blob([svgAt(size * 10)], { type: 'image/svg+xml' }), fileName(caption || title, 'svg'));

    const savePng = async () => {
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgAt())}`;
        await image.decode();
        const width = Math.round(pngWidth(size) / (form === 'label' ? LABEL_CODE_SHARE : 1));
        const height = Math.round(form === 'label' ? (width * labelHeight(options)) / 100 : width);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(image, 0, 0, width, height);
        canvas.toBlob((blob) => blob && download(blob, fileName(caption || title, 'png')), 'image/png');
    };

    const print = () => {
        const page = window.open('', '_blank');
        if (!page) return;
        page.document.write(
            `<!doctype html><html><head><meta charset="utf-8"><title>${t('printTitle')}</title>` +
                // look-ok: a page for the printer in its own window – paper, not the app
                `<style>@page{margin:15mm}body{margin:0}svg{display:block}</style></head>` +
                `<body>${svgAt(size * 10)}</body></html>`
        );
        page.document.close();
        page.focus();
        page.print();
    };

    return (
        <Sheet title={t('title')} onClose={onClose}>
            <div className="flex flex-col gap-5">
                <p role="note" className="rounded-lg border border-line p-3 text-sm text-ink">
                    {t('warning')}
                </p>

                {error && (
                    <p
                        role="alert"
                        className="rounded-lg border border-danger-line bg-danger-surface p-3 text-sm text-danger"
                    >
                        {error}
                    </p>
                )}

                {/* Always on white, also in dark mode: some cameras do not read a light code on dark. Tailwind's `white`
                    is not in the config any more (Loop 2, only roles); on-scrim is the one role that is white in both
                    schemes. */}
                <div className="flex justify-center rounded-lg bg-on-scrim p-4">
                    {preview ? (
                        <div
                            className="w-48"
                            data-testid="qr-preview"
                            data-url={url ?? ''}
                            // Our own drawing (lib/qrSvg), every text in it escaped there.
                            dangerouslySetInnerHTML={{ __html: preview }}
                        />
                    ) : (
                        !error && <p className={hint}>{t('making')}</p>
                    )}
                </div>

                <fieldset>
                    <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{t('form')}</legend>
                    <div className="flex flex-wrap gap-2">
                        {QR_FORMS.map((option) => (
                            <label key={option} className={chip(form === option)}>
                                <input
                                    type="radio"
                                    name="qr-form"
                                    value={option}
                                    checked={form === option}
                                    onChange={() => setForm(option)}
                                    className="sr-only"
                                />
                                {t(`form_${option}`)}
                            </label>
                        ))}
                    </div>
                </fieldset>

                {form === 'label' && (
                    <div className="flex flex-col gap-3">
                        <label className="flex flex-col gap-1 text-sm">
                            <span className="text-xs font-bold uppercase tracking-widest text-muted">
                                {t('caption')}
                            </span>
                            <input
                                type="text"
                                value={caption}
                                maxLength={CAPTION_MAX}
                                onChange={(event) => setCaption(event.target.value)}
                                aria-describedby="qr-caption-hint"
                                // 16px, or iOS Safari zooms the page on focus.
                                className="w-full min-w-0 rounded border border-control bg-transparent px-2 py-1 text-base"
                            />
                            <span id="qr-caption-hint" className={hint}>
                                {t('captionHint', { max: CAPTION_MAX })}
                            </span>
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={showKind}
                                onChange={(event) => setShowKind(event.target.checked)}
                                className="h-4 w-4"
                            />
                            {t('showKind')}
                        </label>
                    </div>
                )}

                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={logo}
                        onChange={(event) => setLogo(event.target.checked)}
                        className="h-4 w-4"
                    />
                    {t('logo')}
                </label>

                <fieldset>
                    <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{t('size')}</legend>
                    <div className="flex flex-wrap gap-2">
                        {QR_SIZES_CM.map((option) => (
                            <label key={option} className={chip(size === option)}>
                                <input
                                    type="radio"
                                    name="qr-size"
                                    value={option}
                                    checked={size === option}
                                    onChange={() => setSize(option)}
                                    className="sr-only"
                                />
                                {t('sizeCm', { cm: option })}
                            </label>
                        ))}
                    </div>
                    <p className={`mt-2 ${hint}`}>{t('sizeHint')}</p>
                </fieldset>

                {/* Only once there is a code: the preview above says it is being made. */}
                {url && (
                    <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
                        <button type="button" onClick={saveSvg} className={buttonPrimarySmall}>
                            {t('downloadSvg')}
                        </button>
                        <button
                            type="button"
                            onClick={() => void savePng()}
                            className="text-sm underline underline-offset-4"
                        >
                            {t('downloadPng')}
                        </button>
                        <button type="button" onClick={print} className="text-sm underline underline-offset-4">
                            {t('print')}
                        </button>
                    </div>
                )}
            </div>
        </Sheet>
    );
}
