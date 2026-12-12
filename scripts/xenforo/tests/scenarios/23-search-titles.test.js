'use strict';
// Titles-only search sends parser-safe title terms and keeps the newest inline response.
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { homePage, listingPage, threadPage, FORUM, THREAD } = require('../lib');

const ORIGIN = 'https://forums.socialmediagirls.com';

scenario('short search keeps the loading skeleton until the exact title lookup completes', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        routes: [[/\/search\/search$/, (url, init) => {
            const fields = postFields({ init });
            return fields.get('c[title_only]') === '1'
                ? { body: resultRows(['IZA']).replace('result-0.1', 'exact.445'), delay: 180 }
                : { body: resultRows(['Iza other']), delay: 10 };
        }]],
    });
    search(page, 'iza');
    assert.ok(await page.waitFor(() => page.requested(/\/search\/search/).length === 2));
    assert.ok(page.$('.smg-search-rloading'));
    assert.equal(page.$$('.smg-search-result').length, 0);
    assert.ok(await page.waitFor(() => page.$('.smg-search-result-title')?.textContent === 'IZA'));
});

scenario('search skips repeated thread results with different slugs', async t => {
    const rows = '<div class="block-body">' + [
        '<div class="contentRow"><h3 class="contentRow-title"><a href="/threads/old-name.125/">Example topic</a></h3></div>',
        '<div class="contentRow"><h3 class="contentRow-title"><a href="/threads/new-name.125/">Example topic</a></h3></div>',
    ].join('') + '</div>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [[/\/search\/search$/, { body: rows }]],
    });
    search(page, 'example');
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result').length > 0));
    assert.equal(page.$$('.smg-search-result').length, 1);
});

scenario('search loads another page on scroll without a visible load button', async t => {
    const next = '<a rel="next" href="/search/827/?page=2">Next</a>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [
            [/\/search\/search$/, { body: resultRows(['Example first']) + next }],
            [/\/search\/827\/\?page=2$/, { body: resultRows(['Example second']).replace('result-0.1', 'result-1.2') }],
        ],
    });
    search(page, 'example');
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result').length === 1));
    const button = page.$('.smg-search-sentinel button');
    assert.ok(!button || button.hidden, 'pagination does not require a load-more button');
    page.scroll(page.$('.smg-search-results'));
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result').length === 2));
});

function resultRows(titles) {
    return '<div class="block-body">' + titles.map((title, i) =>
        `<div class="contentRow"><div class="contentRow-main"><h3 class="contentRow-title"><a href="/threads/result-${i}.${i + 1}/">${title}</a></h3></div></div>`
    ).join('') + '</div>';
}

function postFields(fetch) {
    return new URLSearchParams(fetch.init.body);
}

function inputFor(page) {
    return (page.width > 600 && page.$('.smg-tb-search-input')) || page.$('.smg-search-input');
}

function search(page, query) {
    const input = inputFor(page);
    input.value = query;
    input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    page.click('.smg-search-go');
}

scenario('titles-only requests normalize handles into parser-safe index tokens', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [[/\/search\/search(?:\?|$)/, (url, init) => {
            const keywords = new URLSearchParams(init.body).get('keywords') || '';
            return { body: resultRows([keywords.split(' OR ').map(token => token.replace(/\*$/, '')).join(' ')]) };
        }]],
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
    });
    await page.settle(80);

    const cases = [
        ['Zara Larsson', 'zara* OR larsson*'],
        ['CyprésLab', 'cypreslab*'],
        ['Pia Volckmann pia__kim', 'pia* OR volckmann* OR kim*'],
        ['ol', 'ol'],
    ];
    for (let i = 0; i < cases.length; i++) {
        const [query, expected] = cases[i];
        search(page, query);
        assert.ok(await page.waitFor(() => page.requested(/\/search\/search/).length >= i + 1), `request sent for ${query}`);
        assert.ok(await page.waitFor(() => !page.$('.smg-search-rloading')), `response rendered for ${query}`);
        const fields = postFields(page.requested(/\/search\/search/).at(-1));
        assert.equal(fields.get('c[title_only]'), '1');
        assert.equal(fields.get('keywords'), expected);
    }
});

