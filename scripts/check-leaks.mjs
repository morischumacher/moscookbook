/**
 * Leak scan (Mo's Standard M5): what must never be in the repository or in the build.
 *
 *   node scripts/check-leaks.mjs           tracked files (git ls-files)
 *   node scripts/check-leaks.mjs --build   also .next/ (after `next build`), plus the values of the
 *                                          secret environment variables of this build, if set
 *   node scripts/check-leaks.mjs --only-build   .next/ alone (on Vercel, where there is no git checkout)
 *
 * Every run starts with a self-test: each rule must find a planted leak and pass a planted fake. A
 * scan that cannot go red proves nothing.
 *
 * What counts as a leak:
 *   - an e-mail address outside the example domains and the cookbook's public contact
 *   - a Vercel Blob token, a database URL with a password, a session secret – unless it is one of
 *     the named fakes below
 *   - with --build: the value of a secret env var in the output, also lower-cased, base64 and
 *     URL-encoded (derived forms)
 *
 * Findings name the file, the line and the rule – never the value.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** Addresses that are meant to be public: the contact on the imprint, and its plus-forms. */
const PUBLIC_EMAILS = [/^moscookbook(\+[a-z0-9-]+)?@gmail\.com$/];
const EXAMPLE_DOMAIN = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/;

/** Fakes in tests and CI, by name – never whole files. */
const FAKES = new Set([
    'vercel_blob_rw_AbC123_secret',
    'postgres://user:hunter2@db.internal:5432/x',
    'postgresql://owner:secret@ep-x.neon.tech/db',
    'ci-placeholder-secret-at-least-32-characters',
    'a-test-secret-that-is-long-enough-32',
    'a-different-secret-also-long-enough32',
]);

