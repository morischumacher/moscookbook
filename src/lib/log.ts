/**
 * The only place that writes to the platform log (Mo's Standard M6).
 *
 * Vercel keeps what is written to the console, outside the cookbook and its
 * database. So what goes there is an allowlist: a constant label, the kind and
 * code of an error, and a few numbers — never an error's message, which is
 * where a Prisma error quotes the e-mail address it could not save and a mail
 * error the recipient it could not reach. The message and the stack still go
 * to the error log in the database (reportServerError), which is the
 * cookbook's own and only the admin reads.
 *
 * Works on the server and in the browser; imports nothing.
 */

type Level = 'error' | 'warn' | 'info';

export interface LogFields {
    count?: number;
    status?: number;
    ms?: number;
    /** A code from the program — 'reset', 'errorLog' — never a value from a person. */
    kind?: string;
}

/** Letters, spaces and a little punctuation: what a constant is made of, and an address or an id is not. */
const LABEL = /^[A-Za-z[\]][A-Za-z [\]:,.'()/_-]{0,100}$/;
const KIND = /^[a-z][A-Za-z]{1,30}$/;
const CODE = /^[A-Z][A-Z0-9_]{1,24}$/;
const NAME = /^[A-Z][A-Za-z]{1,60}$/;

function describe(error: unknown): { name?: string; code?: string } | undefined {
    if (error === undefined) return undefined;
    if (!(error instanceof Error)) return { name: typeof error };
    const out: { name?: string; code?: string } = {};
    const name = error.constructor?.name && error.constructor.name !== 'Error' ? error.constructor.name : error.name;
    if (NAME.test(name)) out.name = name;
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && CODE.test(code)) out.code = code;
    return out;
}

function allowedFields(fields: LogFields | undefined): Record<string, number | string> {
    const out: Record<string, number | string> = {};
    if (!fields) return out;
    for (const key of ['count', 'status', 'ms'] as const) {
        const value = fields[key];
        if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    }
    if (typeof fields.kind === 'string' && KIND.test(fields.kind)) out.kind = fields.kind;
    return out;
}

export function formatLog(level: Level, label: string, error?: unknown, fields?: LogFields): string {
    return JSON.stringify({
        level,
        label: LABEL.test(label) ? label : 'unlabelled (label held data)',
        ...(error === undefined ? {} : { error: describe(error) }),
        ...allowedFields(fields),
    });
}

export function logError(label: string, error?: unknown, fields?: LogFields): void {
    console.error(formatLog('error', label, error, fields));
}

export function logWarn(label: string, fields?: LogFields): void {
    console.warn(formatLog('warn', label, undefined, fields));
}

export function logInfo(label: string, fields?: LogFields): void {
    console.info(formatLog('info', label, undefined, fields));
}
