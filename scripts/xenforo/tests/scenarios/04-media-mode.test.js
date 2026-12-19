'use strict';
// Media mode: ONE overlay (#smg-media) with two views over ONE media list, Gallery (masonry, per
// page) and Feed (one item at a time). Switching views never refetches; ?view= survives a reload;
// closing tears everything down.
const assert = require('node:assert/strict');
const { scenario } = require('../harness');
const { threadPage, attachmentList, THREAD } = require('../lib');

const URL = 'https://forums.socialmediagirls.com' + THREAD;
const goonbox = (id, top) => {
    const viewer = 'https://goonbox.cr/img/' + id;
    const proxy = '/goto/link-confirmation?url=' + Buffer.from(viewer).toString('base64');
    return `<a class="link link--internal" href="${proxy}" data-test-top="${top}"><img class="bbImage" src="https://sweetbonanza.cuckcapital.cr/thumb-${id}.jpg" width="213" height="320"></a>`;
};
const goonboxResponse = id => ({ image: {
    original_url: `https://media.example.invalid/full-${id}.jpg`,
    medium_url: `https://media.example.invalid/medium-${id}.jpg`,
    thumb_url: `https://media.example.invalid/small-${id}.jpg`, width: 853, height: 1280,
} });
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

function largestGalleryGap(group, width, gap = 8) {
    const cols = parseInt(group.dataset.smgCols, 10);
    const colW = (width - gap * (cols - 1)) / cols;
    const boxes = Array.from(group.children).map(item => {
        const m = (item.style.transform || '').match(/translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/);
        const x = m ? +m[1] : 0;
        return {
            col: Math.round(x / (colW + gap)),
            span: Math.round((parseInt(item.style.width, 10) + gap) / (colW + gap)),
            y: m ? +m[2] : 0,
            h: parseInt(item.style.height, 10),
        };
    });
    let largest = 0;
    for (let col = 0; col < cols; col++) {
        const intervals = boxes.filter(b => col >= b.col && col < b.col + b.span)
            .map(b => [b.y, b.y + b.h]).sort((a, b) => a[0] - b[0]);
        let bottom = 0;
        intervals.forEach(([top, end]) => {
            largest = Math.max(largest, top - bottom - gap);
            bottom = Math.max(bottom, end + gap);
        });
    }
    return Math.max(0, Math.round(largest));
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

scenario('the gallery places landscape, square and portrait images in one column each', async t => {
    const body = '<img class="bbImage" src="https://example.com/media/m1.jpg" width="1080" height="1350">'
        + '<img class="bbImage" src="https://example.com/media/m2.jpg" width="1200" height="900">'
        + '<img class="bbImage" src="https://example.com/media/m3.jpg" width="1500" height="1000">'
        + '<img class="bbImage" src="https://example.com/media/m4.jpg" width="1000" height="1000">'
        + '<img class="bbImage" src="https://example.com/media/m5.jpg" width="1080" height="1072">'
        + '<img class="bbImage" src="https://example.com/media/m6.jpg" width="1080" height="1920">';
    const page = await mediaPage(t, {
        routes: [[/\/threads\/sample-thread\.100\/(\?|$)/, () => threadPage({ posts: [{ id: 1, body }] })]],
    });
    page.click('#smg-thread-media');
    await page.settle(60);
    const cols = page.$('#smg-gallery .smg-gallery-cols');
    assert.ok(cols.classList.contains('smg-mason'));
    const sizes = { m1: [1080, 1350], m2: [1200, 900], m3: [1500, 1000], m4: [1000, 1000], m5: [1080, 1072], m6: [1080, 1920] };
    cols.querySelectorAll('.smg-gallery-tile--image img').forEach(im => {
        const k = (im.getAttribute('src') || '').match(/m\d/)[0];
        page.loadImage(im, sizes[k][0], sizes[k][1]);
    });
    await page.settle(20);
    page.resize(cols, 1192);
    const visualOrder = Array.from(cols.children);
    const widths = Array.from(cols.children).map(c => parseInt(c.style.width, 10));
    assert.deepEqual(widths, [392, 392, 392, 392, 392, 392], 'all image ratios occupy one column at desktop width');
    const desktopGap = largestGalleryGap(cols, 1192);
    page.resize(cols, 800);
    assert.deepEqual(Array.from(cols.children).map(c => parseInt(c.style.width, 10)), [261, 261, 261, 261, 261, 261], 'tablet keeps one-column image tiles');
    const tabletGap = largestGalleryGap(cols, 800);
    page.resize(cols, 354);
    assert.deepEqual(Array.from(cols.children).map(c => parseInt(c.style.width, 10)), [173, 173, 173, 173, 173, 173], 'mobile keeps every image within one of its 2 columns');
    const mobileGap = largestGalleryGap(cols, 354);
    assert.deepEqual([desktopGap, tabletGap, mobileGap], [0, 0, 0], 'each column uses shortest-column placement without internal gaps');
    assert.ok(visualOrder.every((item, i) => cols.children[i] === item), 'responsive relayout preserves DOM and keyboard order');
});

scenario('gallery: mixed image orientations use one-column tiles in DOM order', async t => {
    const dimensions = [[1200, 1800], [1800, 1200], [1800, 1200], [1800, 1200], [1800, 1200]];
    const body = dimensions.map(([w, h], i) => `<img class="bbImage" src="https://example.com/media/adaptive-${i}.jpg" width="${w}" height="${h}">`).join('');
    const page = await mediaPage(t, {
        routes: [[/\/threads\/sample-thread\.100\/(\?|$)/, () => threadPage({ posts: [{ id: 1, body }] })]],
    });
    page.click('#smg-thread-media');
    await page.settle(60);
    const sec = page.$('#smg-gallery .smg-gallery-cols');
    const tiles = Array.from(sec.children);
    assert.equal(tiles.length, dimensions.length, 'the gallery keeps every source item');
    tiles.forEach((tile, i) => page.loadImage(tile.querySelector('img'), dimensions[i][0], dimensions[i][1]));
    await page.settle(20);
    page.resize(sec, 1120);
    assert.equal(sec.dataset.smgCols, '3', 'the gallery keeps three desktop columns');
    assert.ok(tiles.every(tile => parseInt(tile.style.width, 10) === 368), 'horizontal and vertical images use equal one-column widths');
    assert.equal(largestGalleryGap(sec, 1120), 0, 'gallery has no internal gap within a column');
    assert.deepEqual(Array.from(sec.children), tiles, 'responsive placement leaves gallery and keyboard order in DOM order');
    assert.ok(tiles.every((tile, i) => {
        const width = parseInt(tile.style.width, 10);
        const height = parseInt(tile.style.height, 10);
        return height === Math.round(width * dimensions[i][1] / dimensions[i][0]);
    }), 'gallery tiles retain each source image ratio');
});

scenario('gallery: mixed images remain in 2 or 3 columns at responsive widths', async t => {
    const dimensions = Array.from({ length: 26 }, (_, i) => [13, 15, 16].includes(i) ? [1600, 1065] : [213, 320]);
    const body = dimensions.map(([w, h], i) => `<img class="bbImage" src="https://example.com/media/responsive-${i}.jpg" width="${w}" height="${h}">`).join('');
    const page = await mediaPage(t, {
        routes: [[/\/threads\/sample-thread\.100\/(\?|$)/, () => threadPage({ posts: [{ id: 1, body }] })]],
    });
    page.click('#smg-thread-media');
    await page.settle(60);
    const grid = page.$('#smg-gallery .smg-gallery-cols');
    const tiles = Array.from(grid.children);
    assert.equal(tiles.length, dimensions.length, 'one page retains all 26 source images');
    tiles.forEach((tile, i) => page.loadImage(tile.querySelector('img'), dimensions[i][0], dimensions[i][1]));
    await page.settle(30);
    const cases = [
        [354, 2, 173], [800, 3, 261], [1120, 3, 368], [1332, 3, 439], [1600, 3, 528],
    ];
    cases.forEach(([width, cols, expectedTileWidth]) => {
        page.resize(grid, width);
        assert.equal(grid.dataset.smgCols, String(cols), width + 'px gallery column count');
        assert.ok(tiles.every(tile => parseInt(tile.style.width, 10) === expectedTileWidth), width + 'px every image stays within one column');
        assert.equal(largestGalleryGap(grid, width), 0, width + 'px no internal gaps or overlaps after responsive reflow');
        assert.ok(tiles.every((tile, i) => Math.abs(parseInt(tile.style.height, 10) - parseInt(tile.style.width, 10) * dimensions[i][1] / dimensions[i][0]) <= 1), width + 'px gallery keeps natural aspect ratios');
    });
    assert.deepEqual(Array.from(grid.children), tiles, 'responsive column changes preserve gallery and keyboard order');
});

scenario('gallery tiles load the resolved full image while feed preview thumbnails stay reduced', async t => {
    const full = 'https://simp6.example.su/images/pic.jpg';
    const medium = 'https://simp6.example.su/images/pic.md.jpg';
    const page = await mediaPage(t, {
        routes: [[/threads\/sample-thread\.100\/(\?|$)/, () => threadPage({ posts: [{ id: 1, body: `<img class="bbImage" src="${medium}">` }] })]],
    });
    page.click('#smg-thread-media');
    await page.settle(60);
    const tile = page.$('#smg-gallery .smg-gallery-tile--image');
    page.intersect(tile);
    assert.equal(tile.querySelector('img').getAttribute('src'), full, 'gallery tile uses the full source');
    page.click(tile);
    await page.settle(30);
    const slide = page.$('#smg-feed .smg-feed-media');
    assert.equal(slide.dataset.src, full, 'fullscreen slide also uses the full source');
    assert.equal(page.$('#smg-feed .smg-feed-thumb img').getAttribute('src'), medium, 'filmstrip stays at medium quality');
});

scenario('the selected GoOnBox item upgrades on navigation and late results never replace the active slide', async t => {
    const pending = [];
    const body = [1, 2, 3].map(id => goonbox('fixture' + id, id * 900)).join('<br>');
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body }] }),
        features: { replaceThumbsWithFull: true },
        imagesLoad: true,
        gmRoutes: [[/goonbox\.cr\/api\/images\//, requestUrl => {
            const id = requestUrl.split('/').pop();
            return new Promise(resolve => pending.push({ id, resolve: () => resolve({ json: goonboxResponse(id) }) }));
        }]],
    });
    await page.settle(20);
    assert.equal(pending.length, 3, 'thread resolution starts once per image and shares each request');
    page.click(page.$('.bbWrapper img.bbImage'));
    await page.settle(20);
    assert.equal(page.text('.smg-feed-counter'), '1 / 3');
    page.click('.smg-feed-next');
    await page.settle(400);
    assert.equal(page.text('.smg-feed-counter'), '2 / 3', 'the arrow changes the active item');
    pending.find(item => item.id === 'fixture3').resolve();
    pending.find(item => item.id === 'fixture1').resolve();
    await page.settle(20);
    assert.equal(page.$('.smg-feed-slide.active .smg-feed-media').getAttribute('src'), 'https://sweetbonanza.cuckcapital.cr/thumb-fixture2.jpg', 'late responses leave the selected slide on its own fallback');
    pending.find(item => item.id === 'fixture2').resolve();
    await page.settle(20);
    assert.equal(page.$$('.bbWrapper img.bbImage')[0].getAttribute('src'), 'https://media.example.invalid/full-fixture1.jpg', 'the thread honors the full-quality preference for proxy-linked images');
    assert.equal(page.$('.smg-feed-slide.active .smg-feed-media').getAttribute('src'), 'https://media.example.invalid/full-fixture2.jpg', 'the selected slide loads its full resource');
    page.key('ArrowDown');
    await page.settle(400);
    assert.equal(page.text('.smg-feed-counter'), '3 / 3', 'keyboard navigation selects the next image');
    assert.equal(page.$('.smg-feed-slide.active .smg-feed-media').getAttribute('src'), 'https://media.example.invalid/full-fixture3.jpg', 'a cached full image is used immediately');
    page.click(page.$$('.smg-feed-thumb')[0]);
    assert.equal(page.$('.smg-feed-slide.active .smg-feed-media').getAttribute('src'), 'https://media.example.invalid/full-fixture1.jpg', 'selecting a thumbnail also restores the full resource');
});