scenario('titles-only matches every term without requiring a consecutive phrase', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [[/\/search\/search(?:\?|$)/, { body: resultRows([
            'Other Zara topic',
            'Larsson Zara profile',
            'ZARA LARSSON official',
            'zArA lArSsOn creator',
            'Beyoncé live',
            'Unrelated topic',
        ]) }]],
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
    });
    await page.settle(80);
    search(page, 'zArA lArSsOn');
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result').length > 0), 'inline results rendered');
    assert.deepEqual(page.$$('.smg-search-result-title').map(el => el.textContent), [
        'ZARA LARSSON official', 'zArA lArSsOn creator', 'Larsson Zara profile',
    ]);

    search(page, 'BEYONCE');
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result-title').length === 1), 'accent-insensitive result rendered');
    assert.equal(page.$('.smg-search-result-title').textContent, 'Beyoncé live');
});

scenario('a late titles-only response for an older query cannot replace the latest results', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [[/\/search\/search(?:\?|$)/, (url, init) => {
            const query = new URLSearchParams(init.body).get('keywords');
            return { body: resultRows([query.includes('older') ? 'Older title' : 'Newer title']), delay: query.includes('older') ? 90 : 10 };
        }]],
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
    });
    await page.settle(80);
    search(page, 'older title');
    await page.settle(15);
    search(page, 'newer title');
    assert.ok(await page.waitFor(() => page.$('.smg-search-result-title')?.textContent === 'Newer title'), 'newer response rendered');
    await page.settle(120);
    assert.equal(page.$('.smg-search-result-title')?.textContent, 'Newer title');
});

scenario('search relevance ranks exact, whole-word and prefix titles while newest follows server order', async t => {
    const titles = ['123 batatazinha', 'chocolate teste batata', 'biscoito batata', 'Batáta'];
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [[/\/search\/search$/, { body: resultRows(titles) }]],
        before(window) {
            window.localStorage.setItem('smg-search-def-titles', '1');
            window.localStorage.setItem('smg-search-def-order', '1');
        },
    });
    const visible = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.equal(page.$('.smg-search-sort-select').value, 'date');
    search(page, 'batata');
    assert.ok(await page.waitFor(() => visible().length === 4));
    assert.deepEqual(visible(), titles);
    assert.equal(postFields(page.requested(/\/search\/search/).at(-1)).get('order'), 'date');

    const sort = page.$('.smg-search-sort-select');
    sort.value = 'relevance';
    sort.dispatchEvent(new page.window.Event('change', { bubbles: true }));
    assert.ok(await page.waitFor(() => visible()[0] === 'Batáta'));
    assert.deepEqual(visible(), [...titles].reverse());
    assert.equal(postFields(page.requested(/\/search\/search/).at(-1)).has('order'), false);
});

scenario('search fallback keeps all terms and toolbar tags filter later pages without a results chip row', async t => {
    const next = '<a class="pageNav-jump--next" href="/search/123/?page=2">Next</a>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage({ rows: [{ id: 1 }] }),
        routes: [
            [/\/search\/search$/, (url, init) => {
                const q = postFields({ init }).get('keywords');
                if (q !== 'batata doce') return { body: '<div class="block-body"></div>' };
                return { body: resultRows([
                    '<span class="label">Fruit</span>Batata doce inferior',
                    '<span class="prefix">Fruit Cake</span>Batata doce intermédia',
                ]) + next };
            }],
            [/\/search\/123\/\?page=2$/, { body: resultRows([
                '<span class="label">Fruit</span>Batata doce',
            ]).replace('result-0.1', 'result-2.3') }],
        ],
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
    });
    search(page, 'batata doce');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles().length === 2));
    assert.deepEqual(page.requested(/\/search\/search/).map(r => postFields(r).get('keywords')), ['batata* OR doce*', 'batata doce']);
    assert.equal(page.$('.smg-search-chips-row'), null);
    assert.equal(page.text('.smg-search-result .label'), 'Fruit');
    const tags = page.$('.smg-search-global-toolbar .smg-multiselect-btn');
    page.click(tags);
    assert.equal(tags.getAttribute('aria-expanded'), 'true');
    const fruit = page.$$('.smg-search-global-toolbar .smg-multiselect-item')
        .find(label => label.textContent === 'fruit')?.querySelector('input');
    assert.ok(fruit, 'the Tags filter offers labels found in results');
    fruit.click();
    assert.ok(await page.waitFor(() => titles().length === 1));
    assert.deepEqual(titles(), ['Batata doce inferior']);
    assert.equal(fruit.checked, true);
    await page.settle(60);
    page.$('.smg-search-global-toolbar .smg-multiselect-search').dispatchEvent(
        new page.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(tags.getAttribute('aria-expanded'), 'false');
    assert.equal(page.document.activeElement, tags);
    const more = page.$('.smg-search-sentinel button');
    more.focus();
    more.click();
    assert.ok(await page.waitFor(() => titles().length === 2));
    assert.deepEqual(titles(), ['Batata doce', 'Batata doce inferior']);
    assert.equal(page.document.activeElement, page.$$('.smg-search-result').at(-1));
});

