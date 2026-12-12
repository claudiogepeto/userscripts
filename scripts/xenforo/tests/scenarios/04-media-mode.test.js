'use strict';
// Media mode: ONE overlay (#smg-media) with two views over ONE media list, Gallery (masonry, per
// page) and Feed (one item at a time). Switching views never refetches; ?view= survives a reload;
// closing tears everything down.
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { threadPage, attachmentList, THREAD } = require('../lib');

const URL = 'https://forums.socialmediagirls.com' + THREAD;
const MEDIA_BODY = '<img class="bbImage" src="https://example.com/media/m1.jpg" width="1080" height="1350">'
    + '<img class="bbImage" src="https://example.com/media/m2.jpg" width="1920" height="1080">'
    + '<iframe class="saint-iframe" src="https://turbo.cr/embed/vid123"></iframe>'
    + '<img class="bbImage" src="https://example.com/media/m3.jpg" width="1080" height="1350">';

scenario('an active GIF opens its playback controls automatically', async t => {
    const gif = 'https://media.example.invalid/media/images/animation.gif';
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: `<img class="bbImage" src="${gif}">` }] }),
        gmRoutes: [[/animation\.gif$/, { response: new ArrayBuffer(8) }]],
        before(window) {
            window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
            window.ImageDecoder = class {
                constructor() { this.tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: 3 } }; }
                decode() { return Promise.resolve({ image: { displayWidth: 20, displayHeight: 10, duration: 100000, close() {} } }); }
                close() {}
            };
        },
    });
    await page.settle(60);
    page.$('.bbImage').dispatchEvent(new page.window.MouseEvent('click', { bubbles: true, button: 0 }));
    assert.ok(await page.waitFor(() => page.$('.smg-gif-seek')), 'the active GIF has a seek bar without a second click');
    assert.equal(page.$('#smg-feed .smg-gif-open').hidden, true);
});

scenario('thread GIFs get automatic controls without changing their parent or waiting for a click', async t => {
    let closed = 0;
    const first = 'https://media.example.invalid/one.gif';
    const second = 'https://media.example.invalid/two.gif';
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: `<img class="bbImage" src="${first}"><img class="bbImage" src="${second}">` }] }),
        gmRoutes: [[/\/(one|two)\.gif$/, { response: new ArrayBuffer(8) }]],
        before(window) {
            window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
            window.ImageDecoder = class {
                constructor() { this.tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: 3 } }; }
                decode() { return Promise.resolve({ image: { displayWidth: 20, displayHeight: 10, duration: 100000, close() {} } }); }
                close() { closed++; }
            };
        },
    });
    assert.ok(await page.waitFor(() => page.$$('img.bbImage[data-smg-gif-inline]').length === 2));
    const images = page.$$('img.bbImage[data-smg-gif-inline]');
    assert.ok(images.every(img => !img.closest('.smg-gif-inline')), 'the media remains in its original flow');
    page.intersect(images[0]);
    assert.ok(await page.waitFor(() => page.$('.smg-gif-inline .smg-gif-seek')));
    assert.ok(page.$('.smg-gif-inline .smg-gif-open').hidden, 'no activation button is displayed');
    assert.ok(!page.$('#smg-media')?.classList.contains('open'));
    page.intersect(images[1]);
    assert.ok(await page.waitFor(() => page.$$('.smg-gif-inline .smg-gif-seek').length === 2));
    page.intersect(images[0], false);
    assert.ok(await page.waitFor(() => closed === 1 && page.$$('.smg-gif-inline .smg-gif-seek').length === 1));
    page.click('.smg-gif-inline .smg-gif-seek');
    assert.ok(!page.$('#smg-media')?.classList.contains('open'));
    page.click('.smg-gif-inline .smg-gif-canvas');
    assert.ok(await page.waitFor(() => page.$('#smg-media')?.classList.contains('open')));
    assert.equal(closed, 2, 'opening the viewer releases the inline decoder');
    assert.ok(await page.waitFor(() => page.$('#smg-feed .smg-gif-seek')));
});

