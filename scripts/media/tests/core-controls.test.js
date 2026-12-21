"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const mediaDir = path.join(__dirname, "..");

class Element {
    constructor(tag, attrs = {}, ...children) {
        this.tagName = tag.toUpperCase();
        this.attributes = {};
        this.dataset = {};
        this.children = [];
        this.handlers = {};
        this.hidden = false;
        this.disabled = false;
        this.textContent = "";
        Object.entries(attrs || {}).forEach(([key, value]) => {
            this.attributes[key] = value;
            if (key === "value") this.value = value;
            else if (key === "hidden") this.hidden = value;
            else if (key === "disabled") this.disabled = value;
            else if (key === "aria-label") this.ariaLabel = value;
        });
        this.append(...children);
    }

    append(...children) {
        children.forEach(child => {
            const option = typeof child === "string" ? { textContent: child } : child;
            this.children.push(option);
            if (this.tagName === "SELECT" && option.value !== undefined && this.value === undefined) this.value = option.value;
        });
    }

    addEventListener(type, callback) { this.handlers[type] = callback; }
    setAttribute(name, value) { this.attributes[name] = value; }
    change() { this.handlers.change({ currentTarget: this }); }
}

function evaluate(source, exported, globals = {}) {
    const context = Object.assign({
        MEDIA_PREFIX: "test",
        el: (tag, attrs, ...children) => new Element(tag, attrs, ...children),
    }, globals);
    return vm.runInNewContext(`${source}\n;(${exported})`, context);
}

const stageSource = fs.readFileSync(path.join(mediaDir, "core", "stage.js"), "utf8");
const filesterCollectionSource = fs.readFileSync(path.join(mediaDir, "hosts", "filester", "20-collection.js"), "utf8");

test("Filester page targets validate first, middle, last, and invalid inputs", () => {
    const { normalizeAlbumPageTarget, resolveAlbumPageTotal } = evaluate(filesterCollectionSource, "{ normalizeAlbumPageTarget, resolveAlbumPageTotal }");

    assert.equal(normalizeAlbumPageTarget("1", 27), 1);
    assert.equal(normalizeAlbumPageTarget("14", 27), 14);
    assert.equal(normalizeAlbumPageTarget("27", 27), 27);
    ["", "0", "28", "2.5", "2x", "999999999999999999999999999"].forEach(value => {
        assert.equal(normalizeAlbumPageTarget(value, 27), null, `reject ${value}`);
    });
    assert.equal(resolveAlbumPageTotal(27, 3), 27);
    assert.equal(resolveAlbumPageTotal(3, 27), 27);
});

test("Filester pager keeps direct navigation sequential and keyboard accessible", () => {
    const gallery = fs.readFileSync(path.join(mediaDir, "hosts", "filester", "40-gallery.js"), "utf8");
    const css = fs.readFileSync(path.join(mediaDir, "hosts", "filester", "05-styles.js"), "utf8");

    assert.match(gallery, /while \(nextPage <= target && !ended\)/);
    assert.match(gallery, /navigationRun !== pageNavigationRun/);
    assert.match(gallery, /pageInput\.addEventListener\("keydown"/);
    assert.match(gallery, /pendingPageJump\) navigateToPage/);
    assert.match(gallery, /class: "fl-gallery-page-input"[^\n]*inputmode: "numeric"/);
    assert.match(css, /\.fl-gallery-pager/);
    assert.match(css, /html\.fl-album \.pagination \{ display: none !important; \}/);
});

test("Filester page fetch can retry a network failure without losing the reported total", async () => {
    let attempts = 0;
    let delivered = null;
    const makeItem = slug => ({
        getAttribute: name => name === "href" ? `/d/${slug}` : null,
        querySelector: () => null,
        cloneNode: () => makeItem(slug),
    });
    const doc = {
        querySelector: selector => selector === "#loadAllPagesBtn" ? { dataset: { total: "27" } } : selector.includes("files-list") ? { querySelectorAll: () => [makeItem("page-two-item")] } : null,
        querySelectorAll: () => [],
    };
    const { fetchAlbumPages } = evaluate(filesterCollectionSource, "{ fetchAlbumPages }", {
        URL,
        DOMException,
        location: { pathname: "/f/collection", origin: "https://filester.test" },
        DOMParser: class { parseFromString() { return doc; } },
        fetch: async () => {
            attempts++;
            if (attempts === 1) throw new TypeError("network down");
            return { ok: true, text: async () => "fixture" };
        },
    });
    const options = { noSessionCache: true, startPage: 2, total: 27, maxPages: 1, onPage: (_items, _page, total) => { delivered = total; } };

    await assert.rejects(fetchAlbumPages("/f/collection", options), /network down/);
    const items = await fetchAlbumPages("/f/collection", options);
    assert.equal(attempts, 2);
    assert.equal(items.length, 1);
    assert.equal(delivered, 27);
});

