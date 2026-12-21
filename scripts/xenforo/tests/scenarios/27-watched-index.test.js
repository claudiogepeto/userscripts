'use strict';

const assert = require('node:assert/strict');
const { scenario, Backing } = require('../harness');
const { threadPage, threadRow, watchedThreadsPage } = require('../lib');

scenario('following filter loads every server page before claiming a complete local result set', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First thread', thumb: 'https://media.example.invalid/first.jpg' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads(?:\/page-2)?(?:\?|$)/, url => ({ body: watchedThreadsPage({
            rows: [{ id: 22, title: 'Second-only match', thumb: 'https://media.example.invalid/second.jpg' }], page: 2, of: 2,
        }) })]],
    });
    assert.ok(await page.waitFor(() => page.$('#smg-list-filter')));
    page.click('#smg-list-filter');
    assert.ok(await page.waitFor(() => page.$$('.js-threadList .structItem--thread').length === 2),
        `rows=${page.$$('.js-threadList .structItem--thread').length}; state=${page.text('#smg-watched-sync-modal #smg-watched-sync-message')}; requests=${page.requested(/watched\/threads/).length}`);
    assert.ok(await page.waitFor(() => page.text('#smg-listfilter-pop .smg-lf-index-state') !== 'Loading all followed pages…'),
        `state=${page.text('#smg-listfilter-pop .smg-lf-index-state')}; pages=${page.requested(/watched\/threads/).length}`);
    assert.equal(page.text('#smg-listfilter-pop .smg-lf-index-state'), 'All followed pages are loaded.');
    const search = page.$('#smg-listfilter-pop .smg-lf-input');
    search.value = 'second-only match';
    search.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    assert.deepEqual(page.$$('.js-threadList .structItem--thread:not(.smg-hidden) .structItem-title a').map(a => a.textContent), ['Second-only match']);
    assert.equal(page.requested(/watched\/threads/).length, 1, 'the full-index pass uses the loaded first page and fetches its one successor');
});

scenario('complete followed snapshot includes read and unread rows and deduplicates across native pages', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [
            { id: 101, title: 'Read thread' },
            { id: 102, title: 'Unread thread', unread: true },
        ], page: 1, of: 2 }),
        routes: [[/\/watched\/threads(?:\/page-2)?(?:\?|$)/, () => ({ body: watchedThreadsPage({ rows: [
            { id: 102, title: 'Duplicate unread thread', unread: true },
            { id: 103, title: 'Second read thread' },
        ], page: 2, of: 2 }) })]],
    });

    assert.ok(await page.waitFor(() => page.idbRows('meta').some(row => row.key === 'watched-index:simpcity.cr|id-1' && row.val?.complete)));
    const snapshot = page.idbRows('meta').find(row => row.key === 'watched-index:simpcity.cr|id-1').val;
    const rows = page.idbRows('watchedRows').filter(row => row.generation === snapshot.generation);
    assert.equal(snapshot.pageCount, 2, 'the snapshot traverses every native page');
    assert.equal(snapshot.rowCount, 3, 'the duplicate thread contributes only one row');
    assert.equal(rows.length, 3, 'the complete generation contains the advertised number of unique rows');
    assert.equal(rows.filter(row => /\bis-unread\b|\bstructItem--unread\b/.test(row.html)).length, 1,
        'read and unread threads both remain in the snapshot');
    assert.equal(page.requested(/watched\/threads/).length, 1, 'the second native page is fetched once');
});

scenario('following filter stays explicit about partial data when pagination cannot complete', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First thread' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads(?:\/page-2)?(?:\?|$)/, null]],
    });
    assert.ok(await page.waitFor(() => page.$('#smg-list-filter')));
    page.click('#smg-list-filter');
    assert.ok(await page.waitFor(() => /Partial list/.test(page.text('#smg-listfilter-pop .smg-lf-index-state'))));
    assert.equal(page.$$('.js-threadList .structItem--thread').length, 1);
});

