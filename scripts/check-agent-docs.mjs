/**
 * Mo's Standard M1 / M11: the agent documents are there and say what matters first.
 *
 *   - CLAUDE.md exists, and its first section is "Leitplanken" with L1–L5, logs and login;
 *   - AGENTS.md points to CLAUDE.md.
 */
import { readFileSync, existsSync } from 'node:fs';

const problems = [];
if (!existsSync('CLAUDE.md')) problems.push('CLAUDE.md is missing');
else {
    const text = readFileSync('CLAUDE.md', 'utf8');
    const first = text.match(/^## (.+)$/m)?.[1] ?? '';
    if (!/^Leitplanken/.test(first)) problems.push(`CLAUDE.md: the first section is "${first}", not "Leitplanken"`);
    const section = text.split(/^## /m)[1] ?? '';
    for (const need of ['L1 Datenort', 'L2 KI', 'L3 Fake-Daten', 'L4 Unveränderlich', 'L5 Formate', 'Logs:', 'Login:'])
        if (!section.includes(need)) problems.push(`CLAUDE.md: "Leitplanken" does not say ${need}`);
}
if (!existsSync('AGENTS.md') || !readFileSync('AGENTS.md', 'utf8').includes('CLAUDE.md'))
    problems.push('AGENTS.md does not point to CLAUDE.md');

if (problems.length) {
    console.error(`check:agent-docs — ${problems.join('; ')}`);
    process.exit(1);
}
console.log('check:agent-docs — CLAUDE.md starts with the guardrails, AGENTS.md points to it.');