const EMAIL = /[A-Za-z0-9._%+-]+(?:@|%40)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const BLOB = /vercel_blob_rw_[A-Za-z0-9_]{6,}/g;
const DB_URL = /postgres(?:ql)?:\/\/[^\s:/'"`@]+:[^\s@'"`]+@[^\s/'"`]+[^\s'"`]*/g;
// The value after `=`, or the default in a shell `${SECRET_COOKIE_PASSWORD:-…}`.
const SESSION = /SECRET_COOKIE_PASSWORD(?:\s*(?:=|:(?!-))\s*['"]?(?!\$\{)|:-)([^\s'"}]{16,})/g;

const SECRET_ENV = [
    'SECRET_COOKIE_PASSWORD',
    'POSTGRES_PRISMA_URL',
    'POSTGRES_URL_NON_POOLING',
    'BLOB_READ_WRITE_TOKEN',
    'AI_SECRET_KEY',
    'ANTHROPIC_API_KEY',
    'OPENAI_API_KEY',
    'GEMINI_API_KEY',
    'CRON_SECRET',
    'SMTP_PASS',
];

// The scanner's own self-test and gitleaks' list of fakes name planted leaks on purpose.
const SKIP_FILES = new Set(['package-lock.json', 'scripts/check-leaks.mjs', '.gitleaks.toml']);

function emailOk(raw) {
    const address = raw.replace('%40', '@').toLowerCase();
    const domain = address.split('@')[1].replace(/\.$/, '');
    if (EXAMPLE_DOMAIN.test(domain)) return true;
    return PUBLIC_EMAILS.some((re) => re.test(address));
}

function dbHostOk(url) {
    const host = url.split('@')[1].split(/[:/]/)[0].toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || EXAMPLE_DOMAIN.test(host);
}

/** The forms a secret value can take in a bundle. */
export function derivedForms(value) {
    const forms = new Set([value, value.toLowerCase(), encodeURIComponent(value)]);
    forms.add(Buffer.from(value).toString('base64').replace(/=+$/, ''));
    return [...forms].filter((f) => f.length >= 12);
}

/** Rules over one text. Returns [{ line, rule }]. */
/**
 * Library code in the build (`.next/node_modules`, and the sources inside `*.map`) carries its authors'
 * addresses. Those are not ours to judge: there only the env-secret rule applies.
 */
export function libraryFile(file) {
    return /(^|\/)node_modules\//.test(file) || file.endsWith('.map');
}

export function scanText(text, secrets = [], { library = false } = {}) {
    const findings = [];
    const lines = text.split('\n');
    lines.forEach((line, i) => {
        const at = i + 1;
        // The user:password@host of a database URL is judged by the URL rule, not as an address.
        if (!library)
            for (const m of line.replace(DB_URL, ' ').matchAll(EMAIL))
                if (!emailOk(m[0])) findings.push({ line: at, rule: 'e-mail address' });
        for (const m of line.matchAll(BLOB)) if (!FAKES.has(m[0])) findings.push({ line: at, rule: 'blob token' });
        for (const m of line.matchAll(DB_URL))
            if (!FAKES.has(m[0]) && !dbHostOk(m[0])) findings.push({ line: at, rule: 'database URL with password' });
        for (const m of line.matchAll(SESSION))
            if (!FAKES.has(m[1])) findings.push({ line: at, rule: 'session secret' });
        for (const { name, forms } of secrets)
            if (forms.some((f) => line.includes(f))) findings.push({ line: at, rule: `value of ${name}` });
    });
    return findings;
}

function selfTest() {
    const mustFind = [
        ['real address', 'mail anna.real@gmail.com'],
        ['upper case', 'MAIL ANNA.REAL@GMAIL.COM'],
        ['url-encoded', 'to=anna.real%40gmail.com'],
        ['blob token', 'vercel_blob_rw_Q9x7LmN2pR_8fK3s'],
        ['db url', 'postgresql://neondb_owner:Zx81aa@ep-real-1.eu-central-1.aws.neon.tech/neondb'],
        ['session secret', "SECRET_COOKIE_PASSWORD='kq7Zt0pW3nR8vB1xL6mY9cF2'"],
        ['session secret as shell default', 'X="${SECRET_COOKIE_PASSWORD:-kq7Zt0pW3nR8vB1xL6mY9cF2}"'],
    ];
    const mustPass = [
        ['example address', 'anna.probe@example.test'],
        ['public contact', 'moscookbook@gmail.com'],
        ['ci db', 'postgresql://ci:ci@localhost:5432/ci'],
        ['named fake', 'vercel_blob_rw_AbC123_secret'],
    ];
    const secret = { name: 'SECRET_COOKIE_PASSWORD', forms: derivedForms('Very-Real-Secret-Value-1234567890') };
    const bad = [];
    for (const [name, text] of mustFind) if (scanText(text).length === 0) bad.push(`self-test: does not find ${name}`);
    for (const [name, text] of mustPass) if (scanText(text).length > 0) bad.push(`self-test: flags ${name}`);
    const b64 = Buffer.from('Very-Real-Secret-Value-1234567890').toString('base64').replace(/=+$/, '');
    for (const form of ['Very-Real-Secret-Value-1234567890', 'very-real-secret-value-1234567890', b64])
        if (scanText(`x${form}x`, [secret]).length === 0)
            bad.push('self-test: does not find a derived form of an env secret');
    if (scanText('author anna.real@gmail.com', [], { library: true }).length > 0)
        bad.push('self-test: flags a library author');
    if (scanText(`x${b64}x`, [secret], { library: true }).length === 0)
        bad.push('self-test: misses an env secret in library code');
    if (
        !libraryFile('.next/node_modules/x/index.js') ||
        !libraryFile('.next/server/a.js.map') ||
        libraryFile('.next/server/app/de.html')
    )
        bad.push('self-test: library files mis-sorted');
    return bad;
}

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        const st = statSync(path);
        if (st.isDirectory()) {
            if (name !== 'cache') walk(path, out);
        } else if (st.size < 5_000_000) out.push(path);
    }
    return out;
}

function main() {
    const problems = selfTest();
    if (problems.length) {
        console.error(problems.join('\n'));
        process.exit(1);
    }

    const onlyBuild = process.argv.includes('--only-build');
    const build = onlyBuild || process.argv.includes('--build');
    const files = onlyBuild
        ? []
        : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
              .split('\0')
              .filter(
                  (f) =>
                      f &&
                      !SKIP_FILES.has(f) &&
                      existsSync(f) &&
                      !/\.(png|jpe?g|gif|webp|ico|heic|woff2?|pdf|zip|mp4|mov|webm)$/i.test(f)
              );

    const secrets = [];
    if (build) {
        if (!existsSync('.next')) {
            console.error('check-leaks --build: no .next/ – run the build first.');
            process.exit(1);
        }
        files.push(...walk('.next').filter((f) => /\.(js|json|html|rsc|txt|map|body|meta)$/.test(f)));
        for (const name of SECRET_ENV) {
            const value = process.env[name];
            if (value && value.length >= 12 && !FAKES.has(value)) secrets.push({ name, forms: derivedForms(value) });
        }
    }

    const found = [];
    for (const file of files) {
        let text;
        try {
            text = readFileSync(file, 'utf8');
        } catch {
            continue;
        }
        for (const f of scanText(text, secrets, { library: libraryFile(file) }))
            found.push(`${file}:${f.line} – ${f.rule}`);
    }

    if (found.length) {
        console.error(`Leak scan: ${found.length} finding(s)\n` + found.join('\n'));
        process.exit(1);
    }
    console.log(
        `Leak scan: ${files.length} files clean${build ? ` (incl. build, ${secrets.length} env secrets checked)` : ''}.`
    );
}

main();