scenario('a 200 non-list response on a later page falls back to a validated full-page response', async t => {
    let pageTwoFullRequests = 0;
    const page = await t.open({
        url: 'https://forums.socialmediagirls.com/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First fixture thread' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads\/page-2(?:\?|$)/, (url, init) => {
            if (url.includes('_xfResponseType=json')) {
                return { status: 200, body: '<html><body>Temporary response without list markup</body></html>' };
            }
            pageTwoFullRequests++;
            return { status: 200, body: watchedThreadsPage({
                rows: [{ id: 22, title: 'Second fixture thread' }], page: 2, of: 2,
            }) };
        }]],
    });

    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 2')),
        `status=${page.text('#smg-watched-sync-modal #smg-watched-sync-message')}; pageTwoFullRequests=${pageTwoFullRequests}`);
    assert.equal(pageTwoFullRequests, 1, 'a 200 body without XenForo list markup triggers the full-page fallback');
    assert.equal(page.idbRows('meta').some(row => row.key.startsWith('watched-index:') && row.val?.complete), true);
    assert.deepEqual(page.$$('.js-threadList .structItem-title a').map(a => a.textContent), [
        'First fixture thread', 'Second fixture thread',
    ]);
});

scenario('failed page fetch reports only sanitized page, stage, HTTP and parser diagnostics', async t => {
    const page = await t.open({
        url: 'https://forums.socialmediagirls.com/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First fixture thread' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads\/page-2(?:\?|$)/, url => url.includes('_xfResponseType=json')
            ? { status: 403, body: 'blocked' }
            : { status: 200, body: '<html><body>Non-list response</body></html>' }]],
    });

    assert.ok(await page.waitFor(() => /Partial list/.test(page.text('#smg-watched-sync-modal #smg-watched-sync-message'))));
    assert.match(page.text('#smg-watched-sync-modal #smg-watched-sync-message'), /page 2: the response did not contain the list/);
    const diagnostic = page.logs.find(([level, message]) => level === 'warn' && message.includes('Followed list sync incomplete'))?.[1] || '';
    assert.match(diagnostic, /stage=html-parse/);
    assert.match(diagnostic, /page=2/);
    assert.match(diagnostic, /http-403/);
    assert.match(diagnostic, /list-markup-missing/);
    assert.doesNotMatch(diagnostic, /_xfToken|forums\.socialmediagirls|page-2/,
        'diagnostics do not include request URLs, page paths or session tokens');
    assert.equal(page.idbRows('meta').some(row => row.key.startsWith('watched-index:') && row.val?.complete), false);
});

scenario('a 200 no-JavaScript placeholder is not mistaken for a complete empty followed page', async t => {
    const placeholder = '<div class="blockMessage blockMessage--important u-noJsOnly">JavaScript is required.</div>';
    const page = await t.open({
        url: 'https://forums.socialmediagirls.com/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First fixture thread' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads\/page-2(?:\?|$)/, url => url.includes('_xfResponseType=json')
            ? { status: 200, json: { status: 'ok', html: { content: placeholder } } }
            : { status: 200, body: watchedThreadsPage({ rows: [], page: 2, of: 2 }).replace(/<div class="structItemContainer[^>]*>[\s\S]*?<\/div>/, placeholder) }]],
    });

    assert.ok(await page.waitFor(() => /Partial list/.test(page.text('#smg-watched-sync-modal #smg-watched-sync-message'))));
    assert.match(page.text('#smg-watched-sync-modal #smg-watched-sync-message'), /page 2: http-404/,
        'a non-redirecting request beyond the advertised end does not confirm an empty last page');
    const diagnostic = page.logs.find(([level, message]) => level === 'warn' && message.includes('Followed list sync incomplete'))?.[1] || '';
    assert.match(diagnostic, /page=2/);
    assert.match(diagnostic, /no-js-placeholder/);
    assert.equal(page.idbRows('meta').some(row => row.key.startsWith('watched-index:') && row.val?.complete), false);
});

scenario('an advertised final page is accepted as empty only after the next page redirects back', async t => {
    const placeholder = '<div class="blockMessage blockMessage--important u-noJsOnly">JavaScript is required.</div>';
    const page = await t.open({
        url: 'https://forums.socialmediagirls.com/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First fixture thread' }], page: 1, of: 2 }),
        routes: [
            [/\/watched\/threads\/page-2(?:\?|$)/, url => url.includes('_xfResponseType=json')
                ? { status: 200, json: { status: 'ok', html: { content: placeholder } } }
                : { status: 200, body: '<html><body data-template="watched_threads_list">' + placeholder + '</body></html>' }],
            [/\/watched\/threads\/page-3(?:\?|$)/, () => ({
                status: 200,
                redirect: '/watched/threads/page-2',
                body: '<html><body data-template="watched_threads_list">' + placeholder + '</body></html>',
            })],
        ],
    });

    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 1')),
        `status=${page.text('#smg-watched-sync-modal #smg-watched-sync-message')}; requests=${page.fetches.length}`);
    const snapshot = page.idbRows('meta').find(row => row.key.startsWith('watched-index:') && row.val?.complete)?.val;
    assert.equal(snapshot?.pageCount, 2, 'the no-row final page counts only after canonical end confirmation');
    assert.equal(snapshot?.rowCount, 1);
    assert.equal(page.fetches.some(request => /page-3(?:\?|$)/.test(request.url)), true,
        'the next-page GET confirms that the advertised final page is canonical');
});

