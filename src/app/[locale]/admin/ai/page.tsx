import { getTranslations } from 'next-intl/server';
import AiKeys from '@/components/admin/AiKeys';
import SiteProfiles from '@/components/admin/SiteProfiles';
import ConnectAi from '@/components/admin/ConnectAi';
import PageHeader from '@/components/admin/PageHeader';
import { pageContainer } from '@/lib/ui';
import { Link } from '@/i18n/routing';

/**
 * The AI screen.
 *
 * Thin on purpose: everything on it changes in response to a button, so the
 * whole of it is the client component. What is here is the heading, the
 * explanation, and the one sentence that the rest of the page is built around
 * — that none of this is required, and the cookbook works with all of it empty.
 */
export default async function AdminAiPage() {
    const t = await getTranslations('Ai');
    const tTokens = await getTranslations('Tokens');

    return (
        <main className={`${pageContainer} pb-32`}>
            {/* This page was missed when the other seven were brought onto one
                header, and it still carried a back link to the devices page —
                which is exactly the "some have one and some do not" the
                unification was for. */}
            <PageHeader title={t('title')} intro={t('intro')} />

            <Link href="/admin/ai/usage" className="mb-8 inline-flex min-h-11 items-center text-sm underline underline-offset-4">
                {tTokens('openDashboard')}
            </Link>

            <AiKeys />
            <SiteProfiles />
            {/* The task list for an AI that works on the code: its link, brief and key. */}
            <ConnectAi />
        </main>
    );
}
