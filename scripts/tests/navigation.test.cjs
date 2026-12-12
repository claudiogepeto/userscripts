const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { JSDOM } = require("../xenforo/node_modules/jsdom");

function load(t, host, url, html, setup = () => {}, expose = "") {
    const dom = new JSDOM(html, { url, runScripts: "outside-only", pretendToBeVisual: true });
    const { window } = dom;
    const observers = [];
    const NativeMutationObserver = window.MutationObserver;
    window.MutationObserver = class extends NativeMutationObserver {
        constructor(callback) {
            super(callback);
            observers.push(this);
        }
    };
    t.after(async () => {
        await wait(0);
        observers.forEach(observer => observer.disconnect());
        window.close();
    });
    window.IntersectionObserver = class {
        observe() {}
        disconnect() {}
    };
    window.ResizeObserver = window.IntersectionObserver;
    window.GM_addStyle = () => {};
    window.scrollTo = () => {};
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.HTMLMediaElement.prototype.load = () => {};
    window.HTMLMediaElement.prototype.pause = () => {};
    setup(window);
    let source = fs.readFileSync(path.join(__dirname, "..", host + ".user.js"), "utf8");
    if (expose) source = source.replace(/\}\)\(\);\s*$/, "window.fixture = {" + expose + "};\n})();");
    window.eval(source);
    return window;
}

const wait = (ms = 230) => new Promise(resolve => setTimeout(resolve, ms));

test("NHentai combines the native sort choices and retains the current query", t => {
    const html = '<div class="sort"><a href="?q=example&amp;sort=date">Recent</a><a href="?q=example&amp;sort=popular-today">Today</a><a href="?q=example&amp;sort=popular-week" class="current">Week</a><a href="?q=example&amp;sort=popular">All time</a></div>';
    const window = load(t, "nhentai", "https://nhentai.net/search/?q=example&sort=popular-week", html, () => {}, "enhanceSortBar");
    window.fixture.enhanceSortBar();
    const { document } = window;
    assert.equal(document.querySelectorAll(".nh-sort-dropdown").length, 1);
    const choices = [...document.querySelectorAll(".nh-sort-menu-item")];
    assert.deepEqual(choices.map(a => a.textContent.trim()), ["Recent", "Popular — Today", "Popular — This Week", "Popular — All Time"]);
    assert.equal(choices.find(a => a.classList.contains("current"))?.textContent.trim(), "Popular — This Week");
    assert.equal(new URL(choices[1].href).searchParams.get("q"), "example");
    const toggle = document.querySelector(".nh-sort-drop-toggle");
    toggle.click();
    assert.equal(toggle.getAttribute("aria-expanded"), "true");
    toggle.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
});

test("NHentai repairs a related cover when lazy loading moves its image out of the frame", async t => {
    const html = '<div id="related-container"><div class="gallery"><a class="cover" href="/g/2/"><img src="https://example.invalid/cover.jpg"><div class="caption">Example</div></a></div></div>';
    const window = load(t, "nhentai", "https://nhentai.net/g/1/", html);
    await wait();
    const cover = window.document.querySelector(".gallery .cover");
    const frame = cover.querySelector(".nh-cover-media");
    const image = frame.querySelector("img");
    cover.insertBefore(image, frame.nextSibling);
    await wait();
    assert.equal(cover.querySelectorAll(".nh-cover-media").length, 1);
    assert.equal(frame.contains(image), true);
});

