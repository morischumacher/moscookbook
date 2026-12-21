import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { resolveQrCode } from '@/lib/qrLinkDb';
import { Link } from '@/i18n/routing';
import Logo from '@/components/brand/Logo';
import { lead, pageContainer, pageHeading, pageTop } from '@/lib/ui';

/**
 * Where `/q/<code>` sends a code that opens nothing (LOOP-3).
 *
 * Unknown, deleted and taken back look the same here, so a code says nothing
 * about what used to be behind it. If the code works again by the time this
 * page loads, it goes on — the short route and this page share one decision
 * (lib/qrLink).
 */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'Qr' });
    return { title: t('goneTitle'), robots: { index: false, follow: false, nocache: true } };
}

export default async function QrGonePage({ params }: { params: Promise<{ locale: string; code: string }> }) {
    const { locale, code } = await params;
    const destination = await resolveQrCode(code);
    if (destination) redirect(`/${locale}/${destination}`);

    const t = await getTranslations('Qr');
    return (
        <main className={`${pageContainer} pb-32`}>
            <div className={`${pageTop} flex flex-col items-center gap-4 text-center`}>
                <Logo height={32} />
                <h1 className={pageHeading}>{t('goneTitle')}</h1>
                <p className={`max-w-md ${lead}`}>{t('goneBody')}</p>
                <Link href="/login" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
                    {t('goneLogin')}
                </Link>
            </div>
        </main>
    );
}
