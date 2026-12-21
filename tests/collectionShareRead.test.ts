/** Reading a recipe through a collection's share link (LOOP-3 G1). */
import { readFileSync } from 'node:fs';
import { suite, check, equal } from './harness';
import { recipeViaCollectionWhere, collectionRecipePath } from '../src/lib/collectionShareRead';
import { pathAccess, proxyStepsAside } from '../src/lib/accessRules';

const TOKEN = 'AbCdEfGhIjKlMnOpQrStUv';
const source = (path: string) => readFileSync(path, 'utf8');

export default function collectionShareReadTests() {
    suite('collection link: which recipe it opens');
    equal('the recipe, by slug, only while it is in the collection with this token, never a draft or only-me', recipeViaCollectionWhere(TOKEN, 'laab-gai'), {
        slug: 'laab-gai',
        isDraft: false,
        onlyMe: false,
        collections: { some: { collection: { shareToken: TOKEN } } },
    });
    equal('a token that is not the shape of one: the database is not asked', recipeViaCollectionWhere('short', 'laab-gai'), null);
    equal('nor one with a slash in it', recipeViaCollectionWhere(`${TOKEN}/x`, 'laab-gai'), null);
    equal('a slug that is not the shape of one', recipeViaCollectionWhere(TOKEN, '../admin'), null);
    equal('nor an empty one', recipeViaCollectionWhere(TOKEN, ''), null);
    equal('nor one in capitals (slugs are written lowercase)', recipeViaCollectionWhere(TOKEN, 'Laab-Gai'), null);
    equal('the address', collectionRecipePath(TOKEN, 'laab-gai'), `c/${TOKEN}/r/laab-gai`);

    suite('collection link: the proxy lets it through, the page decides');
    const path = `/de/${collectionRecipePath(TOKEN, 'laab-gai')}`;
    equal('open like the collection link itself', pathAccess(path), 'open');
    check('the proxy steps aside', proxyStepsAside(pathAccess(path)));

    suite('collection link: wiring');
    const page = source('src/app/[locale]/c/[token]/r/[slug]/page.tsx');
    check('the page reads through the one filter', /recipeViaCollectionWhere\(token, slug\)/.test(page));
    check('and is a 404 when it finds nothing', /if \(!recipe\) notFound\(\)/.test(page));
    check('never indexed', /robots: \{ index: false, follow: false/.test(page));
    check('no kitchen diary, no photographs of people, nothing similar', /notes=\{\[\]\}/.test(page) && /cooked=\{\[\]\}/.test(page) && /similar=\{\[\]\}/.test(page));
    check('read as a stranger', /mode="shared"/.test(page) && /isLoggedIn=\{false\}/.test(page));
    const shared = source('src/app/[locale]/c/[token]/page.tsx');
    check('the shared collection links its tiles into the link', /linkTo=\{\{ sharedToken: token \}\}/.test(shared));
    const grid = source('src/components/collection/CollectionGrid.tsx');
    check('to /c/<token>/r/<slug>, never to the recipe\'s own address', /`\/c\/\$\{linkTo\.sharedToken\}\/r\/\$\{recipe\.slug\}`/.test(grid));
}
