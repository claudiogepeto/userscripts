'use strict';
// Alerts popover: opens from the bell, uses the shared popover registry, loads alert history,
// and becomes a full-screen drawer on phones.
const assert = require('node:assert/strict');
const { scenario, Backing, fixture } = require('../harness');
const { threadPage, threadRow, alertsJson, watchedThreadsPage, THREAD } = require('../lib');

const URL = 'https://forums.socialmediagirls.com' + THREAD;
const ALERTS = /\/account\/alerts(?:\?|$)(?!.*mark-read)/;

// Page 1 and 2 add alerts; pages 3 and 4 repeat existing rows and end paging.
function alertHistory(extra) {
    const pages = Object.assign({
        1: [[{ id: 801, unread: true }, { id: 802, unread: true }, { id: 803 }], '/account/alerts?page=2'],
        2: [[{ id: 804 }, { id: 805 }], '/account/alerts?page=3'],
        3: [[{ id: 805 }], '/account/alerts?page=4'],
        4: [[{ id: 804 }], '/account/alerts?page=5'],
    }, extra);
    return [[ALERTS, url => {
        const n = +((url.match(/[?&]page=(\d+)/) || [])[1] || 1);
        const pg = pages[n];
        if (pg === 'fail') return null;
        return alertsJson(pg[0], pg[1], n === 1 ? 2 : undefined);
    }]];
}
const pagesAsked = page => page.requested(ALERTS).map(f => +((f.url.match(/[?&]page=(\d+)/) || [])[1] || 1));
const rowIds = page => page.$$('#smg-alpop li.alert').map(li => li.getAttribute('data-alert-id'));
const pop = page => page.$('#smg-alpop');

function postOnlyAlert(id, title, prefix) {
    const response = alertsJson([{ id }], null);
    const original = `<a href="/threads/thread-${id}.${id}/unread" class="fauxBlockLink-blockLink">Thread ${id}</a>`;
    const badge = prefix ? `<span class="prefix">${prefix}</span>` : '';
    response.json.html.content = response.json.html.content.replace(original,
        `<a href="/posts/${id}/" class="fauxBlockLink-blockLink">${badge}${title}</a>`);
    return response;
}

function seedCompleteWatchedSnapshot(idb, rows, site = 'forums.socialmediagirls.com|id-1', generation = 'title-match') {
    const records = rows.map((entry, position) => {
        const prefix = entry.prefix ? `<span class="prefix">${entry.prefix}</span>` : '';
        const html = threadRow(Object.assign({}, entry, { prefix }));
        const path = `/threads/${entry.slug || 'thread-' + entry.id}.${entry.id}/`;
        return {
            key: `${site}|${generation}|${path}`, site, generation, path,
            latest_post_id: entry.latestPostId || '', thumbnail_url: entry.thumb || '', position, html,
        };
    });
    idb.seed('smg-feed', 'watchedRows', records);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: records.length, pageCount: 2, syncedAt: Date.now(),
    } }]);
}

scenario('alerts refresh the watched list when stored followed threads do not cover their thumbnails', async t => {
    const idb = new Backing();
    idb.seed('smg-feed', 'followed', [{ path: '/threads/unrelated.999/', thumbnail_url: 'https://media.example.invalid/999.jpg' }]);
    const watched = watchedThreadsPage({ rows: [801, 802, 803].map(id => ({ id, thumb: `https://media.example.invalid/${id}.jpg` })) });
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [...alertHistory({ 1: [[{ id: 801 }, { id: 802 }, { id: 803 }], null] }), [/\/watched\/threads/, { body: watched }]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 3));
    assert.equal(page.requested(/\/watched\/threads/).length, 1);
});

scenario('alerts refresh an expired thumbnail even when every followed item has a stored image', async t => {
    const idb = new Backing();
    idb.seed('smg-feed', 'followed', [801, 802, 803].map(id => ({
        path: `/threads/thread-${id}.${id}/`, thumbnail_url: `https://media.example.invalid/old-${id}.jpg`,
    })));
    const watched = watchedThreadsPage({ rows: [801, 802, 803].map(id => ({ id, thumb: `https://media.example.invalid/new-${id}.jpg` })) });
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [...alertHistory({ 1: [[{ id: 801 }, { id: 802 }, { id: 803 }], null] }), [/\/watched\/threads/, { body: watched }]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 3));
    page.$('#smg-alpop .smg-al-icon--thumb img').dispatchEvent(new page.window.Event('error'));
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.includes('new-')));
    assert.equal(page.requested(/\/watched\/threads/).length, 1);
});

