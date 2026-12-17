'use strict';
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { threadPage, listingPage, THREAD } = require('../lib');

const host = 'https://forums.socialmediagirls.com';
const sample = (overrides = {}) => threadPage({ posts: [{ id: 301 }], of: 2, ...overrides });
function withActions(html) {
    return html.replace('</div></div>\n        </div>\n        <div class="block block--messages"', `
        <a class="button" data-xf-click="scroll-to" href="#unread">Go to first unread</a>
        <button class="button smgTranslator-globalBtn" type="button">Translate thread</button>
        <div class="buttonGroup-buttonWrapper"><button class="menuTrigger" type="button">Thread tools</button>
        <div class="menu"><div class="menu-content">
            <a class="menu-linkRow" href="${THREAD}">Oldest first</a>
            <a class="menu-linkRow" href="${THREAD}?order=post_date_reverse">Newest first</a>
            <a class="menu-linkRow" href="${THREAD}?order=reaction_score">Sort by reaction score</a>
            <a class="menu-linkRow" href="${THREAD}?starter=1">Your posts</a>
            <a class="menu-linkRow" href="${THREAD}bump" data-xf-click="overlay">Bump thread</a>
        </div></div></div>
        <a class="button" href="${THREAD}bump" data-xf-click="overlay">Bump thread</a>
        </div></div></div><div class="block block--messages"`);
}

scenario('dock thread actions keep native extras and skip controls the dock already provides', async t => {
    const page = await t.open({ url: host + THREAD, html: withActions(sample()) });
    const trigger = page.$('#smg-thread-more');
    assert.ok(trigger);
    assert.equal(trigger.hidden, false);
    const menu = page.document.getElementById(trigger.getAttribute('aria-controls'));
    page.key('ArrowDown', trigger);
    assert.equal(menu.hidden, false);
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    assert.deepEqual(items.map(el => el.textContent.trim()), [
        'Go to first unread', 'Translate thread', 'Newest first', 'Your posts', 'Bump thread',
    ]);
    assert.equal(page.document.activeElement, items[0]);
    page.key('End', items[0]);
    assert.equal(page.document.activeElement, items[4]);
    page.key('Escape', items[4]);
    assert.equal(menu.hidden, true);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(page.document.activeElement, trigger);

    let nativeClicks = 0;
    page.$('.menu-linkRow[href$="/bump"]').addEventListener('click', e => {
        nativeClicks++;
        e.preventDefault();
    });
    page.click(trigger);
    page.click(menu.querySelector('[role="menuitem"]:last-child'));
    assert.equal(nativeClicks, 1);
    assert.equal(menu.hidden, true);
});