test("sort selects preserve criteria, direction, and callback behavior", () => {
    const { mediaSortChips } = evaluate(stageSource, "{ mediaSortChips }");
    const changes = [];
    const control = mediaSortChips({
        kind: "sidebar",
        label: "Ordem:",
        mode: "default",
        dirs: { upload: "desc" },
        chips: [
            { key: "default", label: "Padrão" },
            { key: "upload", label: "Data de envio", dir: true },
            { key: "name", label: "Nome A–Z", dir: true },
        ],
        onChange: (mode, dir) => changes.push([mode, dir]),
    });
    const [, mode, direction] = control.children;

    assert.equal(direction.hidden, true);
    mode.value = "upload";
    mode.change();
    assert.equal(direction.hidden, false);
    assert.equal(direction.value, "desc");
    direction.value = "asc";
    direction.change();
    mode.value = "name";
    mode.change();
    assert.deepEqual(changes, [["upload", "desc"], ["upload", "asc"], ["name", "asc"]]);
    assert.equal(direction.value, "asc");
});

test("sidebar select focus is visible to keyboard users but suppressed after pointer input", () => {
    const { mediaBindSelectFocus } = evaluate(stageSource, "{ mediaBindSelectFocus }");
    const select = new Element("select");
    mediaBindSelectFocus(select);

    select.handlers.pointerdown();
    assert.equal(select.dataset.pointerFocused, "true");
    select.handlers.keydown({ key: "Shift" });
    assert.equal(select.dataset.pointerFocused, "true");
    select.handlers.keydown({ key: "ArrowDown" });
    assert.equal(select.dataset.pointerFocused, undefined);
    select.handlers.pointerdown();
    select.handlers.blur();
    assert.equal(select.dataset.pointerFocused, undefined);

    const css = fs.readFileSync(path.join(mediaDir, "core", "css.js"), "utf8");
    assert.match(css, /\[data-pointer-focused\]:focus-visible[^}]*outline: none !important/);
});

test("type select reports counts and hides unavailable types", () => {
    const { mediaTypeTabs } = evaluate(stageSource, "{ mediaTypeTabs }");
    const changes = [];
    const control = mediaTypeTabs({ active: "all", onChange: key => changes.push(key) });
    const select = control.children[0];

    control.update({ all: 3, video: 2, image: 0, text: 1 });
    assert.deepEqual(select.children.map(option => option.textContent), ["Todos (3)", "Vídeos (2)", "Fotos (0)", "Textos (1)"]);
    assert.equal(select.children[2].hidden, true);
    select.value = "text";
    select.change();
    assert.deepEqual(changes, ["text"]);
});

test("Pixeldrain file-kind icons are inline SVGs independent of site fonts", () => {
    const iconsSource = fs.readFileSync(path.join(mediaDir, "hosts", "pixeldrain", "15-icons.js"), "utf8");
    const uiSource = fs.readFileSync(path.join(mediaDir, "hosts", "pixeldrain", "55-ui.js"), "utf8");
    const { kindSvg } = evaluate(iconsSource, "{ kindSvg }", { svgi: contents => `<svg viewBox="0 0 24 24">${contents}</svg>` });

    ["video", "image", "text", "archive", "audio", "other"].forEach(kind => assert.match(kindSvg(kind), /^<svg\b/));
    assert.match(uiSource, /class: "pdx-file-kind-icon"/);
    assert.match(uiSource, /kindSvg\(getFileKind\(f\)\)/);
    assert.doesNotMatch(uiSource, /icon\("movie"\)|textContent = isVideoFile\(f\)/);
});