scenario('alerts recover exact thread thumbnails already stored in followed threads', async t => {
    const idb = new Backing();
    idb.seed('smg-feed', 'followed', [801, 802, 803].map(id => ({
        path: `/threads/thread-${id}.${id}/`, thumbnail_url: `https://media.example.invalid/${id}.jpg`,
    })));
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb, routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 3));
    assert.match(page.$('#smg-alpop .smg-al-icon--thumb img').src, /801\.jpg$/);
});

scenario('post-link alerts join the exact timeline post to its followed-thread thumbnail', async t => {
    const idb = new Backing();
    idb.seed('smg-feed', 'timeline', [
        { post_id: '915', thread_path: '/threads/target.2915/', thread_thumb: '' },
        { post_id: '916', thread_path: '/threads/unrelated.2916/', thread_thumb: '' },
    ]);
    idb.seed('smg-feed', 'followed', [
        { path: '/threads/target.2915/', thumbnail_url: '' },
        { path: '/threads/unrelated.2916/', thumbnail_url: 'https://media.example.invalid/wrong.jpg' },
    ]);
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [
            [ALERTS, alerts],
            [/\/watched\/threads/, { body: watchedThreadsPage({ rows: [{ id: 2915, slug: 'target', thumb: 'https://media.example.invalid/target.jpg' }] }) }],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/target.jpg')));
    assert.equal(page.requested(/\/watched\/threads/).length, 1, 'the exact thread is resolved from the followed list');
});

scenario('post-only alert aliases join an exact latest post without timeline rows or cross-thread matches', async t => {
    const alerts = alertsJson([{ id: 915 }, { id: 916 }], null);
    alerts.json.html.content = alerts.json.html.content
        .replace('/threads/thread-915.915/unread', '/posts/915/')
        .replace('/threads/thread-916.916/unread', '/goto/post?id=915');
    const watched = watchedThreadsPage({ rows: [
        { id: 2915, slug: 'target', thumb: 'https://media.example.invalid/target.jpg' },
        { id: 2916, slug: 'unrelated', thumb: 'https://media.example.invalid/wrong.jpg' },
    ] })
        .replace('/threads/target.2915/latest', '/threads/target.2915/post-915')
        .replace('/threads/unrelated.2916/latest', '/threads/unrelated.2916/post-916');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [[ALERTS, alerts], [/\/watched\/threads/, { body: watched }]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 2),
        `thumbs=${page.$$('#smg-alpop .smg-al-icon--thumb img').length}; watchedRequests=${page.requested(/watched\/threads/).length}`);
    assert.deepEqual(page.$$('#smg-alpop .smg-al-icon--thumb img').map(img => img.src), [
        'https://media.example.invalid/target.jpg', 'https://media.example.invalid/target.jpg',
    ], 'duplicate post references resolve only to the thread with the exact latest-post ID');
    assert.equal(page.requested(/mark-read/).length, 0, 'thumbnail recovery never marks alerts read');
});

