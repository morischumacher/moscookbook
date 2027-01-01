import { getTranslations } from 'next-intl/server';
import prisma from '@/lib/prisma';
import DeleteRecipeButton from '@/components/DeleteRecipeButton';
import PageHeader from '@/components/admin/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/formatDate';
import { pageContainer } from '@/lib/ui';

/** Deleted recipes, last deleted first: back to where they were, or gone for good (lib/recipeTrash). */
export default async function TrashPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations('Admin');
    const recipes: { id: number; title: string; deletedAt: Date | null }[] = await prisma.recipe.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
        select: { id: true, title: true, deletedAt: true },
    });

    return (
        <main className={`${pageContainer} pb-32`}>
            <PageHeader title={t('trash')} intro={t('trashIntro')} />
            {recipes.length === 0 ? (
                <EmptyState text={t('trashEmpty')} hint={t('trashEmptyHint')} />
            ) : (
                <ul className="divide-y divide-line">
                    {recipes.map((recipe) => (
                        <li key={recipe.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
                            <div className="min-w-0 flex-1 basis-60">
                                <p className="font-medium">{recipe.title}</p>
                                {recipe.deletedAt && <p className="text-sm text-muted">{t('deletedOn', { date: formatDate(recipe.deletedAt, locale) })}</p>}
                            </div>
                            <div className="flex flex-wrap items-center">
                                <DeleteRecipeButton recipeId={recipe.id} title={recipe.title} inTrash />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </main>
    );
}