scenario('search scope follows the current thread and restoration keeps order and tags', async t => {
    const first = '/threads/sample-thread.100/';
    const second = '/threads/second-fixture.200/';
    const page = await t.open({
        url: ORIGIN + first,
        html: threadPage({ posts: [{ id: 1, body: '<a href="' + second + '">Next fixture</a>' }] }),
        routes: [
            [/\/threads\/sample-thread\.100\/$/, threadPage({ posts: [{ id: 1 }] })],
            [/\/threads\/second-fixture\.200\/$/, threadPage({ base: second, posts: [{ id: 2 }] })],
            [/\/search\/search$/, { body: resultRows(['<span class="label">Fruit</span>Batata doce', '<span class="label">Fruit Cake</span>Batata frita']) }],
        ],
        gm: { 'smg-search-history': JSON.stringify([
            { q: 'batata', badges: ['fruit'], scope: 'thread', context: ORIGIN.replace('https://', '') + '/thread/100', order: 'date' },
            { q: 'batata', scope: 'watched', order: '' },
        ]) },
        width: 393,
        coarse: true,
    });
    await page.settle(80);
    page.click('#smg-thread-search');
    const scope = page.$('.smg-search-scope-select');
    assert.equal(scope.value, 'everywhere');
    assert.equal(scope.querySelector('[value="thread"]').disabled, false);
    scope.value = 'thread';
    scope.dispatchEvent(new page.window.Event('change', { bubbles: true }));
    search(page, 'batata');
    assert.ok(await page.waitFor(() => page.$('.smg-search-result')));
    const sent = () => postFields(page.requested(/\/search\/search/).at(-1));
    assert.equal(sent().get('c[thread]'), '100');
    assert.equal(sent().get('search_type'), 'post');
    page.click('.smg-search-close');
    await page.settle(50);
    page.click('.bbWrapper a[href="' + second + '"]');
    assert.ok(await page.waitFor(() => page.window.location.pathname === second && page.$('#js-post-2')));
    page.click('#smg-thread-search');
    assert.equal(scope.value, 'everywhere');
    const beforeGlobal = page.requested(/\/search\/search/).length;
    search(page, 'batata');
    assert.ok(await page.waitFor(() => page.requested(/\/search\/search/).length > beforeGlobal));
    assert.equal(sent().has('c[thread]'), false);
    assert.equal(sent().has('search_type'), false);
    page.click('.smg-search-close');
    await page.settle(50);
    page.click('#smg-thread-search');
    const history = page.$$('.smg-search-hist-query');
    history.find(button => button.textContent.includes('fruit')).click();
    assert.ok(await page.waitFor(() => page.$$('.smg-search-result').length === 1));
    assert.equal(scope.value, 'everywhere');
    assert.equal(sent().get('order'), 'date');
    assert.equal(sent().has('c[thread]'), false);
    assert.equal(page.$('.smg-search-result-title').textContent, 'Batata doce');
    page.click('.smg-search-close');
    await page.settle(50);
    page.click('#smg-thread-search');
    page.$$('.smg-search-hist-query').find(button => /watched/i.test(button.textContent)).click();
    assert.ok(await page.waitFor(() => sent().get('c[watched]') === '1'));
    assert.equal(scope.value, 'watched');
    assert.equal(sent().has('order'), false);
    page.click('.smg-search-close');
    await page.settle(50);
    await page.window.smgSoftNavigate(ORIGIN + first);
    assert.ok(await page.waitFor(() => page.window.location.pathname === first));
    assert.equal(scope.value, 'watched', 'explicit non-contextual scope stays selected on navigation');
});