scenario('an active GoOnBox viewer image bypasses the saturated thread resolver without duplicating its request', async t => {
    const pending = [];
    const selectedId = 'priorityViewer8';
    const body = Array.from({ length: 8 }, (_, index) => goonbox('priorityViewer' + (index + 1), index * 900)).join('<br>');
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body }] }),
        features: { replaceThumbsWithFull: true },
        imagesLoad: true,
        gmRoutes: [[/goonbox\.cr\/api\/images\//, requestUrl => {
            const id = requestUrl.split('/').pop();
            return new Promise(resolve => pending.push({ id, resolve: () => resolve({ json: goonboxResponse(id) }) }));
        }]],
    });
    await page.settle(20);
    assert.equal(pending.length, 4, 'the thread is capped at four active resolver requests');

    page.click(page.$$('.bbWrapper img.bbImage')[7]);
    await page.waitFor(() => pending.length === 5);
    assert.equal(pending.filter(item => item.id === selectedId).length, 1, 'the selected image starts once in the reserved viewer slot');
    assert.equal(page.text('.smg-feed-counter'), '8 / 8');

    pending.find(item => item.id === selectedId).resolve();
    await page.waitFor(() => page.$('.smg-feed-slide.active .smg-feed-media')?.getAttribute('src') === 'https://media.example.invalid/full-' + selectedId + '.jpg');
    assert.equal(page.$('.smg-feed-slide.active .smg-feed-media').getAttribute('src'), 'https://media.example.invalid/full-' + selectedId + '.jpg', 'the active slide loads full quality before any thread request completes');

    pending.filter(item => item.id !== selectedId).forEach(item => item.resolve());
    await page.settle(30);
});

