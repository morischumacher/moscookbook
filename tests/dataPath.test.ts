/** L1: what leaves the app goes only to the services the data path names – no push service (ntfy removed, D3). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { suite, check } from './harness';

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.(tsx?|mjs)$/.test(name) ? [path] : [];
    });
}

/** Push and notification relays that would carry names or texts to a third party. */
const PUSH_SERVICES = /\b(ntfy|pushover|pushbullet|onesignal|gotify|api\.telegram\.org|hooks\.slack\.com)\b/i;

export default function dataPathTests() {
    suite('data path (L1): no push service');
    const sources = files('src');
    check('there is code to look at', sources.length > 100, sources.length);
    for (const path of sources) {
        const hit = readFileSync(path, 'utf8').match(PUSH_SERVICES);
        if (hit) check(`${path} sends to "${hit[0]}", which is not in the data path`, false);
    }
    check('.env.example names no push service', !PUSH_SERVICES.test(readFileSync('.env.example', 'utf8')));
}