scenario('a recent post-only alert is not guessed from a followed row whose native latest link has no post ID', async t => {
    const idb = new Backing();
    const site = 'forums.socialmediagirls.com|id-1';
    const generation = 'complete-with-native-latest-route';
    const html = threadRow({ id: 2915, slug: 'target', title: 'Fixture topic', thumb: 'https://media.example.invalid/target.jpg' });
    assert.match(html, /\/threads\/target\.2915\/latest/);
    idb.seed('smg-feed', 'watchedRows', [{
        key: `${site}|${generation}|/threads/target.2915/`, site, generation,
        path: '/threads/target.2915/', latest_post_id: '', thumbnail_url: 'https://media.example.invalid/target.jpg',
        position: 0, html,
    }]);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: 1, pageCount: 1, syncedAt: Date.now(),
    } }]);
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb, routes: [[ALERTS, alerts]] });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
    await page.settle(100);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0,
        'the native latest URL exposes no exact relation to this post-only alert');
    assert.equal(page.requested(/\/watched\/threads/).length, 0,
        'a complete snapshot with no post-ID match does not trigger a futile page crawl');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('a post-only alert resolves by a unique normalized title and matching prefix in the complete snapshot', async t => {
    const idb = new Backing();
    seedCompleteWatchedSnapshot(idb, [{
        id: 2915, slug: 'target', title: 'Café / Topic', prefix: 'Category A',
        thumb: 'https://media.example.invalid/title-match.jpg',
    }]);
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [[ALERTS, postOnlyAlert(915, 'Cafe\u0301 / Topic', 'Category A')]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/title-match.jpg')));
    assert.equal(page.requested(/\/watched\/threads/).length, 0, 'the scoped complete snapshot is sufficient');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('title fallback rejects renamed topics and delimiter changes', async t => {
    const cases = [
        { alert: 'Original topic', row: 'Renamed topic' },
        { alert: 'Alpha Beta', row: 'Alpha / Beta' },
    ];
    for (let i = 0; i < cases.length; i++) {
        const idb = new Backing();
        seedCompleteWatchedSnapshot(idb, [{
            id: 2915, slug: 'target', title: cases[i].row, prefix: 'Category A',
            thumb: `https://media.example.invalid/unsafe-${i}.jpg`,
        }], undefined, `renamed-${i}`);
        const page = await t.open({
            url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
            routes: [[ALERTS, postOnlyAlert(915, cases[i].alert, 'Category A')]],
        });
        page.click('.smg-tb-bellbtn');
        assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
        await page.settle(80);
        assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
        assert.equal(page.requested(/mark-read/).length, 0);
    }
});

scenario('title fallback rejects normalized duplicates and conflicting prefix context', async t => {
    const cases = [
        [
            { id: 2915, slug: 'first', title: 'Shared topic', prefix: 'Category A', thumb: 'https://media.example.invalid/first.jpg' },
            { id: 2916, slug: 'second', title: ' shared   topic ', prefix: 'Category A', thumb: 'https://media.example.invalid/second.jpg' },
        ],
        [{ id: 2915, slug: 'target', title: 'Shared topic', prefix: 'Category B', thumb: 'https://media.example.invalid/conflict.jpg' }],
    ];
    for (let i = 0; i < cases.length; i++) {
        const idb = new Backing();
        seedCompleteWatchedSnapshot(idb, cases[i], undefined, `ambiguous-${i}`);
        const page = await t.open({
            url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
            routes: [[ALERTS, postOnlyAlert(915, 'Shared topic', 'Category A')]],
        });
        page.click('.smg-tb-bellbtn');
        assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
        await page.settle(80);
        assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
    }
});

scenario('title fallback never reads another account snapshot', async t => {
    const idb = new Backing();
    seedCompleteWatchedSnapshot(idb, [{
        id: 2915, slug: 'other-account', title: 'Shared private title', prefix: 'Category A',
        thumb: 'https://media.example.invalid/other-account.jpg',
    }], 'forums.socialmediagirls.com|id-2', 'account-two');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [[ALERTS, postOnlyAlert(915, 'Shared private title', 'Category A')]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
    await page.settle(80);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
    assert.equal(page.idbRows('meta').find(row => row.key.startsWith('watched-index:forums.socialmediagirls.com|id-1'))?.val?.complete, undefined);
});

scenario('title fallback cannot override an exact post-ID relation to another topic', async t => {
    const idb = new Backing();
    const exact = '/threads/actual.2915/';
    idb.seed('smg-feed', 'timeline', [{ post_id: '915', thread_path: exact, thread_thumb: 'https://media.example.invalid/exact.jpg' }]);
    seedCompleteWatchedSnapshot(idb, [
        { id: 2915, slug: 'actual', title: 'Actual topic', prefix: 'Category A', latestPostId: '915', thumb: 'https://media.example.invalid/exact.jpg' },
        { id: 2916, slug: 'title-candidate', title: 'Alert title', prefix: 'Category A', thumb: 'https://media.example.invalid/wrong-title.jpg' },
    ], undefined, 'conflicting-exact-source');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [[ALERTS, postOnlyAlert(915, 'Alert title', 'Category A')]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
    await page.settle(100);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('a cold post-only lookup stops when native followed rows expose only the latest route', async t => {
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const nativePage = watchedThreadsPage({ rows: [
        { id: 2915, slug: 'target', title: 'Fixture topic', thumb: 'https://media.example.invalid/target.jpg' },
    ], page: 1, of: 3 });
    assert.match(nativePage, /\/threads\/target\.2915\/latest/);
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [[ALERTS, alerts], [/\/watched\/threads/, { body: nativePage }]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
    await page.settle(100);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
    assert.equal(page.requested(/\/watched\/threads/).length, 1,
        'the resolver does not crawl pages that cannot expose exact post identities');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('a cold alert cache joins an exact post ID from a later native watched page', async t => {
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const watchedPage = (pageNumber, row) => watchedThreadsPage({ rows: [row], page: pageNumber, of: 3 })
        .replace(`/threads/${row.slug}.${row.id}/latest`, `/threads/${row.slug}.${row.id}/post-${row.postId}`);
    const pages = {
        1: watchedPage(1, { id: 2911, slug: 'first', postId: 911, thumb: 'https://media.example.invalid/first.jpg' }),
        2: watchedPage(2, { id: 2912, slug: 'second', postId: 912, thumb: 'https://media.example.invalid/second.jpg' }),
        3: watchedPage(3, { id: 2915, slug: 'target', postId: 915, thumb: 'https://media.example.invalid/target.jpg' }),
    };
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            [ALERTS, alerts],
            [/\/watched\/threads(?:\/page-(\d+))?(?:\?|$)/, url => {
                const pageNumber = Number((url.match(/page-(\d+)/) || [])[1] || 1);
                return { body: pages[pageNumber] };
            }],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/target.jpg')));
    assert.equal(page.requested(/\/watched\/threads/).length, 3,
        'one batched lookup follows native pagination only through the matching page');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('an alert resolver waits for the in-flight full watched sync instead of duplicating its page requests', async t => {
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const first = watchedThreadsPage({ rows: [{ id: 2911, slug: 'first', thumb: 'https://media.example.invalid/first.jpg' }], page: 1, of: 2 })
        .replace('/threads/first.2911/latest', '/threads/first.2911/post-911');
    const second = watchedThreadsPage({ rows: [{ id: 2915, slug: 'target', thumb: 'https://media.example.invalid/target.jpg' }], page: 2, of: 2 })
        .replace('/threads/target.2915/latest', '/threads/target.2915/post-915');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            [ALERTS, alerts],
            [/\/watched\/threads(?:\?|$)/, () => ({ delay: 120, body: first })],
            [/\/watched\/threads\/page-2/, () => ({ delay: 700, body: second })],
        ],
    });
    page.click('#smg-nav-settings');
    page.click('.smg-set-watched-run');
    assert.ok(await page.waitFor(() => page.requested(/\/watched\/threads/).length === 1));
    assert.ok(await page.waitFor(() => page.requested(/page-2/).length === 1));
    page.click('#smg-watched-sync-modal .smg-wsync-background');
    page.click('#smg-settings-modal .smg-set-x');
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/target.jpg'), 5000));
    assert.equal(page.requested(/\/watched\/threads/).length, 2,
        'the alert uses the committed complete snapshot after sync and adds no duplicate page fetches');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('post-only alerts join exact last-post IDs from every page in a complete local watched snapshot', async t => {
    const idb = new Backing();
    const site = 'forums.socialmediagirls.com|id-1';
    const generation = 'fixture-complete';
    const rowHtml = threadRow({ id: 2915, slug: 'target', thumb: 'https://media.example.invalid/cached-target.jpg' })
        .replace('/threads/target.2915/latest', '/posts/915/');
    idb.seed('smg-feed', 'watchedRows', [{
        key: `${site}|${generation}|/threads/target.2915/`, site, generation,
        path: '/threads/target.2915/', latest_post_id: '915', thumbnail_url: 'https://media.example.invalid/cached-target.jpg',
        position: 21, html: rowHtml,
    }]);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: 22, pageCount: 2, syncedAt: Date.now(),
    } }]);
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/goto/post?id=915');
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb, routes: [[ALERTS, alerts]] });
    await page.waitFor(() => idb.rows('smg-feed', 'watchedRows').length === 1 && idb.rows('smg-feed', 'meta').some(row => row.key === `watched-index:${site}`));
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')));
    assert.equal(page.$('#smg-alpop .smg-al-icon--thumb img').src, 'https://media.example.invalid/cached-target.jpg');
    assert.equal(idb.rows('smg-feed', 'watchedRows')[0].latest_post_id, '915', 'the joined identity comes from the exact cached last-post ID');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('a post alert resolves against the complete snapshot after watched sync finishes', async t => {
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const partialWatched = watchedThreadsPage({ rows: [{ id: 2915, slug: 'target', thumb: 'https://media.example.invalid/old.jpg' }] })
        .replace('/threads/target.2915/latest', '/threads/target.2915/post-914');
    const completeWatched = watchedThreadsPage({ rows: [{ id: 2915, slug: 'target', thumb: 'https://media.example.invalid/hydrated.jpg' }] })
        .replace('/threads/target.2915/latest', '/posts/915/');
    let watchedRequests = 0;
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [...alertHistory({ 1: [[{ id: 915 }], null] }), [/\/watched\/threads/, () => ({ body: ++watchedRequests === 1 ? partialWatched : completeWatched })]],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon[data-smg-thumb-attempted]')));
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0);
    await page.settle(100);

    page.click('#smg-nav-settings');
    assert.ok(await page.waitFor(() => page.$('#smg-settings-modal')?.open));
    page.click('.smg-set-watched-run');
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 1')));
    assert.equal(page.idbRows('watchedRows')[0].latest_post_id, '915');
    assert.equal(page.idbRows('watchedRows')[0].thumbnail_url, 'https://media.example.invalid/hydrated.jpg');
    const hydratedAlerts = alertHistory({ 1: [[{ id: 915 }], null] });
    const hydratedResponse = hydratedAlerts[0][1];
    hydratedAlerts[0][1] = (...args) => {
        const response = hydratedResponse(...args);
        response.json.html.content = response.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
        return response;
    };
    const hydratedPage = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb: page.idb,
        routes: hydratedAlerts,
    });
    hydratedPage.click('.smg-tb-bellbtn');
    assert.ok(await hydratedPage.waitFor(() => hydratedPage.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/hydrated.jpg')));
    assert.equal(hydratedPage.requested(/mark-read/).length, 0);
});

scenario('an unknown historical post stays unassociated even when its title matches a followed thread', async t => {
    const body = fixture('alert-post-only', { alert: 'fixture-alert', post: '999999' });
    const watched = watchedThreadsPage({ rows: [{ id: 2915, slug: 'target', title: 'Fixture topic', thumb: 'https://media.example.invalid/must-not-match.jpg' }] })
        .replace('/threads/target.2915/latest', '/threads/target.2915/post-914');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            [ALERTS, { json: { status: 'ok', html: { content: body }, visitor: { alerts_unread: 1 } } }],
            [/\/watched\/threads/, { body: watched }],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop li.alert .smg-al-icon[data-smg-thumb-attempted]')));
    await page.settle(100);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0, 'the post has no exact relation in local records');
    assert.ok(page.$('#smg-alpop li.alert .smg-al-icon').firstElementChild?.hidden === false, 'placeholder remains visible');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('conflicting local post aliases keep the safe placeholder instead of choosing a thread', async t => {
    const idb = new Backing();
    idb.seed('smg-feed', 'timeline', [
        { post_id: '915', thread_path: '/threads/first.2915/' },
        { post_id: 915, thread_path: '/threads/second.2916/' },
    ]);
    idb.seed('smg-feed', 'followed', [
        { path: '/threads/first.2915/', thumbnail_url: 'https://media.example.invalid/first.jpg' },
        { path: '/threads/second.2916/', thumbnail_url: 'https://media.example.invalid/second.jpg' },
    ]);
    const alerts = alertsJson([{ id: 915 }], null);
    alerts.json.html.content = alerts.json.html.content.replace('/threads/thread-915.915/unread', '/posts/915/');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }), idb,
        routes: [[ALERTS, alerts], [/\/watched\/threads/, { body: watchedThreadsPage({ rows: [
            { id: 2915, slug: 'first', thumb: 'https://media.example.invalid/first.jpg' },
            { id: 2916, slug: 'second', thumb: 'https://media.example.invalid/second.jpg' },
        ] }) }]],
    });
    page.click('.smg-tb-bellbtn');
    await page.settle(120);
    assert.equal(page.$('#smg-alpop .smg-al-icon img'), null);
    assert.ok(page.$('#smg-alpop .smg-al-icon > span').hidden === false);
});

scenario('each loaded alert-history page resolves thumbnails in one batched followed-list pass', async t => {
    const watchedPage = page => watchedThreadsPage({
        rows: [{ id: page === 1 ? 801 : 802, thumb: `https://media.example.invalid/followed-${page}.jpg` }],
        page, of: 2,
    });
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            [/\/account\/alerts(?:\?|$)/, url => {
                const next = /page=2/.test(url);
                const result = alertsJson([{ id: next ? 802 : 801 }], next ? null : '/account/alerts?page=2');
                return result;
            }],
            [/\/watched\/threads/, url => ({ body: watchedPage(/page-2/.test(url) ? 2 : 1) })],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 2));
    assert.deepEqual(page.$$('#smg-alpop .smg-al-icon--thumb img').map(img => img.src), [
        'https://media.example.invalid/followed-1.jpg', 'https://media.example.invalid/followed-2.jpg',
    ]);
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('alerts recover thumbnails from later pages of followed threads', async t => {
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            ...alertHistory({ 1: [[{ id: 915 }], null] }),
            [/\/watched\/threads/, url => {
                const isNext = /page-2/.test(url);
                return { body: watchedThreadsPage({
                    rows: [{ id: isNext ? 915 : 914, thumb: `https://media.example.invalid/${isNext ? 915 : 914}.jpg` }],
                    page: isNext ? 2 : 1, of: 2,
                }) };
            }],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$('#smg-alpop .smg-al-icon--thumb img')?.src.endsWith('/915.jpg')));
    assert.equal(page.requested(/\/watched\/threads/).length, 2, 'only followed-thread pages are requested');
    assert.equal(page.requested(/mark-read/).length, 0, 'thumbnail recovery never marks alerts read');
});

scenario('alert thumbnails paint as soon as a followed-list page resolves them', async t => {
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            ...alertHistory({ 1: [[{ id: 914 }, { id: 915 }], null] }),
            [/\/watched\/threads/, url => ({
                body: watchedThreadsPage({
                    rows: [{ id: /page-2/.test(url) ? 915 : 914, thumb: `https://media.example.invalid/${/page-2/.test(url) ? 915 : 914}.jpg` }],
                    page: /page-2/.test(url) ? 2 : 1, of: 2,
                }),
                delay: /page-2/.test(url) ? 3500 : 0,
            })],
        ],
    });
    page.click('.smg-tb-bellbtn');
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length >= 1));
    assert.match(page.$('#smg-alpop .smg-al-icon--thumb img').src, /914\.jpg$/);
    assert.equal(page.$$('#smg-alpop .smg-al-icon:not(.smg-al-icon--thumb)').length, 1,
        'the first page paints while the later page request is still pending; requests=' + page.requested(/\/watched\/threads/).length);
    assert.ok(await page.waitFor(() => page.$$('#smg-alpop .smg-al-icon--thumb img').length === 2, 5000));
    assert.equal(page.requested(/\/watched\/threads/).length, 2, 'one batched request resolves each of the two pages');
    assert.equal(page.requested(/mark-read/).length, 0);
});