scenario('following filter fills earlier and later pages when opened from a non-first page', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads?page=4',
        html: watchedThreadsPage({ rows: [{ id: 44, title: 'Fourth thread' }], page: 4, of: 4 }),
        routes: [[/\/watched\/threads(?:\/page-\d+)?(?:\?|$)/, url => {
            const current = +((url.match(/page-(\d+)/) || [])[1] || 1);
            return { body: watchedThreadsPage({
                rows: [{ id: current * 11, title: ['First', 'Second', 'Third', 'Fourth'][current - 1] + ' thread' }],
                page: current, of: 4,
            }) };
        }]],
    });
    assert.ok(await page.waitFor(() => page.$('#smg-list-filter')));
    page.click('#smg-list-filter');
    assert.ok(await page.waitFor(() => page.text('#smg-listfilter-pop .smg-lf-index-state') === 'All followed pages are loaded.'));
    assert.deepEqual(page.$$('.js-threadList .structItem--thread .structItem-title a').map(a => a.textContent), [
        'First thread', 'Second thread', 'Third thread', 'Fourth thread',
    ]);
    assert.equal(page.requested(/watched\/threads/).length, 4);
});

scenario('a stale full cache remains available until an explicit settings refresh completes', async t => {
    const idb = new Backing();
    const site = 'simpcity.cr|id-1';
    const generation = 'stale-generation';
    idb.seed('smg-feed', 'watchedRows', [{
        key: `${site}|${generation}|/threads/old.99/`, site, generation,
        path: '/threads/old.99/', latest_post_id: '', thumbnail_url: '', position: 0,
        html: threadRow({ id: 99, title: 'Stale cached thread' }),
    }]);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: 1, pageCount: 1, syncedAt: Date.now() - 11 * 60 * 1000,
    } }]);
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 99, title: 'Stale cached thread' }] }),
        idb,
        routes: [
            [/\/watched\/threads(?:\?|$)/, () => ({ body: watchedThreadsPage({ rows: [{ id: 11, title: 'Fresh page one' }], page: 1, of: 2 }) })],
            [/\/watched\/threads\/page-2/, () => ({ body: watchedThreadsPage({ rows: [{ id: 22, title: 'Fresh page two' }], page: 2, of: 2 }) })],
        ],
    });
    assert.ok(await page.waitFor(() => page.$$('.js-threadList .structItem--thread[data-smg-watched-path]').length === 1));
    assert.deepEqual(page.$$('.js-threadList .structItem-title a').map(a => a.textContent), ['Stale cached thread']);
    assert.equal(page.requested(/watched\/threads/).length, 0, 'opening the cached list does not start a refresh');
    page.click('#smg-nav-settings');
    page.click('.smg-set-watched-run');
    assert.ok(await page.waitFor(() => page.$$('.js-threadList .structItem--thread').length === 2));
    assert.deepEqual(page.$$('.js-threadList .structItem-title a').map(a => a.textContent), ['Fresh page one', 'Fresh page two']);
    assert.equal(page.requested(/watched\/threads(?:\?|$)/).length, 1, 'refresh starts from the server first page, not the rendered cache');
});

