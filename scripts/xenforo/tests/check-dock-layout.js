'use strict';
// Fixed dock and thread header regression test. Run node build.mjs, then run this file in Orca.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { alertsJson, homePage, threadPage } = require('./lib');

const repo = path.resolve(__dirname, '../../..');
const fixtureFilter = process.argv[2] || 'all';
assert.ok(['all', 'home', 'thread'].includes(fixtureFilter), 'usage: node check-dock-layout.js [all|home|thread]');
const source = fs.readFileSync(path.join(repo, 'dist/xenforo.user.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
// One second of quiet mono PCM. The browser must decode and autoplay it while muted.
const wav = Buffer.alloc(8044);
wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(8000, 28);
wav.writeUInt16LE(1, 32);
wav.writeUInt16LE(8, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);
for (let i = 44; i < wav.length; i++) wav[i] = 128 + Math.round(Math.sin(i * Math.PI * 2 * 220 / 8000) * 8);
const audio = 'data:audio/wav;base64,' + wav.toString('base64') + '#.mp4';

const alertData = alertsJson(Array.from({ length: 30 }, (_, i) => ({ id: i + 100, unread: i < 2 }))).json;
const longQuery = 'LongSyntheticSearchForMobileHistoryAndResultRowsAtNarrowWidths';
const head = `
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:">
<style>.p-body { min-height: 1300px; }</style>
<script>
const settings = new Map([['smg-features', '{"infiniteScroll":false}']]);
window.GM_getValue = (key, fallback) => settings.get(key) ?? fallback;
window.GM_setValue = (key, value) => settings.set(key, value);
window.GM_info = { script: { version: '2.3.4' } };
window.GM_xmlhttpRequest = request => {
    queueMicrotask(() => {
        if (request.url === 'https://imagepond.net/videos/headless-fixture') {
            request.onload({ status: 200, responseText: '<video src="${audio}"></video>' });
        } else request.onerror?.({ status: 0 });
    });
    return { abort() {} };
};
settings.set('smg-search-history', JSON.stringify([{
    q: ${JSON.stringify(longQuery)}, by: 'AnExtremelyLongSyntheticAccountLabel', scope: 'threads', order: 'date', titles: true
}]));
window.fetch = async url => {
    const route = new URL(url, location.href).pathname;
    if (route === '/account/alerts') return Response.json(${JSON.stringify(alertData)});
    if (route === '/search/search') return new Response('<div class="block-body"><div class="contentRow"><div class="contentRow-main"><h3 class="contentRow-title"><a href="/threads/synthetic-result.999/"><span class="prefix">A very long result prefix for mobile</span>${longQuery}</a></h3><a class="tagItem" href="/tags/fruit/">Fruit</a><div class="contentRow-minor">A lengthy synthetic result description with long text to exercise wrapping.</div></div></div></div>');
    return new Response('', { status: 404 });
};
</script>
<script>${source}</script>
<script>
const firstShell = document.getElementById('smg-page-skeleton');
window.fixtureNoticePaint = {
    pending: document.documentElement.classList.contains('smg-page-pending'),
    feedFirst: firstShell?.querySelector('.smg-home-skeleton-main')?.firstElementChild?.classList.contains('smg-home-skeleton-feed') ?? false,
    inline: !!firstShell?.querySelector('.smg-home-skeleton-notices, .smg-page-skeleton-inline-notices')
};
</script>`;
const measure = `(() => {
    const rect = element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
    };
    const doc = document.documentElement;
    const navigation = document.querySelector('#smg-post-nav-wrapper');
    const control = navigation.getClientRects().length ? navigation : document.querySelector('#smg-settings-fab');
    const result = {};
    for (const position of ['bottom', 'left', 'right']) {
        doc.dataset.smgDockPosition = position;
        // getBoundingClientRect below forces style and layout; waiting for rAF stalls in Orca's hidden tab.
        const [x, y, width, height] = rect(control);
        result[position] = {
            dock: { x, y, width, height },
            layout: {
                body: rect(document.querySelector('.p-body')),
                content: rect(document.querySelector('.p-body-inner')),
                scroll: [doc.scrollWidth, doc.scrollHeight],
            },
        };
    }
    return { width: innerWidth, height: innerHeight, ...result };
})()`;

function orca(...args) {
    const raw = execFileSync('orca', [...args, '--json'], { cwd: repo, encoding: 'utf8' });
    const reply = JSON.parse(raw);
    assert.ok(reply.ok, reply.error?.message);
    return reply.result;
}

function checkStickyTitle(page) {
    orca('scroll', '--page', page, '--direction', 'down', '--amount', '500');
    orca('wait', '--page', page, '--selector', '.smg-thead-sticky.is-visible');
    const rect = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
        const title = document.querySelector('.smg-thead-sticky-title');
        const box = title.getBoundingClientRect();
        const row = title.parentElement.getBoundingClientRect();
        const shortcut = title.nextElementSibling;
        const button = shortcut.getBoundingClientRect();
        return {
            start: Math.ceil(box.left), end: Math.floor(box.right),
            y: Math.round(box.top + box.height / 2), text: title.textContent,
            spaced: Math.abs(box.left - row.left) < 1 && Math.abs(button.right - row.right) < 1,
            hasLogo: shortcut.children.length === 1 && shortcut.firstElementChild.naturalWidth > 0 && !shortcut.textContent,
        };
    })()`).result);
    assert.ok(rect.spaced, 'the title and shortcut sit at opposite ends of the fixed header');
    assert.ok(rect.hasLogo, 'the shortcut displays only the loaded logo');
    const mouse = (action, x) => orca('mouse', action, '--page', page, '--x', String(x), '--y', String(rect.y));
    mouse('down', rect.start);
    try {
        mouse('move', rect.end);
    } finally {
        mouse('up', rect.end);
    }
    const selection = JSON.parse(orca('eval', '--page', page, '--expression', '({ text: window.getSelection().toString() })').result);
    assert.equal(selection.text, rect.text, 'the visible fixed title is selectable by dragging');
    orca('scroll', '--page', page, '--direction', 'up', '--amount', '500');
}

function checkDockControlLayouts(page, mobile) {
    const comparisons = Number(orca('eval', '--page', page, '--expression', `(async () => {
        const root = document.documentElement;
        const panel = document.querySelector('#smg-post-nav-panel');
        const labels = document.querySelector('[data-feat="dockLabels"]');
        const sizeSelect = document.querySelector('.smg-set-size');
        const change = element => element.dispatchEvent(new Event('change'));
        const tick = () => new Promise(requestAnimationFrame);
        const visible = element => element.getClientRects().length > 0;
        const startTheme = root.classList.contains('smg-smg') ? 'smg-smg' : 'smg-sc';
        const captions = [...panel.querySelectorAll('.smg-dock-caption')];
        const iconOnly = [...panel.querySelectorAll('#smg-nav-settings, [id^="smg-scroll-top"], [id^="smg-scroll-bottom"]')];
        if (iconOnly.length !== 5 || iconOnly.some(button => button.querySelector('.smg-dock-caption') ||
            !button.getAttribute('aria-label') || !button.dataset.label || !button.title)) throw new Error('Missing icon-only accessible label');
        let comparisons = 0;
        for (const theme of ['smg-smg', 'smg-sc']) {
            root.classList.remove('smg-sc', 'smg-smg');
            root.classList.add(theme);
            for (const position of ['bottom', 'left', 'right']) {
                root.dataset.smgDockPosition = position;
                const note = () => [innerWidth, theme, position, sizeSelect.value, labels.checked].join('/');
                for (const size of ['compact', 'standard', 'large']) {
                    sizeSelect.value = size;
                    change(sizeSelect);
                    for (const showLabels of [false, true]) {
                        labels.checked = showLabels;
                        change(labels);
                        await tick();
                        for (const caption of captions.filter(el => visible(el.parentElement))) {
                            if (visible(caption) !== showLabels || !caption.parentElement.hasAttribute('aria-label')) {
                                throw new Error(note() + ' label visibility or accessible name');
                            }
                            if (!showLabels) continue;
                            const expectedFont = { compact: 10, standard: 12, large: 14 }[size];
                            if (parseFloat(getComputedStyle(caption).fontSize) !== expectedFont) throw new Error(note() + ' caption scale');
                            const range = document.createRange();
                            range.selectNodeContents(caption);
                            const border = caption.parentElement.getBoundingClientRect();
                            for (const text of range.getClientRects()) {
                                if (text.left < border.left - 1 || text.right > border.right + 1 ||
                                    text.top < border.top - 1 || text.bottom > border.bottom + 1 ||
                                    text.left < -1 || text.right > innerWidth + 1) {
                                    throw new Error(note() + ' clipped label "' + caption.textContent + '": ' +
                                        JSON.stringify({ text: text.toJSON(), button: border.toJSON(),
                                            buttonHeight: getComputedStyle(caption.parentElement).height,
                                            direction: getComputedStyle(caption.parentElement).flexDirection,
                                            iconHeight: caption.previousElementSibling.getBoundingClientRect().height }));
                                }
                            }
                        }
                        for (const id of ['smg-post-sort-pop', 'smg-mobile-page-pop']) {
                            const triggers = [...panel.querySelectorAll('[aria-controls="' + id + '"]')].filter(visible);
                            if (triggers.length !== 1) throw new Error(note() + ' ' + id + ' has ' + triggers.length + ' triggers');
                            const trigger = triggers[0];
                            if (id === 'smg-mobile-page-pop') {
                                const count = trigger.querySelector('.smg-dock-page-count');
                                const icon = trigger.querySelector('.smg-nav-ico');
                                if (!count || count.textContent !== '1/3' || !icon?.querySelector('svg') || !visible(icon) ||
                                    icon.getAttribute('aria-hidden') !== 'true' ||
                                    parseFloat(getComputedStyle(count).fontSize) !== { compact: 10, standard: 12, large: 14 }[size]) {
                                    throw new Error(note() + ' page count, icon, or count scale');
                                }
                                const stack = trigger.parentElement;
                                const arrows = stack.querySelector('.smg-dock-page-arrows');
                                const arrowIcons = [...arrows.querySelectorAll('.smg-nav-ico')].map(el => el.getBoundingClientRect());
                                const triggerBox = trigger.getBoundingClientRect();
                                const arrowBox = arrows.getBoundingClientRect();
                                const arrowCenter = (arrowIcons[0].left + arrowIcons[0].right + arrowIcons[1].left + arrowIcons[1].right) / 4;
                                const arrowSpread = Math.abs((arrowIcons[1].left + arrowIcons[1].right - arrowIcons[0].left - arrowIcons[0].right) / 2);
                                if (Math.abs(arrowCenter - (triggerBox.left + triggerBox.right) / 2) > 1 ||
                                    (!showLabels && position !== 'bottom' && arrowSpread > 30) || arrowBox.top < triggerBox.bottom - 1) {
                                    throw new Error(note() + ' page arrows are not a centered pair below the counter: ' + JSON.stringify({
                                        counter: triggerBox.toJSON(), arrows: arrowIcons.map(r => r.toJSON()), group: arrowBox.toJSON(), arrowSpread
                                    }));
                                }
                                const bounds = trigger.getBoundingClientRect();
                                const iconBox = icon.getBoundingClientRect();
                                const countBox = count.getBoundingClientRect();
                                const horizontal = position === 'bottom';
                                const group = trigger.parentElement.getBoundingClientRect();
                                const start = horizontal ? iconBox.left - bounds.left : iconBox.top - bounds.top;
                                const end = horizontal ? bounds.right - countBox.right : bounds.bottom - countBox.bottom;
                                const minimum = (horizontal ? 8 : 6) + (showLabels ? 2 : 0);
                                if (Math.min(start, end) < minimum - 0.5 || iconBox.left < bounds.left - 1 ||
                                    countBox.right > bounds.right + 1 || bounds.left < group.left - 1 ||
                                    bounds.right > group.right + 1 || bounds.top < group.top - 1 ||
                                    bounds.bottom > group.bottom + 1 || bounds.left < 0 || bounds.right > innerWidth + 1) {
                                    throw new Error(note() + ' page trigger spacing or overflow: ' + JSON.stringify({
                                        start, end, minimum, bounds: bounds.toJSON(), group: group.toJSON()
                                    }));
                                }
                            }
                            trigger.click();
                            const pop = document.getElementById(id);
                            const r = pop.getBoundingClientRect();
                            const p = panel.getBoundingClientRect();
                            if (id === 'smg-mobile-page-pop') {
                                const input = pop.querySelector('.smg-mobile-page-input');
                                const field = input.getBoundingClientRect();
                                const go = pop.querySelector('.smg-mp-go').getBoundingClientRect();
                                if (field.width > 58 || go.width < 48 || go.height < 48 || go.left < field.right ||
                                    parseFloat(getComputedStyle(input).fontSize) !== 14) {
                                    throw new Error(note() + ' compact page input or Go target');
                                }
                            }
                            const besideDock = position === 'left' ? r.left >= p.right : position === 'right' ? r.right <= p.left : r.bottom <= p.top;
                            if (!besideDock || r.left < 0 || r.right > innerWidth + 1 || r.top < 0 ||
                                r.bottom > innerHeight + 1 || pop.scrollWidth > pop.clientWidth + 1 ||
                                trigger.getAttribute('aria-expanded') !== 'true' || !pop.contains(document.activeElement)) {
                                throw new Error(note() + ' ' + id + ' positioning, overflow, or focus');
                            }
                            document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                            if (!pop.hidden || document.activeElement !== trigger) throw new Error(note() + ' Escape focus');
                        }
                        comparisons++;
                    }
                }
            }
        }
        labels.checked = false;
        change(labels);
        sizeSelect.value = 'standard';
        change(sizeSelect);
        root.classList.remove('smg-sc', 'smg-smg');
        root.classList.add(startTheme);
        root.dataset.smgDockPosition = 'bottom';
        return comparisons;
    })()`).result);
    assert.equal(comparisons, 36, mobile ? 'phone dock layouts' : 'desktop dock layouts');
    return comparisons;
}

function checkTitleSearch(page) {
    const result = JSON.parse(orca('eval', '--page', page, '--expression', `(async () => {
        const previousFetch = window.fetch;
        const requests = [];
        const rows = items => '<div class="block-body">' + items.map(([id, title, snippet]) =>
            '<div class="contentRow"><div class="contentRow-header"><a href="/members/example.1/" class="username">CYPRESLAB</a></div>' +
            '<div class="contentRow-main"><h3 class="contentRow-title"><a href="/threads/example.' + id + '/">' + title +
            '</a></h3><div class="contentRow-snippet">' + snippet + '</div></div></div>').join('') + '</div>';
        window.fetch = async (url, init) => {
            const target = new URL(url, location.href);
            if (target.pathname === '/search/568/' && target.searchParams.get('page') === '2') {
                return new Response(rows([[3, 'CyprèsLab', 'Example']]));
            }
            if (target.pathname === '/search/640/' && target.searchParams.get('page') === '2') {
                return new Response(rows([[8, 'Zometa profile', 'Example']]));
            }
            if (target.pathname !== '/search/search') return previousFetch(url, init);
            const fields = new URLSearchParams(init.body);
            requests.push([fields.get('keywords'), fields.has('c[title_only]')]);
            if (fields.has('c[thread]') || fields.has('c[nodes][0]')) throw new Error('Global request included page scope');
            if (fields.get('keywords') === 'zom*') return new Response(rows([[7, 'Zom journal', 'Example']]) +
                '<a rel="next" href="/search/640/?page=2">Next</a>');
            if (fields.get('keywords') === 'zom' && fields.has('c[title_only]')) return new Response(rows([[9, 'ZÖM', 'Example']]));
            if (fields.has('c[title_only]') || fields.get('keywords') !== 'cypreslab') return new Response(rows([]));
            return new Response(rows([[1, 'Field notes', 'CYPRESLAB'], [2, 'CYPRESLAB journal', 'Example']]) +
                '<a rel="next" href="/search/568/?page=2">Next</a>');
        };
        const until = async condition => {
            for (let i = 0; i < 90; i++) {
                if (condition()) return;
                await new Promise(requestAnimationFrame);
            }
            throw new Error('Search fixture did not reach the expected state');
        };
        try {
            document.dispatchEvent(new Event('smg-search-open'));
            const scope = document.querySelector('.smg-search-scope-select');
            if (scope.value !== 'everywhere') throw new Error('Thread page changed the global scope');
            const input = document.querySelector('#smg-search-pop .smg-search-input');
            const titlesOnly = document.querySelector('.smg-toggle-title-only');
            titlesOnly.checked = true;
            titlesOnly.dispatchEvent(new Event('change', { bubbles: true }));
            input.value = 'CyprésLab';
            document.querySelector('#smg-search-pop .smg-search-go').click();
            const titles = () => [...document.querySelectorAll('.smg-search-result-title')].map(node => node.textContent);
            await until(() => titles().length === 1);
            const first = titles();
            document.querySelector('.smg-search-sentinel button').click();
            await until(() => titles().length === 2);
            const all = titles();
            titlesOnly.click();
            const unfiltered = titles();
            input.value = 'zOm';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('#smg-search-pop .smg-search-go').click();
            await until(() => titles()[0] === 'ZÖM');
            document.querySelector('.smg-search-sentinel button').click();
            await until(() => titles().length === 3);
            return { requests, first, all, unfiltered, short: titles(), label: document.querySelector('.smg-ios-label').textContent };
        } finally {
            document.dispatchEvent(new Event('smg-search-close'));
            window.fetch = previousFetch;
        }
    })()`).result);
    assert.deepEqual(result, {
        requests: [['cypreslab*', true], ['cypreslab', true], ['cypreslab', false], ['zom*', false], ['zom', true]],
        first: ['CYPRESLAB journal'],
        all: ['CyprèsLab', 'CYPRESLAB journal'],
        unfiltered: ['CyprèsLab', 'CYPRESLAB journal', 'Field notes'],
        short: ['ZÖM', 'Zom journal', 'Zometa profile'],
        label: 'Buscar somente nos títulos',
    });
}

function checkDockPagerKeyboard(page) {
    orca('eval', '--page', page, '--expression', `(() => {
        window.fixturePagerDestination = '';
        window.smgSoftNavigate = url => { window.fixturePagerDestination = new URL(url, location.href).pathname; };
        document.querySelector('#smg-mobile-page-btn').focus();
    })()`);
    orca('keypress', '--page', page, '--key', 'Enter');
    orca('eval', '--page', page, '--expression', "document.querySelector('.smg-mobile-page-input').value = '0'");
    orca('keypress', '--page', page, '--key', 'Enter');
    assert.equal(String(orca('eval', '--page', page, '--expression', "document.activeElement.getAttribute('aria-invalid')").result), 'true');
    assert.equal(orca('eval', '--page', page, '--expression', 'window.fixturePagerDestination').result, '');
    orca('keypress', '--page', page, '--key', 'Tab');
    assert.equal(orca('eval', '--page', page, '--expression', 'document.activeElement.className').result, 'smg-mp-go');
    orca('keypress', '--page', page, '--key', 'Escape');
    assert.equal(orca('eval', '--page', page, '--expression', 'document.activeElement.id').result, 'smg-mobile-page-btn');
    orca('keypress', '--page', page, '--key', 'Enter');
    orca('eval', '--page', page, '--expression', "document.querySelector('.smg-mobile-page-input').value = '2'");
    orca('keypress', '--page', page, '--key', 'Enter');
    assert.match(orca('eval', '--page', page, '--expression', 'window.fixturePagerDestination').result, /\/page-2\/?$/);
}

function checkSettingsLayout(page, mobile) {
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
        const modal = document.querySelector('#smg-settings-modal');
        if (${mobile}) {
            document.querySelector('#smg-nav-user').click();
            document.querySelector('#smg-dock-sheet-btn').click();
            document.querySelector('#smg-sheet button[aria-haspopup="dialog"]').click();
        } else document.querySelector('#smg-settings-fab').click();
        const rect = selector => modal.querySelector(selector).getBoundingClientRect();
        const title = rect('.smg-set-title');
        const header = rect('.smg-set-head');
        const footer = rect('.smg-set-foot');
        const apply = rect('.smg-set-apply');
        const restore = rect('.smg-set-reset');
        const about = modal.querySelector('.smg-set-rail .smg-set-tab--about');
        about.click();
        const panel = document.getElementById(about.getAttribute('aria-controls'));
        return {
            modal: modal.matches(':modal'),
            centeredTitle: Math.abs(title.left + title.right - header.left - header.right) < 2,
            rightAction: apply.left > restore.right && footer.right - apply.right <= 17,
            visibleVersion: panel.hidden ? '' : panel.querySelector('.smg-set-ver').textContent,
        };
    })()`).result);
    assert.deepEqual(state, { modal: true, centeredTitle: true, rightAction: true, visibleVersion: 'v2.3.4' });
    orca('keypress', '--page', page, '--key', 'Escape');
}