scenario('alert thumbnail recovery stops at an off-site followed-list pagination link', async t => {
    const watched = watchedThreadsPage({ rows: [{ id: 914, thumb: 'https://media.example.invalid/914.jpg' }], of: 2 })
        .replace('href="/watched/threads/page-2"', 'href="https://outside.example/page-2"');
    const page = await t.open({
        url: URL, html: threadPage({ posts: [{ id: 1 }] }),
        routes: [
            ...alertHistory({ 1: [[{ id: 917 }], null] }),
            [/\/watched\/threads/, { body: watched }],
        ],
    });
    page.click('.smg-tb-bellbtn');
    await page.settle(100);
    assert.ok(page.requested(/\/watched\/threads/).length > 0, 'the followed list is used as the image source');
    assert.equal(page.requested(/outside\.example/).length, 0);
    assert.equal(page.$$('#smg-alpop .smg-al-icon--thumb img').length, 0, 'missing images keep the safe placeholder');
    assert.equal(page.requested(/mark-read/).length, 0, 'thumbnail recovery never marks alerts read');
});
async function closeLegacyRail(page) {
    if (page.$('#smg-aldock .smg-aldock-close')) {
        page.click('#smg-aldock .smg-aldock-close');
        await page.settle(100);
    }
}
async function openedPopover(page) {
    await page.settle(250);
    const el = pop(page);
    const opened = !!el && el.classList.contains('open');
    // Let the legacy rail close before a deliberate pre-implementation failure.
    if (!el) await closeLegacyRail(page);
    assert.ok(opened, 'the bell opens the alerts popover');
    return el;
}

