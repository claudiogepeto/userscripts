'use strict';
// Popover and sheet: ONE popover registry (click outside / Escape close, one open at a time) and
// ONE bottom-sheet mechanism (locks the page behind, back button closes, scrim/Escape close).
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { listingPage, FORUM, threadPage, THREAD } = require('../lib');

const URL = 'https://forums.socialmediagirls.com' + THREAD;

async function threadOf3(t, extra) {
    const page = await t.open(Object.assign({ url: URL, html: threadPage({ posts: [{ id: 1 }], page: 1, of: 3 }) }, extra));
    await page.settle(80);
    return page;
}

scenario('popover: the go-to-page popover opens on its button and closes on an outside click or Escape', async t => {
    const page = await threadOf3(t);
    const trigger = page.$$('.smg-bar .smg-bar-btn').find(b => b.title === 'Go to page');
    assert.ok(trigger, 'thread bar has a go-to-page button');
    const pop = page.$('body > .smg-bar-pop--jump');
    assert.ok(pop, 'the popover lives in <body>, outside the clipped header');
    page.click(trigger);
    assert.ok(pop.classList.contains('open'));
    page.click(pop.querySelector('input'));
    assert.ok(pop.classList.contains('open'), 'a click inside keeps it open');
    page.click('.p-footer');
    assert.ok(!pop.classList.contains('open'), 'outside click closes');
    page.click(trigger);
    page.key('Escape');
    assert.ok(!pop.classList.contains('open'), 'Escape closes');
});

scenario('side dock opens sorting and pagination popovers with one control each', async t => {
    const page = await threadOf3(t, { width: 1440, gm: { 'smg-dock-position': 'left' } });
    const dock = page.$('#smg-post-nav-wrapper');
    const sort = page.$('#smg-post-sort-pop-trigger');
    const pages = page.$('#smg-post-goto');
    const sortPopup = page.$('#smg-post-sort-pop');
    const pagePopup = page.$('#smg-mobile-page-pop');
    const destinations = [];
    page.window.smgSoftNavigate = url => destinations.push(new page.window.URL(url, URL));

    page.click(sort);
    assert.equal(sort.getAttribute('aria-expanded'), 'true');
    assert.equal(sortPopup.querySelector('[data-sort="date"]').getAttribute('aria-pressed'), 'true');
    assert.equal(page.document.activeElement.dataset.sort, 'date');

    page.click(pages);
    assert.equal(sort.getAttribute('aria-expanded'), 'false');
    assert.ok(!dock.classList.contains('goto-open'));
    assert.ok(pagePopup.classList.contains('open'));
    assert.equal(pages.getAttribute('aria-expanded'), 'true');
    assert.ok(pagePopup.querySelector('.smg-mp-first').hasAttribute('disabled'));
    assert.equal(pagePopup.querySelector('.smg-mp-last').pathname, THREAD + 'page-3');

    page.key('Escape');
    assert.equal(pages.getAttribute('aria-expanded'), 'false');
    assert.equal(page.document.activeElement, pages);
    page.click(pages);
    pagePopup.querySelector('input').value = '2';
    page.click(pagePopup.querySelector('.smg-mp-go'));
    assert.equal(destinations.pop().pathname, THREAD + 'page-2');
    assert.ok(!pagePopup.classList.contains('open'));

    page.click(sort);
    page.click(sortPopup.querySelector('[data-sort="reactions"]'));
    assert.equal(destinations.pop().searchParams.get('order'), 'reaction_score');
    assert.equal(sortPopup.querySelector('[data-sort="reactions"]').getAttribute('aria-pressed'), 'true');
    assert.equal(sort.getAttribute('aria-expanded'), 'false');
});