test("GoFile leaves nested folders and parent navigation to the native controls", async t => {
    const window = load(t, "gofile", "https://gofile.io/d/sample", '<div id="app"><div id="fm-list"><div id="rows"></div></div></div>');
    const { document, history } = window;
    const rows = document.querySelector("#rows");
    const entries = {
        "/d/sample": '<div class="fm-row" data-type="folder"><a href="/d/child" data-action="navigate"><p class="truncate">Documents.zip</p></a></div>',
        "/d/child": '<div id="fm-header"><a href="/d/sample" data-action="navigate" aria-label="Go to parent folder">Parent</a></div><div class="fm-row"><a href="/d/grandchild" data-action="navigate"><p class="truncate">Child</p></a></div>',
        "/d/grandchild": '<div id="fm-header"><a href="/d/child" data-action="navigate" aria-label="Go to parent folder">Parent</a></div><div class="fm-row" data-type="file"><button data-action="open-file"><p class="truncate">notes.zip</p></button><button data-action="download">Download</button></div>',
    };
    const render = () => { rows.innerHTML = entries[window.location.pathname]; };
    let opens = 0;
    let downloads = 0;
    rows.addEventListener("click", event => {
        const control = event.target.closest("[data-action]");
        const action = control?.dataset.action;
        if (action === "open-file") { opens += 1; return; }
        if (action === "download") { downloads += 1; return; }
        if (action !== "navigate") return;
        event.preventDefault();
        history.pushState({}, "", control.href);
        render();
    });
    window.addEventListener("popstate", render);
    render();
    for (let i = 0; i < 2; i += 1) {
        await wait(70);
        rows.querySelector('.fm-row [data-action="navigate"]').click();
    }
    await wait(70);
    assert.equal(window.location.pathname, "/d/grandchild");
    assert.ok(rows.querySelector(".gf-card"));
    rows.querySelector(".gf-card-name").click();
    rows.querySelector('[data-action="download"]').click();
    assert.equal(opens, 1);
    assert.equal(downloads, 1);
    rows.querySelector('#fm-header [data-action="navigate"]').click();
    assert.equal(window.location.pathname, "/d/child");
    history.back();
    await wait(70);
    assert.equal(window.location.pathname, "/d/grandchild");
    assert.ok(rows.querySelector('#fm-header [data-action="navigate"]'));
});

const galleryFixtures = {
    nhentai: {
        origin: "https://nhentai.net",
        route: id => "/g/" + id + "/",
        markup: id => '<div id="bigcontainer"><a id="cover" href="/g/' + id + '/1/"><img src="https://t3.nhentai.net/galleries/' + (id + 100) + '/cover.jpg"></a></div><div id="thumbnail-container"><a class="gallerythumb" href="/g/' + id + '/1/"><img src="https://t3.nhentai.net/galleries/' + (id + 100) + '/1t.jpg"></a></div>',
        reader: "#nh-reader",
    },
    hentaiera: {
        origin: "https://hentaiera.com",
        route: id => "/gallery/" + id + "/",
        markup: id => '<div class="gallery_first"><div class="left_cover"><a href="/view/' + id + '/1/"><img src="https://media.example.invalid/' + (id + 100) + '/cover.jpg"></a></div></div><div id="thumbs_gallery_div"><img src="https://media.example.invalid/' + (id + 100) + '/1t.jpg"></div>',
        reader: "#he-reader",
    },
};

