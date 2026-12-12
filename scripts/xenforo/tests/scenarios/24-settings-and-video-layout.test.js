'use strict';
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { threadPage, THREAD } = require('../lib');

const URL = 'https://forums.socialmediagirls.com' + THREAD;

scenario('settings exposes the dock position, persists changes and falls back for invalid stored values', async t => {
    const gm = { 'smg-dock-position': 'invalid' };
    const html = threadPage({ posts: [{ id: 1 }] });
    const page = await t.open({ url: URL, html, gm });
    const modal = page.$('dialog#smg-settings-modal');
    assert.equal(modal.getAttribute('aria-labelledby'), 'smg-settings-title');
    assert.equal(page.$('#smg-nav-settings').getAttribute('aria-haspopup'), 'dialog');
    const select = modal.querySelector('select');
    assert.equal(select.value, 'bottom');
    select.value = 'left';
    select.dispatchEvent(new page.window.Event('change'));
    assert.equal(page.document.documentElement.dataset.smgDockPosition, 'left');
    assert.equal(gm['smg-dock-position'], 'left');

    const reopened = await t.open({ url: URL, html, gm });
    assert.equal(reopened.document.documentElement.dataset.smgDockPosition, 'left');
    assert.equal(reopened.$('dialog#smg-settings-modal select').value, 'left');
});

scenario('the media view controls share a toolbar across Gallery and the post viewer', async t => {
    const html = threadPage({ posts: [{ id: 1, body: '<img class="bbImage" src="https://example.com/example.jpg" width="320" height="180">' }] });
    const page = await t.open({ url: URL, html, routes: [[/sample-thread/, () => html]] });
    page.click('#smg-thread-media');
    const controls = page.$('.smg-media-actions');
    assert.deepEqual(Array.from(controls.querySelectorAll('button'), b => b.id), [
        'smg-media-view-gallery', 'smg-media-view-feed', 'smg-media-close',
    ]);
    assert.ok(page.$('.smg-media-dock #smg-gal-goto'));
    page.click('#smg-media-view-feed');
    assert.equal(page.$('#smg-media').dataset.view, 'feed');
    assert.equal(page.$('.smg-media-actions'), controls);
    page.click('#smg-media-close');
    assert.equal(page.$('#smg-media').classList.contains('open'), false);
});

scenario('inline lazy video pairs stay in flow until the masonry has dimensions', async t => {
    const youtube = '<span data-s9e-mediaembed="youtube"><span><span data-s9e-mediaembed-iframe="[]"></span></span></span>';
    const redgifs = '<span data-s9e-mediaembed="redgifs"><span><span data-s9e-mediaembed-iframe="[]"></span></span></span>';
    const html = threadPage({ posts: [{ id: 1, body: youtube + ' ' + youtube + '<br>' + redgifs + ' ' + redgifs }] })
        .replace('</footer>', '</footer><section class="message-responses"><div class="comment-body">Example comment</div></section>');
    const page = await t.open({ url: URL, html, features: { redgifsPlayer: false, autoLoadRedgifs: false } });
    const grid = page.$('.bbWrapper .auto-image-grid');
    assert.equal(grid.children.length, 4);
    assert.equal(grid.hasAttribute('data-smg-relayout-done'), false);
    page.resize(grid, 1008);
    const slots = Array.from(grid.children);
    assert.equal(grid.dataset.smgRelayoutDone, '1');
    assert.equal(grid.style.height, '570px');
    assert.deepEqual(slots.map(slot => slot.style.transform), [
        'translate(0px,0px)', 'translate(508px,0px)', 'translate(0px,289px)', 'translate(508px,289px)',
    ]);
    assert.equal(page.$('.message-responses').textContent, 'Example comment');
});
