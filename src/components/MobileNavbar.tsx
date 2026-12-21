'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import LanguageLink from './LanguageLink';
import Logo from './brand/Logo';
import LogoutButton from './LogoutButton';
import ProfileMenu from './ProfileMenu';
import { sectionFor, type Section } from '@/lib/navigation';
import { usePresence } from './ui/usePresence';

interface MobileNavbarProps {
    user: { id: number; email: string; name: string; admin: boolean } | null;
    /** Name and picture as they are now. Null when nobody is signed in. */
    profile: { name: string; avatarUrl: string | null } | null;
    otherLocale: string;
    /** Shopping lists this person was invited to and has not answered. */
    invitations?: number;
}

/**
 * The navigation.
 *
 * It used to be a row of up to eight links — Blog, Admin, Inbox, Users,
 * Invitations, Entries, Errors, Logout — with nothing marked as current and no
 * link to the recipes at all. You reached the recipes by pressing the logo,
 * which is a thing designers know and nobody else does; and having pressed
 * "Blog", there was no way back that said so. "Entries" sat two links from
 * "Blog" meaning the admin's view of the same thing.
 *
 * Four sections now — Recipes, Collections, Blog, Admin — one of which is
 * always marked, and the admin's tools moved to a navigation of their own on
 * the pages they belong to (components/admin/AdminNav.tsx). On a phone the
 * section you are in is also written beside the logo, so "where am I" is
 * answered without opening anything.
 *
 * Four is the ceiling. A fifth would need the bar to start making decisions
 * about what to hide, and a bar that hides things is the bar this replaced.
 *
 * One more rule worth keeping: every row in the open menu shares a single class.
 * LogoutButton is a <button>, and a button in a `flex-col` stretches to the
 * full width, which centres its label — so the menu used to have one entry
 * centred among left-aligned ones for no reason anybody could see.
 */