scenario('GIF player can seek frames and is disposed when the feed closes', async t => {
    let closed = 0;
    const gif = 'https://example.com/media/test.gif';
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: `<img class="bbImage" src="${gif}">` }] }),
        gmRoutes: [[/test\.gif$/, { response: new ArrayBuffer(8) }]],
        before(window) {
            window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
            window.ImageDecoder = class {
                constructor() { this.tracks = { ready: Promise.resolve(), selectedTrack: { frameCount: 3 } }; }
                decode({ frameIndex }) { return Promise.resolve({ image: { displayWidth: 20, displayHeight: 10, duration: 100000, frameIndex, close() {} } }); }
                close() { closed++; }
            };
        },
    });
    await page.settle(60);
    page.$('.bbImage').dispatchEvent(new page.window.MouseEvent('click', { bubbles: true, button: 0 }));
    assert.ok(await page.waitFor(() => page.$('.smg-gif-seek')));
    const play = page.$('#smg-feed .smg-gif-play');
    assert.equal(play.getAttribute('aria-label'), 'Pause');
    assert.ok(play.querySelector('svg'), 'playback uses the video player icon');
    page.click(play);
    assert.equal(play.getAttribute('aria-label'), 'Play');
    page.click(play);
    assert.equal(play.getAttribute('aria-label'), 'Pause');
    const seek = page.$('.smg-gif-seek');
    seek.value = '2';
    seek.dispatchEvent(new page.window.Event('input', { bubbles: true }));
    assert.ok(await page.waitFor(() => page.text('.smg-gif-position') === '3 / 3'));
    page.click('#smg-media-close');
    assert.equal(closed, 1);
});

async function mediaPage(t, extra) {
    const page = await t.open(Object.assign({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: 'Hello' }] }),
        routes: [[/\/threads\/sample-thread\.100\/(\?|$)/, () => threadPage({ posts: [{ id: 1, body: MEDIA_BODY }] })]],
    }, extra));
    await page.settle(50);
    page.pageFetches = () => page.requested(/\/threads\/sample-thread\.100\/(\?|$)/).length;
    page.view = () => new page.window.URL(page.window.location.href).searchParams.get('view');
    return page;
}

scenario('the dock has the one Media button; it opens the overlay on the Gallery with page 1 media', async t => {
    const page = await mediaPage(t);
    const btn = page.$('#smg-thread-media');
    assert.ok(btn, 'the dock carries the Media entry');
    assert.equal(btn.getAttribute('aria-label'), 'Media');
    assert.equal(page.$$('.smg-thead-actions .smg-thead-btn').length, 0, 'the sticky header no longer repeats it');
    page.click(btn);
    await page.settle(60);
    const root = page.$('#smg-media');
    assert.ok(root.classList.contains('open'));
    assert.equal(root.dataset.view, 'gallery');
    assert.equal(page.$$('#smg-media').length, 1);
    assert.ok(root.querySelector('#smg-gallery') && root.querySelector('#smg-feed'), 'both views live in the one root');
    assert.equal(root.querySelectorAll('#smg-gallery .smg-gallery-tile').length, 4);
    assert.equal(page.pageFetches(), 1);
    assert.equal(page.view(), 'gallery');
    assert.equal(page.$('#smg-media-view-gallery').getAttribute('aria-pressed'), 'true');
});

scenario('switching Gallery and Feed reuses the same list without fetching again', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    page.click('#smg-media-view-feed');
    await page.settle(30);
    const root = page.$('#smg-media');
    assert.equal(root.dataset.view, 'feed');
    assert.equal(root.querySelectorAll('#smg-feed .smg-feed-slide').length, 4);
    assert.equal(page.view(), 'feed');
    assert.equal(page.$('#smg-media-view-feed').getAttribute('aria-pressed'), 'true');
    page.click('#smg-media-view-gallery');
    await page.settle(30);
    assert.equal(root.dataset.view, 'gallery');
    assert.equal(root.querySelectorAll('#smg-gallery .smg-gallery-tile').length, 4, 'the gallery is still mounted');
    assert.equal(root.querySelector('#smg-feed iframe, #smg-feed video'), null, 'leaving the feed stops its players');
    assert.equal(page.pageFetches(), 1, 'no view switch fetched again');
});

