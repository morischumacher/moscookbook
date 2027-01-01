import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import prisma from '@/lib/prisma';
import DeleteRecipeButton from '@/components/DeleteRecipeButton';
import RecipeRowActions from '@/components/admin/RecipeRowActions';
import { getSiteUrl } from '@/lib/siteUrl';
import { shareUrl } from '@/lib/shareToken';
import { stageOf } from '@/lib/shareStage';
import BackupPanel from '@/components/admin/BackupPanel';
import ForeignImport from '@/components/admin/ForeignImport';
import { backupStatus } from '@/lib/backupStatus';
import { formatDate } from '@/lib/formatDate';
import { buttonPrimarySmall, countLine, pageContainer, chip } from '@/lib/ui';
import PageHeader from '@/components/admin/PageHeader';
import { searchableText } from '@/lib/searchText';
import {
    ADMIN_PAGE_SIZE,
    ADMIN_SHOWS,
    ADMIN_SORTS,
    listHref,
    readListQuery,
    showWhere,
    sortOrder,
} from '@/lib/adminRecipeList';
import SearchField from '@/components/ui/SearchField';
import SortSelect from '@/components/ui/SortSelect';

interface AdminRecipeRow {
    id: number;
    title: string;
    slug: string;
    category: string | null;
    views: number;
    isPublic: boolean;
    shareToken: string | null;
    onlyMe: boolean;
    images: { url: string }[];
}

/**
 * The stored run result ("ok: 42 recipes, 5 posts, 10 cook entries"), in the
 * page's language. What does not have that shape is shown as it was stored.
 */
function backupResultIn(t: (key: string, values?: Record<string, number | string>) => string) {
    return (stored: string | null): string => {
        if (!stored) return '';
        const counts = /^ok: (\d+) recipes, (\d+) posts, (\d+) cook entries$/.exec(stored);
        if (counts) {
            return t('backupCounts', { recipes: Number(counts[1]), posts: Number(counts[2]), cooks: Number(counts[3]) });
        }
        const failure = /^failed: (.*)$/.exec(stored);
        return failure ? t('backupFailedWith', { detail: failure[1] }) : stored;
    };
}

