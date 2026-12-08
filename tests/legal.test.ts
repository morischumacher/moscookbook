import { suite, equal } from './harness';
import { homebaseLegalUrl, legalHref } from '../src/lib/legal';

/** B4: imprint and privacy move to momacher.com, behind one switch, each language to its own page. */
export default function legalTests() {
    suite('legal pages (B4)');
    equal('German goes to /de on the homebase', homebaseLegalUrl('imprint', 'de'), 'https://momacher.com/de/imprint');
    equal('English goes to the root', homebaseLegalUrl('privacy', 'en'), 'https://momacher.com/privacy');
    equal('before the switch: the own page', legalHref('privacy', 'de', false), '/privacy');
    equal('after the switch: the homebase', legalHref('privacy', 'de', true), 'https://momacher.com/de/privacy');
}