scenario('bottom dock uses the same compact pagination and sorting on desktop and mobile', async t => {
    for (const width of [1440, 320]) {
        const page = await threadOf3(t, { width, coarse: width === 320 });
        const nav = [];
        page.window.smgSoftNavigate = url => nav.push(new page.window.URL(url, URL));
        const pages = page.$(width === 320 ? '#smg-mobile-page-btn' : '#smg-post-goto');
        const sort = page.$(width === 320 ? '#smg-post-sort-pop-trigger-m' : '#smg-post-sort-pop-trigger');
        const pop = page.$('#smg-mobile-page-pop');
        assert.equal(page.$('#smg-goto-pop'), null);
        page.click(pages);
        const input = pop.querySelector('input');
        assert.equal(page.document.activeElement, input);
        assert.equal(input.getAttribute('max'), '3');
        assert.equal(pop.querySelector('.smg-mp-prev').hasAttribute('href'), false);

        for (const value of ['', '0', '4', '2.5']) {
            input.value = value;
            input.form.requestSubmit();
            assert.equal(nav.length, 0);
            assert.equal(input.getAttribute('aria-invalid'), 'true');
            assert.equal(pop.querySelector('.smg-mp-error').hidden, false);
            assert.equal(page.document.activeElement, input);
        }
        input.value = '2';
        input.form.requestSubmit();
        assert.equal(nav.pop().pathname, THREAD + 'page-2');
        assert.equal(pages.getAttribute('aria-expanded'), 'false');
        assert.equal(page.document.activeElement, pages);

        page.click(sort);
        assert.equal(sort.getAttribute('aria-expanded'), 'true');
        assert.equal(page.document.activeElement.dataset.sort, 'date');
        page.key('Escape');
        assert.equal(page.document.activeElement, sort);

        page.click(pages);
        page.click(pop.querySelector('.smg-mp-close'));
        assert.equal(page.document.activeElement, pages);
        page.key(']');
        assert.equal(nav.pop().pathname, THREAD + 'page-2');
        page.key('g');
        assert.equal(pages.getAttribute('aria-expanded'), 'true');
    }
});

scenario('list pagination keeps its native links and filters on the phone rail', async t => {
    const page = await t.open({
        url: new globalThis.URL(FORUM + 'page-2?order=title', URL).href,
        html: listingPage({ page: 2, of: 3, rows: [{ id: 1 }] }),
        width: 393, coarse: true, gm: { 'smg-dock-position': 'right' },
    });
    const pop = page.$('#smg-mobile-page-pop');
    const nav = [];
    page.window.smgSoftNavigate = url => nav.push(new page.window.URL(url, URL));
    page.key('g');
    assert.equal(page.document.activeElement, pop.querySelector('input'));
    assert.equal(page.$('#smg-post-goto').getAttribute('aria-expanded'), 'true');
    assert.equal(pop.querySelector('.smg-mp-first').pathname, FORUM);
    page.click(pop.querySelector('.smg-mp-next'));
    assert.equal(nav[0].pathname, FORUM + 'page-3');
    assert.equal(nav[0].searchParams.get('order'), 'title');
    assert.ok(pop.hidden);
    assert.ok(page.$('#smg-list-filter'));
    assert.ok(page.$('#smg-list-sort'));
});

scenario('sheet: on a phone the dock options open as a bottom sheet that locks the page; Escape closes and unlocks', async t => {
    const page = await threadOf3(t, { width: 400, coarse: true });
    const root = page.document.documentElement;
    const historyBefore = page.window.history.length;
    page.click('#smg-dock-sheet-btn');
    const sheet = page.$('#smg-sheet');
    assert.ok(sheet.classList.contains('open'));
    assert.ok(root.classList.contains('smg-sheet-lock'), 'background locked');
    assert.equal(page.window.history.length, historyBefore + 1, 'one history entry so Back closes the sheet');
    assert.ok(page.$$('#smg-sheet .smg-sheet-title').map(e => e.textContent).includes('Navigation'), 'thread actions offered');
    page.key('Escape');
    assert.ok(!sheet.classList.contains('open'));
    assert.ok(!root.classList.contains('smg-sheet-lock'));
});

scenario('sheet: tapping the scrim or pressing Back closes it', async t => {
    const page = await threadOf3(t, { width: 400, coarse: true });
    const sheet = () => page.$('#smg-sheet');
    page.click('#smg-dock-sheet-btn');
    page.click(sheet());
    assert.ok(!sheet().classList.contains('open'), 'scrim tap closes');
    await page.settle(30);
    page.click('#smg-dock-sheet-btn');
    page.window.dispatchEvent(new page.window.PopStateEvent('popstate', { state: null }));
    assert.ok(!sheet().classList.contains('open'), 'Back closes');
    assert.ok(!page.document.documentElement.classList.contains('smg-sheet-lock'));
});