for (const [host, fixture] of Object.entries(galleryFixtures)) {
    test(host + " hides fullscreen controls until the reader is tapped and keeps one toolbar action", async t => {
        const prefix = host === "nhentai" ? "nh" : "he";
        const window = load(t, host, fixture.origin + fixture.route(1), '<main id="native">' + fixture.markup(1) + '</main>', () => {}, "setMediaMode");
        await wait();
        const toolbar = window.document.querySelector(`#${prefix}-media-toolbar`);
        assert.equal(toolbar.querySelectorAll('button').length, 2);
        const manhwa = toolbar.querySelector('[role="switch"]');
        assert.ok(manhwa, 'continuous reading is available on the gallery page');
        manhwa.click();
        assert.equal(manhwa.getAttribute('aria-checked'), 'true');
        Object.defineProperty(window, 'scrollY', { configurable: true, value: 100 });
        window.dispatchEvent(new window.Event('scroll'));
        assert.ok(window.document.body.classList.contains(`${prefix}-page-numbers-hidden`));
        Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 });
        window.dispatchEvent(new window.Event('scroll'));
        assert.equal(window.document.body.classList.contains(`${prefix}-page-numbers-hidden`), false);
        for (const y of [41, 42, 43]) {
            Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
            window.dispatchEvent(new window.Event('scroll'));
        }
        assert.ok(window.document.body.classList.contains(`${prefix}-page-numbers-hidden`), 'small downward movements accumulate');
        window.fixture.setMediaMode('fullscreen');
        const reader = window.document.querySelector(fixture.reader);
        const controls = window.document.querySelector(`#${prefix}-fullscreen-controls`);
        assert.ok(controls.classList.contains('is-reader-hidden'));
        reader.querySelector(`.${prefix}-reader-pages`).click();
        assert.equal(controls.classList.contains('is-reader-hidden'), false);
        reader.querySelector(`.${prefix}-reader-pages`).click();
        assert.equal(controls.classList.contains('is-reader-hidden'), true);
        const pages = reader.querySelector(`.${prefix}-reader-pages`);
        pages.scrollTop = 200;
        pages.dispatchEvent(new window.Event('scroll'));
        window.fixture.setMediaMode('continuous');
        pages.scrollTop = 0;
        window.fixture.setMediaMode('fullscreen');
        pages.scrollTop = 20;
        pages.dispatchEvent(new window.Event('scroll'));
        assert.ok(window.document.body.classList.contains(`${prefix}-page-numbers-hidden`), 'downward scroll still hides numbers after reopening fullscreen');
    });
    test(host + " fullscreen has a close control and an accessible continuous-reading switch", async t => {
        const prefix = host === "nhentai" ? "nh" : "he";
        const window = load(t, host, fixture.origin + fixture.route(1), '<main id="native">' + fixture.markup(1) + '</main>', () => {}, "setMediaMode");
        await wait();
        window.fixture.setMediaMode("fullscreen");
        const controls = window.document.querySelector(`#${prefix}-fullscreen-controls`);
        const close = controls?.querySelector(`[data-${prefix === "nh" ? "fs" : "he-fs"}-exit]`);
        const toggle = controls?.querySelector('[role="switch"]');
        assert.ok(close, "close control is available");
        assert.ok(toggle, "continuous reading has a switch");
        toggle.click();
        assert.equal(toggle.getAttribute("aria-checked"), "true");
        assert.ok(window.document.querySelector(fixture.reader).classList.contains(`${prefix}-reader-manhwa`));
        const spacing = controls.querySelector('[data-minimum-space]');
        assert.ok(spacing, 'continuous reading offers minimum spacing');
        assert.equal(spacing.getAttribute('aria-checked'), 'false');
        spacing.click();
        assert.equal(spacing.getAttribute('aria-checked'), 'true');
        assert.ok(window.document.querySelector(fixture.reader).classList.contains(`${prefix}-reader-minimum-space`));
        assert.equal(window.localStorage.getItem(`${prefix}_minimum_space`), 'true');
        close.click();
        assert.equal(window.document.body.classList.contains(`${prefix}-reader-fullscreen-active`), false);
    });
    test(host + " waits for the destination gallery after A, Back, B", async t => {
        const requests = [];
        const observers = [];
        const window = load(t, host, fixture.origin + "/", '<main id="native"></main>', window => {
            window.Image = function () {
                const image = window.document.createElement("img");
                requests.push(image);
                return image;
            };
            window.IntersectionObserver = class {
                constructor(callback) {
                    this.callback = callback;
                    this.targets = new Set();
                    observers.push(this);
                }
                observe(target) { this.targets.add(target); }
                disconnect() { this.targets.clear(); }
            };
        });
        const { document, history } = window;
        const native = document.querySelector("#native");
        const slot = () => document.querySelector(fixture.reader + " [data-candidates]");
        function startPage(target) {
            const observer = observers.find(entry => entry.targets.has(target));
            observer.callback([{ target, isIntersecting: true }]);
            return requests.shift();
        }
        history.pushState({}, "", fixture.route(1));
        native.innerHTML = fixture.markup(1);
        await wait();
        const staleSlot = slot();
        assert.match(staleSlot.dataset.candidates, /\/101\/1\.jpg/);
        const requestA = startPage(staleSlot);
        history.back();
        await wait();
        assert.equal(slot(), null);
        history.pushState({}, "", fixture.route(2));
        await wait();
        assert.equal(slot(), null);
        for (const img of native.querySelectorAll("img")) img.src = img.src.replace("/101/", "/102/");
        for (const link of native.querySelectorAll("a[href]")) link.href = link.href.replace("/1/1/", "/2/1/");
        await wait();
        assert.match(slot().dataset.candidates, /\/102\/1\.jpg/);
        const requestB = startPage(slot());
        requestB.dispatchEvent(new window.Event("load"));
        requestA.dispatchEvent(new window.Event("load"));
        assert.equal(staleSlot.querySelector("img").hasAttribute("src"), false);
        assert.match(slot().querySelector("img").src, /\/102\/1\.jpg$/);
        assert.equal(document.querySelectorAll(fixture.reader).length, 1);
        assert.equal(document.querySelector(fixture.reader + " select"), null);
    });
}

