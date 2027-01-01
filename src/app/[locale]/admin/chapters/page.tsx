import { getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import PageHeader from '@/components/admin/PageHeader';
import ChapterList from '@/components/admin/ChapterList';
import { asChapter, suggestChapter } from '@/lib/chapters';
import { pageContainer } from '@/lib/ui';

/** Which chapter each recipe stands in: suggested by its categories, confirmed here (lib/chapters). */
export default async function ChaptersPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations('Admin');
    const rows = await prisma.recipe.findMany({
        where: { isDraft: false },
        orderBy: { title: 'asc' },
        select: { id: true, title: true, slug: true, chapter: true, categories: true, translations: { where: { locale }, select: { title: true } } },
    });

    return (
        <main className={`${pageContainer} pb-32`}>
            <PageHeader title={t('chapters')} intro={t('chaptersIntro')} />
            <ChapterList
                recipes={rows.map((row) => ({
                    id: row.id,
                    title: row.translations[0]?.title || row.title,
                    slug: row.slug,
                    chapter: asChapter(row.chapter),
                    suggestion: suggestChapter(row.categories),
                }))}
            />
        </main>
    );
}
