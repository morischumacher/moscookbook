import { permanentRedirect } from 'next/navigation';
import { LEGAL_ON_HOMEBASE, homebaseLegalUrl } from '@/lib/legal';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { lead, pageContainer, pageHeading, pageTop } from '@/lib/ui';
import { APP_NAME } from '@/lib/brand';

/**
 * What this site does with data, said in the order somebody would ask.
 *
 * Short, because there is genuinely little to say, and the shortness is the
 * result of decisions rather than of leaving things out: no analytics, no tag
 * manager, no embedded fonts, no advertising, no third-party script of any
 * kind. One cookie, for staying signed in. The error log records a path and a
 * message and neither an address nor an account. Rate-limit rows hold an IP
 * for minutes and are swept.
 *
 * A privacy notice that lists eleven processors and a consent banner is what a
 * site looks like when nobody made those decisions. This one is four sections
 * because the site is four sections' worth of data.
 *
 * Kept as translation keys rather than prose in the markup so that the German
 * and the English say the same thing — which for this document is not a
 * nicety. `npm run check:messages` refuses a key that exists in one language
 * and not the other, so a section cannot quietly go missing from one of them.
 */
export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'Legal' });
    return { title: `${t('privacyTitle')} — ${APP_NAME}` };
}

/** The sections, in the order the questions come. */
const SECTIONS = [
    'controller',
    'whatData',
    'why',
    'cookies',
    'processors',
    'retention',
    'rights',
] as const;

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
    // Once the homebase holds it (B4), the old address forwards there, same language.
    if (LEGAL_ON_HOMEBASE) permanentRedirect(homebaseLegalUrl('privacy', (await params).locale));
    const t = await getTranslations('Legal');

    return (
        <main className={`${pageContainer} ${pageTop} pb-32`}>
            <h1 className={pageHeading}>{t('privacyTitle')}</h1>

            <p className={`mt-8 ${lead}`}>{t('privacyIntro')}</p>

            <div className="mt-10 flex flex-col gap-8">
                {SECTIONS.map((section) => (
                    <section key={section}>
                        <h2 className="font-mono font-normal text-xs uppercase tracking-widest text-faint">
                            {t(`${section}Title`)}
                        </h2>
                        <p className="mt-2 leading-relaxed text-ink">
                            {t(`${section}Body`)}
                        </p>
                    </section>
                ))}
            </div>

            <p className="mt-10 text-sm leading-relaxed text-muted">{t('privacyUpdated')}</p>
        </main>
    );
}