test("E-Hentai continuous reader opens pages independently and releases them on close", async t => {
    const requests = [];
    const window = load(t, "ehentai", "https://e-hentai.org/g/1/test/", '<div id="gdt"></div>', window => {
        window.GM_xmlhttpRequest = request => { requests.push(request); };
    }, "setupModal");
    const gallery = window.document.querySelector("#gdt");
    const items = [1, 2].map(id => ({ href: window.location.origin + "/s/sample/1-" + id }));
    items.forEach(item => { const a = window.document.createElement("a"); a.href = item.href; gallery.append(a); });
    window.fixture.setupModal(gallery, { items: () => items });
    gallery.querySelector("a").click();
    const modal = window.document.querySelector('#ig-modal');
    assert.ok(modal.classList.contains('ig-ui-hidden'));
    modal.querySelector('.ig-modal-stage').click();
    assert.equal(modal.classList.contains('ig-ui-hidden'), false);
    const toggle = window.document.querySelector('#ig-modal [role="switch"]');
    assert.ok(toggle);
    toggle.click();
    assert.equal(toggle.getAttribute("aria-checked"), "true");
    assert.equal(window.document.querySelectorAll('.ig-continuous-page').length, 2);
    const spacing = modal.querySelector('[data-minimum-space]');
    assert.ok(spacing);
    spacing.click();
    assert.equal(spacing.getAttribute('aria-checked'), 'true');
    assert.ok(modal.classList.contains('ig-minimum-space'));
    assert.equal(window.localStorage.getItem('ig-minimum-space'), 'true');
    window.document.querySelector('.ig-modal-close').click();
    assert.equal(window.document.querySelectorAll('.ig-continuous-page').length, 0);
});