scenario('the desktop bell toggles one body popover and loads alerts on open', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }], alertBadge: '2' }), routes: alertHistory() });
    assert.equal(pop(page), null, 'popover is created on first open');
    page.click('.smg-tb-bellbtn');
    const dock = await openedPopover(page);
    assert.ok(dock.classList.contains('open'));
    assert.equal(page.$$('body > #smg-alpop').length, 1);
    assert.deepEqual(rowIds(page).slice(0, 3), ['801', '802', '803']);
    assert.equal(pop(page).querySelectorAll('.smg-alpop-skel-row').length, 0, 'skeleton rows are replaced');
    assert.equal(page.text('#smg-alpop .smg-alpop-n'), '2', 'the unread count is shown');
    page.click('.smg-tb-bellbtn');
    assert.ok(!pop(page).classList.contains('open'), 'the bell closes it');
});

scenario('n toggles the alerts popover and an 800px desktop can open it', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), width: 800, routes: alertHistory() });
    page.key('n');
    const alerts = await openedPopover(page);
    assert.ok(alerts.classList.contains('open'));
    page.key('n');
    await page.settle(100);
    assert.ok(!pop(page).classList.contains('open'));
});

scenario('the alerts popover stays open inside, closes outside and on Escape', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    const alerts = await openedPopover(page);
    page.click(alerts.querySelector('.smg-alpop-body'));
    assert.ok(alerts.classList.contains('open'), 'an inside click keeps it open');
    page.click('.p-footer');
    assert.ok(!alerts.classList.contains('open'), 'an outside click closes it');
    page.click('.smg-tb-bellbtn');
    await openedPopover(page);
    page.key('Escape');
    assert.ok(!alerts.classList.contains('open'), 'Escape closes it');
});

