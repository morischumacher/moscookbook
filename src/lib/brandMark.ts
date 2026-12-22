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
 * 2.5 KB, quantised to eight colours: the mark is two flat colours and some
 * antialiasing, and anything more is bytes on every message for nothing. It is
 * generated from public/brand/mail-logo.png (scripts/make-icons.mjs; Loop 2: the momacher tile and the name), and scripts/check-icons.mjs
 * decodes this constant to make sure it is still a picture of something.
 */

/** The Content-ID the HTML refers to, and the mailer attaches against. */
export const BRAND_MARK_CID = 'moscookbook-mark';

/** Its natural size. Displayed at half that, so it is sharp on a dense screen. */
export const BRAND_MARK_WIDTH = 470;
export const BRAND_MARK_HEIGHT = 96;

export const BRAND_MARK_PNG_BASE64 =
    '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';