scenario('filter changes and reopening use the complete account snapshot without another server walk', async t => {
    const idb = new Backing();
    const site = 'simpcity.cr|id-1';
    const generation = 'filter-stable-snapshot';
    const rows = [31, 32].map((id, position) => ({
        key: `${site}|${generation}|/threads/thread-${id}.${id}/`, site, generation,
        path: `/threads/thread-${id}.${id}/`, latest_post_id: '', thumbnail_url: '', position,
        html: threadRow({ id, title: `Filter thread ${id}` }),
    }));
    idb.seed('smg-feed', 'watchedRows', rows);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: rows.length, pageCount: 1, syncedAt: Date.now(),
    } }]);
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 31, title: 'Filter thread 31' }] }), idb,
    });
    assert.ok(await page.waitFor(() => page.$$('.structItem--thread[data-smg-watched-path]').length === 2));
    assert.equal(page.requested(/watched\/threads/).length, 0);
    page.click('#smg-list-filter');
    assert.ok(await page.waitFor(() => page.$('.smg-lf-input')));
    const input = page.$('.smg-lf-input');
    let scrollY = 700;
    Object.defineProperty(page.window, 'scrollY', { configurable: true, get: () => scrollY });
    page.$('.js-threadList').getBoundingClientRect = () => ({ top: -700, bottom: 1200, left: 0, right: 800, width: 800, height: 1900 });
    page.window.scrollTo = (x, y) => { scrollY = typeof x === 'object' ? x.top : y; };
    input.focus();
    input.value = 'Filter thread 32';
    input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    assert.equal(scrollY, 0, 'a user-applied filter returns the listing to its top');
    assert.equal(page.document.activeElement, input, 'filtering keeps keyboard focus in the search field');
    assert.deepEqual(page.$$('.structItem--thread .structItem-title a').map(a => a.textContent), ['Filter thread 32']);
    page.click('#smg-list-filter');
    page.click('#smg-list-filter');
    assert.equal(page.$('.smg-lf-input').value, 'Filter thread 32');
    page.click('#smg-list-sort');
    assert.ok(await page.waitFor(() => page.$('.smg-lf-sort-opt[data-sort="title"]')));
    scrollY = 700;
    page.click('.smg-lf-sort-opt[data-sort="title"]');
    assert.equal(scrollY, 0, 'a user-applied sort also returns to the listing top');
    assert.equal(page.requested(/watched\/threads/).length, 0, 'close/reopen and search do not re-fetch native pages');
});

scenario('a cached snapshot from another account is never rendered as the current account list', async t => {
    const idb = new Backing();
    const site = 'simpcity.cr|id-1';
    const generation = 'other-account';
    idb.seed('smg-feed', 'watchedRows', [{
        key: `${site}|${generation}|/threads/private.41/`, site, generation,
        path: '/threads/private.41/', latest_post_id: '', thumbnail_url: '', position: 0,
        html: threadRow({ id: 41, title: 'Account one fixture row' }),
    }]);
    idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
        complete: true, generation, rowCount: 1, pageCount: 1, syncedAt: Date.now(),
    } }]);
    const html = watchedThreadsPage({ rows: [{ id: 82, title: 'Account two fixture row' }] })
        .replace('data-user-id="1"', 'data-user-id="2"');
    const page = await t.open({ url: 'https://simpcity.cr/watched/threads', html, idb });
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 1')));
    assert.deepEqual(page.$$('.structItem--thread .structItem-title a').map(a => a.textContent), ['Account two fixture row']);
    assert.equal(page.idbRows('meta').filter(row => row.key.startsWith('watched-index:') && row.val?.complete).length, 2,
        'the previous account snapshot remains stored under its own scope');
});

