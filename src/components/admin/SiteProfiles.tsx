'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import InlineConfirm from '@/components/ui/InlineConfirm';
import Disclosure from '@/components/ui/Disclosure';
import { formatDate } from '@/lib/formatDate';
import { messageFrom, sayable } from '@/lib/apiMessage';
import { buttonSecondary, lead } from '@/lib/ui';
import { BusyLabel } from '@/components/ui/Busy';
import { useFieldCheck } from '@/components/ui/useFieldCheck';
import EmptyState from '@/components/ui/EmptyState';

/**
 * The sites the cookbook has worked out how to read.
 *
 * Mostly this list fills itself: importing from a new site teaches it one, and
 * nobody has to come here. The screen exists for the two moments when the
 * automatic path is not enough.
 *
 * **A site has changed.** The automatic recovery works — three bad imports and
 * the site is re-learned — but three bad imports is a slow way to say
 * something you can already see. "Neu lernen" says it in one press.
 *
 * **A site is about to be used a lot.** Teaching it once, deliberately, before
 * importing ten recipes from it beats discovering on the eleventh that the
 * first ten each cost a model call.
 *
 * The strategies are shown rather than summarised, folded away behind a
 * disclosure. A profile is the one thing here written by a model and followed
 * afterwards without anybody looking, so being able to look is the point —
 * "Zutaten: die Liste unter der Überschrift *Ingredients*" is a sentence
 * anybody can check against the actual page.
 */

interface Strategy {
    kind: 'meta' | 'jsonLd' | 'listAfterHeading' | 'textAfterHeading' | 'selector';
    property?: string;
    path?: string;
    heading?: string;
    selector?: string;
    take?: 'text' | 'each';
}

interface Profile {
    host: string;
    profile: Record<string, Strategy> | null;
    learnedFrom: string;
    learnedBy: string;
    learnedAt: string;
    usedAt: string | null;
    failures: number;
    stale: boolean;
    lastError: string | null;
}

/** Where the imports came from (lib/captureSources). */
interface Source {
    key: string;
    web: boolean;
    count: number;
    rules: number;
    ai: number;
    last: string;
    example: string | null;
}