scenario('dock thread actions reflect late native controls and reset after soft navigation', async t => {
    const page = await t.open({
        url: host + THREAD, html: sample(),
        routes: [[/\/threads\/other\.200\//, () => sample({ base: '/threads/other.200/' })]],
    });
    const trigger = page.$('#smg-thread-more');
    assert.ok(trigger.hidden);
    const lateButton = page.document.createElement('button');
    lateButton.type = 'button';
    lateButton.className = 'button smgTranslator-globalBtn';
    lateButton.textContent = 'Translate thread';
    page.$('.block-outer-opposite .buttonGroup').append(lateButton);
    await page.settle(140);
    assert.equal(trigger.hidden, false);
    page.click(trigger);
    assert.equal(page.text('#smg-thread-actions [role="menuitem"]'), 'Translate thread');
    const href = '/threads/other.200/';
    const link = page.document.createElement('a');
    link.href = href;
    page.$('.p-body-content').append(link);
    page.click(link);
    await page.settle(200);
    assert.equal(page.window.location.pathname, href);
    assert.equal(page.$('#smg-thread-actions').hidden, true);
    assert.equal(trigger.hidden, true);
});

scenario('dock size controls persist valid choices and fall back for malformed storage', async t => {
    const page = await t.open({ url: host + THREAD, html: sample(), gm: { 'smg-dock-size': 'invalid' } });
    const setting = page.$('.smg-set-size');
    assert.equal(setting.value, 'standard');
    assert.equal(page.document.documentElement.dataset.smgDockSize, 'standard');
    setting.value = 'large';
    setting.dispatchEvent(new page.window.Event('change'));
    assert.equal(page.gm['smg-dock-size'], 'large');
    assert.equal(page.document.documentElement.dataset.smgDockSize, 'large');
    const reopened = await t.open({ url: host + THREAD, html: sample(), gm: page.gm });
    assert.equal(reopened.$('.smg-set-size').value, 'large');
});

scenario('dock page arrows follow native thread links, update after navigation and stop at both ends', async t => {
    const page = await t.open({
        url: host + THREAD + 'page-2', html: sample({ page: 2, of: 3 }),
        routes: [[/\/threads\/sample-thread\.100\/page-3(?:\?|$)/, { body: sample({ page: 3, of: 3 }) }]],
    });
    const prev = page.$('#smg-dock-page-prev');
    const next = page.$('#smg-dock-page-next');
    const pagerStack = page.$('#smg-post-goto').parentElement;
    assert.equal(pagerStack.classList.contains('smg-dock-pager-stack'), true);
    assert.equal(prev.parentElement.classList.contains('smg-dock-page-arrows'), true);
    assert.equal(prev.parentElement.previousElementSibling, page.$('#smg-post-goto'));
    assert.equal(prev.getAttribute('href'), THREAD);
    assert.equal(next.getAttribute('href'), THREAD + 'page-3');
    assert.equal(prev.getAttribute('aria-disabled'), 'false');
    assert.equal(next.getAttribute('aria-disabled'), 'false');
    page.click(next);
    assert.ok(await page.waitFor(() => page.window.location.pathname === THREAD + 'page-3'));
    assert.equal(page.$('#smg-dock-page-next').hasAttribute('href'), false);
    assert.equal(page.$('#smg-dock-page-next').getAttribute('aria-disabled'), 'true');
    assert.equal(page.$('#smg-dock-page-prev').getAttribute('href'), THREAD + 'page-2');
});

scenario('dock page arrows are hidden without pagination and disabled on the first page', async t => {
    const first = await t.open({ url: host + THREAD, html: sample({ page: 1, of: 3 }) });
    assert.equal(first.$('#smg-dock-page-prev').hidden, false);
    assert.equal(first.$('#smg-dock-page-prev').hasAttribute('href'), false);
    assert.equal(first.$('#smg-dock-page-prev').getAttribute('aria-disabled'), 'true');
    assert.equal(first.$('#smg-dock-page-next').getAttribute('href'), THREAD + 'page-2');

    const single = await t.open({ url: host + THREAD, html: sample({ of: 1 }) });
    assert.equal(single.$('#smg-dock-page-prev').hidden, true);
    assert.equal(single.$('#smg-dock-page-next').hidden, true);
});

scenario('mobile and side docks keep the visible arrows beside the page indicator', async t => {
    const mobile = await t.open({ url: host + THREAD + 'page-2', html: sample({ page: 2, of: 3 }), width: 390, coarse: true });
    assert.equal(mobile.$('#smg-dock-page-prev-m').closest('.smg-dock-thread-bar') !== null, true);
    assert.equal(mobile.$('#smg-mobile-page-btn').parentElement.classList.contains('smg-dock-pager-stack--mobile'), true);
    assert.equal(mobile.$('#smg-dock-page-prev-m').parentElement.previousElementSibling, mobile.$('#smg-mobile-page-btn'));
    assert.equal(mobile.$('#smg-dock-page-prev-m').getAttribute('href'), THREAD);
    assert.equal(mobile.$('#smg-dock-page-next-m').getAttribute('href'), THREAD + 'page-3');

    const side = await t.open({ url: host + THREAD + 'page-2', html: sample({ page: 2, of: 3 }) });
    side.document.documentElement.dataset.smgDockPosition = 'left';
    assert.equal(side.$('#smg-dock-page-prev').closest('.smg-dock-page-controls') !== null, true);
    assert.equal(side.$('#smg-dock-page-next').getAttribute('href'), THREAD + 'page-3');
});

scenario('dock page arrows reuse native listing pagination links', async t => {
    const base = '/forums/example.5/';
    const page = await t.open({
        url: host + base + 'page-2', html: listingPage({ page: 2, of: 3, base }),
    });
    assert.equal(page.$('#smg-dock-page-prev').getAttribute('href'), base);
    assert.equal(page.$('#smg-dock-page-next').getAttribute('href'), base + 'page-3');
});

scenario('thread hero keeps the native creation date on later pages and ignores later activity', async t => {
    const nativeDate = '<li><time class="u-dt" data-timestamp="1700000000">Nov 14, 2023</time></li>';
    const linkedDate = '<li><span class="u-srOnly">Start date</span><a href="' + THREAD +
        'post-1"><time class="u-dt" data-timestamp="1700000000">Nov 14, 2023</time></a></li>';
    const html = sample({ page: 2 }).replace(nativeDate, linkedDate +
        '<li><span class="u-srOnly">Last reply</span><a href="/posts/401/"><time data-timestamp="1797010000">Today</time></a></li>');
    const page = await t.open({ url: host + THREAD + 'page-2', html });
    const created = page.$('.smg-thead-created time');
    assert.ok(created);
    assert.equal(created.getAttribute('data-timestamp'), '1700000000');
    assert.equal(created.closest('a').getAttribute('href'), THREAD + 'post-1');
    const noDate = await t.open({ url: 'https://simpcity.cr' + THREAD + 'page-2', html: html.replace(linkedDate, '') });
    assert.equal(noDate.$('.smg-thead-created'), null);
});