scenario('an empty response without an explicit native empty state is not claimed as complete', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [] }),
    });
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('Partial list')));
    assert.equal(page.$$('.js-threadList .structItem--thread').length, 0);
    assert.equal(page.idbRows('meta').some(row => row.key.startsWith('watched-index:') && row.val?.complete), false);
});

scenario('an explicit native empty state can complete with zero followed threads', async t => {
    const html = watchedThreadsPage({ rows: [] }).replace('structItemContainer-group js-threadList">', 'structItemContainer-group js-threadList"><div class="blockMessage--none">No followed threads.</div>');
    const page = await t.open({ url: 'https://simpcity.cr/watched/threads', html });
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 0')));
    assert.equal(page.$$('.js-threadList .structItem--thread').length, 0);
});

scenario('canceling a multi-page sync keeps the visible partial rows and does not publish a complete snapshot', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: [{ id: 11, title: 'First thread' }], page: 1, of: 2 }),
        routes: [[/\/watched\/threads(?:\/page-2)?(?:\?|$)/, url => ({ delay: 500, body: watchedThreadsPage({
            rows: [{ id: 22, title: 'Second thread' }], page: 2, of: 2,
        }) })]],
    });
    assert.ok(await page.waitFor(() => page.requested(/page-2/).length > 0));
    assert.ok(page.$('#smg-watched-sync-modal .smg-wsync-cancel'));
    page.click('#smg-watched-sync-modal .smg-wsync-cancel');
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message').includes('Sync paused')));
    assert.deepEqual(page.$$('.js-threadList .structItem--thread .structItem-title a').map(a => a.textContent), ['First thread']);
    assert.equal(page.requested(/page-2/).length, 1, 'the in-flight successor is aborted before it can complete');
    assert.equal(page.idbRows('meta').some(row => row.key.startsWith('watched-index:') && row.val?.complete), false);
});

scenario('sync modal and settings share last-complete state and one cancelable request on desktop and mobile', async t => {
    for (const width of [1280, 390]) {
        const idb = new Backing();
        const site = 'simpcity.cr|id-1';
        const generation = 'settings-complete';
        idb.seed('smg-feed', 'watchedRows', [{
            key: `${site}|${generation}|/threads/saved.9/`, site, generation,
            path: '/threads/saved.9/', latest_post_id: '', thumbnail_url: '', position: 0,
            html: threadRow({ id: 9, title: 'Saved thread' }),
        }]);
        idb.seed('smg-feed', 'meta', [{ key: `watched-index:${site}`, val: {
            complete: true, generation, rowCount: 1, pageCount: 1, syncedAt: Date.now() - 60000,
        } }]);
        const page = await t.open({
            url: 'https://simpcity.cr/threads/sample-thread.100/',
            html: threadPage({ posts: [{ id: 1 }] }), idb, width,
            routes: [
                [/\/watched\/threads(?:\?|$)/, () => ({ body: watchedThreadsPage({ rows: [{ id: 11, title: 'Fresh page one' }], page: 1, of: 2 }) })],
                [/\/watched\/threads\/page-2/, () => ({ delay: 450, body: watchedThreadsPage({ rows: [{ id: 22, title: 'Fresh page two' }], page: 2, of: 2 }) })],
            ],
        });
        page.click('#smg-nav-settings');
        const settings = page.$('#smg-settings-modal');
        assert.ok(settings.open);
        assert.ok(await page.waitFor(() => page.text('.smg-set-watched-state')?.includes('Complete saved list')));
        assert.ok(page.text('.smg-set-watched-date').includes('Last complete sync'));
        page.click('.smg-set-watched-run');
        assert.ok(await page.waitFor(() => page.requested(/page-2/).length === 1));
        const syncDialog = page.$('#smg-watched-sync-modal');
        assert.ok(syncDialog.open);
        assert.equal(syncDialog.getAttribute('aria-describedby'), 'smg-watched-sync-message');
        assert.ok(page.$('#smg-watched-sync-modal .smg-wsync-cancel'));
        page.click('#smg-watched-sync-modal .smg-wsync-background');
        assert.ok(settings.open, 'continuing in the background returns focus to settings');
        page.click('.smg-set-watched-cancel');
        assert.ok(await page.waitFor(() => page.text('.smg-set-watched-state')?.includes('Sync paused')));
        assert.ok(page.text('.smg-set-watched-date').includes('Last complete sync'), 'cancel preserves the previous completed snapshot and timestamp');
        assert.equal(page.$('.smg-set-watched-run').disabled, false);

        page.click('.smg-set-watched-run');
        assert.ok(await page.waitFor(() => page.requested(/page-2/).length === 2));
        assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 2'), 2500));
        assert.equal(page.requested(/page-2/).length, 2, `one canceled and one successful request at viewport ${width}`);
        page.close();
    }
});

