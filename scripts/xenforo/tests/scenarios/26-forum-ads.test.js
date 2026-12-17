'use strict';
// Forum listings hide only known XenForo ad units, including blocks added after page load.
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { listingPage } = require('../lib');

scenario('forum listings hide dynamically inserted ad units without hiding threads, pagination, or notices', async t => {
    const page = await t.open({
        url: 'https://simpcity.cr/forums/instagram.5/',
        html: listingPage({ rows: [{ id: 101 }], page: 1, of: 2 })
            .replace('<div class="p-body-main">', '<ul class="notices--block"><li>System notice</li></ul><div class="p-body-main">'),
    });
    const content = page.$('.p-body-content');
    const codeAd = page.document.createElement('div');
    codeAd.className = 'block';
    codeAd.innerHTML = '<div class="block-container"><div class="block-body"><div class="samCodeUnit">Ad unit</div></div></div>';
    content.appendChild(codeAd);
    const linkAd = page.document.createElement('div');
    linkAd.className = 'block';
    linkAd.innerHTML = '<div class="block-container"><div class="block-body"><div class="samLinkUnit">Ad unit</div></div></div>';
    content.appendChild(linkAd);

    assert.ok(await page.waitFor(() => codeAd.classList.contains('smg-ad-block') && linkAd.classList.contains('smg-ad-block')));
    assert.equal(page.window.getComputedStyle(codeAd).display, 'none');
    assert.equal(page.window.getComputedStyle(linkAd).display, 'none');
    assert.equal(page.$$('.structItem--thread').length, 1, 'thread cards remain visible');
    assert.ok(page.$('.pageNav-jump--next'), 'pagination remains available');
    assert.ok(page.$('.notices--block'), 'legitimate forum notices remain in the DOM');
    assert.ok(!page.$('.notices--block').closest('.smg-ad-block'), 'legitimate notices are not classified as ads');
});