function checkMobilePanels(page) {
    orca('viewport', '--page', page, '--width', '320', '--height', '640', '--mobile');
    for (const theme of ['smg-smg', 'smg-sc']) {
        orca('eval', '--page', page, '--expression', `document.documentElement.classList.remove('smg-smg', 'smg-sc'); document.documentElement.classList.add('${theme}');`);
        orca('click', '--page', page, '--selector', '#smg-nav-bell');
        orca('wait', '--page', page, '--selector', '#smg-alpop .smg-alpop-list .alert:last-child');
        const alerts = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
            const panel = document.querySelector('#smg-alpop');
            const box = panel.getBoundingClientRect();
            const body = panel.querySelector('.smg-alpop-body');
            const footer = panel.querySelector('.smg-alpop-foot');
            body.scrollTop = 150;
            return {
                fillsViewport: box.height / visualViewport.height >= 0.9 && box.top >= 0 && box.bottom <= visualViewport.height + 1,
                closeFocused: document.activeElement.classList.contains('smg-alpop-close'),
                scrolls: body.scrollHeight > body.clientHeight && body.scrollTop > 0,
                footerAccessible: footer.querySelector('a').getBoundingClientRect().height >= 44 && footer.getBoundingClientRect().bottom <= box.bottom + 1,
            };
        })()`).result);
        assert.deepEqual(alerts, { fillsViewport: true, closeFocused: true, scrolls: true, footerAccessible: true });
        orca('keypress', '--page', page, '--key', 'Escape');
        assert.equal(orca('eval', '--page', page, '--expression', 'document.activeElement.id').result, 'smg-nav-bell');

        checkSettingsLayout(page, true);
        orca('click', '--page', page, '--selector', '#smg-thread-search');
        orca('wait', '--page', page, '--selector', '.smg-search-hist-query');
        const history = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
            const topbar = document.querySelector('#smg-topbar');
            const controls = [...topbar.querySelectorAll('a, button, input')].filter(node => node.getClientRects().length);
            const history = document.querySelector('.smg-search-hist-item');
            const row = history.getBoundingClientRect();
            const actions = [...history.querySelectorAll('button')].map(button => button.getBoundingClientRect());
            const inner = document.querySelector('.p-body-inner');
            const edge = inner.getBoundingClientRect().left + parseFloat(getComputedStyle(inner).paddingLeft);
            return {
                topbarMinimal: controls.length === 2 && controls.every(node => node.matches('.smg-tb-logo, .smg-tb-notices-btn')),
                controlsFit: actions.every(box => box.width >= 44 && box.height >= 44 && box.left >= row.left && box.right <= row.right + 1),
                noOverlap: actions[0].right <= actions[1].left + 1,
                homeGutter: edge >= 12,
            };
        })()`).result);
        assert.deepEqual(history, { topbarMinimal: true, controlsFit: true, noOverlap: true, homeGutter: true });

        orca('click', '--page', page, '--selector', '.smg-search-hist-query');
        orca('wait', '--page', page, '--selector', '.smg-search-result');
        const results = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
            const row = document.querySelector('.smg-search-result');
            const box = row.getBoundingClientRect();
            const title = row.querySelector('.smg-search-result-title');
            const badges = [...row.querySelectorAll('.prefix')];
            return { contained: box.left >= 0 && box.right <= innerWidth && row.scrollWidth <= row.clientWidth + 1,
                titleFits: title.scrollWidth <= title.clientWidth + 1,
                badgeFits: badges.length > 0 && badges.every(badge => badge.getBoundingClientRect().right <= box.right + 1) };
        })()`).result);
        assert.deepEqual(results, { contained: true, titleFits: true, badgeFits: true });
        orca('click', '--page', page, '--selector', '.smg-search-global-toolbar .smg-multiselect-btn');
        orca('wait', '--page', page, '--selector', '.smg-search-global-toolbar .smg-multiselect-pop:not([hidden])');
        orca('wait', '--page', page, '--selector', '.smg-search-global-toolbar .smg-multiselect-search:focus');
        orca('keypress', '--page', page, '--key', 'Escape');
        const badgeTrigger = orca('eval', '--page', page, '--expression', 'document.activeElement.className').result;
        assert.match(badgeTrigger, /smg-multiselect-btn/);
        orca('keypress', '--page', page, '--key', 'Escape');
    }
}

function checkMemberPopover(page) {
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(async () => {
        const card = document.createElement('div');
        card.className = 'tooltip tooltip--member';
        card.style.cssText = 'position: absolute; width: 340px; z-index: 300';
        card.innerHTML = '<div class="tooltip-content"><div class="memberTooltip"><a href="#fixture-member">Example profile</a></div></div>';
        document.body.appendChild(card);
        const link = card.querySelector('a');
        let hitCount = 0;
        const missed = [];
        for (const scroll of [0, 420]) {
            scrollTo(0, scroll);
            // scrollY updates synchronously, and the first rect read flushes layout before the hit test.
            for (const edge of ['left', 'right']) {
                card.style.top = (scrollY + 14) + 'px';
                card.style.left = 'auto';
                card.style.right = 'auto';
                card.style[edge] = '8px';
                const bounds = link.getBoundingClientRect();
                const hit = document.elementFromPoint(bounds.left + 2, bounds.top + bounds.height / 2);
                if (hit === link) hitCount++;
                else missed.push({ target: hit?.id || hit?.className, bounds: bounds.toJSON(),
                    layer: getComputedStyle(card).zIndex, visibility: getComputedStyle(card).visibility,
                    topbarLayer: getComputedStyle(document.querySelector('#smg-topbar-wrap')).zIndex,
                    cardEvents: getComputedStyle(card).pointerEvents,
                    layered: document.elementsFromPoint(bounds.left + 2, bounds.top + bounds.height / 2)
                        .map(node => node.id || node.className || node.tagName).slice(0, 9),
                    viewport: innerWidth, scrollY });
                link.focus({ preventScroll: true });
                if (document.activeElement !== link) throw new Error('Member link lost keyboard focus');
            }
        }
        document.querySelector('#smg-nav-settings').click();
        const box = link.getBoundingClientRect();
        const unclickableBehindModal = document.elementFromPoint(box.left + 2, box.top + 2) !== link;
        card.remove();
        return { hitCount, missed, unclickableBehindModal };
    })()`).result);
    assert.deepEqual(state, { hitCount: 4, missed: [], unclickableBehindModal: true });
    orca('keypress', '--page', page, '--key', 'Escape');
    orca('eval', '--page', page, '--expression', 'scrollTo(0, 0)');
}