scenario('native search filters complete rows by exact tags and restores them on the next page', async t => {
    const query = '/search/123/?q=batata';
    const fixture = titles => listingPage().replace(/forum_view/g, 'search_results')
        .replace('<div class="block-filterBar">', resultRows(titles).replaceAll('<div class="contentRow">', '<div class="block-row"><div class="contentRow">').replaceAll('</h3></div></div>', '</h3></div></div></div>') + '<div class="block-filterBar">');
    const page = await t.open({
        url: ORIGIN + query,
        html: fixture([
            '<span class="label">Fruit Cake</span>Biscoito batata',
            '<span class="prefix">Fruit</span>Batáta',
        ]),
    });
    const rows = () => page.$$('.p-body-main .block-row');
    assert.ok(await page.waitFor(() => page.$('#smg-rs-panel .smg-multiselect-btn')));
    assert.match(rows()[0].textContent, /Batáta/);
    page.click('#smg-rs-panel .smg-multiselect-btn');
    page.$$('#smg-rs-panel .smg-multiselect-item').find(item => item.textContent === 'Fruit').querySelector('input').click();
    assert.equal(rows()[0].classList.contains('smg-search-filtered-out'), false);
    assert.equal(rows()[1].classList.contains('smg-search-filtered-out'), true);
    const saved = page.window.sessionStorage.getItem('smg-search-page-tags');
    const next = await t.open({
        url: ORIGIN + query + '&page=2',
        html: fixture(['<span class="label">Fruit Cake</span>Batata assada']),
        before(window) { window.sessionStorage.setItem('smg-search-page-tags', saved); },
    });
    assert.ok(await next.waitFor(() => next.$('.p-body-main .block-row.smg-search-filtered-out')));
    assert.equal(next.$('.p-body-header + .smg-search-noresults').hidden, false);
});

scenario('relevance identifies real headings and ranks title matches above post text across pages', async t => {
    const next = '<a class="pageNav-jump--next" href="/search/321/?page=2">Next</a>';
    const rows = entries => '<div class="block-body">' + entries.map(([id, title, snippet]) =>
        `<div class="contentRow"><div class="contentRow-header"><a class="username" href="/members/example.8/">CyprésLab</a></div><div class="contentRow-main"><h3 class="contentRow-title"><a href="/threads/fixture.${id}/">${title}</a></h3><div class="contentRow-snippet">${snippet}</div></div></div>`
    ).join('') + '</div>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        routes: [
            [/\/search\/search$/, { body: rows([[1, 'Field notes', 'CyprésLab'], [2, 'CYPRESLAB reports', 'Fruit']]) + next }],
            [/\/search\/321\/\?page=2$/, { body: rows([[3, 'CypresLaboratory', 'Fruit'], [4, 'CyprésLab', 'Fruit']]) }],
        ],
    });
    search(page, 'CYPRESLAB');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles().length === 2));
    assert.deepEqual(titles(), ['CYPRESLAB reports', 'Field notes']);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().length === 4));
    assert.deepEqual(titles(), ['CyprésLab', 'CYPRESLAB reports', 'CypresLaboratory', 'Field notes']);
    page.click('.smg-toggle-title-only');
    assert.deepEqual(titles(), ['CyprésLab', 'CYPRESLAB reports', 'CypresLaboratory']);
    assert.equal(page.requested(/\/search\/search/).length, 1, 'keeps the complete loaded corpus and cursor');
});

