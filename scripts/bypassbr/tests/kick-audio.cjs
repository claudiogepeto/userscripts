const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const kick = fs.readFileSync(path.join(__dirname, '../parts/sites/70-kick.js'), 'utf8');

class FakeStyle {
    constructor() { this.values = new Map(); }
    setProperty(name, value, priority = '') { this.values.set(name, { value: String(value), priority }); }
    getPropertyValue(name) { return this.values.get(name)?.value ?? ''; }
    getPropertyPriority(name) { return this.values.get(name)?.priority ?? ''; }
    removeProperty(name) { this.values.delete(name); }
}

class FakeElement {
    constructor(tagName = 'DIV') {
        this.tagName = tagName;
        this.children = [];
        this.parentElement = null;
        this.className = '';
        this.attributes = new Map();
        this.style = new FakeStyle();
        this.listeners = new Map();
        this.classList = {
            contains: name => this.className.split(/\s+/).includes(name),
        };
        this.value = '';
        this.disabled = false;
        this.textContent = '';
    }
    appendChild(child) {
        if (child.parentElement) child.remove();
        this.children.push(child);
        child.parentElement = this;
        return child;
    }
    append(...children) { children.forEach(child => this.appendChild(child)); }
    replaceChildren(...children) {
        this.children.forEach(child => { child.parentElement = null; });
        this.children = [];
        this.append(...children);
    }
    remove() {
        if (!this.parentElement) return;
        this.parentElement.children = this.parentElement.children.filter(child => child !== this);
        this.parentElement = null;
    }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    addEventListener(name, callback) {
        if (!this.listeners.has(name)) this.listeners.set(name, new Set());
        this.listeners.get(name).add(callback);
    }
    removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
    dispatch(name) { this.listeners.get(name)?.forEach(callback => callback.call(this, { type: name })); }
    matches(selector) { return selector === ':active' && this.active === true; }
    querySelectorAll(selector) {
        const matches = element => {
            if (selector === 'video') return element.tagName === 'VIDEO';
            if (selector === '[class]') return element.className !== '';
            if (selector.startsWith('.')) return element.classList.contains(selector.slice(1));
            if (selector === '[data-nosnippet]') return element.attributes.has('data-nosnippet');
            return false;
        };
        const found = [];
        const visit = element => element.children.forEach(child => {
            if (matches(child)) found.push(child);
            visit(child);
        });
        visit(this);
        return found;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

class FakeVideo extends FakeElement {
    constructor() {
        super('VIDEO');
        Object.assign(this, {
            controls: false,
            playsInline: false,
            defaultMuted: true,
            muted: true,
            volume: 0,
            paused: false,
            ended: false,
            currentTime: 10,
            duration: 100,
        });
    }
    play() { this.paused = false; this.dispatch('play'); return Promise.resolve(); }
    pause() { this.paused = true; this.dispatch('pause'); }
}

function setup({ nativeControls = false, initialVideoControls = false, playerId = '', playerClass = 'group/frame' } = {}) {
    const root = new FakeElement('HTML');
    const player = new FakeElement();
    player.id = playerId;
    player.className = playerClass;
    root.appendChild(player);
    const gate = new FakeElement();
    gate.setAttribute('data-nosnippet', '');
    player.appendChild(gate);
    const video = new FakeVideo();
    video.controls = initialVideoControls;
    player.appendChild(video);
    if (nativeControls) {
        const seekbar = new FakeElement();
        seekbar.className = 'group/seekbar';
        player.appendChild(seekbar);
    }

    const document = {
        documentElement: root,
        activeElement: null,
        fullscreenElement: null,
        createElement: tag => new FakeElement(tag.toUpperCase()),
        createElementNS: (_namespace, tag) => new FakeElement(tag.toUpperCase()),
        querySelectorAll: selector => root.querySelectorAll(selector),
    };
    let css = '';
    let observe;
    const BypassBR = {
        hostIs: domain => domain === 'kick.com',
        addStyle: (_id, styles) => { css = styles; },
        onReady: callback => callback(),
        observeDocument: callback => { observe = callback; },
    };
    vm.runInNewContext(kick, { BypassBR, document, Number, Math, String, Object, Array, Promise });
    return {
        css,
        gate,
        player,
        video,
        getUi: () => player.querySelector('.bypassbr-kick-ui'),
        observe: () => observe(),
    };
}

function testNativeControlsWorkWithoutTheAdapter() {
    const video = new FakeVideo();
    video.volume = 0.25;
    video.muted = true;
    video.dispatch('volumechange');
    assert.equal(video.volume, 0.25);
    assert.equal(video.muted, true);
}

function testNativeControlsArePreservedWhenPresentAtStartup() {
    const fixture = setup({ nativeControls: true });
    assert.equal(fixture.getUi(), null);
    fixture.video.volume = 0.3;
    fixture.video.muted = true;
    fixture.video.dispatch('volumechange');
    assert.equal(fixture.video.volume, 0.3);
    assert.equal(fixture.video.muted, true);
}

function testCustomControlsWorkAndRemainReachableOnKickFrame() {
    const fixture = setup();
    const ui = fixture.getUi();
    assert.ok(ui);
    assert.equal(fixture.video.volume, 0.6);
    const volume = ui.querySelector('.bypassbr-kick-volume');
    volume.value = '35';
    volume.dispatch('input');
    assert.equal(fixture.video.volume, 0.35);
    assert.equal(fixture.video.muted, false);
    assert.ok(fixture.css.includes('[class~="group/frame"]:hover > .bypassbr-kick-ui'), 'custom controls appear when hovering the current Kick frame');
    assert.ok(fixture.css.includes('[class~="group/frame"]:hover > .bypassbr-kick-ui .bypassbr-kick-bottom'), 'volume controls receive pointer events on the current Kick frame');
}

function testNativeHandoffDetachesCustomVolumeListener() {
    const fixture = setup({ initialVideoControls: true });
    assert.ok(fixture.getUi());
    assert.equal(fixture.video.controls, false);
    const seekbar = new FakeElement();
    seekbar.className = 'group/seekbar';
    fixture.player.appendChild(seekbar);
    fixture.observe();
    assert.equal(fixture.getUi(), null);
    assert.equal(fixture.video.controls, true);
    fixture.video.volume = 0.2;
    fixture.video.muted = true;
    fixture.video.dispatch('volumechange');
    assert.equal(fixture.video.volume, 0.2);
    assert.equal(fixture.video.muted, true);
    seekbar.remove();
    fixture.observe();
    assert.ok(fixture.getUi());
    assert.equal(fixture.video.volume, 0.2);
    assert.equal(fixture.video.muted, true);
}

function testCustomMuteAndKeyboardSemantics() {
    const fixture = setup();
    const ui = fixture.getUi();
    const buttons = ui.querySelectorAll('.bypassbr-kick-btn');
    const mute = buttons[1];
    const volume = ui.querySelector('.bypassbr-kick-volume');
    assert.equal(mute.type, 'button');
    assert.equal(volume.type, 'range');
    assert.equal(volume.getAttribute('aria-label'), 'Volume');
    assert.ok(fixture.css.includes(':has(:focus-visible)'), 'keyboard focus reveals custom controls');
    mute.dispatch('click');
    assert.equal(fixture.video.muted, true);
    mute.dispatch('click');
    assert.equal(fixture.video.muted, false);
}

function testVodPlayerRootIsSupported() {
    const fixture = setup({ playerId: 'injected-channel-player', playerClass: '' });
    assert.ok(fixture.getUi(), 'VOD player gets custom controls');
    assert.equal(fixture.gate.style.getPropertyValue('display'), 'none', 'VOD age overlay follows the existing Kick adapter behavior');
    assert.equal(fixture.gate.style.getPropertyPriority('display'), 'important');
    assert.equal(fixture.video.volume, 0.6);
    assert.ok(fixture.css.includes('#injected-channel-player [data-nosnippet]'));
    assert.ok(fixture.css.includes('#injected-channel-player:hover > .bypassbr-kick-ui'));
}

const failures = [];
for (const [name, test] of [
    ['native controls without adapter', testNativeControlsWorkWithoutTheAdapter],
    ['native controls present at startup', testNativeControlsArePreservedWhenPresentAtStartup],
    ['custom volume and frame reachability', testCustomControlsWorkAndRemainReachableOnKickFrame],
    ['native handoff detaches custom listeners', testNativeHandoffDetachesCustomVolumeListener],
    ['mute and keyboard semantics', testCustomMuteAndKeyboardSemantics],
    ['VOD player root', testVodPlayerRootIsSupported],
]) {
    try { test(); } catch (error) { failures.push(`${name}: ${error.message}`); }
}
if (failures.length) {
    failures.forEach(failure => console.error(`FAIL ${failure}`));
    process.exitCode = 1;
} else {
    console.log('Kick player: 6 behavior checks passed (native controls, live/VOD roots, handoff, volume/mute, and accessibility).');
}
