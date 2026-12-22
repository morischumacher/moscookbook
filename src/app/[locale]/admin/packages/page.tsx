import { getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import PackageImport from '@/components/admin/PackageImport';
import { lead, pageContainer, pageHeading, pageTop } from '@/lib/ui';

/**
 * "Lay in a package" (LOOP-3): collections with their recipes, a share link
 * and a QR code each, from one file. Admin only (the proxy's admin paths).
 */
export default async function PackagesPage() {
    const t = await getTranslations('Package');
    // What a collection may show: finished, and not the admins' own.
    const recipes = await prisma.recipe.findMany({
        where: { isDraft: false, onlyMe: false },
        orderBy: { title: 'asc' },
        select: { id: true, title: true },
    });

    return (
        <main className={`${pageContainer} pb-32`}>
            <div className={pageTop}>
                <h1 className={pageHeading}>{t('title')}</h1>
                <p className={`mt-3 ${lead}`}>{t('intro')}</p>
            </div>
            <div className="mt-8">
                <PackageImport recipes={recipes} />
            </div>
        </main>
    );
}