scenario('a gallery tile opens the Feed on that item; a video tile maximise opens it with its player', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    page.click(page.$$('#smg-gallery .smg-gallery-tile--image')[1]);
    await page.settle(30);
    assert.equal(page.$('#smg-media').dataset.view, 'feed');
    assert.equal(page.text('#smg-feed .smg-feed-counter'), '2 / 4');
    page.click('#smg-media-view-gallery');
    await page.settle(30);
    page.click('#smg-gallery .smg-gallery-tile--embed .smg-gallery-max');
    await page.settle(30);
    assert.equal(page.text('#smg-feed .smg-feed-counter'), '3 / 4');
    assert.equal(page.$$('#smg-feed iframe').length, 0, 'a provider without verified mute does not autoplay');
    assert.equal(page.$('#smg-feed .smg-feed-mute').disabled, true, 'provider audio is controlled by its own player');
    page.click('#smg-feed .smg-provider-load');
    assert.equal(page.$$('#smg-feed iframe').length, 1, 'an explicit play mounts the provider player');
});

scenario('the Feed collector uses a working thumbnail after an attachment full URL fails', async t => {
    const body = '';
    const html = threadPage({ posts: [{ id: 710, body, attachments: attachmentList([{ href: '/attachments/a-jpeg.59916/', type: 'image', thumb: 'https://forums.socialmediagirls.com/data/attachments/59916-x.jpg?hash=a' }]) }] });
    const page = await t.open({ url: URL, html });
    await page.settle(60);
    const image = page.$('#js-post-710 .message-body img.bbImage');
    const fallback = 'https://forums.socialmediagirls.com/data/attachments/59916-x.jpg?hash=a';
    page.loadImage(image, 257, 560);
    image.src = image.dataset.smgFull;
    image.dispatchEvent(new page.window.Event('error'));
    assert.equal(image.src, fallback, 'the inline attachment has fallen back to its thumbnail');

    image.dispatchEvent(new page.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    await page.settle(30);
    const feedImages = page.$$('#smg-feed img.smg-feed-media');
    assert.equal(feedImages.length, 1, 'hidden raw attachment row is not collected as a second item');
    assert.equal(feedImages[0].getAttribute('src'), fallback, 'the collected Feed item uses the working thumbnail');
});

scenario('the gallery lays its tiles on the masonry engine: landscape tiles span 2 of 3 columns', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    const cols = page.$('#smg-gallery .smg-gallery-cols');
    assert.ok(cols.classList.contains('smg-mason'));
    const sizes = { m1: [1080, 1350], m2: [1920, 1080], m3: [1080, 1350] };
    cols.querySelectorAll('.smg-gallery-tile--image img').forEach(im => {
        const k = (im.getAttribute('src') || '').match(/m\d/)[0];
        page.loadImage(im, sizes[k][0], sizes[k][1]);
    });
    await page.settle(20);
    page.resize(cols, 1192);
    const widths = Array.from(cols.children).map(c => parseInt(c.style.width, 10));
    assert.deepEqual(widths, [392, 792, 792, 392], 'portrait 1 col, landscape image 2, video of unknown ratio assumed 16:9 = 2');
});

