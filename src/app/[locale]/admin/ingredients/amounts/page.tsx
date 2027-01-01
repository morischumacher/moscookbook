import { getTranslations } from 'next-intl/server';
import AmountRight from '@/components/admin/AmountRight';
import PageHeader from '@/components/admin/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { Link } from '@/i18n/routing';
import { formatAmount } from '@/lib/ingredientParts';
import type { Suspect } from '@/lib/suspectAmounts';
import { suspectRecipes } from '@/lib/suspectAmountsDb';
import { pageContainer } from '@/lib/ui';

/** Amounts an earlier conversion may have got wrong, to look at one by one. Nothing is changed from here (lib/suspectAmounts). */
export default async function AmountsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = await getTranslations('Admin');
    const recipes = await suspectRecipes();
    const cups = (value: number) => formatAmount({ quantity: value, quantityMax: null, unit: null }, 1, locale === 'en' ? 'en' : 'de');
    const why = (row: Suspect): string => {
        if (row.why === 'earlier') return t(row.grams ? 'amountEarlierGrams' : 'amountEarlier', { earlier: row.earlier ?? '', grams: row.grams ?? 0 });
        if (row.why === 'cup') return t(row.grams ? 'amountCupGrams' : 'amountCup', { cups: cups(row.cups ?? 0), grams: row.grams ?? 0 });
        return t(row.why === 'bunch' ? 'amountBunch' : 'amountSpoon');
    };

    return (
        <main className={`${pageContainer} pb-32`}>
            <PageHeader title={t('amounts')} intro={t('amountsIntro')} />
            {recipes.length === 0 ? (
                <EmptyState text={t('amountsNone')} hint={t('amountsNoneHint')} />
            ) : (
                <ul className="divide-y divide-line">
                    {recipes.map((recipe) => (
                        <li key={recipe.id} className="py-5">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                                <Link href={`/recipe/${recipe.slug}`} className="font-semibold underline-offset-4 hover:underline">
                                    {recipe.title}
                                </Link>
                                <Link
                                    href={`/admin/edit/${recipe.id}`}
                                    aria-label={t('amountsEdit', { title: recipe.title })}
                                    className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                                >
                                    {t('edit')}
                                </Link>
                            </div>
                            <ul className="mt-1 flex flex-col gap-3 border-l-2 border-line pl-4">
                                {recipe.rows.map((row, index) => (
                                    <li key={index} className="flex flex-wrap items-center justify-between gap-x-4">
                                        <div className="min-w-0 flex-1 basis-60">
                                            <p>
                                                <span className="font-semibold">{row.raw}</span> {row.name}
                                            </p>
                                            <p className="text-sm text-muted">{why(row)}</p>
                                        </div>
                                        <AmountRight recipeId={recipe.id} raw={row.raw} name={row.name} />
                                    </li>
                                ))}
                            </ul>
                        </li>
                    ))}
                </ul>
            )}
        </main>
    );
}