test("E-Hentai switches quality, falls back and discards an image from a closed session", async t => {
    const requests = [];
    const thumbnails = [];
    const window = load(t, "ehentai", "https://e-hentai.org/g/1/test/", '<div id="gdt"></div>', window => {
        window.GM_xmlhttpRequest = request => { requests.push(request); };
        window.Image = function () {
            const image = window.document.createElement("img");
            thumbnails.push(image);
            return image;
        };
    }, "setupModal");
    const { document } = window;
    const gallery = document.querySelector("#gdt");
    const items = [1, 2].map(id => ({
        href: window.location.origin + "/s/sample/1-" + id,
        thumb: '<div style="width: 200px; height: 200px; background-image: url(https://media.example.invalid/thumb.jpg); background-position: -200px 0px; background-repeat: no-repeat"></div>',
    }));
    for (const { href } of items) {
        const link = document.createElement("a");
        link.href = href;
        gallery.append(link);
    }
    window.fixture.setupModal(gallery, { items: () => items });
    const respond = (request, id, original = true) => request.onload({
        status: 200,
        responseText: '<img id="img" src="https://media.example.invalid/medium-' + id + '.jpg">'
            + (original ? '<a href="/fullimg.php?example=' + id + '">Original</a>' : ""),
    });
    const links = gallery.querySelectorAll("a");
    links[0].click();
    const requestA = requests.shift();
    window.dispatchEvent(new window.Event("pagehide"));
    links[1].click();
    respond(requests.shift(), 2);
    await wait(0);
    const select = document.querySelector("#ig-modal select");
    assert.deepEqual(Array.from(select.options, option => option.value), ["light", "medium", "heavy"]);
    select.value = "light";
    select.dispatchEvent(new window.Event("change"));
    await wait(0);
    const light = thumbnails.shift();
    assert.match(light.src, /thumb\.jpg$/);
    light.dispatchEvent(new window.Event("load"));
    assert.equal(document.querySelector(".ig-modal-img").hasAttribute("src"), false);
    assert.match(document.querySelector(".ig-modal-thumb figcaption").textContent, /Thumbnail preview/);
    assert.equal(document.querySelector(".ig-modal-thumb div").style.backgroundPosition, "-200px 0px");
    select.value = "heavy";
    select.dispatchEvent(new window.Event("change"));
    await wait(0);
    let image = document.querySelector(".ig-modal-img");
    assert.match(image.src, /fullimg\.php/);
    image.dispatchEvent(new window.Event("error"));
    await wait(0);
    image = document.querySelector(".ig-modal-img");
    assert.match(image.src, /medium-2/);
    respond(requestA, 1, false);
    await wait(0);
    assert.match(document.querySelector(".ig-modal-img").src, /medium-2/);
    assert.equal(window.localStorage.getItem("ig-image-quality"), "heavy");
    window.dispatchEvent(new window.Event("pagehide"));
    links[0].click();
    await wait(0);
    assert.deepEqual(Array.from(select.options, option => option.value), ["light", "medium"]);
    assert.equal(select.value, "medium");
    document.querySelector(".ig-modal-img").dispatchEvent(new window.Event("error"));
    requests.shift().onerror();
    await wait(0);
    assert.match(document.querySelector(".ig-modal-status").textContent, /Image unavailable/);
    assert.equal(document.querySelector(".ig-modal-thumb"), null);
    assert.equal(thumbnails.length, 0);
});

test("E-Hentai never downloads a sprite as a gallery page", async t => {
    const requests = [];
    const window = load(t, "ehentai", "https://e-hentai.org/g/1/sample/", "", window => {
        window.GM_xmlhttpRequest = request => { requests.push(request); };
    }, "fetchImage");
    const href = window.location.origin + "/s/sample/1-1";
    const thumb = '<div style="background: url(https://media.example.invalid/thumb.jpg)"></div>';
    const onlyThumbnail = window.fixture.fetchImage(href, false, 0, {});
    requests.shift().onload({ status: 200, responseText: thumb });
    await assert.rejects(onlyThumbnail, /no image URL/);
    assert.equal(requests.length, 0);

    const page = window.fixture.fetchImage(href, true, 0, {});
    const html = thumb + '<img src="https://media.example.invalid/page.jpg" id="img">'
        + '<a href="https://other.example.invalid/fullimg.php">Unrelated link</a>'
        + '<a href="/fullimg.php?sample">Original</a>';
    requests.shift().onload({ status: 200, responseText: html });
    await wait(0);
    const original = requests.shift();
    assert.equal(original.url, window.location.origin + "/fullimg.php?sample");
    original.onload({ status: 200, response: new window.Blob([], { type: "image/jpeg" }) });
    await page;
});