scenario('the disabled thread quality preference keeps GoOnBox media at medium resolution', async t => {
    const pending = [];
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: goonbox('mediumOnly', 300) }] }),
        features: { replaceThumbsWithFull: false },
        imagesLoad: true,
        gmRoutes: [[/goonbox\.cr\/api\/images\//, requestUrl => {
            const id = requestUrl.split('/').pop();
            return new Promise(resolve => pending.push(() => resolve({ json: goonboxResponse(id) })));
        }]],
    });
    await page.settle(20);
    assert.equal(pending.length, 1, 'the GoOnBox resource is resolved once');
    pending[0]();
    await page.settle(30);
    const image = page.$('.bbWrapper img.bbImage');
    assert.equal(image.dataset.smgFull, 'https://media.example.invalid/full-mediumOnly.jpg');
    assert.equal(image.dataset.smgMed, 'https://media.example.invalid/medium-mediumOnly.jpg');
    assert.equal(image.getAttribute('src'), 'https://media.example.invalid/medium-mediumOnly.jpg', 'the thread respects the disabled full-quality preference');
});

scenario('GoOnBox resolution starts near the initial viewport and reprioritizes after scrolling', async t => {
    const pending = [];
    const body = Array.from({ length: 8 }, (_, index) => goonbox('queue' + index, index * 1000)).join('<br>');
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body }] }),
        features: { replaceThumbsWithFull: true },
        imagesLoad: true,
        before(window, page) {
            page.testScrollY = 0;
            const nativeRect = window.Element.prototype.getBoundingClientRect;
            window.Element.prototype.getBoundingClientRect = function () {
                const anchor = this.matches?.('a[data-test-top]') ? this : this.closest?.('a[data-test-top]');
                if (!anchor) return nativeRect.call(this);
                const top = Number(anchor.dataset.testTop || 0) - page.testScrollY;
                return { x: 0, y: top, top, bottom: top + 320, left: 0, right: 213, width: 213, height: 320, toJSON() {} };
            };
        },
        gmRoutes: [[/goonbox\.cr\/api\/images\//, requestUrl => {
            const id = requestUrl.split('/').pop();
            return new Promise(resolve => pending.push({ id, resolve: () => resolve({ json: goonboxResponse(id) }) }));
        }]],
    });
    await page.settle(20);
    assert.equal(page.gmRequests.length, 4, 'the resolver caps its initial API work at four concurrent requests');
    assert.ok(page.gmRequests.slice(0, 4).some(request => /queue0/.test(request.url)), 'the first visible item enters the first request batch');
    page.testScrollY = 7000;
    pending.find(item => item.id === 'queue0').resolve();
    await page.settle(20);
    assert.match(page.gmRequests.at(-1).url, /queue7$/, 'the next free slot goes to the image now at the viewport');
    pending.forEach(item => item.resolve());
    await page.settle(30);
});

scenario('GoOnBox API failures keep the thread and viewer thumbnails visible', async t => {
    const image = goonbox('missing', 300);
    const page = await t.open({
        url: URL,
        html: threadPage({ posts: [{ id: 1, body: image }] }),
        features: { replaceThumbsWithFull: true },
        gmRoutes: [[/goonbox\.cr\/api\/images\//, () => null]],
    });
    await page.settle(20);
    const thumb = page.$('.bbWrapper img.bbImage').getAttribute('src');
    assert.match(thumb, /thumb-missing\.jpg$/);
    page.click(page.$('.bbWrapper img.bbImage'));
    await page.settle(20);
    assert.equal(page.$('.smg-feed-media').getAttribute('src'), thumb);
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