test("custom player controls use inline icons, active states, and visible keyboard focus", () => {
    const player = fs.readFileSync(path.join(mediaDir, "core", "player.js"), "utf8");
    const css = fs.readFileSync(path.join(mediaDir, "core", "css.js"), "utf8");

    assert.match(player, /role: "switch"/);
    assert.match(player, /aria-checked/);
    assert.match(player, /class: `\$\{P\}-plc-ap-label`.*"Autoplay"/);
    assert.match(player, /speedBtn\.innerHTML = MEDIA_ICONS\.speed/);
    assert.match(player, /apBtn\.setAttribute\("aria-checked", String\(!!prefs\.autoplay\)\)/);
    assert.ok(css.includes(".${P}-plc-act:focus-visible { outline: 2px solid"));
    assert.ok(css.includes(".${P}-plc-play:focus-visible { outline: 2px solid"));
    assert.ok(css.includes("-plc-act.is-active { color: var(--${P}-accent, ${t.accent}); background: transparent; }"));
    assert.ok(css.includes("appearance: none !important; border: 0 !important; border-radius: 0 !important; outline: 0; background: transparent !important; background-image: none !important; box-shadow: none !important;"));
    assert.ok(css.includes("-plc-autoplay.is-active .${P}-plc-ap-knob { transform: translateX(12px);"));
    assert.ok(css.includes("-plc-ap-label { display: inline;"));
    assert.match(css, /\.\$\{P\}-plc-act\.\$\{P\}-plc-autoplay \{\s+width: auto !important;[\s\S]*?padding: 0 6px !important;/);
    assert.ok(css.includes("-plc-act svg { width: 20px; height: 20px; display: block; filter: none !important; }"));
    assert.ok(css.includes(".\${P}-pl button.\${P}-plc-act::before, .\${P}-pl button.\${P}-plc-act::after { content: none !important; display: none !important; }"));
    assert.ok(css.includes("-plc-play { width: 68px; height: 68px; border: 0; border-radius: 0; cursor: pointer; padding: 0; background: transparent;"));
});

test("sidebar selects use rounded styling and reserve visible focus for keyboard navigation", () => {
    const css = fs.readFileSync(path.join(mediaDir, "core", "css.js"), "utf8");

    assert.match(css, /-sort-select, \.\$\{P\}-sort-direction-select, \.\$\{P\}-type-select \{ -webkit-appearance: none; appearance: none;/);
    assert.match(css, /border-radius: 10px !important; background-color: #16181d !important;/);
    assert.match(css, /box-shadow: none !important; \}/);
    assert.match(css, /:focus-visible \{ outline: 2px solid var\(--\$\{P\}-accent, \$\{t\.accent\}\); outline-offset: 2px; \}/);
    assert.match(css, /:focus:not\(:focus-visible\) \{ outline: none; \}/);
});

test("site-specific sort controls use selects and keep their existing sort callbacks", () => {
    const bunkrSidebar = fs.readFileSync(path.join(mediaDir, "hosts", "bunkr", "20-stage.js"), "utf8");
    const bunkrGallery = fs.readFileSync(path.join(mediaDir, "hosts", "bunkr", "40-album.js"), "utf8");
    const hentaiEra = fs.readFileSync(path.join(mediaDir, "..", "hentaiera.user.js"), "utf8");
    const nhentai = fs.readFileSync(path.join(mediaDir, "..", "nhentai.user.js"), "utf8");

    assert.match(bunkrSidebar, /class: "bunkr-sort-select"/);
    assert.match(bunkrSidebar, /class: "bunkr-sort-direction-select"/);
    assert.match(bunkrSidebar, /persistAndRenderSort\(\)/);
    assert.match(bunkrGallery, /id="bunkrGallerySort"/);
    assert.match(bunkrGallery, /sortGalleryByUploadDate\(uploadDateDir\)/);
    assert.match(bunkrGallery, /sortGalleryByTitleDate\(titleDateSortDir\)/);
    assert.match(hentaiEra, /\.he-filter-sort-select/);
    assert.match(hentaiEra, /if \(inp\) inp\.value = s === sortValue \? "1" : "0"/);
    assert.match(nhentai, /\.nh-quick-sort-select/);
    assert.match(nhentai, /selectedSort = event\.currentTarget\.value/);
});