scenario('strict search retries plain tokens without the server title flag and keeps the fallback cursor', async t => {
    const next = '<a rel="next" href="/search/135/?page=2">Next</a>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
        routes: [
            [/\/search\/search$/, (url, init) => {
                const fields = postFields({ init });
                if (fields.has('c[title_only]') || fields.get('keywords') !== 'cypreslab') return { body: resultRows([]) };
                return { body: resultRows(['Field notes', 'CYPRESLAB report']) + next };
            }],
            [/\/search\/135\/\?page=2$/, { body: resultRows(['CyprèsLab']).replace('result-0.1', 'exact.14') }],
        ],
    });
    search(page, 'CypresLab');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles().length === 1));
    assert.deepEqual(titles(), ['CYPRESLAB report']);
    assert.deepEqual(page.requested(/\/search\/search/).map(r => {
        const fields = postFields(r);
        return [fields.get('keywords'), fields.has('c[title_only]')];
    }), [['cypreslab*', true], ['cypreslab', true], ['cypreslab', false]]);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().length === 2));
    assert.deepEqual(titles(), ['CyprèsLab', 'CYPRESLAB report']);
});

scenario('native results keep a locally applied title filter across result pages', async t => {
    const query = '/search/331/?q=CYPRESLAB';
    const fixture = titles => listingPage().replace(/forum_view/g, 'search_results')
        .replace('<div class="block-filterBar">', resultRows(titles) + '<div class="block-filterBar">');
    const page = await t.open({
        url: ORIGIN + query + '&page=2',
        html: fixture(['Field notes', 'CyprésLab journal']),
    });
    const visible = page => page.$$('.p-body-main .contentRow:not(.smg-search-filtered-out) .contentRow-title').map(row => row.textContent);
    assert.deepEqual(visible(page), ['CyprésLab journal', 'Field notes']);
    page.click('#smg-rs-panel .smg-search-switch');
    assert.deepEqual(visible(page), ['CyprésLab journal']);
    const saved = page.window.sessionStorage.getItem('smg-search-page-tags');
    for (const n of [1, 3]) {
        const next = await t.open({
            url: ORIGIN + query + (n > 1 ? '&page=' + n : ''),
            html: fixture(['Forest journal', n === 1 ? 'CyprèsLab' : 'CypresLaboratory']),
            before(window) { window.sessionStorage.setItem('smg-search-page-tags', saved); },
        });
        assert.equal(next.$('#smg-rs-panel .smg-search-switch').getAttribute('aria-checked'), 'true');
        assert.deepEqual(visible(next), [n === 1 ? 'CyprèsLab' : 'CypresLaboratory']);
    }
});

scenario('strict search keeps native later pages before retrying an exhausted index', async t => {
    const next = '<a rel="next" href="/search/568/?page=2">Next page</a>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        before(window) { window.localStorage.setItem('smg-search-def-titles', '1'); },
        routes: [
            [/\/search\/search$/, (url, init) => {
                const fields = postFields({ init });
                if (fields.get('keywords') === 'cypreslab*') return { body: resultRows(['Field notes']) + next };
                if (fields.has('c[title_only]')) return { body: resultRows([]) };
                return { body: resultRows(['CYPRESLAB']) };
            }],
            [/\/search\/568\/\?page=2$/, { body: resultRows(['Travel log']).replace('result-0.1', 'second.3') }],
        ],
    });
    search(page, 'CyprèsLab');
    assert.ok(await page.waitFor(() => page.$('.smg-search-result-title')?.textContent === 'CYPRESLAB'));
    assert.equal(page.requested(/\/search\/568/).length, 1);
    assert.equal(page.requested(/\/search\/search/).length, 3);
});