scenario('opening another registered popover closes the alerts popover', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }], page: 1, of: 3 }), routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    const alerts = await openedPopover(page);
    const jump = page.$$('.smg-bar .smg-bar-btn').find(b => b.title === 'Go to page');
    assert.ok(jump, 'the thread bar has a registered popover trigger');
    page.click(jump);
    assert.ok(!alerts.classList.contains('open'));
    assert.ok(page.$('body > .smg-bar-pop--jump').classList.contains('open'));
});

scenario('the alerts popover is never restored or persisted and never reserves a rail', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), gm: { 'smg-alerts-dock': '1' }, routes: alertHistory() });
    await page.settle(50);
    assert.equal(pop(page), null, 'a previously saved rail does not mount or open');
    page.click('.smg-tb-bellbtn');
    await page.settle(250);
    const alerts = await openedPopover(page);
    assert.ok(alerts.classList.contains('open'));
    assert.equal(page.gm['smg-alerts-dock'], '1', 'the legacy value is not changed');
    assert.ok(!page.document.documentElement.classList.contains('smg-aldock-on'));
    assert.equal(page.document.documentElement.style.marginRight, '', 'the page is not pushed aside');
    assert.equal(page.document.documentElement.style.getPropertyValue('--smg-aldock-width'), '');
});

