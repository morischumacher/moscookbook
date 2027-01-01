import { suite, equal } from './harness';
import { listPath, listSpot } from '../src/lib/listMemory';

export default function listMemoryTests() {
    suite('listPath');
    equal('the plain list', listPath('/de'), '/de');
    equal('with its filters', listPath('/en?search=feta&category=salad'), '/en?search=feta&category=salad');
    equal('nothing stored', listPath(null), null);
    // Storage is not trusted: only the list's own shape comes back.
    equal('not another site', listPath('//evil.example.com/de'), null);
    equal('not a scheme', listPath('javascript:alert(1)'), null);
    equal('not another page of this site', listPath('/de/admin'), null);
    equal('not another language', listPath('/fr'), null);
    equal('not with a fragment', listPath('/de#x'), null);

    suite('listSpot');
    const spot = JSON.stringify({ path: '/de?search=feta', top: 840, row: 'r-soups-3' });
    equal('the same list: the same spot', listSpot(spot, '/de?search=feta'), { top: 840, row: 'r-soups-3' });
    equal('another list: none', listSpot(spot, '/de'), null);
    equal('nothing stored', listSpot(null, '/de'), null);
    for (const bad of ['{', 'null', '7', '{"path":"/de","top":"9"}', '{"path":"/de","top":-4}'])
        equal(`not ${bad}`, listSpot(bad, '/de'), null);
}