test("E-Hentai closes gallery A on Back and shows only gallery B after reopening", async t => {
    const requests = [];
    const window = load(t, "ehentai", "https://e-hentai.org/", '<main id="native"></main>', window => {
        window.GM_xmlhttpRequest = request => { requests.push(request); };
    }, "setupModal");
    const { document, history } = window;
    const native = document.querySelector("#native");
    function openGallery(id) {
        history.pushState({}, "", "/g/" + id + "/sample/");
        native.innerHTML = '<div id="gdt"><a href="/s/sample/' + id + '-1">Page</a></div>';
        const gallery = native.querySelector("#gdt");
        const link = gallery.querySelector("a");
        window.fixture.setupModal(gallery, { items: () => [{ href: link.href }] });
        link.click();
        return requests.shift();
    }
    const respond = (request, id) => request.onload({
        status: 200,
        responseText: '<img id="img" src="https://media.example.invalid/page-' + id + '.jpg">',
    });
    const requestA = openGallery(1);
    assert.equal(document.querySelectorAll("#ig-modal.open").length, 1);
    const back = new Promise(resolve => window.addEventListener("popstate", resolve, { once: true }));
    history.back();
    await back;
    assert.equal(window.location.pathname, "/");
    assert.equal(document.querySelector("#ig-modal.open"), null);
    const requestB = openGallery(2);
    respond(requestB, 2);
    respond(requestA, 1);
    await wait(0);
    assert.equal(document.querySelectorAll("#ig-modal.open").length, 1);
    assert.match(document.querySelector("#ig-modal.open .ig-modal-img").src, /page-2\.jpg$/);
});

test("E-Hentai keeps each gallery list under its own URL and retries stale responses", async t => {
    const requests = [];
    const window = load(t, "ehentai", "https://e-hentai.org/g/1/sample/", "", window => {
        window.GM_xmlhttpRequest = request => { requests.push(request); };
    }, "ensureFullList");
    const galleryA = window.location.href;
    const galleryB = window.location.origin + "/g/2/sample/";
    const pages = { pages: 1 };
    const respond = (request, id) => request.onload({
        status: 200,
        responseText: '<div id="gdt"><a href="/s/sample/' + id + '-1">Page</a></div>',
    });
    const listA = window.fixture.ensureFullList(galleryA, pages);
    window.history.pushState({}, "", galleryB);
    const staleB = window.fixture.ensureFullList(galleryB, pages);
    assert.equal(requests[1].url, galleryB);
    respond(requests.pop(), 1);
    await assert.rejects(staleB, /image links unavailable/);
    const listB = window.fixture.ensureFullList(galleryB, pages);
    respond(requests.pop(), 2);
    respond(requests.pop(), 1);
    assert.match((await listB)[0].href, /\/2-1$/);
    assert.match((await listA)[0].href, /\/1-1$/);
});

test("Pixeldrain offers the official download without loading a blocked video", async t => {
    const timers = [];
    const window = load(t, "pixeldrain", "https://pixeldrain.com/u/Example", '<div class="file_preview"></div>', window => {
        window.fetch = async () => ({ json: async () => ({ proxies: [] }) });
        const schedule = window.setTimeout.bind(window);
        window.setTimeout = (run, delay, ...args) => {
            if (delay >= 12000) {
                timers.push(run);
                return 0;
            }
            return schedule(run, delay, ...args);
        };
    }, "mountPlayer");
    const { document } = window;
    window.fixture.mountPlayer({ id: "Example", name: "sample.mp4", allow_video_player: false });
    assert.equal(document.querySelector(".file_preview video"), null);
    const download = document.querySelector(".file_preview a");
    assert.equal(download.href, "https://pixeldrain.com/api/file/Example?download");
    assert.match(download.textContent, /Baixar/);
    window.fixture.mountPlayer({ id: "Other", name: "other.mp4", allow_video_player: true });
    const video = document.querySelector(".file_preview video");
    assert.equal(video.src, "https://pixeldrain.com/api/file/Other");
    for (const timer of timers) timer();
    for (const event of ["waiting", "stalled", "loadedmetadata", "canplay"]) {
        video.dispatchEvent(new window.Event(event));
        assert.equal(document.querySelector(".pdx-fail a"), null);
    }
    video.dispatchEvent(new window.Event("error"));
    assert.equal(document.querySelector(".pdx-fail a").href, "https://pixeldrain.com/api/file/Other?download");
    assert.equal(video.src, "https://pixeldrain.com/api/file/Other");
    window.fixture.mountPlayer({ id: "Next", name: "next.mp4" });
    assert.equal(document.querySelector(".pdx-fail a"), null);
});