scenario('opening the alerts popover never writes the legacy open-state key', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    await openedPopover(page);
    assert.equal(page.gm['smg-alerts-dock'], undefined);
});

scenario('the alerts page can open the alerts popover', async t => {
    const html = threadPage({ posts: [] }).replace(/thread_view/g, 'account_alerts');
    const page = await t.open({ url: 'https://forums.socialmediagirls.com/account/alerts', html, routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    const alerts = await openedPopover(page);
    assert.ok(alerts.classList.contains('open'));
    assert.deepEqual(pagesAsked(page), [1]);
});

scenario('the popover pages history and stops after two pages with nothing new', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory() });
    page.click('.smg-tb-bellbtn');
    await page.settle(300);
    await closeLegacyRail(page);
    assert.deepEqual(rowIds(page), ['801', '802', '803', '804', '805'], 'no alert is repeated');
    assert.deepEqual(pagesAsked(page), [1, 2, 3, 4], 'two all-repeated pages end the list');
    const status = page.$('#smg-alpop .smg-alpop-status');
    assert.ok(!status.hidden);
    assert.equal(page.text(status), 'End of the list');
    page.scroll(page.$('#smg-alpop .smg-alpop-body'));
    await page.settle(50);
    assert.deepEqual(pagesAsked(page), [1, 2, 3, 4], 'scrolling past the end asks for nothing');
});