scenario('a three-letter relevance search tries one literal title lookup and keeps the primary next page', async t => {
    const primary = resultRows(['Zometa', 'ZOM Journal']) + '<a rel="next" href="/search/640/?page=2">Next</a>';
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        routes: [
            [/\/search\/search$/, (url, init) => {
                const fields = postFields({ init });
                if (fields.get('keywords') === 'zom*') return { body: primary };
                if (fields.get('keywords') === 'zom' && fields.get('c[title_only]') === '1') {
                    return { body: resultRows(['<span class="label label--music">Music</span> ZÖM', 'Unrequested title']).replace('result-0.1', 'exact.445') +
                        '<a rel="next" href="/search/999/?page=2">Lookup page to leave alone</a>' };
                }
                return { body: resultRows([]) };
            }],
            [/\/search\/640\/\?page=2$/, { body: resultRows(['Newly loaded row']).replace('result-0.1', 'second.9') }],
        ],
    });
    search(page, 'zOm');
    page.click('.smg-search-go');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles().length === 3));
    assert.deepEqual(titles(), ['ZÖM', 'ZOM Journal', 'Zometa']);
    assert.deepEqual(page.requested(/\/search\/search/).map(request => {
        const fields = postFields(request);
        return [fields.get('keywords'), fields.get('c[title_only]')];
    }), [['zom*', null], ['zom', '1']]);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().length === 4));
    assert.equal(titles()[0], 'ZÖM');
    assert.equal(page.requested(/\/search\/999/).length, 0);
    assert.equal(page.requested(/\/search\/search/).length, 2);
});

scenario('short search ranks an exact title from the second literal page without changing primary pagination', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr' + FORUM,
        html: listingPage(),
        routes: [
            [/\/search\/search$/, (url, init) => postFields({ init }).get('c[title_only]') === '1'
                ? {
                    redirect: '/search/644/',
                    body: resultRows(['ZOM Archive']) + '<a rel="next" href="/search/644/?page=2">Next</a>',
                } : {
                    redirect: '/search/643/',
                    body: resultRows(['Zometa', 'ZOM Journal']) + '<a rel="next" href="/search/643/?page=2">Next</a>',
                }],
            [/\/search\/644\/\?page=2$/, {
                body: resultRows(['ZOM Samples', '<span class="label">Music</span> ZÖM']).replace('result-1.2', 'exact.445') +
                    '<a rel="next" href="/search/644/?page=3">Next</a>',
            }],
            [/\/search\/643\/\?page=2$/, { body: resultRows(['Newly loaded row', 'ZÖM'])
                .replace('result-0.1', 'second.9').replace('result-1.2', 'exact.445') }],
        ],
    });
    search(page, 'zOm');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles()[0] === 'ZÖM'), 'the exact title on the second literal page ranks first');
    assert.deepEqual(titles(), ['ZÖM', 'ZOM Journal', 'Zometa']);
    assert.equal(page.requested(/\/search\/644\/\?page=2$/).length, 1);
    assert.equal(page.requested(/\/search\/644\/\?page=3$/).length, 0);
    assert.equal(page.requested(/\/search\/643\/\?page=2$/).length, 0);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().includes('Newly loaded row')));
    assert.deepEqual(titles(), ['ZÖM', 'ZOM Journal', 'Zometa', 'Newly loaded row']);
});

scenario('literal title search reuses the primary pager when its exact match is on page two', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr' + FORUM,
        html: listingPage(),
        routes: [
            [/\/search\/search$/, {
                redirect: '/search/645/',
                body: resultRows(['ZOM Journal']) + '<a rel="next" href="/search/645/?page=2">Next</a>',
            }],
            [/\/search\/645\/\?page=2$/, {
                body: resultRows(['ZÖM']).replace('result-0.1', 'exact.445') +
                    '<a rel="next" href="/search/645/?page=3">Next</a>',
            }],
            [/\/search\/645\/\?page=3$/, {
                body: resultRows(['ZOM Archive']).replace('result-0.1', 'third.9'),
            }],
        ],
        before(window) {
            window.localStorage.setItem('smg-search-def-titles', '1');
            window.localStorage.setItem('smg-search-like', '0');
        },
    });
    search(page, 'ZOM');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles()[0] === 'ZÖM'));
    assert.deepEqual(titles(), ['ZÖM', 'ZOM Journal']);
    assert.equal(page.requested(/\/search\/search/).length, 1);
    assert.equal(page.requested(/\/search\/645\/\?page=2$/).length, 1);
    assert.equal(page.requested(/\/search\/645\/\?page=3$/).length, 0);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().includes('ZOM Archive')));
    assert.equal(page.requested(/\/search\/645\/\?page=2$/).length, 1);
});

