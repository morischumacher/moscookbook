'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { BusyLabel } from '@/components/ui/Busy';
import { messageFrom } from '@/lib/apiMessage';
import { readPackage, pickKey, type GiftPackage } from '@/lib/giftPackage';
import { buttonPrimarySmall, buttonSecondary, hint } from '@/lib/ui';

interface Laid {
    key: string;
    title: string;
    status: 'created' | 'exists';
    slug: string;
    missing: number;
    qrUrl: string | null;
}

/**
 * "Lay in a package" (LOOP-3): choose the file, see what is in it, pick the
 * recipes that are already in the cookbook, press once. Collections, new
 * recipes, share links and QR codes are made together (lib/giftPackageDb);
 * the labels are then printed from each collection's page.
 */
export default function PackageImport({ recipes }: { recipes: { id: number; title: string }[] }) {
    const t = useTranslations('Package');
    const [fileName, setFileName] = useState('');
    const [pack, setPack] = useState<GiftPackage | null>(null);
    const [problem, setProblem] = useState('');
    const [picks, setPicks] = useState<Record<string, number>>({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [laid, setLaid] = useState<{ collections: Laid[]; recipesCreated: number } | null>(null);

    const read = async (file: File | undefined) => {
        setPack(null);
        setProblem('');
        setLaid(null);
        setPicks({});
        if (!file) return;
        const result = readPackage(await file.text());
        if (result.ok) setPack(result.value);
        else setProblem(t('unreadable', { problem: result.problem }));
    };

    const lay = async () => {
        if (!pack) return;
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/packages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ package: pack, picks }),
            });
            if (!res.ok) {
                setError(await messageFrom(res, t('failed')));
                return;
            }
            setLaid(await res.json());
        } catch {
            setError(t('failed'));
        } finally {
            setBusy(false);
        }
    };

    const recipeTitle = (key: string) => pack?.recipes.find((recipe) => recipe.key === key)?.title ?? key;

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
                <label className={`${buttonSecondary} cursor-pointer focus-within:ring-2 focus-within:ring-ink`}>
                    {t('chooseFile')}
                    <input
                        type="file"
                        accept=".json,application/json"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            setFileName(file?.name ?? '');
                            void read(file);
                        }}
                        className="sr-only"
                    />
                </label>
                <span className="min-w-0 truncate text-sm text-muted">{fileName || t('noFile')}</span>
            </div>

            {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}

            {pack && !laid && (
                <div className="flex flex-col gap-6">
                    {pack.collections.map((collection) => (
                        <section key={collection.key} className="border-t border-line pt-4">
                            <h2 className="text-lg font-semibold text-ink">{collection.title}</h2>
                            {collection.description && <p className={`mt-1 whitespace-pre-line ${hint}`}>{collection.description}</p>}
                            <ol className="mt-3 flex flex-col gap-2 text-sm">
                                {collection.entries.map((entry, index) => {
                                    const key = pickKey(collection.key, index);
                                    return (
                                        <li key={key} className="flex flex-wrap items-center gap-2">
                                            <span className="tabular-nums text-faint">{index + 1}.</span>
                                            {'recipe' in entry ? (
                                                <span>
                                                    {recipeTitle(entry.recipe)} <span className="text-faint">· {t('fromFile')}</span>
                                                </span>
                                            ) : (
                                                <label className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                                    <span>{entry.pick}:</span>
                                                    <select
                                                        value={picks[key] ?? ''}
                                                        onChange={(event) =>
                                                            setPicks((current) => {
                                                                const next = { ...current };
                                                                const id = Number(event.target.value);
                                                                if (id > 0) next[key] = id;
                                                                else delete next[key];
                                                                return next;
                                                            })
                                                        }
                                                        // 16px, or iOS Safari zooms the page on focus.
                                                        className="min-w-0 max-w-full rounded border border-control bg-transparent px-2 py-1 text-base"
                                                    >
                                                        <option value="">{t('pickNone')}</option>
                                                        {recipes.map((recipe) => (
                                                            <option key={recipe.id} value={recipe.id}>
                                                                {recipe.title}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                            )}
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}

                    <p className={hint}>{t('explainLay', { recipes: pack.recipes.length })}</p>
                    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                    <div>
                        <button type="button" onClick={() => void lay()} disabled={busy} className={buttonPrimarySmall}>
                            <BusyLabel busy={busy} busyText={t('laying')}>
                                {t('lay', { count: pack.collections.length })}
                            </BusyLabel>
                        </button>
                    </div>
                </div>
            )}

            {laid && (
                <div role="status" className="flex flex-col gap-3">
                    <p className="text-sm">{t('done', { recipes: laid.recipesCreated })}</p>
                    <ul className="flex flex-col gap-2 text-sm">
                        {laid.collections.map((collection) => (
                            <li key={collection.key}>
                                <Link href={`/collections/${collection.slug}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
                                    {collection.title}
                                </Link>{' '}
                                <span className="text-muted">
                                    · {collection.status === 'created' ? t('statusCreated') : t('statusExists')}
                                    {collection.missing > 0 && <> · {t('missing', { count: collection.missing })}</>}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p className={hint}>{t('toLabels')}</p>
                </div>
            )}
        </div>
    );
}
