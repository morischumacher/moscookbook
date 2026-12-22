import { getLocale, getTranslations } from 'next-intl/server';
import { LEGAL_ON_HOMEBASE, legalHref } from '@/lib/legal';
import { Link } from '@/i18n/routing';
import TicketLink from '@/components/TicketLink';
import styles from './Footer.module.css';

export default async function Footer() {
    const t = await getTranslations('Site');
    const tLegal = await getTranslations('Legal');
    const locale = await getLocale();
    // On the homebase once it is online (B4): a plain <a>, it leaves the cookbook.
    const LegalLink = LEGAL_ON_HOMEBASE ? 'a' : Link;

    return (
        <footer className={styles.footer}>
            <div className="container mx-auto px-5 md:px-8">
                {/* The sender: the family's wordmark, small (skill momacher-design §1). Not a link – it would leave. */}
                <p className="m-wordmark mb-4 normal-case" translate="no">
                    momacher<span className="m-dot" aria-hidden="true" />
                </p>
                <p>
                    &copy; {new Date().getFullYear()} {t('title')}. {t('rightsReserved')}
                </p>

                {/* On every page, including the ones reachable without an
                    account — which is the only reason they exist. A disclosure
                    linked only from behind a sign-in form is not a
                    disclosure. */}
                <p className="mt-2 flex flex-wrap gap-x-5">
                    <LegalLink href={legalHref('imprint', locale)} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:opacity-70">
                        {tLegal('imprintTitle')}
                    </LegalLink>
                    <LegalLink href={legalHref('privacy', locale)} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:opacity-70">
                        {tLegal('privacyTitle')}
                    </LegalLink>
                    {/* Only for people who are signed in — the page needs an
                        account — but shown to everybody rather than hidden
                        behind a check, because the footer is a server
                        component on every page and a link that leads to a
                        sign-in form is a smaller cost than making this one
                        page's rendering depend on the session. */}
                    <TicketLink className="inline-flex min-h-11 items-center underline underline-offset-4 hover:opacity-70" />
                </p>
            </div>
        </footer>
    );
}
