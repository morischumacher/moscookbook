/**
 * The wordmark, carried inside the message rather than fetched from the web.
 *
 * lib/authMail.ts argues — correctly — that a mail which needs the network to
 * be readable looks broken in every client that blocks remote content, which
 * is most of them. An `<img src="https://…">` is exactly that: Gmail proxies
 * it, Outlook asks first, and a mail read on a train shows a grey box where
 * the logo was.
 *
 * An inline attachment is not a network fetch. It travels in the message, and
 * every client that renders HTML at all renders it without asking. So the
 * original rule stands and the logo is still there.
 *
 * It is base64 in a source file rather than a file read at send time, because
 * `public/` is served by the CDN and is not reliably on the filesystem of a
 * serverless function. A mail that loses its logo depending on where it was
 * sent from is worse than one that never had it.
 *
 * 2.4 KB, quantised to eight colours: the mark is two flat colours and some
 * antialiasing, and anything more is bytes on every message for nothing. It is
 * generated from public/brand/mail-logo.png (scripts/make-icons.mjs; Loop 2: the momacher tile and the name), and scripts/check-icons.mjs
 * decodes this constant to make sure it is still a picture of something.
 */

/** The Content-ID the HTML refers to, and the mailer attaches against. */
export const BRAND_MARK_CID = 'moscookbook-mark';

/** Its natural size. Displayed at half that, so it is sharp on a dense screen. */
export const BRAND_MARK_WIDTH = 360;
export const BRAND_MARK_HEIGHT = 96;

export const BRAND_MARK_PNG_BASE64 =
    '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';
