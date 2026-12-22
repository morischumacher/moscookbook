'use client';

import ErrorReporter from '@/components/ErrorReporter';
// The system's stylesheet and the app's layer, imported here because the layout that loads them is what failed.
import '../../vendor/mos-design/momacher.css';
import './globals.css';
import { lead } from '@/lib/ui';
import { APP_NAME } from '@/lib/brand';

/**
 * The last resort: the root layout itself failed, so there is no layout, no
 * translations and no navigation to render inside.
 *
 * That means this file has to bring its own <html> and <body>, and the words
 * cannot come from the translation catalogue — the thing that loads them is
 * what broke. Both languages are shown rather than guessing wrong.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
    return (
        <html lang="de">
            <body className="m-page" data-m-tone="luftig">
                <ErrorReporter error={error} />

                <div className="m-alert">
                    <h1 className="m-alert__title">Da ist etwas kaputtgegangen. / Something went wrong.</h1>
                    <p className={lead}>Bitte lade die Seite neu. / Please reload the page.</p>
                    {/*
                        A plain <a>, and the rule is switched off for this one
                        line with a reason rather than in general: next/link
                        navigates through the router, and this file only ever
                        renders because the root layout — and with it the
                        router — failed. A hard navigation is the only kind
                        that can work here.
                    */}
                    <div className="m-actions">
                        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                        <a href="/" className="m-btn">
                            {APP_NAME}
                        </a>
                    </div>
                </div>
            </body>
        </html>
    );
}
