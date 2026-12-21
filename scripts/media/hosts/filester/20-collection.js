    /* ===================== COLEÇÃO PAGINADA (METADADOS HTML) ===================== */
    const albumCache = new Map();
    let albumLoadPending = false;
    const ALBUM_SESSION_PREFIX = "fl_album_items:";
    const albumHref = () => {
        const link = Array.from(document.querySelectorAll('a[href*="/f/"]')).find(a => {
            try { const u = new URL(a.href, location.origin); return u.origin === location.origin && /^\/f\/[A-Za-z0-9_-]+\/?$/.test(u.pathname); } catch { return false; }
        });
        return link ? new URL(link.href, location.origin).pathname : "";
    };
    const itemSlug = item => {
        const href = item.getAttribute("href") || item.querySelector("a[href*='/d/']")?.getAttribute("href") || "";
        const onclick = item.getAttribute("onclick") || "";
        const raw = href || (onclick.match(/(?:window\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/) || [])[1] || "";
        try { const u = new URL(raw, location.origin); return u.origin === location.origin ? (u.pathname.match(/^\/d\/([^/]+)\/?$/) || [])[1] || "" : ""; } catch { return ""; }
    };
    function parseAlbumPage(doc, pageNumber) {
        const list = doc.querySelector(".files-list, #filesGrid");
        if (!list) throw new Error("A página não contém a lista da coleção");
        const items = list ? Array.from(list.querySelectorAll(".file-item")) : [];
        const current = Math.max(1, Number(pageNumber) || 1);
        const links = Array.from(doc.querySelectorAll(".pagination a[href], a[href*='page=']"));
        const total = Math.max(current, Number(doc.querySelector("#loadAllPagesBtn")?.dataset.total) || 1,
            ...links.map(a => Number(new URL(a.getAttribute("href"), location.origin).searchParams.get("page")) || 1));
        return { items, total };
    }
    function normalizeAlbumPageTarget(value, total) {
        const raw = String(value ?? "").trim();
        if (!/^\d+$/.test(raw)) return null;
        const page = Number(raw);
        const max = Math.max(1, Number(total) || 1);
        return Number.isSafeInteger(page) && page >= 1 && page <= max ? page : null;
    }
    function resolveAlbumPageTotal(known, reported) {
        return Math.max(1, Number(known) || 1, Number(reported) || 1);
    }
    async function fetchAlbumPages(path, opts) {
        opts = opts || {};
        if (!path || !/^\/f\/[A-Za-z0-9_-]+\/?$/.test(path)) throw new Error("Coleção inválida");
        let cached = albumCache.get(path);
        if (!cached && !opts.noSessionCache) {
            try {
                const saved = JSON.parse(sessionStorage.getItem(ALBUM_SESSION_PREFIX + path) || "null");
                if (saved && Array.isArray(saved.items)) {
                    cached = { items: saved.items, total: saved.total, done: true, limited: !!saved.limited };
                    albumCache.set(path, cached);
                }
            } catch {}
        }
        if (cached && cached.done) { opts.onPage?.(cached.items, 1, cached.total, cached.items.length, cached.limited); return cached.items; }
        let records = cached ? cached.items.slice() : [];
        const seen = new Set(records.map(itemSlug).filter(Boolean));
        let total = Number(opts.total) || cached?.total || 1;
        const first = opts.startPage || 1;
        let loadedPages = 0;
        for (let page = first; page <= total && page <= 100; page++) {
            if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
            let doc;
            if (page === 1 && location.pathname === path) doc = document;
            else {
                const url = new URL(path, location.origin);
                if (page > 1) url.searchParams.set("page", String(page));
                const response = await fetch(url.href, { credentials: "same-origin", signal: opts.signal, headers: { Accept: "text/html" } });
                if (!response.ok) throw new Error(`Falha ao carregar página ${page} (${response.status})`);
                doc = new DOMParser().parseFromString(await response.text(), "text/html");
            }
            const parsed = parseAlbumPage(doc, page);
            total = resolveAlbumPageTotal(total, parsed.total);
            if (page === first && !cached) albumCache.set(path, { items: records, total, done: false });
            let added = 0;
            for (const item of parsed.items) {
                const slug = itemSlug(item);
                if (!slug || seen.has(slug)) continue;
                seen.add(slug); records.push(item.cloneNode(true)); added++;
            }
            const state = { items: records, total, done: page >= total || page >= 100 };
            state.limited = page >= 100 && page < total;
            albumCache.set(path, state);
            opts.onPage?.(records.slice(), page, total, added, state.limited);
            if (state.done && opts.persist) {
                try {
                    const items = records.map(item => {
                        const img = item.querySelector("img");
                        let thumb = img?.getAttribute("data-src") || img?.getAttribute("src") || "";
                        try { const url = new URL(thumb, location.origin); thumb = url.origin === location.origin ? url.pathname : ""; } catch { thumb = ""; }
                        return { slug: itemSlug(item), name: (item.dataset.name || item.querySelector(".file-name")?.textContent || img?.alt || "").trim(), thumb };
                    }).filter(item => item.slug && item.name);
                    sessionStorage.setItem(ALBUM_SESSION_PREFIX + path, JSON.stringify({ items, total: parsed.total, limited: state.limited }));
                } catch {}
            }
            loadedPages++;
            if (opts.maxPages && loadedPages >= opts.maxPages) break;
            if (page === parsed.total || page >= 100) break;
        }
        return records;
    }