function footerFixture(split) {
    const preferences = `<div class="p-footer-row-main"><ul class="p-footer-linkList">
        <li><a href="/misc/style" data-xf-click="menu">Style chooser</a><div class="menu" hidden>Choose a style</div></li>
        <li><a href="/misc/language" data-xf-click="overlay">Language</a></li>
    </ul></div>`;
    const links = `<div class="p-footer-row-opposite"><ul class="p-footer-linkList">
        <li><a href="/misc/contact" data-xf-click="overlay">Contact us</a></li>
        <li><a href="/help/terms/">Terms and rules</a></li>
        <li><a href="/help/privacy/">Privacy policy</a></li>
        <li><a href="/help/">Help with the forum</a></li>
        <li><a href="/">Home</a></li>
        <li><a href="#top" data-xf-click="scroll-to">Back to top</a></li>
        <li><a href="/forums/-/index.rss" class="p-footer-rssLink">RSS</a></li>
    </ul></div>`;
    const credits = '<div class="p-footer-copyright">Example forum credits</div>';
    const contents = split
        ? '<div class="p-footer-inner" data-fixture-footer-blank style="background: steelblue; min-height: 300px"><div data-ad-status="unfilled"></div></div>' +
            '<div class="p-footer-inner" style="background: steelblue"><div data-fixture-footer-ad><a href="/about/">Example ad slot</a></div></div>' +
            '<div class="p-footer-inner"><div><div class="p-footer-row">' + preferences + '</div>' + links + '</div></div>' +
            '<div class="p-footer-copyrightRow"><div><div class="uix_copyrightBlock">' + credits + '</div></div></div>'
        : '<div class="p-footer-inner"><div class="p-footer-row">' + preferences + links + '</div>' + credits + '</div>';
    return '<footer id="footer" class="p-footer">' + contents + '</footer>';
}