export default function SiteProfiles() {
    const t = useTranslations('SiteProfiles');
    const fields = useFieldCheck();
    const locale = useLocale();

    const [profiles, setProfiles] = useState<Profile[] | null>(null);
    const [sources, setSources] = useState<Source[]>([]);
    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);

    const load = useCallback(async () => {
        const response = await fetch('/api/site-profiles');
        if (!response.ok) {
            setProfiles([]);
            return;
        }
        const data = (await response.json()) as { profiles: Profile[]; sources?: Source[] };
        setProfiles(data.profiles);
        setSources(data.sources ?? []);
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function learn(target: string) {
        if (target.trim() === '') return;

        setBusy(true);
        setMessage(null);

        try {
            const response = await fetch('/api/site-profiles', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ url: target }),
            });

            const data = (await response.json()) as { learned?: boolean; message?: string };

            /*
             * A refusal is not an error, and the difference matters on screen.
             * "Nicht gelernt: das Profil fand 40% der Zutaten" means the check
             * worked, which is the feature behaving correctly — showing it in
             * red next to a broken-plug icon would teach the wrong lesson.
             */
            setMessage({
                good: response.ok && data.learned === true,
                text: sayable(data.message, t('failed')),
            });

            if (response.ok) {
                setUrl('');
                await load();
            }
        } catch {
            setMessage({ good: false, text: t('failed') });
        } finally {
            setBusy(false);
        }
    }

    async function forget(host: string) {
        // The response was never looked at, so a refused delete reloaded an
        // unchanged list — which is what a successful one looks like too.
        try {
            const response = await fetch(`/api/site-profiles/${encodeURIComponent(host)}`, {
                method: 'DELETE',
            });
            if (!response.ok) {
                setMessage({ good: false, text: await messageFrom(response, t('failed')) });
                return;
            }
        } catch {
            setMessage({ good: false, text: t('failed') });
            return;
        }
        await load();
    }

    /** "die Liste unter der Überschrift «Ingredients»", in words. */
    function describe(field: string, strategy: Strategy): string {
        const where =
            strategy.kind === 'meta'
                ? t('viaMeta', { property: strategy.property ?? '' })
                : strategy.kind === 'jsonLd'
                    ? t('viaJsonLd', { path: strategy.path ?? '' })
                    : strategy.kind === 'listAfterHeading'
                        ? t('viaList', { heading: strategy.heading ?? '' })
                        : strategy.kind === 'textAfterHeading'
                            ? t('viaText', { heading: strategy.heading ?? '' })
                            : t('viaSelector', { selector: strategy.selector ?? '' });

        return `${t(`field_${field}`)}: ${where}`;
    }

    return (
        <section className="mt-14">
            <h2 className="mb-2 text-xl font-bold tracking-tight">{t('title')}</h2>
            <p className={`mb-6 ${lead}`}>{t('intro')}</p>

            <form {...fields.formProps}
                className="mb-6 flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!fields.check()) return;
                    void learn(url);
                }}
            >
                <label className="min-w-[16rem] flex-1">
                    <span className="mb-1 block text-sm text-muted">{t('urlLabel')}</span>
                    <input
                        id="site-url"
                        type="url"
                        value={url}
                        onChange={(event) => setUrl(event.target.value)}
                        placeholder="https://…"
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full rounded-lg border border-control bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-ink"
                        required
                        {...fields.field('site-url')}
                    />
                </label>
                <button type="submit" className={buttonSecondary} disabled={busy}>
                    <BusyLabel busy={busy} busyText={t('learning')}>{t('learn')}</BusyLabel>
                </button>
                {fields.message('site-url')}
            </form>

            {message && (
                <p className={`mb-6 text-sm ${message.good ? 'text-accent-text' : 'text-muted'}`}>
                    {message.text}
                </p>
            )}

            {profiles === null ? null : profiles.length === 0 ? (
                <EmptyState text={t('none')} hint={t('noneHint')} />
            ) : (
                <ul className="flex flex-col gap-4">
                    {profiles.map((entry) => (
                        <li key={entry.host} className="rounded-xl border border-control p-4">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className="font-mono text-sm font-semibold">{entry.host}</span>
                                <span className="text-sm text-muted">
                                    {t('learnedOn', {
                                        date: formatDate(entry.learnedAt, locale),
                                        by: entry.learnedBy,
                                    })}
                                </span>
                            </div>

                            {entry.stale ? (
                                <p className="mt-2 text-sm text-danger">{t('stale')}</p>
                            ) : entry.failures > 0 ? (
                                <p className="mt-2 text-sm text-muted">
                                    {t('failures', { count: entry.failures })}
                                </p>
                            ) : null}

                            {entry.profile && (
                                <div className="mt-3">
                                    <Disclosure title={t('howItReads')}>
                                    <ul className="flex flex-col gap-1 font-serif text-sm text-muted">
                                        {Object.entries(entry.profile).map(([field, strategy]) => (
                                            <li key={field}>{describe(field, strategy)}</li>
                                        ))}
                                    </ul>
                                    </Disclosure>
                                </div>
                            )}

                            <div className="mt-3 flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    className="text-sm underline underline-offset-4 disabled:text-faint"
                                    disabled={busy}
                                    onClick={() => void learn(entry.learnedFrom)}
                                >
                                    {t('relearn')}
                                </button>
                                <InlineConfirm
                                    label={t('forget')}
                                    confirmLabel={t('forgetConfirm')}
                                    destructive
                                    onConfirm={() => void forget(entry.host)}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {/*
                Every place the imports came from, and why it is or is not
                above (work #41): "nothing learned" was only explained, never
                shown against what had actually been imported.
            */}
            {sources.length > 0 && (
                <div className="mt-10">
                    <h3 className="mb-1 text-base font-bold">{t('sourcesTitle')}</h3>
                    <p className="mb-4 text-sm text-muted">{t('sourcesIntro')}</p>
                    <ul className="divide-y divide-line border-y border-line">
                        {sources.map((source) => {
                            const learned = source.web && (profiles ?? []).some((entry) => entry.host === source.key && !entry.stale);
                            const why = learned
                                ? t('whyLearned')
                                : source.web
                                  ? source.ai === 0
                                      ? t('whyMarkup')
                                      : t('whyNotYet')
                                  : t.has(`why_${source.key}`)
                                    ? t(`why_${source.key}`)
                                    : t('whyOther');
                            return (
                                <li key={source.key} className="py-3">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                        <span className={source.web ? 'font-mono text-sm font-semibold' : 'text-sm font-semibold'}>
                                            {source.web ? source.key : t.has(`channel_${source.key}`) ? t(`channel_${source.key}`) : source.key}
                                        </span>
                                        <span className="text-xs text-muted">{t('sourceCount', { count: source.count, rules: source.rules, ai: source.ai })}</span>
                                    </div>
                                    <p className="mt-1 text-sm text-muted">{why}</p>
                                    {source.web && !learned && source.ai > 0 && source.example && (
                                        <button
                                            type="button"
                                            className="mt-1 min-h-11 text-sm underline underline-offset-4 disabled:text-faint"
                                            disabled={busy}
                                            onClick={() => void learn(source.example!)}
                                        >
                                            {t('learn')}
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </section>
    );
}