scenario('a failed history page ends the list instead of retrying on every scroll', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory({ 2: 'fail' }) });
    page.click('.smg-tb-bellbtn');
    await page.settle(200);
    const body = page.$('#smg-alpop .smg-alpop-body');
    for (let i = 0; i < 3; i++) { page.scroll(body); await page.settle(30); }
    assert.deepEqual(pagesAsked(page), [1, 2]);
    await closeLegacyRail(page);
});

scenario('the popover keeps paging when infinite scroll is switched off for pages', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory(), features: { infiniteScroll: false } });
    page.click('.smg-tb-bellbtn');
    await page.settle(250);
    assert.deepEqual(pagesAsked(page), [1, 2, 3, 4]);
    await closeLegacyRail(page);
});

scenario('mark all as read posts to the forum and clears unread rows and count', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }], alertBadge: '2' }), routes: alertHistory() });
    page.route(/\/account\/alerts\/mark-read/, { json: { status: 'ok' } });
    page.click('.smg-tb-bellbtn');
    await page.settle(300);
    await closeLegacyRail(page);
    assert.equal(page.$$('#smg-alpop li.alert.is-unread').length, 2);
    page.click('#smg-alpop .smg-alpop-markread');
    await page.settle(50);
    const post = page.requested(/mark-read/)[0];
    assert.equal(post.method, 'POST');
    assert.match(String(post.init.body), /_xfToken=csrf-token-1/);
    assert.equal(page.$$('#smg-alpop li.alert.is-unread').length, 0);
    assert.ok(page.$('#smg-alpop .smg-alpop-n').hidden, 'count hidden at zero');
    assert.equal(page.gm['smg-alerts-count'], '0');
});

scenario('on a phone the navbar bell opens a full-screen drawer that locks the page', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory(), width: 400, coarse: true, gm: { 'smg-alerts-dock': '1' } });
    await page.settle(80);
    assert.equal(pop(page), null, 'a remembered state does not reopen on a phone');
    page.click('#smg-nav-bell');
    const root = page.document.documentElement;
    await openedPopover(page);
    assert.ok(pop(page).classList.contains('open'));
    assert.ok(root.classList.contains('smg-sheet-lock'), 'background scroll is locked');
    const historyLength = page.window.history.length;
    page.click('#smg-alpop .smg-alpop-close');
    await page.settle(30);
    assert.ok(!root.classList.contains('smg-sheet-lock'), 'closing unlocks the page');
    assert.equal(page.window.history.length, historyLength, 'the drawer is not remembered as an open state');
});

scenario('the mobile alerts dialog moves focus to Close and returns it to the dock', async t => {
    const page = await t.open({ url: URL, html: threadPage({ posts: [{ id: 1 }] }), routes: alertHistory(), width: 320, coarse: true });
    page.click('#smg-nav-bell');
    const dialog = page.$('#smg-alpop');
    assert.equal(dialog.getAttribute('role'), 'dialog');
    assert.equal(dialog.getAttribute('aria-modal'), 'true');
    assert.equal(page.document.activeElement, dialog.querySelector('.smg-alpop-close'));
    page.key('Escape', page.document.activeElement);
    assert.equal(dialog.classList.contains('open'), false);
    assert.equal(page.document.activeElement.id, 'smg-nav-bell');
});