function checkFooterLayout(page, mobile, split) {
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
        const footer = document.querySelector('.p-footer');
        const preferences = footer.querySelector('.p-footer-row-main').getBoundingClientRect();
        const links = footer.querySelector('.p-footer-row-opposite').getBoundingClientRect();
        const credits = footer.querySelector('.p-footer-copyright').getBoundingClientRect();
        const actions = [...footer.querySelectorAll('.p-footer-linkList > li > a')];
        const ad = footer.querySelector('[data-fixture-footer-ad]');
        return {
            groupsFit: ${mobile} ? links.top >= preferences.bottom : links.left >= preferences.right && links.top < preferences.bottom,
            creditsBelow: credits.top >= links.bottom,
            actionsFit: actions.every(action => { const box = action.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && box.height >= 32; }),
            nativeMenu: footer.querySelector('[data-xf-click="menu"] + .menu').hidden,
            overlayCount: footer.querySelectorAll('[data-xf-click="overlay"]').length,
            adPreserved: ${split} ? !!ad?.getClientRects().length : !ad,
            blankCollapsed: !footer.querySelector('[data-fixture-footer-blank]')?.getClientRects().length,
            shellNeutral: !ad || getComputedStyle(ad.parentElement).backgroundColor === 'rgba(0, 0, 0, 0)',
            actionCount: actions.length,
        };
    })()`).result);
    assert.deepEqual(state, { groupsFit: true, creditsBelow: true, actionsFit: true, nativeMenu: true, overlayCount: 2, adPreserved: true, blankCollapsed: true, shellNeutral: true, actionCount: 9 });
}

function checkThreadDockActions(page, mobile) {
    const result = JSON.parse(orca('eval', '--page', page, '--expression', `(async () => {
        const root = document.documentElement;
        const dock = document.querySelector('#smg-post-nav-wrapper');
        const panel = document.querySelector('#smg-post-nav-panel');
        const bar = document.querySelector('.block-outer:not(.block-outer--after) .smg-bar');
        const menu = document.querySelector('#smg-thread-actions');
        const size = document.querySelector('.smg-set-size');
        const initialTheme = root.classList.contains('smg-smg') ? 'smg-smg' : 'smg-sc';
        const wait = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const chooseSize = choice => {
            size.value = choice;
            size.dispatchEvent(new Event('change'));
        };
        let comparisons = 0;
        for (const theme of ['smg-sc', 'smg-smg']) {
            root.classList.remove('smg-sc', 'smg-smg');
            root.classList.add(theme);
            for (const position of ['bottom', 'left', 'right']) {
                root.dataset.smgDockPosition = position;
                const pageCount = document.querySelector(${mobile} && position === 'bottom' ? '#smg-mobile-page-btn' : '#smg-post-goto');
                const checkPageCount = () => {
                    const css = getComputedStyle(pageCount);
                    const icon = pageCount.querySelector('svg');
                    if (pageCount.textContent.trim() !== '1/3' || css.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
                        css.borderTopWidth !== '0px' || css.borderRadius !== '0px' ||
                        !pageCount.getAttribute('aria-label').includes('1 de 3') || !icon?.getClientRects().length || icon.closest('.smg-nav-ico').getAttribute('aria-hidden') !== 'true') {
                        throw new Error(theme + ' ' + position + ' page count style or label');
                    }
                };
                const trigger = document.querySelector(${mobile} && position === 'bottom' ? '#smg-thread-more-m' : '#smg-thread-more');
                chooseSize('compact');
                await wait();
                const compact = panel.getBoundingClientRect();
                checkPageCount();
                const compactScroll = { width: root.scrollWidth, height: root.scrollHeight };
                const compactPadding = parseFloat(getComputedStyle(document.body).paddingBottom);
                chooseSize('large');
                await wait();
                const large = panel.getBoundingClientRect();
                checkPageCount();
                const largeScroll = { width: root.scrollWidth, height: root.scrollHeight };
                const largePadding = parseFloat(getComputedStyle(document.body).paddingBottom);
                const dockGrowth = large.height - compact.height;
                const scrollGrowth = largeScroll.height - compactScroll.height;
                const expectedScrollGrowth = innerWidth <= 600 ? largePadding - compactPadding : 0;
                if (dockGrowth <= 0 || largeScroll.width !== compactScroll.width ||
                    Math.abs(scrollGrowth - expectedScrollGrowth) > 1 || large.bottom > innerHeight + 1) {
                    throw new Error(theme + ' ' + position + ' dock size or page geometry: ' + JSON.stringify({
                        compact: compact.toJSON(), large: large.toJSON(), compactScroll, largeScroll,
                        compactPadding, largePadding,
                        dockGrowth, scrollGrowth, expectedScrollGrowth,
                    }));
                }
                if (!trigger.getClientRects().length || bar.getClientRects().length) {
                    throw new Error(theme + ' ' + position + ' thread controls visibility');
                }
                trigger.focus();
                trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
                const bounds = menu.getBoundingClientRect();
                const button = trigger.getBoundingClientRect();
                const inward = position === 'bottom' ? bounds.bottom <= button.top
                    : position === 'left' ? bounds.left >= button.right : bounds.right <= button.left;
                if (!inward || bounds.top < 0 || bounds.bottom > innerHeight || bounds.left < 0 || bounds.right > innerWidth ||
                    menu.hidden || !menu.contains(document.activeElement)) {
                    throw new Error(theme + ' ' + position + ' popup geometry or focus');
                }
                document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                if (!menu.hidden || document.activeElement !== trigger) throw new Error('Escape did not restore focus');
                comparisons++;
            }
            const hero = document.querySelector('.smg-thead-hero');
            const avatar = document.createElement('span');
            avatar.className = 'smg-thead-thumb';
            hero.prepend(avatar);
            const [title, badge, date, tag] = ['.smg-thead-title-text', '.smg-thead-badges-row .label', '.smg-thead-created', '.smg-thead-tags .tagItem']
                .map(selector => document.querySelector(selector).getBoundingClientRect().left);
            const tags = [...hero.querySelectorAll('.tagItem')].map(tag => tag.getBoundingClientRect());
            if ([badge, date, tag].some(left => Math.abs(left - title) > 2) ||
                tags.some(tag => tag.left < title - 2 || tag.right > hero.getBoundingClientRect().right + 2) ||
                (${mobile} && new Set(tags.map(tag => tag.top)).size < 2)) {
                throw new Error(theme + ' hero alignment: ' + [title, badge, date, tag].join(','));
            }
            avatar.remove();
        }
        root.classList.remove('smg-sc', 'smg-smg');
        root.classList.add(initialTheme);
        root.dataset.smgDockPosition = 'bottom';
        chooseSize('standard');
        document.querySelector(${mobile} ? '#smg-nav-user' : '#smg-nav-settings').click();
        if (${mobile}) {
            document.querySelector('#smg-dock-sheet-btn').click();
            document.querySelector('#smg-sheet button[aria-haspopup="dialog"]').click();
        }
        document.querySelector('.smg-set-hide-dock').click();
        const restored = !!bar.getClientRects().length && dock.classList.contains('manual-hidden')
            && document.activeElement.id === 'smg-dock-handle' && panel.inert;
        document.querySelector('#smg-dock-handle').click();
        return { comparisons, restored, shownAgain: !bar.getClientRects().length && !panel.inert,
            persisted: GM_getValue('smg-dock-size') };
    })()`).result);
    assert.deepEqual(result, { comparisons: 6, restored: true, shownAgain: true, persisted: 'standard' });
}

function checkHomeNoticePaint(page, withNotice) {
    orca('wait', '--page', page, '--selector', '#smg-page-skeleton', '--state', 'hidden');
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(() => ({
        first: window.fixtureNoticePaint,
        inline: [...document.querySelectorAll('.notices--block, .smg-notices-collapse:not(#smg-topbar-notices)')]
            .some(node => node.getBoundingClientRect().height > 0),
        trigger: !!document.querySelector('.smg-tb-actions .smg-tb-notices-btn'),
    }))()`).result);
    assert.deepEqual(state, { first: { pending: true, feedFirst: true, inline: false }, inline: false, trigger: withNotice });
}

