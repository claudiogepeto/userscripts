// Sanitized integration fixture for the opt-in X user's $R/tsr router hook.
// It models only the accessor/stream contract needed to test co-installation
// with Bypass BR; payloads are synthetic and contain no account data.
(function installTwitterAgeBypassFixture() {
    if (!settings.ageBypass) return;

    const rootDescriptor = Object.getOwnPropertyDescriptor(window, '$R');
    let routerRoot = rootDescriptor && 'value' in rootDescriptor ? rootDescriptor.value : undefined;
    const readRoot = () => rootDescriptor && rootDescriptor.get ? rootDescriptor.get.call(window) : routerRoot;
    const writeRoot = value => {
        if (rootDescriptor && rootDescriptor.set) rootDescriptor.set.call(window, value);
        else routerRoot = value;
    };
    const streamProxies = new WeakMap();
    const wrapStream = stream => {
        if (!Array.isArray(stream)) return stream;
        if (streamProxies.has(stream)) return streamProxies.get(stream);
        const proxy = new Proxy(stream, {
            set(target, key, value, receiver) {
                if (value && typeof value === 'object' && value.kind === 0 && typeof value.value === 'string') {
                    try {
                        const graph = JSON.parse(value.value);
                        const wrapper = graph.result;
                        if (wrapper && wrapper.__typename === 'TweetWithVisibilityResults' && wrapper.tweet) {
                            const tweet = wrapper.tweet;
                            if (tweet.legacy && 'possibly_sensitive' in tweet.legacy) tweet.legacy.possibly_sensitive = false;
                            graph.result = tweet;
                            value.value = JSON.stringify(graph);
                        }
                    } catch (error) {}
                }
                return Reflect.set(target, key, value, receiver);
            },
        });
        streamProxies.set(stream, proxy);
        return proxy;
    };
    const wrapRouter = router => {
        if (!router || typeof router !== 'object' || router.__twitterAgeFixtureWrapped) return;
        const descriptor = Object.getOwnPropertyDescriptor(router, 'tsr');
        if (descriptor && !descriptor.configurable) return;
        let stream = descriptor && 'value' in descriptor ? descriptor.value : undefined;
        const readStream = () => descriptor && descriptor.get ? descriptor.get.call(router) : stream;
        const writeStream = next => {
            if (descriptor && descriptor.set) descriptor.set.call(router, next);
            else stream = next;
        };
        Object.defineProperty(router, 'tsr', {
            configurable: true,
            enumerable: descriptor ? !!descriptor.enumerable : true,
            get: () => wrapStream(readStream()),
            set: next => writeStream(wrapStream(next)),
        });
        Object.defineProperty(router, '__twitterAgeFixtureWrapped', { value: true });
    };

    wrapRouter(readRoot());
    Object.defineProperty(window, '$R', {
        configurable: true,
        enumerable: rootDescriptor ? !!rootDescriptor.enumerable : true,
        get: () => readRoot(),
        set(value) {
            writeRoot(value);
            wrapRouter(readRoot() || value);
        },
    });
})();