export default function MobileNavbar({ user, profile, otherLocale, invitations = 0 }: MobileNavbarProps) {
    const t = useTranslations('Navigation');
    const tBlog = useTranslations('Blog');
    const tCollections = useTranslations('Collections');
    const tShopping = useTranslations('Shopping');
    const tMenus = useTranslations('Menus');
    const [isOpen, setIsOpen] = useState(false);
    const toggleRef = useRef<HTMLButtonElement>(null);
    // Kept on the page while it slides back up under the bar.
    const menu = usePresence(isOpen, 320);

    const pathname = usePathname();
    const current = sectionFor(pathname);

    // Escape closes it and the focus goes back to the button that opened it,
    // or a keyboard user is left standing in a menu that is no longer there.
    useEffect(() => {
        if (!isOpen) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setIsOpen(false);
            toggleRef.current?.focus();
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen]);

    const close = () => setIsOpen(false);

    /**
     * The sections. Recipes first and always present, because they are what
     * the site is; the admin only for an admin.
     */
    const sections: { href: string; label: string; section: Section }[] = user
        ? [
              { href: '/', label: t('recipes'), section: 'recipes' },
              { href: '/collections', label: tCollections('nav'), section: 'collections' },
              { href: '/menus', label: tMenus('title'), section: 'menus' },
              { href: '/blog', label: tBlog('nav'), section: 'blog' },
              { href: '/shopping', label: tShopping('nav'), section: 'shopping' },
              ...(user.admin
                  ? [{ href: '/admin', label: t('admin'), section: 'admin' as Section }]
                  : []),
          ]
        : [];

    // An invitation to a shopping list is only answered on that page: a
    // count beside it is how anybody finds out there is one.
    const badge = (section: Section) =>
        section === 'shopping' && invitations > 0 ? (
            <>
                {/* An aria-label on a plain span is not read: the number is
                    hidden and said in words instead. */}
                <span
                    aria-hidden
                    // look-ok: a number centred in a box of fixed width
                    className="ml-1.5 inline-block min-w-[1.25rem] rounded border border-control px-1.5 text-center font-mono text-xs text-ink"
                >
                    {invitations}
                </span>
                <span className="sr-only">, {tShopping('invitationCount', { count: invitations })}</span>
            </>
        ) : null;

    const currentLabel = sections.find((entry) => entry.section === current)?.label ?? '';

    /** One row, one rule. */
    const row =
        'py-2 text-base font-medium text-left hover:opacity-60 transition-opacity';

    return (
        <nav className="bar-material scroll-edge sticky top-0 z-[100] border-b border-line py-2">
            <div className="container mx-auto flex min-h-11 items-center justify-between px-5 md:px-8">
                <div className="flex min-w-0 items-center gap-3">
                    <Link
                        href="/"
                        onClick={close}
                        className="flex min-h-11 shrink-0 items-center transition-opacity hover:opacity-70"
                    >
                        <Logo />
                    </Link>

                    {/* Where you are, on the screen too narrow to show the
                        sections. Hidden once they are visible, since a marked
                        link says the same thing better. */}
                    {currentLabel && (
                        <span className="truncate font-mono font-normal text-xs uppercase tracking-widest text-faint md:hidden">
                            {currentLabel}
                        </span>
                    )}
                </div>

                <div className="hidden items-center gap-7 md:flex">
                    {!user ? (
                        <Link href="/login" className="text-sm text-ink hover:opacity-60">
                            {t('login')}
                        </Link>
                    ) : (
                        <>
                            {sections.map((entry) => (
                                <Link
                                    key={entry.href}
                                    href={entry.href}
                                    aria-current={entry.section === current ? 'page' : undefined}
                                    className={`inline-flex min-h-11 items-center border-b-2 text-sm transition-colors ${
                                        entry.section === current
                                            ? 'border-accent font-semibold text-ink'
                                            : 'border-transparent text-muted hover:text-ink'
                                    }`}
                                >
                                    {entry.label}
                                    {badge(entry.section)}
                                </Link>
                            ))}

                            {/* Your account, the language and signing out were
                                three items strung along this row, one of which
                                — the account — existed only inside the mobile
                                menu, so on a desktop there was no way to reach
                                it at all. One control in the corner now. */}
                            <ProfileMenu
                                user={profile ?? { name: user.name, avatarUrl: null }}
                                otherLocale={otherLocale}
                            />
                        </>
                    )}

                    {/* For everybody, signed in too: in the profile menu alone it was a
                        thing nobody found (D2 B13). The same page in the other
                        language, not the home page: from a recipe, "In English
                        lesen" means this recipe. */}
                    <LanguageLink locale={otherLocale} className="inline-flex min-h-11 items-center text-sm font-medium text-muted transition-colors hover:text-ink">
                        {otherLocale.toUpperCase()}
                    </LanguageLink>
                </div>

                <button
                    ref={toggleRef}
                    type="button"
                    className="relative -mr-2 flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded md:hidden"
                    onClick={() => setIsOpen(!isOpen)}
                    aria-label={isOpen ? t('closeMenu') : t('toggleMenu')}
                    aria-expanded={isOpen}
                    aria-controls="mobile-menu"
                >
                    {invitations > 0 && !isOpen && (
                        <span className="m-dot absolute right-1 top-1.5" aria-hidden />
                    )}
                    {/* Three bars that become a cross when the menu is open:
                        greying them out did not say "press to close". */}
                    <span className={`block h-0.5 w-6 bg-ink transition-transform ${isOpen ? 'translate-y-2 rotate-45' : ''}`} />
                    <span className={`block h-0.5 w-6 bg-ink transition-opacity ${isOpen ? 'opacity-0' : ''}`} />
                    <span className={`block h-0.5 w-6 bg-ink transition-transform ${isOpen ? '-translate-y-2 -rotate-45' : ''}`} />
                </button>
            </div>

            {menu.mounted && (
                <>
                    {/* The panel used to sit on the page with nothing behind it,
                        so the search field showed through at its edge. This
                        covers what is underneath and closes on a tap.

                        It did not, until now: `bg-page/80` compiled to nothing
                        at all, so this element has been an invisible tap
                        target and the search field has been showing through
                        the whole time. tailwind.config.ts has the why. Here it
                        stays the page colour rather than the scrim, because
                        what it covers *is* the page, and it should follow the
                        page into dark mode. */}
                    <button
                        type="button"
                        aria-label={t('closeMenu')}
                        onClick={close}
                        data-state={menu.state}
                        tabIndex={isOpen ? undefined : -1}
                        className={`fade-layer fixed inset-0 top-[calc(var(--m-target)+var(--m-s4)+var(--m-hair))] z-40 bg-page/80 backdrop-blur-sm md:hidden ${isOpen ? '' : 'pointer-events-none'}`}
                    />

                    {/* Drops from under the bar and goes back up into it. While
                        it leaves it is inert: nothing in it can be hit. */}
                    <div
                        id="mobile-menu"
                        data-state={menu.state}
                        inert={!isOpen}
                        className="drop-panel absolute left-0 top-full z-50 flex w-full flex-col items-start border-b border-line bg-page px-4 py-4 md:hidden"
                    >
                        {/* The greeting was a dead line of text at the top of
                            the menu. It is the obvious place to look for your
                            own account, so it leads there. */}
                        {user && (
                            <Link
                                href="/account"
                                onClick={close}
                                className="font-mono font-normal w-full pb-2 text-xs uppercase tracking-widest text-faint underline-offset-4 hover:underline"
                            >
                                {t('greeting', { name: user.name })}
                            </Link>
                        )}

                        <div className="flex w-full flex-col items-start">
                            {!user ? (
                                <Link href="/login" onClick={close} className={`${row} text-ink`}>
                                    {t('login')}
                                </Link>
                            ) : (
                                <>
                                    {sections.map((entry) => (
                                        <Link
                                            key={entry.href}
                                            href={entry.href}
                                            onClick={close}
                                            aria-current={
                                                entry.section === current ? 'page' : undefined
                                            }
                                            className={`${row} ${
                                                entry.section === current
                                                    ? 'font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4'
                                                    : 'text-ink'
                                            }`}
                                        >
                                            {entry.label}
                                            {badge(entry.section)}
                                        </Link>
                                    ))}

                                    {/* The account as a row of its own, as on the desktop's avatar menu; signing out set
                                        apart below it (D6 R1-28). */}
                                    <Link
                                        href="/account"
                                        onClick={close}
                                        aria-current={pathname.endsWith('/account') ? 'page' : undefined}
                                        className={`${row} mt-3 w-full border-t border-line pt-3 text-ink`}
                                    >
                                        {t('account')}
                                    </Link>
                                    <LogoutButton className={`${row} text-muted`} />
                                </>
                            )}
                        </div>

                        {/* The same page in the other language, not the home page. */}
                        <LanguageLink locale={otherLocale} onClick={close} className={`${row} mt-3 w-full border-t border-line pt-3 text-muted`}>
                            {/* "Sprache: EN" read as "the language is EN"; this says what pressing does. */}
                            {t('switchLanguage')}
                        </LanguageLink>
                    </div>
                </>
            )}
        </nav>
    );
}