export default async function AdminDashboard({
    params,
    searchParams,
}: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { locale } = await params;
    const query = readListQuery(await searchParams);
    const [t, tCategory, backup] = await Promise.all([
        getTranslations('Admin'),
        getTranslations('Categories'),
        backupStatus(),
    ]);
    const tShare = await getTranslations('Share');
    const backupResult = backupResultIn((key, values) => t(key as 'backupCounts', values as never));

    /*
     * Searched, filtered, sorted and in pages.
     *
     * It was the newest hundred and nothing else: the hundred-and-first
     * recipe could not be reached from here at all, and the backup below the
     * list moved further down with every recipe. Drafts have their own page
     * and are not repeated here.
     */
    const words = searchableText(query.q);
    const where = {
        isDraft: false,
        ...showWhere(query.show),
        ...(query.q
            ? {
                OR: [
                    { title: { contains: query.q, mode: 'insensitive' as const } },
                    // The search column also knows ae/oe/ue spellings and the
                    // translated title.
                    ...(words ? [{ searchTitle: { contains: words } }] : []),
                ],
            }
            : {}),
    };
    const [total, all, trashed, noChapter] = await Promise.all([
        prisma.recipe.count({ where }),
        prisma.recipe.count({ where: { isDraft: false } }),
        prisma.recipe.count({ where: { deletedAt: { not: null } } }),
        prisma.recipe.count({ where: { isDraft: false, chapter: null } }),
    ]);
    const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
    const page = Math.min(query.page, pages);

    const recipes: AdminRecipeRow[] = await prisma.recipe.findMany({
        where,
        orderBy: sortOrder(query.sort),
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
        select: {
            id: true,
            title: true,
            slug: true,
            category: true,
            views: true,
            isPublic: true,
            shareToken: true,
            onlyMe: true,
            images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
        },
    });

    return (
        <main className={`${pageContainer} pb-32`}>
            <PageHeader title={t('dashboard')}>
                <Link href="/admin/create" className={buttonPrimarySmall}>
                    {t('createNew')}
                </Link>
            </PageHeader>

            {all > 0 && (
                <div className="mb-2 space-y-3">
                    {/* A plain form: works before any script has loaded, and
                        the address is the state. */}
                    <form action={`/${locale}/admin`} className="flex gap-2">
                        <SearchField
                            className="flex-1"
                            name="q"
                            defaultValue={query.q}
                            placeholder={t('listSearch')}
                            aria-label={t('listSearch')}
                        />
                        {query.sort !== 'new' && <input type="hidden" name="sort" value={query.sort} />}
                        {query.show !== 'all' && <input type="hidden" name="show" value={query.show} />}
                    </form>

                    <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                        {/* Chosen is filled, as every other choice in the app (D2 B21). */}
                        <div className="flex flex-wrap gap-2">
                        {ADMIN_SHOWS.map((show) => (
                            <Link
                                key={show}
                                href={listHref(query, { show })}
                                aria-current={query.show === show ? 'true' : undefined}
                                className={chip(query.show === show)}
                            >
                                {t(`listShow.${show}`)}
                            </Link>
                        ))}
                        </div>
                        <SortSelect
                            label={t('listSortLabel')}
                            value={query.sort}
                            fallback="new"
                            options={ADMIN_SORTS.map((sort) => ({ value: sort, label: t(`listSort.${sort}`) }))}
                        />
                    </div>

                    <p className={`flex flex-wrap items-center justify-between gap-2 ${countLine}`}>
                        <span>
                            {query.q || query.show !== 'all'
                                ? t('listCountFiltered', { count: total, all })
                                : t('listCount', { count: total })}
                        </span>
                        <span className="flex flex-wrap gap-x-4">
                        <Link href="/admin/chapters" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('chaptersCount', { count: noChapter })}</Link>
                        <Link href="/admin/trash" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('trashCount', { count: trashed })}</Link>
                        <a href="#backup" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('toBackup')}</a>
                        </span>
                    </p>
                </div>
            )}

            {recipes.length === 0 ? (
                <p className="py-20 text-muted">
                    {all === 0 ? t('noRecipes') : t('listNothingFound')}
                    {all > 0 && (
                        <>
                            {' '}
                            <Link href="/admin" className="underline underline-offset-4">{t('listReset')}</Link>
                        </>
                    )}
                </p>
            ) : (
                <ul className="divide-y divide-line">
                    {recipes.map((recipe) => (
                        // Thumbnail and title on one line, the actions on the
                        // next on a phone — side by side only once there is
                        // room. Squeezed into one row, the actions took all
                        // of it and the title was truncated to nothing.
                        <li key={recipe.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-line bg-surface">
                                {recipe.images[0] && (
                                    <Image
                                        src={recipe.images[0].url}
                                        alt=""
                                        fill
                                        sizes="48px"
                                        className="object-cover"
                                    />
                                )}
                            </div>

                            <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                                <Link
                                    href={`/recipe/${recipe.slug}`}
                                    className="block truncate py-3 font-medium underline-offset-4 hover:underline sm:py-0"
                                >
                                    {recipe.title}
                                </Link>
                                <p className="font-mono font-normal text-xs uppercase tracking-widest text-faint">
                                    {recipe.category
                                        ? tCategory.has(recipe.category)
                                            ? tCategory(recipe.category)
                                            : recipe.category
                                        : '—'}
                                    {' · '}
                                    {/* Number and word kept together (D6 R2-2). */}
                                    <span className="whitespace-nowrap">{t('viewCount', { count: recipe.views })}</span>
                                    {/* Who can see it, here rather than beside the
                                        buttons (on a phone that made every row
                                        three lines long) — and only when it is
                                        not the household, which most are. */}
                                    {(() => {
                                        const stage = stageOf({ isPublic: recipe.isPublic, linkUrl: recipe.shareToken, onlyMe: recipe.onlyMe });
                                        if (stage === 'household') return null;
                                        const label = { admins: tShare('stageAdmins'), link: tShare('stageLink'), web: tShare('stageWeb') }[stage];
                                        return (
                                            <span className="text-accent-text">
                                                {' · '}
                                                {label}
                                            </span>
                                        );
                                    })()}
                                </p>
                            </div>

                            {/* Wraps under the title on a phone rather than
                                squeezing five actions into a row that is
                                already carrying a thumbnail. */}
                            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 pl-16 text-sm sm:w-auto sm:pl-0">
                                <RecipeRowActions
                                    showStage={false}
                                    recipeId={recipe.id}
                                    title={recipe.title}
                                    locale={locale}
                                    isPublic={recipe.isPublic}
                                    url={`${getSiteUrl()}/${locale}/recipe/${recipe.slug}`}
                                    shareUrl={
                                        recipe.shareToken
                                            ? shareUrl(getSiteUrl(), locale, recipe.shareToken)
                                            : null
                                    }
                                    onlyMe={recipe.onlyMe}
                                />
                                <Link
                                    href={`/admin/edit/${recipe.id}`}
                                    aria-label={`${t('edit')}: ${recipe.title}`}
                                    className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-muted"
                                >
                                    {t('edit')}
                                </Link>
                                <DeleteRecipeButton recipeId={recipe.id} title={recipe.title} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {pages > 1 && (
                <nav aria-label={t('listPages')} className="mt-6 flex items-center justify-between text-sm">
                    {page > 1 ? (
                        <Link href={listHref(query, { page: page - 1 })} className="underline underline-offset-4">
                            {t('listPrevious')}
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span className="text-muted">{t('listPage', { page, pages })}</span>
                    {page < pages ? (
                        <Link href={listHref(query, { page: page + 1 })} className="underline underline-offset-4">
                            {t('listNext')}
                        </Link>
                    ) : (
                        <span />
                    )}
                </nav>
            )}

            {/* When the scheduled backup last ran. Nothing said so before;
                a backup failing for a month looked the same as one that ran. */}
            <p id="backup" className="mt-10 mb-2 scroll-mt-24 text-sm text-muted">
                {backup.lastRunAt
                    ? t('lastBackup', {
                        date: formatDate(backup.lastRunAt, locale),
                        result: backupResult(backup.lastResult),
                    })
                    : t('noBackupYet')}
            </p>
            {!backup.lastRunAt && (
                <details className="mb-4 text-sm text-muted">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{t('technicalDetails')}</summary>
                    <p className="mt-1">{t('noBackupYetDetail')}</p>
                </details>
            )}
            <BackupPanel />
            <ForeignImport />
            {/* Collections with recipes, a share link and a QR code each, from one file (LOOP-3). */}
            <p className="mt-6 text-sm">
                <Link href="/admin/packages" className="inline-flex min-h-11 items-center underline underline-offset-4">
                    {t('toPackages')}
                </Link>
            </p>
        </main>
    );
}
