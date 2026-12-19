const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ageCode = fs.readFileSync(path.join(__dirname, 'tests/fixtures/twitter-age-bypass.js'), 'utf8');
const bypass = fs.readFileSync(path.join(__dirname, 'parts/sites/10-twitter.js'), 'utf8');

async function check(order, enabled) {
    let style = '';
    class ResponseMock {
        constructor(body, url) { this.body = body; this.url = url; this.ok = true; }
        async text() { return this.body; }
        async json() { return JSON.parse(this.body); }
    }
    class XHR {
        open(method, url) { this.responseURL = url; }
        get responseText() { return this.body; }
        get response() { return this.responseType === 'json' ? JSON.parse(this.body) : this.body; }
    }
    const url = 'https://x.com/i/api/graphql/test/Timeline';
    const original = JSON.stringify({ result: { __typename: 'TweetWithVisibilityResults', tweet: { __typename: 'Tweet', legacy: { full_text: 'example', possibly_sensitive: true } } } });
    const window = { Response: ResponseMock, XMLHttpRequest: XHR, Promise, JSON, fetch: async resource => new ResponseMock(original, String(resource)) };
    const context = vm.createContext({ window, XMLHttpRequest: XHR, MutationObserver: class { observe() {} disconnect() {} }, settings: { ageBypass: enabled }, BypassBR: { hostIs: () => true, addStyle: (id, css) => { style = css; } }, document: {}, localStorage: { setItem() {} }, console });
    for (const part of order) vm.runInContext(part === 'x' ? ageCode : bypass, context);
    (window.$R = window.$R || {}).tsr = [];
    window.$R.tsr[47] = { kind: 0, value: original };
    const initial = JSON.parse(window.$R.tsr[47].value);
    assert.equal(initial.result.__typename, 'Tweet', 'initial streamed data must unwrap the tweet');
    assert.equal(initial.result.legacy.possibly_sensitive, false);
    assert.doesNotMatch(style, /(^|[,\n])\s*div\[style\*=["']backdrop-filter/m, 'unrelated backdrop must remain visible');
    assert.doesNotMatch(style, /(^|[,\n])\s*img\[style\*=["']blur/m, 'unrelated images must retain their styling');
    for (const method of ['json', 'text']) {
        const response = await window.fetch(url);
        const result = await response[method]();
        const parsed = typeof result === 'string' ? JSON.parse(result) : result;
        assert.equal(parsed.result.__typename, 'Tweet');
        assert.equal(parsed.result.legacy.possibly_sensitive, false);
    }
    for (const responseType of ['', 'json']) {
        const xhr = new XHR(); xhr.open('GET', url); xhr.body = original; xhr.readyState = 4; xhr.responseType = responseType;
        const raw = xhr.response; const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        assert.equal(parsed.result.__typename, 'Tweet');
        assert.equal(parsed.result.legacy.possibly_sensitive, false);
    }

    const unrelatedUrl = 'https://x.com/i/api/1.1/account/settings.json';
    const unrelated = await window.fetch(unrelatedUrl);
    const unchanged = JSON.parse(await unrelated.text());
    assert.equal(unchanged.result.__typename, 'TweetWithVisibilityResults', 'non-GraphQL responses stay untouched');
}
(async () => { for (const order of [['x', 'bypass'], ['bypass', 'x']]) for (const enabled of [false, true]) await check(order, enabled); console.log('Twitter compatibility: 4 load-order/settings combinations, fetch JSON/text and XHR JSON/text.'); })().catch(error => { console.error(error); process.exitCode = 1; });
