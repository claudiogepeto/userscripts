'use strict';
// Home "What's new" cards: a card thumbnail uses the host's reduced rendition when one is known
// (the thread thumbnail is usually the original file), and falls back to the original if it fails.
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { listingPage, homePage } = require('../lib');

const CHV = 'https://simp6.cuckcapital.cr/images3/abc123.jpg';
const POND = 'https://media.imagepond.net/media/images/photo_Xy12.png';
const GIF = 'https://simp6.cuckcapital.cr/images3/anim.gif';

scenario('SimpCity home exposes the native Femboy prefix without adding it to other forums', async t => {
    const simpcity = await t.open({ url: 'https://simpcity.cr/', html: homePage([['Other categories', ['Miscellaneous']]]) });
    const card = simpcity.$('.smg-home-femboy');
    assert.ok(card, 'the verified prefix has a homepage card');
    assert.equal(card.querySelector('.node-title').textContent.trim(), 'Femboy');
    assert.equal(card.querySelector('a').getAttribute('href'), '/forums/trans-requests.39/?prefix_id[0]=53');
    const categoryBody = simpcity.$('.smg-home-section-categories .block-body');
    const categoryItems = Array.from(categoryBody.children);
    const dividerIndex = categoryItems.findIndex(node => node.classList.contains('smg-hub-category-divider'));
    assert.ok(categoryItems.indexOf(card) < dividerIndex, 'Femboy is a main category');

    const socialMediaGirls = await t.open({ url: 'https://forums.socialmediagirls.com/', html: homePage() });
    assert.equal(socialMediaGirls.$('.smg-home-femboy'), null, 'the SimpCity prefix stays forum-specific');
});

function whatsNew() {
    return listingPage({ rows: [{ id: 11, thumb: CHV }, { id: 12, thumb: POND }, { id: 13, thumb: GIF }], base: '/whats-new/posts/' })
        .replace(/forum_view/g, 'whats_new_posts');
}

scenario('home cards load the reduced rendition where the host has one and fall back to the original', async t => {
    const page = await t.open({
        url: 'https://forums.socialmediagirls.com/',
        html: homePage(),
        routes: [[/\/whats-new\/posts\//, () => whatsNew()]],
    });
    await page.settle(150);
    const imgs = page.$$('.smg-feed-panel.is-active .smg-feed-card .smg-feed-card-thumb img');
    assert.equal(imgs.length, 3, 'three cards with thumbnails');
    const [chv, pond, gif] = imgs;
    assert.equal(chv.getAttribute('src'), 'https://simp6.cuckcapital.cr/images3/abc123.md.jpg', 'Chevereto CDN: the .md. rendition');
    assert.equal(pond.getAttribute('src'), POND, 'imagepond has no rendition: the original');
    assert.equal(gif.getAttribute('src'), GIF, 'a GIF stays as it is');
    const box = chv.closest('.smg-feed-card-thumb');
    chv.dispatchEvent(new page.window.Event('error'));
    assert.equal(chv.getAttribute('src'), CHV, 'the reduced one failed: the original is tried');
    assert.ok(!box.classList.contains('smg-feed-noimg'), 'no placeholder yet');
    chv.dispatchEvent(new page.window.Event('error'));
    assert.ok(box.classList.contains('smg-feed-noimg'), 'the original failed too: placeholder');
});

scenario('home latest posts supplies the same verified thumbnail to the thread header and an exact post alert', async t => {
    const { threadPage, alertsJson, THREAD } = require('../lib');
    const site = 'https://forums.socialmediagirls.com';
    const options = {
        gm: { 'smg-thumb-cache-smg': JSON.stringify({ 100: { u: 'https://img.example/stale.jpg', t: 1 } }) },
        routes: [[/\/whats-new\/posts\//, () => listingPage({
            rows: [{ id: 100, slug: 'sample-thread', title: 'Sample Thread', thumb: POND }],
        }).replace(THREAD + 'latest', '/posts/801/')]],
    };
    const home = await t.open({ ...options, url: site + '/', html: homePage() });
    await home.settle(150);
    assert.equal(home.$('.smg-feed-card-thumb img').src, POND);
    assert.equal(home.$('.smg-feed-card').getAttribute('href'), '/posts/801/');
    home.window.dispatchEvent(new home.window.Event('pagehide'));
    const thread = await t.open({
        url: site + THREAD,
        html: threadPage({ posts: [{ id: 801, body: '<img class="bbImage" src="https://img.example/unrelated.jpg">' }] }),
        gm: home.gm,
        routes: [[/\/account\/alerts(?:\?|$)/, () => {
            const reply = alertsJson([{ id: 801 }, { id: 802 }]);
            reply.json.html.content = reply.json.html.content
                .replace('/threads/thread-801.801/unread', '/posts/801/')
                .replace('/threads/thread-802.802/unread', '/posts/802/')
                .replace(/Thread 80[12]/g, 'Sample Thread');
            return reply;
        }]],
    });
    assert.equal(thread.$('.smg-thead-thumb img')?.src, POND);
    thread.click('.smg-tb-bellbtn');
    await thread.settle(180);
    assert.equal(thread.$('[data-alert-id="801"] .smg-al-icon img')?.src, POND);
    assert.equal(thread.$('[data-alert-id="802"] .smg-al-icon img'), null);
});