scenario('closing tears the overlay down; Escape closes it too', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    const root = page.$('#smg-media');
    assert.equal(root.querySelector('.smg-feed-close'), null, 'the feed has no close button of its own');
    page.click('#smg-media-close');
    await page.settle(30);
    assert.ok(!root.classList.contains('open'));
    assert.equal(root.querySelector('iframe, video, .smg-feed-slide, .smg-gallery-tile'), null, 'players, slides and tiles unmounted');
    assert.equal(page.document.documentElement.style.overflow, '', 'page scroll restored');
    assert.equal(page.view(), null, '?view= cleared');
    page.key('f');
    await page.settle(60);
    assert.equal(root.dataset.view, 'feed', 'f opens the overlay on the Feed');
    page.key('Escape');
    await page.settle(30);
    assert.ok(!root.classList.contains('open'), 'Escape closes');
});

scenario('a reload with ?view=feed or ?view=gallery reopens the overlay on that view', async t => {
    for (const view of ['feed', 'gallery']) {
        const page = await mediaPage(t, { url: URL + '?view=' + view });
        await page.settle(80);
        const root = page.$('#smg-media');
        assert.ok(root && root.classList.contains('open'), view + ': overlay reopened');
        assert.equal(root.dataset.view, view);
        const items = view === 'feed' ? '#smg-feed .smg-feed-slide' : '#smg-gallery .smg-gallery-tile';
        assert.equal(page.$$(items).length, 4, view + ': page 1 media loaded');
        page.close();
    }
});

scenario('fullscreen previews collapse and expand without losing the selected slide', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    page.click(page.$$('#smg-gallery .smg-gallery-tile--image')[1]);
    await page.settle(30);
    const toggle = page.$('#smg-feed .smg-feed-strip-toggle');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    const panel = page.document.getElementById(toggle.getAttribute('aria-controls'));
    assert.equal(panel.hidden, false);
    page.click(toggle);
    assert.equal(panel.hidden, true);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    page.click(toggle);
    assert.equal(panel.hidden, false);
    assert.equal(page.text('#smg-feed .smg-feed-counter'), '2 / 4');
    assert.ok(panel.querySelector('[aria-current="true"]'));
});

scenario('the shared media controls move to the visible toolbar with keyboard focus', async t => {
    const page = await mediaPage(t);
    page.click('#smg-thread-media');
    await page.settle(60);
    const actions = page.$('.smg-media-actions');
    const galleryHeader = page.$('#smg-gallery .smg-media-header');
    assert.ok(galleryHeader?.contains(actions));
    const feedButton = page.$('#smg-media-view-feed');
    feedButton.focus();
    feedButton.click();
    assert.equal(actions.closest('.smg-media-header'), page.$('#smg-feed .smg-media-header'));
    assert.equal(page.document.activeElement, feedButton);
    const toggle = page.$('#smg-feed .smg-feed-strip-toggle');
    toggle.focus();
    toggle.dispatchEvent(new page.window.KeyboardEvent('keydown', { key: 'v', bubbles: true }));
    assert.equal(actions.closest('.smg-media-header'), galleryHeader);
    assert.equal(page.document.activeElement.id, 'smg-media-view-gallery');
    const jump = page.$('#smg-gal-goto');
    const number = page.$('.smg-gallery-goto-pop input');
    page.click(jump);
    assert.equal(page.document.activeElement, number);
    number.dispatchEvent(new page.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(page.document.activeElement, jump);
});

scenario('YouTube fullscreen autoplay is requested muted and audio stays in the provider controls', async t => {
    const youtube = '<span data-s9e-mediaembed="youtube"><span><iframe src="https://www.youtube-nocookie.com/embed/example?mute=0"></iframe></span></span>';
    const page = await mediaPage(t, { routes: [[/\/threads\//, () => threadPage({ posts: [{ id: 1, body: youtube }] })]] });
    page.click('#smg-thread-media');
    await page.settle(60);
    page.click('#smg-gallery .smg-gallery-max');
    const frame = page.$('#smg-feed iframe');
    assert.ok(frame);
    const params = new page.window.URL(frame.src).searchParams;
    assert.equal(params.get('autoplay'), '1');
    assert.equal(params.get('mute'), '1');
    assert.equal(page.$('#smg-feed .smg-feed-mute').disabled, true);
});
