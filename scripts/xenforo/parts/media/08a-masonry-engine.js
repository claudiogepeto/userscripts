    // media/08a-masonry-engine.js
    // Owns: THE masonry engine: shortest column, 2 columns up to 600px and 3 above; images use one column regardless of ratio, landscape videos may span 2, one ResizeObserver, one rAF.
    // Exposes: masonryMount, masonryUnmount, masonryDissolve, masonrySchedule, masonryRefresh, masonryPlace, masonryColsFor, masonryImgRatio.
    // Depends on: nothing.
    // =========================================================
    // MASONRY ENGINE: one layout for every media mosaic (in-post groups, gallery overlay)
    //
    // Shortest-column placement with absolute positioning. Each item is placed in the column that
    // is currently shortest, ties going left, so the order reads left to right, top to bottom as far
    // as a masonry allows (CSS columns would read top-down instead).
    //
    // Why absolute positioning and not grid-auto-rows spans: every item height comes from a known
    // aspect ratio times the column width, so a layout needs ONE number from the page (the container
    // width, delivered by ResizeObserver) and then only writes. The row-span grid would need the same
    // math plus hundreds of 1px implicit rows per group for the grid algorithm to resolve, and it
    // still places by row, not by shortest column. Nothing runs on scroll in either case.
    //
    // Cost model: one ResizeObserver for all containers (one observation per container, never per
    // item), one requestAnimationFrame for all dirty containers, reads batched before writes, and
    // each write skipped when the value did not change.
    // =========================================================
    const MASONRY_GAP = 8;                 // = --smg-sp-8
    const MASONRY_BP_TWO = 600;            // <= 600px wide: 2 columns
    const MASONRY_PH_RELH = 1.3;           // placeholder height/width until the real ratio is known
    function masonryColsFor(width) {
        return width <= MASONRY_BP_TWO ? 2 : 3;
    }
    // Pure placement: ratios (height/width) and width in; boxes out. Images request one track.
    // Video callers may request a wider span; each span sits at the shortest adjacent track.
    function masonryPlace(ratios, width, opts) {
        const gap = (opts && opts.gap != null) ? opts.gap : MASONRY_GAP;
        const want = (opts && opts.cols) || masonryColsFor(width);
        const spansIn = (opts && opts.spans) || [];
        const videoItems = (opts && opts.videoItems) || [];
        const maxVideoHeight = +(opts && opts.maxVideoHeight) || 0;
        const spanOf0 = i => Math.max(1, Math.min(want, Math.floor(+spansIn[i]) || 1));
        const pairs = want > 2 && ratios.length > 1 && ratios.every((_, i) => spanOf0(i) >= 2);
        const spanOf = pairs ? () => 1 : spanOf0;
        let needed = 0;
        for (let i = 0; i < ratios.length; i++) needed += spanOf(i);
        const cols = pairs ? 2 : Math.max(1, Math.min(want, needed || 1));
        if (pairs) {
            const colW = Math.max(0, (width - gap * (cols - 1)) / cols);
            const heights = new Array(cols).fill(0);
            let rowTop = 0;
            const boxes = ratios.map((ratio, i) => {
                const col = i % 2;
                if (col === 0 && i > 0) rowTop = Math.max(heights[0], heights[1]);
                const naturalH = Math.max(1, Math.round(colW * (ratio > 0 ? ratio : MASONRY_PH_RELH)));
                const h = videoItems[i] && maxVideoHeight ? Math.min(naturalH, maxVideoHeight) : naturalH;
                heights[col] = rowTop + h + gap;
                return { col, span: 1, x: Math.round(col * (colW + gap)), y: Math.round(rowTop), w: Math.round(colW), h };
            });
            return { cols, colW, boxes, height: Math.max(0, Math.round(Math.max.apply(null, heights) - gap)) };
        }
        const placed = masonryPlaceIn(ratios, cols, width, gap, spanOf, videoItems, maxVideoHeight);
        if (!(opts && opts.cols) && cols > 2 && placed.emptyCol) {
            return masonryPlaceIn(ratios, cols - 1, width, gap, spanOf, videoItems, maxVideoHeight).out;
        }
        return placed.out;
    }
    // Shortest adjacent track placement. Equal heights tie to the left for stable output.
    function masonryPlaceIn(ratios, cols, width, gap, spanOf, videoItems, maxVideoHeight) {
        const colW = Math.max(0, (width - gap * (cols - 1)) / cols);
        const heights = new Array(cols).fill(0);
        const boxes = ratios.map((ratio, i) => {
            const span = Math.min(spanOf(i), cols);
            let col = 0, top = Infinity;
            for (let start = 0; start + span <= cols; start++) {
                let candidateTop = 0;
                for (let j = start; j < start + span; j++) candidateTop = Math.max(candidateTop, heights[j]);
                if (candidateTop < top - 0.5) { top = candidateTop; col = start; }
            }
            const w = colW * span + gap * (span - 1);
            const naturalH = Math.max(1, Math.round(w * (ratio > 0 ? ratio : MASONRY_PH_RELH)));
            const h = videoItems[i] && maxVideoHeight ? Math.min(naturalH, maxVideoHeight) : naturalH;
            const box = { col, span, x: Math.round(col * (colW + gap)), y: Math.round(top), w: Math.round(w), h };
            for (let j = col; j < col + span; j++) heights[j] = top + h + gap;
            return box;
        });
        const height = Math.max(0, Math.round(Math.max.apply(null, heights) - gap));
        return { boxes, emptyCol: heights.some(value => value === 0), out: { cols, colW, boxes, height } };
    }
    // Landscape player boxes may span two tracks. Images always use one track.
    function masonryVideoSpan(relH) {
        return (relH > 0 && relH < 1) ? 2 : 1;
    }

    const masonryState = new WeakMap();    // container -> { width, getRatio, getSpan, getIsVideo, gap }
    let masonryRO = null, masonRaf = 0, masonDirty = new Set();
    let masonryCapProbe = null;
    // CSS custom properties retain `min(70vh, 750px)` as text; a computed height resolves it to pixels.
    function masonryMediaHeight() {
        if (typeof getComputedStyle !== 'function') return 0;
        if (!masonryCapProbe) {
            masonryCapProbe = document.createElement('i');
            masonryCapProbe.setAttribute('aria-hidden', 'true');
            masonryCapProbe.style.cssText = 'position:fixed;left:-10000px;top:0;width:0;height:var(--smg-media-h);visibility:hidden;pointer-events:none;contain:strict;';
            (document.documentElement || document.body).appendChild(masonryCapProbe);
        }
        const px = parseFloat(getComputedStyle(masonryCapProbe).height);
        return Number.isFinite(px) ? px : 0;
    }
    function masonryObserver() {
        if (masonryRO || typeof ResizeObserver === 'undefined') return masonryRO;
        masonryRO = trackObserver(new ResizeObserver(entries => {
            entries.forEach(en => {
                const st = masonryState.get(en.target);
                if (!st) return;
                const w = Math.round(en.contentRect.width);
                if (w === st.width) return;   // a height change (our own write) or nothing new
                st.width = w;
                masonryLayout(en.target);     // width is known here: lay out now, no extra frame of a stale grid
            });
        }));
        return masonryRO;
    }
    // registers a container (idempotent). opts.getRatio(item) -> height/width of that item;
    // opts.getSpan(item) -> columns it wants (default 1); opts.getIsVideo(item) opts into the post video cap.
    function masonryMount(container, opts) {
        if (!container) return;
        let st = masonryState.get(container);
        if (!st) {
            st = { width: 0 };
            masonryState.set(container, st);
            container.classList.add('smg-mason');
            const ro = masonryObserver();
            if (ro) ro.observe(container);
        }
        st.getRatio = (opts && opts.getRatio) || st.getRatio || (() => MASONRY_PH_RELH);
        st.getSpan = (opts && opts.getSpan) || st.getSpan || null;
        st.getIsVideo = (opts && opts.getIsVideo) || st.getIsVideo || null;
        st.gap = (opts && opts.gap != null) ? opts.gap : (st.gap != null ? st.gap : MASONRY_GAP);
        masonrySchedule(container);
    }
    function masonryUnmount(container) {
        if (!container || !masonryState.has(container)) return;
        masonryState.delete(container);
        masonDirty.delete(container);
        if (masonryRO) masonryRO.unobserve(container);
    }
    // Removes every inline value the engine owns before a group returns to document flow.
    function masonryDissolve(container, items) {
        if (!container) return;
        const clearItem = item => {
            if (!item || item.nodeType !== 1) return;
            const owned = [item].concat(Array.from(item.querySelectorAll ? item.querySelectorAll('[data-smg-gridded], .smg-mason-capped') : []));
            owned.forEach(el => {
                ['position', 'top', 'right', 'bottom', 'left', 'transform', 'translate', 'width', 'height', '--smg-mason-video-w'].forEach(prop => el.style.removeProperty(prop));
                delete el._smgMason;
                delete el.dataset.smgGridded;
                el.classList.remove('smg-mason-capped');
            });
        };
        masonryUnmount(container);
        (items || Array.from(container.children)).forEach(clearItem);
        ['height', '--smg-mcols'].forEach(prop => container.style.removeProperty(prop));
        ['smg-mason', 'smg-mason-capped'].forEach(name => container.classList.remove(name));
        ['smgCols', 'smgRelayoutDone'].forEach(name => delete container.dataset[name]);
    }
    // ratio changed / item added or removed -> one rAF for every dirty container
    function masonrySchedule(container) {
        if (!container || !masonryState.has(container)) return;
        masonDirty.add(container);
        if (masonRaf) return;
        masonRaf = requestAnimationFrame(() => {
            masonRaf = 0;
            const list = Array.from(masonDirty); masonDirty = new Set();
            // READS first (only containers that never got a width from the observer), then WRITES
            list.forEach(c => { const st = masonryState.get(c); if (st && !st.width && c.isConnected) st.width = Math.round(c.clientWidth || 0); });
            list.forEach(c => { if (c.isConnected) masonryLayout(c); });
        });
    }
    // writes only: positions from the cached width. A hidden container (width 0, e.g. a closed
    // spoiler) keeps its structure and is laid out when the observer reports a real width.
    function masonryLayout(container) {
        const st = masonryState.get(container);
        if (!st) return null;
        const items = Array.prototype.filter.call(container.children, c => c.nodeType === 1);
        const ratios = items.map(it => { try { return st.getRatio(it); } catch (e) { return MASONRY_PH_RELH; } });
        const spans = st.getSpan ? items.map((it, i) => { try { return st.getSpan(it, ratios[i]); } catch (e) { return 1; } }) : null;
        const videoItems = st.getIsVideo ? items.map(it => { try { return !!st.getIsVideo(it); } catch (e) { return false; } }) : null;
        const maxVideoHeight = videoItems && videoItems.some(Boolean) ? masonryMediaHeight() : 0;
        const res = masonryPlace(ratios, st.width, { gap: st.gap, spans, videoItems, maxVideoHeight });
        if (container.dataset.smgCols !== String(res.cols)) container.dataset.smgCols = res.cols;
        if (!st.width) return res;
        items.forEach((it, i) => {
            const b = res.boxes[i];
            const naturalH = Math.max(1, Math.round(b.w * (ratios[i] > 0 ? ratios[i] : MASONRY_PH_RELH)));
            const capped = !!(videoItems && videoItems[i] && maxVideoHeight && naturalH > maxVideoHeight);
            it.classList.toggle('smg-mason-capped', capped);
            if (capped) it.style.setProperty('--smg-mason-video-w', Math.min(b.w, b.h / ratios[i]) + 'px');
            else it.style.removeProperty('--smg-mason-video-w');
            const key = b.x + ',' + b.y + ',' + b.w + ',' + b.h;
            if (it._smgMason === key) return;
            it._smgMason = key;
            it.style.setProperty('transform', 'translate(' + b.x + 'px,' + b.y + 'px)', 'important');
            it.style.setProperty('width', b.w + 'px', 'important');
            it.style.setProperty('height', b.h + 'px', 'important');
        });
        const hv = res.height + 'px';
        if (container.style.height !== hv) container.style.setProperty('height', hv, 'important');
        if (container.dataset.smgRelayoutDone !== '1') container.dataset.smgRelayoutDone = '1';
        return res;
    }
    // a container coming back from display:none is laid out NOW from its current width (the observer
    // reports it only after the next layout, too late for a caller that scrolls to an item right away)
    function masonryRefresh(container) {
        const st = masonryState.get(container);
        if (!st || !container.isConnected) return;
        st.width = Math.round(container.clientWidth || 0);
        masonryLayout(container);
    }
    // ratio of an image-like item: loaded pixels, then pipeline/attribute dimensions, then the placeholder
    function masonryImgRatio(img) {
        if (!img) return MASONRY_PH_RELH;
        if (img.naturalWidth && img.naturalHeight) return img.naturalHeight / img.naturalWidth;
        const m = (img.style && img.style.aspectRatio || '').match(/([\d.]+)\D+([\d.]+)/);
        if (m && +m[1] && +m[2]) return (+m[2]) / (+m[1]);
        const w = +(img.getAttribute('width') || (img.dataset && img.dataset.width) || 0);
        const h = +(img.getAttribute('height') || (img.dataset && img.dataset.height) || 0);
        if (w > 0 && h > 0) return h / w;
        return MASONRY_PH_RELH;
    }