scenario('short search without a returned exact title can find it on a later primary page', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        routes: [
            [/\/search\/search$/, (url, init) => ({
                body: postFields({ init }).get('keywords') === 'zom*'
                    ? resultRows(['Zometa']) + '<a rel="next" href="/search/641/?page=2">Next</a>' : resultRows([]),
            })],
            [/\/search\/641\/\?page=2$/, { body: resultRows(['ZOM']).replace('result-0.1', 'exact.433') }],
        ],
    });
    search(page, 'zom');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => titles().length === 1));
    assert.deepEqual(titles(), ['Zometa']);
    page.click('.smg-search-sentinel button');
    assert.ok(await page.waitFor(() => titles().length === 2));
    assert.deepEqual(titles(), ['ZOM', 'Zometa']);
    assert.equal(page.requested(/\/search\/search/).length, 2);
});

scenario('explicit global search filters send the same request from home, threads and listings', async t => {
    const csrfForm = action => '<form data-xf-init="quick-search" action="' + action + '">' +
        '<input name="_xfToken" value="fixture"></form>';
    const surfaces = [
        ['/', homePage(), '/search/search'],
        [THREAD, threadPage({ posts: [{ id: 1 }] }), 'search/search?c%5Bthread%5D=100'],
        [FORUM, listingPage(), '/search/search?c%5Bnodes%5D%5B0%5D=5'],
    ];
    const fieldsBySurface = [];
    for (const [path, html, action] of surfaces) {
        const page = await t.open({
            url: ORIGIN + path, html: html.replace('<div class="p-body">', csrfForm(action) + '<div class="p-body">'),
            routes: [[/\/search\/search(?:\?|$)/, { body: resultRows(['ZOM']) }]],
            before(window) {
                window.localStorage.setItem('smg-search-def-titles', '1');
                window.localStorage.setItem('smg-search-def-order', '1');
            },
        });
        assert.equal(page.$('.smg-search-scope-select').value, 'everywhere');
        page.$('.smg-search-author-inp').value = 'Example';
        search(page, 'zom');
        assert.ok(await page.waitFor(() => page.$('.smg-search-result-title')?.textContent === 'ZOM'));
        const requests = page.requested(/\/search\/search/);
        assert.equal(requests.length, 1, 'date does not run a relevance lookup');
        assert.equal(new URL(requests[0].url).search, '');
        const fields = postFields(requests[0]);
        fields.delete('_xfToken');
        fieldsBySurface.push(Array.from(fields));
    }
    assert.deepEqual(fieldsBySurface, Array.from({ length: 3 }, () => [
        ['keywords', 'zom*'], ['c[title_only]', '1'], ['order', 'date'], ['c[users]', 'Example'],
    ]));
});

scenario('the title toggle stays responsive while a short exact lookup is pending', async t => {
    const page = await t.open({
        url: ORIGIN + FORUM,
        html: listingPage(),
        routes: [[/\/search\/search$/, (url, init) => postFields({ init }).get('keywords') === 'zom*'
            ? { body: resultRows(['Body only', 'Zometa']) }
            : { body: resultRows(['ZOM']).replace('result-0.1', 'exact.909'), delay: 300 }]],
    });
    search(page, 'zom');
    const titles = () => page.$$('.smg-search-result-title').map(el => el.textContent);
    assert.ok(await page.waitFor(() => page.requested(/\/search\/search/).length === 2));
    page.click('.smg-toggle-title-only');
    assert.ok(page.$('.smg-search-rloading'));
    assert.deepEqual(titles(), []);
    page.click('.smg-toggle-title-only');
    assert.ok(page.$('.smg-search-rloading'));
    assert.deepEqual(titles(), []);
    assert.ok(await page.waitFor(() => titles()[0] === 'ZOM'));
    assert.deepEqual(titles(), ['ZOM', 'Zometa', 'Body only']);
    assert.equal(page.requested(/\/search\/search/).length, 2);
});
