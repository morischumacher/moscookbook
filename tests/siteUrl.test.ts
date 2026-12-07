/** site URL resolution */
import { getSiteUrl } from '../src/lib/siteUrl';
import { relyingParty } from '../src/lib/passkeys';
import { suite, check } from './harness';

export default function run() {
    suite('getSiteUrl');

    const original = { ...process.env };
    const reset = () => {
        delete process.env.NEXT_PUBLIC_SITE_URL;
        delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
        delete process.env.VERCEL_URL;
        delete process.env.VERCEL_ENV;
        delete process.env.NEXT_PUBLIC_VERCEL_ENV;
    };

    reset();
    check('falls back to localhost in development', getSiteUrl() === 'http://localhost:3000', getSiteUrl());

    reset();
    process.env.VERCEL_URL = 'moscookbook-abc123.vercel.app';
    check('uses the deployment URL', getSiteUrl() === 'https://moscookbook-abc123.vercel.app', getSiteUrl());

    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'moscookbook.example.com';
    check(
        'production URL wins over the deployment URL',
        getSiteUrl() === 'https://moscookbook.example.com',
        getSiteUrl()
    );

    process.env.NEXT_PUBLIC_SITE_URL = 'https://kochbuch.example.com/';
    check(
        'an explicit setting wins and loses its trailing slash',
        getSiteUrl() === 'https://kochbuch.example.com',
        getSiteUrl()
    );

    process.env.NEXT_PUBLIC_SITE_URL = 'kochbuch.example.com';
    check('a bare host gets https', getSiteUrl() === 'https://kochbuch.example.com', getSiteUrl());

    // PLAN E8 / L-1: in production the address is fixed – the passkeys belong to moscookbook.com.
    suite('getSiteUrl in production: always moscookbook.com');
    reset();
    process.env.VERCEL_ENV = 'production';
    check('without any setting', getSiteUrl() === 'https://moscookbook.com', getSiteUrl());
    process.env.NEXT_PUBLIC_SITE_URL = 'https://cookbook.momacher.com';
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'moscookbook.vercel.app';
    process.env.VERCEL_URL = 'moscookbook-abc123.vercel.app';
    check('a different setting does not move it', getSiteUrl() === 'https://moscookbook.com', getSiteUrl());
    delete process.env.VERCEL_ENV;
    process.env.NEXT_PUBLIC_VERCEL_ENV = 'production';
    check(
        'also where only the public variable is set (the browser bundle)',
        getSiteUrl() === 'https://moscookbook.com',
        getSiteUrl()
    );

    suite('relying party in production: the request does not choose it');
    for (const origin of [
        null,
        'https://cookbook.momacher.com',
        'https://evil.example',
        'https://www.moscookbook.com',
    ]) {
        const rp = relyingParty(origin);
        check(`RP-ID moscookbook.com for ${origin}`, rp.rpID === 'moscookbook.com', rp.rpID);
        check(
            `only moscookbook.com origins for ${origin}`,
            rp.origins.join(' ') === 'https://moscookbook.com https://www.moscookbook.com',
            rp.origins.join(' ')
        );
    }

    suite('a preview keeps its own address');
    reset();
    process.env.VERCEL_ENV = 'preview';
    process.env.VERCEL_URL = 'moscookbook-abc123.vercel.app';
    check('preview: the deployment URL', getSiteUrl() === 'https://moscookbook-abc123.vercel.app', getSiteUrl());

    reset();
    Object.assign(process.env, original);
}