function checkNotices(page) {
    const selector = '.smg-tb-actions .smg-tb-notices-btn';
    orca('click', '--page', page, '--selector', selector);
    orca('wait', '--page', page, '--selector', '#smg-topbar-notices.open');
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(() => {
        const panel = document.querySelector('#smg-topbar-notices');
        const control = document.querySelector(${JSON.stringify(selector)});
        const r = panel.getBoundingClientRect();
        return {
            fits: r.left >= 0 && r.right <= innerWidth && r.top >= control.getBoundingClientRect().top && r.bottom <= innerHeight,
            label: control.getAttribute('aria-label'),
            passive: !control.querySelector('.smg-tb-badge'),
            count: panel.querySelector('.smg-notices-collapse-badge').textContent,
            focused: panel.contains(document.activeElement)
        };
    })()`).result);
    assert.deepEqual(state, { fits: true, label: 'Avisos', passive: true, count: '1', focused: true });
    orca('keypress', '--page', page, '--key', 'Escape');
    const focus = orca('eval', '--page', page, '--expression', `document.activeElement.matches(${JSON.stringify(selector)})`).result;
    assert.equal(String(focus), 'true');
}

function checkPreviews(page) {
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(async () => {
        const tick = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const images = document.querySelectorAll('.bbWrapper img.bbImage');
        const source = images[1] || images[0];
        if (source) source.click();
        else document.querySelector(innerWidth <= 600 ? '#smg-thread-media-m' : '#smg-thread-media').click();
        await tick();
        const root = document.querySelector('#smg-media');
        const result = [];
        for (const view of ['feed', 'gallery']) {
            root.querySelector('#smg-media-view-' + view).click();
            await tick();
            const element = root.querySelector('#smg-' + view);
            const toggle = element.querySelector('.smg-feed-strip-toggle');
            const panel = document.getElementById(toggle.getAttribute('aria-controls'));
            const track = element.querySelector(view === 'feed' ? '.smg-feed-track' : '.smg-gallery-grid');
            const expanded = track.getBoundingClientRect();
            const controls = view === 'feed' ? element.querySelector('.smg-feed-tools') : element.querySelector('.smg-media-dock');
            const actions = root.querySelector('.smg-media-actions');
            const buttons = actions.getBoundingClientRect();
            const frame = panel.getBoundingClientRect();
            const dock = controls.getBoundingClientRect();
            const toolbar = element.querySelector('.smg-media-header');
            const header = toolbar.getBoundingClientRect();
            const disjoint = buttons.bottom <= dock.top + 1 || buttons.left >= dock.right - 1;
            const inside = [...toolbar.querySelectorAll('button, .smg-feed-counter')].every(control => {
                if (control.closest('.smg-gallery-goto-pop')) return true;
                const rect = control.getBoundingClientRect();
                return !rect.width || (rect.left >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= expanded.top + 1);
            });
            const transparent = getComputedStyle(toggle.parentElement).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                getComputedStyle(toggle).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                getComputedStyle(panel).backgroundColor !== 'rgba(0, 0, 0, 0)';
            const imageFits = [];
            if (view === 'feed') {
                for (const thumb of panel.querySelectorAll('.smg-feed-thumb')) {
                    thumb.click();
                    const image = element.querySelector('.smg-feed-slide.active img');
                    await image.decode();
                    const reel = element.querySelector('.smg-feed-reel');
                    reel.getBoundingClientRect();
                    reel.getAnimations().forEach(animation => animation.finish());
                    const rect = image.getBoundingClientRect();
                    imageFits.push(rect.width >= expanded.width - 1 && rect.height >= expanded.height - 1 &&
                        Math.abs(rect.top - expanded.top) <= 1 && getComputedStyle(image).objectFit === 'contain');
                }
            }
            const current = view === 'feed' ? element.querySelector('[aria-current="true"]') : null;
            toggle.focus();
            toggle.click();
            await tick();
            const collapsed = track.getBoundingClientRect();
            const staysSelected = !current || current.getAttribute('aria-current') === 'true';
            result.push({
                view, grows: collapsed.height > expanded.height, staysSelected,
                atEdge: Math.abs(frame.bottom - innerHeight) <= 1,
                separate: disjoint && inside && header.bottom <= expanded.top + 1 &&
                    toggle.getBoundingClientRect().top >= collapsed.bottom - 1,
                transparent, imageFits, focused: document.activeElement === toggle,
                hidden: panel.hidden && panel.getClientRects().length === 0,
                count: panel.querySelectorAll('.smg-feed-thumb').length,
            });
            toggle.click();
        }
        root.querySelector('#smg-media-close').click();
        return result;
    })()`).result);
    assert.deepEqual(state, ['feed', 'gallery'].map(view => ({
        view, grows: true, staysSelected: true, atEdge: true, separate: true,
        transparent: true, imageFits: view === 'feed' ? [true, true] : [], focused: true, hidden: true, count: 2,
    })));
}