scenario('complete followed snapshot is virtualized while search still reaches every saved row', async t => {
    const pageRows = pageNumber => Array.from({ length: 30 }, (_, offset) => {
        const index = (pageNumber - 1) * 30 + offset;
        const id = index + 1000;
        return { id, title: index === 117 ? 'Needle thread near end' : `Thread ${index}` };
    });
    const page = await t.open({
        url: 'https://simpcity.cr/watched/threads',
        html: watchedThreadsPage({ rows: pageRows(1), page: 1, of: 4 }),
        routes: [[/\/watched\/threads(?:\/page-(\d+))?(?:\?|$)/, url => {
            const pageNumber = Number((url.match(/page-(\d+)/) || [])[1] || 1);
            return { body: watchedThreadsPage({ rows: pageRows(pageNumber), page: pageNumber, of: 4 }) };
        }], [/\/watched\/threads\/update/, { json: { status: 'ok' } }]],
    });
    page.click('#smg-list-filter');
    assert.ok(await page.waitFor(() => page.text('#smg-watched-sync-modal #smg-watched-sync-message')?.includes('All followed pages are loaded. 120'), 10000),
        `status=${page.text('#smg-watched-sync-modal #smg-watched-sync-message')}; rows=${page.idbRows('watchedRows').length}; requests=${page.requested(/watched\/threads/).length}`);
    const mounted = page.$$('.structItem--thread').length;
    assert.ok(mounted < 40, `only visible rows and overscan should be mounted; mounted=${mounted}; marked=${page.$$('.structItem--thread[data-smg-watched-path]').length}; spacers=${page.$$('.smg-watched-virtual-spacer').length}; generation=${page.$('.js-threadList')?.dataset.smgWatchedGeneration || ''}`);
    assert.equal(page.idbRows('watchedRows').length, 120, 'virtualization keeps every cached row in IndexedDB');
    assert.equal(page.requested(/watched\/threads/).length, 3, 'all native server pages are synchronized');
    page.click('#smg-list-filter');
    const input = page.$('.smg-lf-input');
    assert.ok(input);
    input.value = 'needle thread near end';
    input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    assert.ok(await page.waitFor(() => page.$$('.structItem--thread .structItem-title a').length === 1),
        `query=${input.value}; count=${page.text('.smg-lf-counter')}; title=${page.$$('.structItem--thread .structItem-title a').map(a => a.textContent).join('|')}`);
    assert.deepEqual(page.$$('.structItem--thread .structItem-title a').map(a => a.textContent), ['Needle thread near end']);
    assert.ok(page.$$('.structItem--thread').length <= 1);
    page.click('.structItem--thread .smg-thread-unwatch-btn');
    assert.ok(await page.waitFor(() => page.$$('.structItem--thread').length === 0, 1500));
    assert.ok(await page.waitFor(() => page.idbRows('meta').some(row => row.key === 'watched-index:simpcity.cr|id-1' && row.val?.complete === false)),
        'unfollowing invalidates the previously complete cache for the next visit');
    input.value = '';
    input.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    assert.ok(await page.waitFor(() => page.text('.smg-lf-counter') === '119 threads'));
    assert.equal(page.$$('.structItem--thread .structItem-title a').some(a => a.textContent === 'Needle thread near end'), false,
        'an unfollowed virtual row does not reappear when the filter expands');
    assert.equal(page.requested(/watched\/threads(?:\/page-\d+)?(?:\?|$)/).length, 3, 'search uses the completed local snapshot without additional paging');
});