function checkViewerAudio(page) {
    orca('eval', '--page', page, '--expression', `(() => {
        GM_setValue('smg-feed-muted', '1');
        const iframe = document.createElement('iframe');
        iframe.src = 'https://imagepond.net/videos/headless-fixture';
        document.querySelector('.bbWrapper').replaceChildren(iframe);
        iframe.scrollIntoView({ block: 'center' });
    })()`);
    orca('wait', '--page', page, '--timeout', '8000', '--fn', "!!document.querySelector('.bbWrapper .smg-rgc-over:not([hidden])')");
    orca('eval', '--page', page, '--expression', "document.querySelector('.smg-rgc-over:not([hidden])').click()");
    const state = JSON.parse(orca('eval', '--page', page, '--expression', `(async () => {
        const video = document.querySelector('#smg-feed video');
        const button = document.querySelector('#smg-feed .smg-feed-mute');
        if (!video) return { native: false };
        if (video.paused) {
            await Promise.race([
                new Promise(resolve => video.addEventListener('playing', resolve, { once: true })),
                new Promise(resolve => setTimeout(resolve, 3000)),
            ]);
        }
        const initial = { ready: video.readyState >= 2, playing: !video.paused, muted: video.muted,
            defaultMuted: video.defaultMuted, volume: video.volume, label: button.getAttribute('aria-label') };
        video.pause();
        button.click();
        const explicit = { same: video === document.querySelector('#smg-feed video'), muted: video.muted,
            volume: video.volume, label: button.getAttribute('aria-label') };
        button.click();
        const back = { muted: video.muted, choice: GM_getValue('smg-feed-muted') };
        document.querySelector('#smg-media-close').click();
        return { initial, explicit, back };
    })()`).result);
    assert.deepEqual(state, {
        initial: { ready: true, playing: true, muted: true, defaultMuted: true, volume: 1, label: 'Ativar som' },
        explicit: { same: true, muted: false, volume: 1, label: 'Mudo' },
        back: { muted: true, choice: '1' },
    });
}

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'xenforo-dock-layout-'));
let comparisons = 0;
let controlComparisons = 0;
try {
    const fixtures = [
        ['home.html', homePage([['Community', ['General', 'Feedback', 'Projects']]]).replace('</body>', footerFixture(true) + '</body>'), true],
        ['threads/sample-thread.100/index.html', threadPage({
            lang: 'pt-BR',
            of: 3,
            prefix: '<span class="label">Example badge</span>',
            posts: [{ id: 1, body: [[400, 500], [640, 360]].map(([width, height], i) => {
                const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
                    '"><text x="50" y="50">' + i + '</text></svg>';
                return '<img class="bbImage" width="' + width + '" height="' + height + '" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">';
            }).join('<br>') }],
            after: '<ul class="notices--block"><li class="notice" data-notice-id="1"><div class="notice-content">Example notice</div></li></ul>',
        }).replace('</time></li></ul>', '</time></li><li class="tagList-icon" aria-hidden="true">#</li><li><ul class="tagList" style="padding-inline-start: 44px">' +
            Array.from({ length: 9 }, (_, i) => '<li><a class="tagItem" href="#tag">Example tag ' + i + '</a></li>').join('') + '</ul></li></ul>')
            .replace('</div></div>\n        </div>\n        <div class="block block--messages"',
                '<button type="button" class="button smgTranslator-globalBtn">Translate thread</button></div></div></div><div class="block block--messages"')
            .replace(/<footer class="p-footer"[^>]*>[\s\S]*?<\/footer>/, footerFixture(false)), false],
    ];
    for (const [relative, html, splitFooter] of fixtures.filter(([relative]) => fixtureFilter === 'all'
        || (fixtureFilter === 'home' ? relative === 'home.html' : relative.startsWith('threads/')))) {
        const file = path.join(scratch, relative);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html.replace('</head>', () => head + '</head>'));
        const { browserPageId: page } = orca('tab', 'create', '--headless', '--url', pathToFileURL(file).href);
        try {
            orca('wait', '--page', page, '--selector', 'html.smg-page-ready');
            if (splitFooter) {
                checkHomeNoticePaint(page, true);
                orca('eval', '--page', page, '--expression', 'document.documentElement.classList.replace("smg-sc", "smg-smg")');
            }
            for (const [width, height, mobile] of [[1440, 900, false], [393, 852, true]]) {
                orca('viewport', '--page', page, '--width', String(width), '--height', String(height), ...(mobile ? ['--mobile'] : []));
                const state = JSON.parse(orca('eval', '--page', page, '--expression', measure).result);
                checkFooterLayout(page, mobile, splitFooter);
                assert.equal(state.width, width);
                assert.equal(state.height, height);
                assert.ok(state.bottom.dock.y + state.bottom.dock.height >= height - 25);
                if (!mobile && relative.startsWith('threads/')) {
                    const [contentLeft, , contentWidth] = state.bottom.layout.content;
                    const leftGap = contentLeft - state.left.dock.x - state.left.dock.width;
                    const rightGap = state.right.dock.x - contentLeft - contentWidth;
                    assert.ok(leftGap >= 0 && leftGap <= 20, 'the left rail sits beside the page content');
                    assert.ok(rightGap >= 0 && rightGap <= 20, 'the right rail sits beside the page content');
                } else {
                    assert.ok(state.left.dock.x <= 25);
                    assert.ok(state.right.dock.x + state.right.dock.width >= width - 25);
                }
                for (const side of ['left', 'right']) {
                    assert.deepEqual(state[side].layout, state.bottom.layout, `${relative} at ${width}px with the dock on the ${side}`);
                    comparisons++;
                }
                if (!mobile && relative.startsWith('threads/')) {
                    checkMemberPopover(page);
                    checkStickyTitle(page);
                }
                if (relative === 'home.html') checkSettingsLayout(page, mobile);
                if (relative.startsWith('threads/')) {
                    controlComparisons += checkDockControlLayouts(page, mobile);
                    checkThreadDockActions(page, mobile);
                    checkNotices(page);
                    checkPreviews(page);
                }
            }
            if (splitFooter) checkMobilePanels(page);
            if (relative.startsWith('threads/')) {
                for (const [width, height, mobile] of [[800, 720, false], [320, 640, true]]) {
                    orca('viewport', '--page', page, '--width', String(width), '--height', String(height), ...(mobile ? ['--mobile'] : []));
                    controlComparisons += checkDockControlLayouts(page, mobile);
                }
                checkPreviews(page);
                orca('viewport', '--page', page, '--width', '568', '--height', '320', '--mobile');
                checkPreviews(page);
                orca('viewport', '--page', page, '--width', '320', '--height', '640', '--mobile');
                checkDockPagerKeyboard(page);
                checkTitleSearch(page);
                checkViewerAudio(page);
            }
        } finally {
            orca('tab', 'close', '--page', page);
        }
    }
    if (fixtureFilter !== 'thread') {
        const quietHome = path.join(scratch, 'home-no-notices.html');
        fs.writeFileSync(quietHome, homePage()
            .replace(/<ul class="[^"]*\bnotices--block\b[^"]*"[^>]*>[\s\S]*?<\/ul>/, '')
            .replace('</head>', () => head + '</head>'));
        const { browserPageId: quietPage } = orca('tab', 'create', '--headless', '--url', 'about:blank');
        try {
            orca('viewport', '--page', quietPage, '--width', '393', '--height', '852', '--mobile');
            orca('goto', '--page', quietPage, '--url', pathToFileURL(quietHome).href);
            checkHomeNoticePaint(quietPage, false);
        } finally {
            orca('tab', 'close', '--page', quietPage);
        }
    }
} finally {
    fs.rmSync(scratch, { force: true, recursive: true });
}
console.log(`Dock layout comparisons: ${comparisons} unchanged`);
console.log('Dock controls: ' + controlComparisons + ' combinations of theme, size, position, labels and viewport with one trigger, complete labels, anchored popovers and Escape focus');
console.log('Fixed thread title: full text selected by dragging');
console.log('Settings: centered title, right-aligned Apply and version under About on desktop and mobile');
console.log('Footer: both forum skins retain native actions and the SMG split footer collapses its empty slot');
console.log('Pager keyboard: invalid Enter stays in the field, Tab reaches Go, Escape restores focus and valid Enter navigates');
console.log('Notices and media previews: keyboard and geometry checks on desktop and mobile');
console.log('Viewer audio: native synthetic media autoplayed muted and real properties followed the sound control');
console.log('Thread dock: 12 theme/position/viewport checks, size and fallback controls, left-aligned hero, and menu focus');
console.log('Notice paint: the initial home skeleton and hydrated content have no inline gap, with and without announcements');
console.log('Narrow mobile at 320px: alerts viewport, focus, home gutter, history/results and tags in both skins');
console.log('Native member card: four top/edge/scroll hit tests and focus, below the settings dialog');
console.log('Search: global from a thread, title-only fallback, one literal lookup promotes the three-letter exact title and keeps the main pagination');
