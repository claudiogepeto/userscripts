    // following/17b-watched-list.js
    // Owns: the followed-threads list (/watched/threads): rows, streaming of every page, ingest into the followed store.
    // Exposes: followedSet, fetchWatchedDoc, fetchAndIngestFollowed, streamAllWatchedPages, buildFilterBars.
    // Depends on: feed/06b-feed-db, thread/17a-filterbar, core/06-helpers.
    let followedSet = new Set();
    let watchedListCompleteFor = '';
    let watchedIngestFailed = false;
    let watchedSyncFlight = null;
    let watchedSyncController = null;
    let watchedIndexBooted = false;
    let watchedMutationEpoch = 0;
    let watchedSyncState = { state: 'idle', message: '', pages: 0, rows: 0, lastCompleteAt: 0, diagnostic: null };
    let watchedSyncDialog = null;
    let watchedSyncDialogTrigger = null;
    const WATCHED_INDEX_MAX_PAGES = 200;
    function watchedIndexAccountScope() {
        const userId = (document.documentElement.getAttribute('data-user-id') || '').trim();
        if (/^\d+$/.test(userId)) return 'id-' + userId;
        if (!isLoggedIn()) return 'guest';
        const userLink = document.querySelector('.p-navgroup-link--user');
        const identity = [
            userId,
            userLink && userLink.getAttribute('href') || '',
            userLink && userLink.querySelector('img') && userLink.querySelector('img').getAttribute('src') || '',
        ].join('|');
        if (identity !== '||') {
            let hash = 2166136261;
            for (let i = 0; i < identity.length; i++) hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619);
            return 'profile-' + (hash >>> 0).toString(36);
        }
        const storageKey = 'smg-watched-account:' + location.hostname.toLowerCase();
        try {
            let token = sessionStorage.getItem(storageKey);
            if (!token) {
                token = 'session-' + Math.random().toString(36).slice(2, 12);
                sessionStorage.setItem(storageKey, token);
            }
            return token;
        } catch (_) {
            return 'session-' + Math.random().toString(36).slice(2, 12);
        }
    }
    const watchedIndexSite = () => location.hostname.toLowerCase() + '|' + watchedIndexAccountScope();
    const watchedIndexMetaKey = site => 'watched-index:' + site;

    function invalidateWatchedIndexSnapshot() {
        watchedMutationEpoch++;
        const site = watchedIndexSite();
        const key = watchedIndexMetaKey(site);
        return dbMetaGet(key).then(snapshot => {
            if (!snapshot || !snapshot.complete) return false;
            return dbMetaSet(key, Object.assign({}, snapshot, { complete: false, invalidatedAt: Date.now() })).then(() => {
                watchedStatus(i18n('Partial list: some followed pages may not be loaded.'), 'partial', true);
                document.dispatchEvent(new CustomEvent('smg:watched-index-invalidated'));
                return true;
            });
        }).catch(() => false);
    }

    function drainWatchedThreads() {
        const site = watchedIndexSite();
        return dbMetaGet(watchedIndexMetaKey(site)).then(snapshot => {
            if (snapshot && snapshot.complete && snapshot.generation) {
                return renderWatchedSnapshot(snapshot).then(rendered => rendered
                    ? { complete: true, cached: true, pages: snapshot.pageCount || 0, rows: snapshot.rowCount || 0 }
                    : { complete: false, cached: false, pages: 0, rows: 0 });
            }
            return watchedSyncFlight || { complete: false, cached: false, pages: 0, rows: 0 };
        }).catch(() => ({ complete: false, cached: false, pages: 0, rows: 0 }));
    }

    function watchedListContainer() {
        return document.querySelector('.structItemContainer-group.js-threadList')
            || document.querySelector('.structItemContainer.smg-tl-grid')
            || document.querySelector('.structItemContainer');
    }

    function watchedSyncIsActive() { return watchedSyncState.state === 'loading'; }

    function ensureWatchedSyncDialog() {
        if (watchedSyncDialog) return watchedSyncDialog;
        const dialog = document.createElement('dialog');
        dialog.id = 'smg-watched-sync-modal';
        dialog.className = 'smg-watched-sync-modal';
        dialog.setAttribute('aria-labelledby', 'smg-watched-sync-title');
        dialog.setAttribute('aria-describedby', 'smg-watched-sync-message');
        dialog.innerHTML = '<div class="smg-wsync-head"><h2 id="smg-watched-sync-title"></h2><button type="button" class="smg-wsync-close" aria-label="' + i18n('Close') + '">' + ICONS.close + '</button></div>'
            + '<div class="smg-wsync-body"><p id="smg-watched-sync-message" role="status" aria-live="polite" aria-atomic="true"></p><progress class="smg-wsync-progress"></progress></div>'
            + '<div class="smg-wsync-actions"><button type="button" class="smg-wsync-background"></button><button type="button" class="smg-wsync-retry" hidden></button><button type="button" class="smg-wsync-cancel"></button></div>';
        document.body.appendChild(dialog);
        const close = () => closeWatchedSyncDialog();
        dialog.querySelector('.smg-wsync-close').addEventListener('click', close);
        dialog.querySelector('.smg-wsync-background').addEventListener('click', close);
        dialog.querySelector('.smg-wsync-retry').addEventListener('click', () => syncWatchedThreads(true));
        dialog.querySelector('.smg-wsync-cancel').addEventListener('click', cancelWatchedSync);
        dialog.addEventListener('cancel', event => { event.preventDefault(); closeWatchedSyncDialog(); });
        dialog.addEventListener('click', event => {
            if (event.target === dialog) {
                const rect = dialog.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeWatchedSyncDialog();
            }
        });
        watchedSyncDialog = dialog;
        return dialog;
    }

    function openWatchedSyncDialog(trigger) {
        const dialog = ensureWatchedSyncDialog();
        if (dialog.open) return;
        watchedSyncDialogTrigger = trigger || document.activeElement;
        dialog.showModal();
        smgModalOpen(dialog, () => closeWatchedSyncDialog(true));
    }

    function closeWatchedSyncDialog(fromPop) {
        const dialog = watchedSyncDialog;
        if (!dialog || !dialog.open) return;
        if (!fromPop && !smgModalClose(dialog)) return;
        dialog.close();
        const trigger = watchedSyncDialogTrigger;
        watchedSyncDialogTrigger = null;
        if (trigger && trigger.isConnected && typeof trigger.focus === 'function') trigger.focus({ preventScroll: true });
    }

    function cancelWatchedSync() {
        if (watchedSyncController && !watchedSyncController.signal.aborted) watchedSyncController.abort();
    }

    function renderWatchedSyncDialog() {
        const dialog = watchedSyncDialog;
        if (!dialog) return;
        const active = watchedSyncIsActive();
        dialog.querySelector('#smg-watched-sync-title').textContent = active ? i18n('Syncing followed threads') : i18n('Followed threads sync');
        dialog.querySelector('#smg-watched-sync-message').textContent = watchedSyncState.message || i18n('Sync has not run yet.');
        const progress = dialog.querySelector('.smg-wsync-progress');
        progress.hidden = !active;
        if (active) progress.removeAttribute('value');
        const cancel = dialog.querySelector('.smg-wsync-cancel');
        cancel.hidden = !active;
        cancel.textContent = i18n('Cancel sync');
        const retry = dialog.querySelector('.smg-wsync-retry');
        retry.hidden = active || watchedSyncState.state === 'complete' || watchedSyncState.state === 'idle';
        retry.textContent = i18n('Retry sync');
        const background = dialog.querySelector('.smg-wsync-background');
        background.textContent = i18n(active ? 'Continue in background' : 'Close');
        background.hidden = !active;
        const close = dialog.querySelector('.smg-wsync-close');
        close.hidden = active;
    }

    function watchedSyncInfo() {
        return dbMetaGet(watchedIndexMetaKey(watchedIndexSite())).then(snapshot => ({
            state: watchedSyncState.state,
            message: watchedSyncState.message,
            pages: watchedSyncState.pages,
            rows: watchedSyncState.rows,
            diagnostic: watchedSyncState.diagnostic,
            complete: !!(snapshot && snapshot.complete),
            syncedAt: snapshot && snapshot.complete ? snapshot.syncedAt : 0,
            rowCount: snapshot && snapshot.complete ? snapshot.rowCount : null,
        })).catch(() => ({ state: watchedSyncState.state, message: watchedSyncState.message, pages: 0, rows: 0, complete: false, syncedAt: 0, rowCount: null }));
    }

    function watchedStatus(message, state, retry, progress) {
        watchedSyncState = Object.assign({}, watchedSyncState, progress || {}, { state, message });
        if (state === 'complete') watchedSyncState.lastCompleteAt = Date.now();
        if (state === 'loading') openWatchedSyncDialog();
        renderWatchedSyncDialog();
        document.dispatchEvent(new CustomEvent('smg:watched-sync', { detail: Object.assign({}, watchedSyncState) }));
    }

    function hideWatchedPagination() {
        document.documentElement.classList.add('smg-watched-no-pager');
        document.querySelectorAll('.pageNavWrapper, .pageNav, nav.pageNavWrapper').forEach(node => {
            node.style.setProperty('display', 'none', 'important');
        });
        document.querySelectorAll('#smg-post-goto, #smg-mobile-page-btn, #smg-mobile-page-pop').forEach(node => {
            node.hidden = true;
            node.style.setProperty('display', 'none', 'important');
        });
    }

    function parseWatchedRow(html) {
        if (!html || typeof html !== 'string') return null;
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const row = doc.querySelector('.structItem--thread');
        if (!row) return null;
        row.querySelectorAll('.smg-thread-unwatch-btn').forEach(node => node.remove());
        row.querySelectorAll('.smg-card-new').forEach(node => node.remove());
        const cardTags = row.querySelector('.smg-card-tags');
        if (cardTags) {
            const title = cardTags.parentElement;
            const track = cardTags.querySelector('.smg-card-tags-track');
            if (title && track) Array.from(track.children).forEach(node => title.insertBefore(node, cardTags));
            cardTags.remove();
        }
        row.removeAttribute('data-smg-tl');
        row.removeAttribute('data-smg-decorated');
        row.removeAttribute('data-smg-decorated-ready');
        row.querySelectorAll('script, iframe, object, embed, form').forEach(node => node.remove());
        row.querySelectorAll('*').forEach(node => Array.from(node.attributes).forEach(attr => {
            if (/^on/i.test(attr.name) || ((attr.name === 'href' || attr.name === 'src') && /^\s*javascript:/i.test(attr.value))) {
                node.removeAttribute(attr.name);
            }
        }));
        return document.importNode(row, true);
    }

    let watchedVirtual = null;
    let watchedVirtualFrame = 0;
    let watchedVirtualResize = null;
    let watchedVirtualEventsBound = false;
    const WATCHED_VIRTUAL_OVERSCAN = 2;

    function watchedVirtualMeta(record) {
        if (record._virtualMeta) return record._virtualMeta;
        const doc = new DOMParser().parseFromString(record.html || '', 'text/html');
        const row = doc.querySelector('.structItem--thread');
        if (!row) return (record._virtualMeta = { title: '', author: '', tags: [], badges: [], values: {} });
        const titleLink = row.querySelector('.structItem-title a[href*="/threads/"], .structItem-title a');
        const title = (titleLink && titleLink.textContent || '').replace(/\s+/g, ' ').trim();
        const author = (row.querySelector('.structItem-parts .username, .username')?.textContent || '').replace(/\s+/g, ' ').trim();
        const badges = extractRowBadges(row).map(badge => Object.assign({}, badge));
        const tags = badges.map(badge => normalizeTag(badge.name)).filter(Boolean);
        const latestTime = row.querySelector('.structItem-cell--latest time, .structItem-latestDate');
        const firstTime = row.querySelector('.structItem-startDate time');
        const counts = Array.from(row.querySelectorAll('.structItem-cell--meta .pairs dd')).map(el => parseInt((el.textContent || '').replace(/[^\d]/g, ''), 10) || 0);
        const reactions = row.querySelector('.structItem-reactions .reactionScore, .structItem-cell--meta .reactionScore');
        const number = value => parseInt(String(value || '').replace(/[^\d]/g, ''), 10) || 0;
        return (record._virtualMeta = {
            title: normalizeTag(title), author: normalizeTag(author), tags, badges,
            values: {
                last_post_date: timeTs(latestTime), post_date: timeTs(firstTime), title: normalizeTag(title),
                reply_count: counts[0] || 0, view_count: counts[1] || 0, first_post_reaction_score: number(reactions && reactions.textContent),
            },
        });
    }

    function watchedVirtualColumns(state) {
        if (!document.documentElement.classList.contains('smg-tv-grid')) return 1;
        const style = getComputedStyle(state.container);
        const columns = (style.gridTemplateColumns || '').split(/\s+/).filter(Boolean).length;
        if (columns > 1) return columns;
        const width = state.container.clientWidth || window.innerWidth || 390;
        return Math.max(1, Math.min(6, Math.floor((width + 14) / (215 + 14))));
    }

    function watchedVirtualBuildRows(state) {
        state.columns = watchedVirtualColumns(state);
        if (state.lastColumns && state.lastColumns !== state.columns) state.heights.clear();
        state.lastColumns = state.columns;
        const grid = state.columns > 1;
        const style = getComputedStyle(state.container);
        const cssGap = parseFloat(style.rowGap || style.gap) || 0;
        state.gap = grid ? cssGap || 14 : cssGap;
        state.estimate = grid ? (window.innerWidth <= 600 ? 300 : 450) : 163;
        state.rows = [];
        state.prefix = [0];
        for (let start = 0; start < state.filtered.length; start += state.columns) {
            const indices = state.filtered.slice(start, start + state.columns);
            let height = state.estimate;
            indices.forEach(index => { height = Math.max(height, state.heights.get(state.records[index].path) || 0); });
            state.rows.push({ indices, height });
            state.prefix.push(state.prefix[state.prefix.length - 1] + height + state.gap);
        }
        if (state.prefix.length > 1) state.prefix[state.prefix.length - 1] -= state.gap;
    }

    function watchedVirtualCaptureAnchor(state) {
        if (!state || !state.rows.length) return null;
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
        const containerTop = state.container.getBoundingClientRect().top;
        const offset = Math.max(0, scrollY - (containerTop + scrollY));
        let lo = 0, hi = state.rows.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (state.prefix[mid] <= offset) lo = mid; else hi = mid - 1;
        }
        const row = state.rows[lo];
        const record = row && state.records[row.indices[0]];
        return record ? { path: record.path, viewportTop: containerTop + state.prefix[lo], scrollY } : null;
    }

    function watchedVirtualSchedule() {
        if (watchedVirtualFrame) return;
        watchedVirtualFrame = requestAnimationFrame(() => {
            watchedVirtualFrame = 0;
            if (watchedVirtual) watchedVirtualRender(watchedVirtual);
        });
    }

    function watchedVirtualBindEvents() {
        if (watchedVirtualEventsBound) return;
        watchedVirtualEventsBound = true;
        window.addEventListener('scroll', watchedVirtualSchedule, { passive: true });
        window.addEventListener('resize', () => {
            if (!watchedVirtual) return;
            const anchor = watchedVirtualCaptureAnchor(watchedVirtual);
            watchedVirtualRender(watchedVirtual, anchor);
        }, { passive: true });
        document.addEventListener('focusin', watchedVirtualSchedule);
        document.addEventListener('focusout', () => setTimeout(watchedVirtualSchedule, 0));
        document.addEventListener('smg:page', () => {
            if (watchedVirtualResize && watchedVirtual) {
                watchedVirtualResize.unobserve(watchedVirtual.container);
                watchedVirtual.container.querySelectorAll('.structItem--thread[data-smg-watched-path]').forEach(node => watchedVirtualResize.unobserve(node));
            }
            watchedVirtual = null;
            if (watchedVirtualFrame) cancelAnimationFrame(watchedVirtualFrame);
            watchedVirtualFrame = 0;
        });
    }

    function watchedVirtualRender(state, preserveAnchor) {
        if (!state || !state.container.isConnected) return;
        const anchor = preserveAnchor || null;
        watchedVirtualBuildRows(state);
        const rows = state.rows;
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
        const containerTop = state.container.getBoundingClientRect().top + scrollY;
        const offset = Math.max(0, scrollY - containerTop);
        let firstRow = 0;
        while (firstRow + 1 < state.prefix.length && state.prefix[firstRow + 1] < offset) firstRow++;
        let lastRow = firstRow;
        const visibleEnd = offset + (window.innerHeight || 800);
        while (lastRow + 1 < rows.length && state.prefix[lastRow + 1] < visibleEnd) lastRow++;
        firstRow = Math.max(0, firstRow - WATCHED_VIRTUAL_OVERSCAN);
        lastRow = Math.min(rows.length - 1, lastRow + WATCHED_VIRTUAL_OVERSCAN);

        const activeRow = document.activeElement && document.activeElement.closest && document.activeElement.closest('.structItem--thread[data-smg-watched-path]');
        if (activeRow) {
            const activeIndex = state.filtered.findIndex(index => state.records[index].path === activeRow.dataset.smgWatchedPath);
            if (activeIndex >= 0) {
                const rowIndex = Math.floor(activeIndex / state.columns);
                firstRow = Math.min(firstRow, rowIndex);
                lastRow = Math.max(lastRow, rowIndex);
            }
        }

        const needed = [];
        for (let r = firstRow; r <= lastRow; r++) if (rows[r]) needed.push(...rows[r].indices);
        const neededPaths = new Set(needed.map(index => state.records[index].path));
        if (!state.topSpacer) {
            state.topSpacer = document.createElement('div');
            state.bottomSpacer = document.createElement('div');
            [state.topSpacer, state.bottomSpacer].forEach(spacer => {
                spacer.className = 'smg-watched-virtual-spacer';
                spacer.setAttribute('aria-hidden', 'true');
                spacer.style.gridColumn = '1 / -1';
                spacer.style.pointerEvents = 'none';
            });
            state.empty = document.createElement('div');
            state.empty.className = 'smg-watched-empty';
            state.empty.textContent = i18n('No matching threads found.');
            state.empty.setAttribute('role', 'status');
        }

        state.container.querySelectorAll('.structItem--thread:not([data-smg-watched-path])').forEach(node => node.remove());
        const existing = new Map(Array.from(state.container.querySelectorAll('.structItem--thread[data-smg-watched-path]')).map(node => [node.dataset.smgWatchedPath, node]));
        existing.forEach((node, path) => {
            if (neededPaths.has(path) || node === activeRow) return;
            if (watchedVirtualResize) watchedVirtualResize.unobserve(node);
            node.remove();
        });
        state.topSpacer.style.height = (rows.length ? state.prefix[firstRow] || 0 : 0) + 'px';
        state.bottomSpacer.style.height = (rows.length ? Math.max(0, state.prefix[rows.length] - (state.prefix[lastRow + 1] || 0)) : 0) + 'px';
        if (state.topSpacer.parentElement !== state.container) state.container.insertBefore(state.topSpacer, state.container.firstChild);
        if (state.bottomSpacer.parentElement !== state.container) state.container.appendChild(state.bottomSpacer);

        let cursor = state.topSpacer.nextSibling;
        needed.forEach(index => {
            const record = state.records[index];
            let node = existing.get(record.path);
            if (!node) {
                node = parseWatchedRow(record.html);
                if (!node) return;
                node.dataset.smgWatchedPath = record.path;
                decorateWatchedThreadRow(node);
            }
            if (node !== cursor) state.container.insertBefore(node, cursor || state.bottomSpacer);
            cursor = node.nextSibling;
            if (watchedVirtualResize) watchedVirtualResize.observe(node);
        });
        if (state.filtered.length) {
            state.empty.remove();
            if (state.bottomSpacer.parentElement !== state.container || state.container.lastChild !== state.bottomSpacer) state.container.appendChild(state.bottomSpacer);
        } else {
            state.empty.hidden = !state.records.length;
            if (state.empty.parentElement !== state.container) state.container.insertBefore(state.empty, state.bottomSpacer);
            state.container.appendChild(state.bottomSpacer);
        }
        state.container.dataset.smgWatchedGeneration = state.generation;
        if (anchor) {
            const index = state.filtered.find(i => state.records[i].path === anchor.path);
            if (index != null) {
                const rowIndex = Math.floor(state.filtered.indexOf(index) / state.columns);
                const newTop = state.container.getBoundingClientRect().top + (state.prefix[rowIndex] || 0);
                window.scrollTo(0, Math.max(0, anchor.scrollY + newTop - anchor.viewportTop));
            }
        }
    }

    function watchedVirtualSetFilter(query, tags, options) {
        const state = watchedVirtual;
        if (!state) return 0;
        const resetToTop = !!(options && options.scrollToTop);
        const anchor = resetToTop ? null : watchedVirtualCaptureAnchor(state);
        state.query = normalizeTag(query || '');
        state.tags = new Set(tags || []);
        state.filtered = state.records.map((record, index) => ({ record, index })).filter(({ record }) => {
            const meta = watchedVirtualMeta(record);
            const badgeMatch = !state.tags.size || meta.tags.some(tag => state.tags.has(tag));
            const queryMatch = !state.query || meta.title.includes(state.query) || meta.author.includes(state.query) || meta.tags.some(tag => tag.includes(state.query));
            return badgeMatch && queryMatch;
        }).map(item => item.index);
        if (resetToTop) {
            const top = state.container.getBoundingClientRect().top + (window.scrollY || document.documentElement.scrollTop || 0);
            window.scrollTo(0, Math.max(0, top));
        }
        watchedVirtualRender(state, anchor);
        return state.filtered.length;
    }

    function watchedVirtualSetSort(order, direction, options) {
        const state = watchedVirtual;
        if (!state) return;
        const resetToTop = !!(options && options.scrollToTop);
        const anchor = resetToTop ? null : watchedVirtualCaptureAnchor(state);
        state.sort = order;
        state.direction = direction || 'desc';
        state.records.sort((a, b) => {
            const va = watchedVirtualMeta(a).values[order], vb = watchedVirtualMeta(b).values[order];
            const result = typeof va === 'string' ? va.localeCompare(vb) : (va || 0) - (vb || 0);
            return (state.direction === 'desc' ? -result : result) || a.position - b.position;
        });
        watchedVirtualSetFilter(state.query, state.tags, { scrollToTop: resetToTop });
        if (typeof window.smgReapplyFilters === 'function') window.smgReapplyFilters([]);
        if (anchor) watchedVirtualRender(state, anchor);
    }

    function watchedVirtualRemove(path) {
        const state = watchedVirtual;
        if (!state || !path) return false;
        const before = state.records.length;
        state.records = state.records.filter(record => record.path !== path);
        if (state.records.length === before) return false;
        watchedVirtualSetFilter(state.query, state.tags);
        if (typeof window.smgReapplyFilters === 'function') window.smgReapplyFilters([]);
        return true;
    }

    function watchedVirtualGetBadges() {
        if (!watchedVirtual) return null;
        const counts = new Map();
        watchedVirtual.records.forEach(record => watchedVirtualMeta(record).badges.forEach(badge => {
            const key = normalizeTag(badge.name);
            if (!key) return;
            if (!counts.has(key)) counts.set(key, Object.assign({}, badge, { count: 0 }));
            counts.get(key).count++;
        }));
        return Array.from(counts.values());
    }

    function watchedVirtualCount() { return watchedVirtual ? watchedVirtual.records.length : null; }

    function watchedVirtualMount(container, records, snapshot) {
        watchedVirtualBindEvents();
        const previous = watchedVirtual && watchedVirtual.container === container ? watchedVirtual : null;
        const state = {
            container, generation: snapshot.generation, records,
            query: previous ? previous.query : '', tags: previous ? previous.tags : new Set(),
            sort: previous && previous.sort, direction: previous && previous.direction,
            heights: previous ? previous.heights : new Map(), filtered: [], rows: [], prefix: [0],
        };
        records.forEach(watchedVirtualMeta);
        if (state.sort) records.sort((a, b) => {
            const va = watchedVirtualMeta(a).values[state.sort], vb = watchedVirtualMeta(b).values[state.sort];
            const result = typeof va === 'string' ? va.localeCompare(vb) : (va || 0) - (vb || 0);
            return (state.direction === 'desc' ? -result : result) || a.position - b.position;
        });
        watchedVirtual = state;
        watchedListCompleteFor = watchedIndexSite();
        if (typeof ResizeObserver !== 'undefined') {
            if (!watchedVirtualResize) watchedVirtualResize = new ResizeObserver(entries => {
                if (!watchedVirtual) return;
                const anchor = watchedVirtualCaptureAnchor(watchedVirtual);
                let changed = false;
                entries.forEach(entry => {
                    if (entry.target === watchedVirtual.container) {
                        const width = Math.round(entry.contentRect.width);
                        if (width && width !== watchedVirtual.containerWidth) {
                            watchedVirtual.containerWidth = width;
                            changed = true;
                        }
                        return;
                    }
                    const path = entry.target.dataset.smgWatchedPath;
                    const height = Math.round(entry.contentRect.height);
                    if (path && height > 0 && Math.abs((watchedVirtual.heights.get(path) || 0) - height) > 1) {
                        watchedVirtual.heights.set(path, height);
                        changed = true;
                    }
                });
                if (changed) watchedVirtualRender(watchedVirtual, anchor);
            });
            state.containerWidth = Math.round(container.getBoundingClientRect().width) || container.clientWidth || 0;
            watchedVirtualResize.observe(container);
        }
        watchedVirtualSetFilter(state.query, state.tags);
        hideWatchedPagination();
        return true;
    }

    function renderWatchedSnapshot(snapshot) {
        const container = watchedListContainer();
        if (!container || !snapshot || !snapshot.complete || !snapshot.generation) return Promise.resolve(false);
        return dbWatchedRowsGetAll(watchedIndexSite(), snapshot.generation).then(records => {
            if (records.length !== snapshot.rowCount) return false;
            records.sort((a, b) => a.position - b.position);
            return watchedVirtualMount(container, records, snapshot);
        }).catch(() => false);
    }

    function watchedSyncDelay(signal) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, 250);
            if (signal) signal.addEventListener('abort', () => {
                clearTimeout(timer);
                reject(new Error('watched-sync-aborted'));
            }, { once: true });
        });
    }

    function syncWatchedThreads(force) {
        if (watchedSyncFlight) return watchedSyncFlight;
        const site = watchedIndexSite();
        const metaKey = watchedIndexMetaKey(site);
        const mutationEpoch = watchedMutationEpoch;
        watchedSyncController = typeof AbortController === 'function' ? new AbortController() : null;
        const signal = watchedSyncController && watchedSyncController.signal;
        const generation = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        const visited = new Set();
        const seenPaths = new Set();
        const target = sameSiteThumbTarget(navHref('watchedThreads', 'watched', 'watchedThreads2') || '/watched/threads');
        if (!target) return Promise.resolve({ complete: false, pages: 0 });
        const basePath = target.pathname.replace(/\/+$/, '') || '/';
        let requestedUrl = target.href;
        let position = 0;
        let pages = 0;
        let rowCount = 0;
        let requestedPage = 1;
        let fetchDiagnostic = null;
        let lastAnnouncedPage = 0;
        const recordFetchDiagnostic = detail => {
            if (!detail) { fetchDiagnostic = null; return; }
            const attempts = fetchDiagnostic && fetchDiagnostic.page === detail.page
                ? fetchDiagnostic.attempts.slice() : [];
            attempts.push({ stage: detail.stage, reason: detail.reason });
            fetchDiagnostic = Object.assign({}, detail, { attempts });
        };
        watchedIngestFailed = false;
        hideWatchedPagination();
        watchedStatus(i18n('Loading all followed pages…'), 'loading', false, { diagnostic: null });

        const collect = doc => {
            if (signal && signal.aborted) return Promise.reject(new Error('watched-sync-aborted'));
            if (!watchedDocHasList(doc)) {
                if (fetchDiagnostic && fetchDiagnostic.reason === 'no-js-placeholder'
                    && requestedPage > 1 && requestedPage === lastAnnouncedPage) {
                    return confirmWatchedTerminalPage(requestedUrl, requestedPage, signal).then(confirmation => {
                        if (confirmation.confirmed) {
                            recordFetchDiagnostic(null);
                            const emptyDoc = new DOMParser().parseFromString(
                                '<div class="smg-watched-confirmed-empty"></div>', 'text/html');
                            return collect(emptyDoc);
                        }
                        recordFetchDiagnostic({
                            page: requestedPage,
                            stage: 'terminal-confirmation',
                            reason: confirmation.reason,
                        });
                        return Promise.reject(Object.assign(new Error('watched-list-response-unrecognized'), {
                            diagnostic: fetchDiagnostic,
                        }));
                    });
                }
                const failure = fetchDiagnostic || { stage: 'parse-list', page: requestedPage, reason: 'list-markup-missing' };
                return Promise.reject(Object.assign(new Error('watched-list-response-unrecognized'), { diagnostic: failure }));
            }
            pages++;
            watchedStatus(i18n('Loading all followed pages…') + ' ' + pages, 'loading', false, { pages, rows: rowCount });
            const rows = Array.from(doc.querySelectorAll('.structItem--thread'));
            const cacheRows = [];
            rows.forEach(row => {
                const title = row.querySelector('.structItem-title a[href*="/threads/"]');
                if (!title) return;
                const path = canonicalThreadPath(title.getAttribute('href'));
                if (!path || seenPaths.has(path)) return;
                seenPaths.add(path);
                const latest = latestThreadPostLink(row);
                const latestId = thumbPostKey(sameSiteThumbTarget(latest && latest.getAttribute('href'))).replace(/^p:/, '');
                cacheRows.push({
                    key: site + '|' + generation + '|' + path,
                    site, generation, path,
                    latest_post_id: latestId,
                    thumbnail_url: threadThumbUrl(row) || '',
                    position: position++,
                    html: row.outerHTML,
                });
                rowCount++;
            });
            const nextLink = doc.querySelector('.pageNav-jump--next, .pageNavSimple-el--next, a[rel="next"]');
            const next = nextLink && sameSiteThumbTarget(nextLink.getAttribute('href'));
            const explicitEmpty = watchedDocHasExplicitEmptyState(doc);
            if (!rowCount && !rows.length && !nextLink && !explicitEmpty) {
                throw new Error('watched-empty-list-unconfirmed');
            }
            lastAnnouncedPage = Math.max(lastAnnouncedPage, watchedAnnouncedLastPage(doc));
            return Promise.all([
                ingestWatchedPageToFollowed(doc),
                dbWatchedRowsPutBatch(cacheRows),
            ]).then(() => {
                if (watchedIngestFailed) throw new Error('watched-index-write-failed');
                if (!next) {
                    if (nextLink) throw new Error('watched-next-link-invalid');
                    return { complete: true };
                }
                if ((next.pathname !== basePath && !next.pathname.startsWith(basePath + '/')) || visited.has(next.href)) {
                    throw new Error('watched-next-link-invalid');
                }
                if (pages >= WATCHED_INDEX_MAX_PAGES) throw new Error('watched-index-page-limit');
                visited.add(next.href);
                requestedPage = pages + 1;
                requestedUrl = next.href;
                return watchedSyncDelay(signal)
                    .then(() => fetchWatchedDoc({
                        url: next.href, signal, pageNumber: requestedPage,
                        onDiagnostic: recordFetchDiagnostic,
                    }))
                    .then(collect);
            });
        };

        const currentPage = Number(new URL(location.href).searchParams.get('page') || 1);
        const isFirstNativePage = !Number.isFinite(currentPage) || currentPage <= 1
            ? !/\/page-\d+(?:\/|$)/.test(location.pathname)
            : false;
        const container = watchedListContainer();
        const showingSavedSnapshot = !!(container && container.dataset.smgWatchedGeneration);
        const initialDoc = isFirstNativePage && !showingSavedSnapshot && location.pathname.replace(/\/$/, '') === basePath
            ? Promise.resolve(document)
            : fetchWatchedDoc({
                signal, pageNumber: requestedPage,
                onDiagnostic: recordFetchDiagnostic,
            });
        watchedSyncFlight = initialDoc.then(collect).then(({ complete }) => {
            if (!complete) throw new Error('watched-index-incomplete');
            if (mutationEpoch !== watchedMutationEpoch) throw new Error('watched-index-invalidated-during-sync');
            const snapshot = { complete: true, generation, rowCount, pageCount: pages, syncedAt: Date.now() };
            return dbWatchedRowsGetAll(site, generation).then(rows => {
                if (rows.length !== rowCount) throw new Error('watched-index-row-count-mismatch');
                return dbMetaSet(metaKey, snapshot);
            }).then(() => dbMetaGet(metaKey)).then(saved => {
                if (!saved || saved.generation !== generation || saved.rowCount !== rowCount || !saved.complete) throw new Error('watched-index-marker-failed');
                return (onWatchedPage() ? renderWatchedSnapshot(snapshot) : Promise.resolve(true)).then(rendered => {
                    if (!rendered) throw new Error('watched-index-render-failed');
                    return dbWatchedRowsKeepGeneration(site, generation);
                }).then(() => {
                    watchedListCompleteFor = site;
                    watchedStatus(i18n('All followed pages are loaded.') + ' ' + rowCount, 'complete', false, { pages, rows: rowCount });
                    return { complete: true, pages, rows: rowCount };
                });
            });
        }).catch(error => {
            const aborted = !!(signal && signal.aborted);
            const diagnostic = error && error.diagnostic || fetchDiagnostic || {
                stage: 'sync', page: requestedPage,
                reason: error && error.message || 'unknown-error',
            };
            if (!aborted) console.warn('[SMG] Followed list sync incomplete:',
                'stage=' + diagnostic.stage, 'page=' + diagnostic.page, 'reason=' + diagnostic.reason,
                'attempts=' + JSON.stringify(diagnostic.attempts || []));
            const message = watchedListCompleteFor === site
                ? i18n('Sync failed; the last complete saved list is shown.')
                : (aborted ? i18n('Sync paused; cached results are shown.') : i18n('Partial list: some followed pages may not be loaded.'));
            const diagnosticLabel = diagnostic.reason === 'no-js-placeholder'
                ? (IS_PT ? 'o servidor retornou um aviso de JavaScript' : 'the server returned a JavaScript placeholder')
                : diagnostic.reason === 'list-markup-missing'
                    ? (IS_PT ? 'a resposta não trouxe a lista' : 'the response did not contain the list')
                    : diagnostic.reason;
            const diagnosticMessage = aborted ? '' : (IS_PT
                ? ' (página ' + diagnostic.page + ': ' + diagnosticLabel + ')'
                : ' (page ' + diagnostic.page + ': ' + diagnosticLabel + ')');
            watchedStatus(message + diagnosticMessage, aborted ? 'partial' : 'error', !aborted, { pages, rows: rowCount, diagnostic: aborted ? null : diagnostic });
            return { complete: false, pages, rows: rowCount };
        }).then(result => {
            watchedSyncFlight = null;
            watchedSyncController = null;
            return result;
        });
        return watchedSyncFlight;
    }

    function bootWatchedIndex() {
        if (watchedIndexBooted || !onWatchedPage()) return;
        watchedIndexBooted = true;
        hideWatchedPagination();
        const site = watchedIndexSite();
        dbMetaGet(watchedIndexMetaKey(site)).then(snapshot => {
            if (!snapshot || !snapshot.complete || !snapshot.generation) {
                watchedStatus(i18n('Loading all followed pages…'), 'loading', false);
                return syncWatchedThreads();
            }
            return renderWatchedSnapshot(snapshot).then(rendered => {
                if (!rendered) {
                    watchedStatus(i18n('Partial list: some followed pages may not be loaded.'), 'error', true);
                    return syncWatchedThreads(true);
                }
                watchedStatus(i18n('All followed pages are loaded.') + ' ' + snapshot.rowCount, 'complete', false);
                return true;
            });
        }).catch(() => {
            watchedStatus(i18n('Partial list: some followed pages may not be loaded.'), 'error', true);
        });
    }

    document.addEventListener('smg:page', () => {
        if (watchedSyncController) watchedSyncController.abort();
        watchedIndexBooted = false;
        isStreamingWatched = false;
    });
    window.addEventListener('pagehide', () => { if (watchedSyncController) watchedSyncController.abort(); });
    dbFollowedGetAll().then(list => {
        if (Array.isArray(list)) {
            list.forEach(it => { if (it && it.path) followedSet.add(canonicalThreadPath(it.path)); });
            document.querySelectorAll('.structItem--thread').forEach(row => {
                const btn = row.querySelector('.smg-thread-unwatch-btn');
                if (!btn) return;
                const titleA = row.querySelector('.structItem-title a[href*="/threads/"]') || row.querySelector('.structItem-title a');
                const path = titleA ? canonicalThreadPath(titleA.getAttribute('href')) : '';
                if (path && followedSet.has(path) && !btn.classList.contains('is-following')) {
                    btn.classList.add('is-following');
                    btn.innerHTML = ICONS.unwatch;
                    btn.title = IS_PT ? 'Deixar de seguir' : 'Unwatch';
                }
            });
        }
    }).catch(() => {});

    function decorateWatchedThreadRow(row) {
        if (!row) return;
        decorateThreadCard(row);
        if (row.querySelector('.smg-thread-unwatch-btn')) return;
        threadFollowButton(row, {
            isFollowed: true,
            threadIdsUnwatch: true,
            onUnfollowed: () => {
                row.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
                row.style.opacity = '0';
                row.style.transform = 'scale(0.92)';
                setTimeout(() => {
                    if (!watchedVirtualRemove(row.dataset.smgWatchedPath)) {
                        row.remove();
                        if (typeof window.smgReapplyFilters === 'function') window.smgReapplyFilters();   // dono do filtro da lista (12c)
                    }
                }, 240);
            }
        });
    }

    const watchedPageStates = new WeakMap();
    const watchedPageInflight = new WeakMap();
    function watchedPageSignature(doc, rows) {
        return Array.from(rows).map(row => {
            const title = row.querySelector('.structItem-title a[href*="/threads/"], .structItem-title a');
            const time = row.querySelector('.structItem-cell--latest time, .structItem-latestDate, .structItem-cell--latest .u-dt');
            const jumps = Array.from(row.querySelectorAll('.structItem-pageJump a')).map(a => (a.textContent || '').trim()).join(',');
            return [title ? title.getAttribute('href') : '', title ? title.textContent.trim() : '',
                time ? (time.getAttribute('data-timestamp') || time.getAttribute('data-time') || time.getAttribute('datetime') || '') : '',
                jumps, row.classList.contains('is-unread') || row.classList.contains('structItem--unread') ? '1' : '0'].join(':');
        }).join('|');
    }
    // UM observer pra todos os botões Salvar (antes: um MutationObserver por post, nunca desconectado).
    // Cada botão guarda o próprio repaint em _smgPaintSaved.
    let savedButtonObs = null;
    function savedButtonObserver() {
        if (!savedButtonObs) {
            savedButtonObs = new MutationObserver(records => {
                records.forEach(r => { if (r.target._smgPaintSaved) r.target._smgPaintSaved(); });
            });
        }
        return savedButtonObs;
    }

    // registro do banco `followed` a partir de uma linha de listagem (fórum ou /watched/threads). prev = o já gravado.
    function followedRecordFromRow(it, path, prev, now) {
        const titleA = it.querySelector('.structItem-title a[href*="/threads/"]') || it.querySelector('.structItem-title a');
        const title = ((titleA && titleA.textContent) || '').replace(/\s+/g, ' ').trim();

        // thumbnail
        const thumb = threadThumbUrl(it) || thumbCacheGet(path) || '';   // só a da THREAD (nunca o avatar)

        const domUnread = it.classList.contains('is-unread') || it.classList.contains('structItem--unread');

        // tags / badges
        const badges = extractRowBadges(it);
        const tags = badges.map(b => ({ name: b.name, className: b.className }));
        const forumLink = it.querySelector('.structItem-parts a[href*="/forums/"], a[href*="/forums/"]');
        const forumName = forumLink ? (forumLink.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const timeline_skip = timelineContentSkip(tags.map(t => t.name).concat(forumName));

        // forum_activity_ts
        const forum_activity_ts = structItemTs(it);

        // created_at
        const created_at = timeTs(it.querySelector('.structItem-cell--main time, .structItem-startDate time'));

        // author
        const authorEl = it.querySelector('.structItem-parts .username, .structItem-parts a, .username');
        const author = (authorEl ? authorEl.textContent : '').replace(/\s+/g, ' ').trim();

        // last_page
        let last_page = 1;
        const pageJumps = it.querySelectorAll('.structItem-pageJump a');
        if (pageJumps.length) {
            const lastJump = pageJumps[pageJumps.length - 1];
            const pNum = parseInt((lastJump.textContent || '').trim(), 10);
            if (pNum && !isNaN(pNum)) last_page = pNum;
        }

        const effectiveUpdatedAt = (prev && prev.updated_at) || forum_activity_ts || 0;
        return {
            path: path,
            thread_name: title || (prev && prev.thread_name) || '',
            thumbnail_url: thumb || (prev && prev.thumbnail_url) || '',
            tags: (tags && tags.length) ? tags : ((prev && prev.tags) || []),
            followed_at: (prev && prev.followed_at) || now,
            forum_activity_ts: forum_activity_ts || (prev && prev.forum_activity_ts) || 0,
            updated_at: effectiveUpdatedAt,
            created_at: created_at || (prev && prev.created_at) || 0,
            author: author || (prev && prev.author) || '',
            last_page: Math.max((prev && prev.last_page) || 1, last_page),
            saved_pages: (prev && prev.saved_pages) || [],
            last_sync_at: (prev && prev.last_sync_at) || 0,
            unread: domUnread,
            timeline_skip: timeline_skip
        };
    }

    function ingestWatchedPageToFollowed(doc) {
        if (!doc) return Promise.resolve(0);
        const rows = doc.querySelectorAll('.structItem--thread');
        const signature = watchedPageSignature(doc, rows);
        const now = Math.floor(Date.now() / 1000);
        if (watchedPageInflight.has(doc)) return watchedPageInflight.get(doc);
        if (watchedPageStates.get(doc) === signature) return Promise.resolve(0);
        if (!rows.length) {
            watchedPageStates.set(doc, signature);
            return Promise.resolve(0);
        }

        harvestThreadThumbs(doc.documentElement || doc);
        const run = dbFollowedGetAll().then(existingList => {
            const existingMap = new Map();
            (existingList || []).forEach(e => { if (e && e.path) existingMap.set(e.path, e); });

            const itemsToUpsert = [];
            const seenPaths = new Set();

            rows.forEach(it => {
                const titleA = it.querySelector('.structItem-title a[href*="/threads/"]') || it.querySelector('.structItem-title a');
                if (!titleA) return;
                const path = canonicalThreadPath(titleA.getAttribute('href'));
                if (!path || seenPaths.has(path)) return;
                seenPaths.add(path);
                const prev = existingMap.get(path);
                const item = followedRecordFromRow(it, path, prev, now);

                existingMap.set(path, item);
                const changed = !prev
                    || prev.thread_name !== item.thread_name
                    || prev.thumbnail_url !== item.thumbnail_url
                    || JSON.stringify(prev.tags || []) !== JSON.stringify(item.tags || [])
                    || prev.followed_at !== item.followed_at
                    || prev.forum_activity_ts !== item.forum_activity_ts
                    || prev.updated_at !== item.updated_at
                    || prev.created_at !== item.created_at
                    || prev.author !== item.author
                    || prev.last_page !== item.last_page
                    || JSON.stringify(prev.saved_pages || []) !== JSON.stringify(item.saved_pages || [])
                    || prev.last_sync_at !== item.last_sync_at
                    || prev.unread !== item.unread
                    || prev.timeline_skip !== item.timeline_skip;
                if (changed) itemsToUpsert.push(item);
                followedSet.add(path);
            });

            return itemsToUpsert.length ? dbFollowedBulkUpsert(itemsToUpsert).then(() => itemsToUpsert.length) : 0;
        }).catch(err => {
            console.error('[SMG] Erro em ingestWatchedPageToFollowed:', err);
            watchedIngestFailed = true;
            return 0;
        });
        watchedPageInflight.set(doc, run);
        return run.then(count => {
            watchedPageStates.set(doc, signature);
            return count;
        }).finally(() => watchedPageInflight.delete(doc));
    }

    function watchedDocHasList(doc) {
        return !!(doc && doc.querySelector && (doc.querySelector('.structItemContainer') || watchedDocHasExplicitEmptyState(doc)));
    }

    function watchedDocHasExplicitEmptyState(doc) {
        if (!doc || !doc.querySelector) return false;
        if (doc.querySelector('.smg-watched-confirmed-empty')) return true;
        const marked = doc.querySelector('.blockMessage--none, .blockMessage .blockMessage-header');
        if (marked && marked.textContent.trim()) return true;
        const message = doc.querySelector('.blockMessage:not(.u-noJsOnly)');
        const text = (message && message.textContent || '').replace(/\s+/g, ' ').trim();
        return /^(?:there are no threads to display|there are no watched threads to display|there are no threads matching your filters|não há tópicos para exibir|não existem tópicos para exibir)[.!]?$/i.test(text);
    }

    function watchedPageNumberFromUrl(value) {
        const target = sameSiteThumbTarget(value);
        if (!target) return 0;
        const queryPage = Number(target.searchParams.get('page'));
        if (Number.isInteger(queryPage) && queryPage > 0) return queryPage;
        const pathPage = target.pathname.match(/\/page-(\d+)(?:\/|$)/);
        return pathPage ? Number(pathPage[1]) : 1;
    }

    function watchedAnnouncedLastPage(doc) {
        let lastPage = 0;
        doc.querySelectorAll('.pageNav a[href], .pageNavSimple a[href]').forEach(link => {
            lastPage = Math.max(lastPage, watchedPageNumberFromUrl(link.getAttribute('href')));
        });
        const simple = doc.querySelector('.pageNavSimple-el--current');
        const range = (simple && simple.textContent || '').match(/\b\d+\s+(?:of|de)\s+(\d+)\b/i);
        if (range) lastPage = Math.max(lastPage, Number(range[1]));
        return lastPage;
    }

    function watchedPageUrl(url, pageNumber) {
        const target = sameSiteThumbTarget(url);
        if (!target) return '';
        const pathPage = target.pathname.match(/\/page-\d+(?=\/|$)/);
        if (pathPage) target.pathname = target.pathname.replace(/\/page-\d+(?=\/|$)/, '/page-' + pageNumber);
        else target.searchParams.set('page', String(pageNumber));
        target.searchParams.delete('_xfResponseType');
        target.searchParams.delete('_xfToken');
        return target.href;
    }

    function confirmWatchedTerminalPage(url, pageNumber, signal) {
        const probeUrl = watchedPageUrl(url, pageNumber + 1);
        if (!probeUrl) return Promise.resolve({ confirmed: false, reason: 'invalid-probe-target' });
        return fetch(probeUrl, { credentials: 'same-origin', cache: 'no-store', signal })
            .then(response => {
                if (!response.ok) return { confirmed: false, reason: 'http-' + response.status };
                const landed = sameSiteThumbTarget(response.url);
                const sameForumRoute = !!(landed && landed.pathname === new URL(probeUrl).pathname.replace(/\/page-\d+(?=\/|$)/, '/page-' + pageNumber));
                const landedPage = landed && watchedPageNumberFromUrl(landed.href);
                return response.redirected && sameForumRoute && landedPage === pageNumber
                    ? { confirmed: true, reason: 'canonical-end-confirmed' }
                    : { confirmed: false, reason: response.redirected ? 'redirect-did-not-confirm-end' : 'end-not-confirmed' };
            }).catch(() => ({
                confirmed: false,
                reason: signal && signal.aborted ? 'aborted' : 'network-error',
            }));
    }

    function fetchWatchedDoc(options) {
        options = options || {};
        const url = options.url || (navHref('watchedThreads', 'watched', 'watchedThreads2')) || '/watched/threads';
        const pageNumber = Number.isInteger(options.pageNumber) ? options.pageNumber : 1;
        const csrf = (typeof document !== 'undefined' && document.documentElement.getAttribute('data-csrf'))
            || ((typeof document !== 'undefined' && document.querySelector('input[name="_xfToken"]')) || {}).value || '';
        const full = url + (url.indexOf('?') >= 0 ? '&' : '?') + '_xfResponseType=json'
            + (csrf ? '&_xfToken=' + encodeURIComponent(csrf) : '');
        const report = (stage, reason) => {
            if (typeof options.onDiagnostic === 'function') {
                options.onDiagnostic(stage ? { stage, page: pageNumber, reason } : null);
            }
        };
        const parseListDocument = html => {
            if (typeof html !== 'string') return null;
            const doc = new DOMParser().parseFromString(html, 'text/html');
            if (watchedDocHasList(doc)) return doc;
            return null;
        };
        const fetchHtmlPage = () => fetch(url, { credentials: 'same-origin', signal: options.signal })
            .then(response => {
                if (!response.ok) {
                    report('html-response', 'http-' + response.status);
                    return null;
                }
                return response.text().then(html => {
                    const doc = parseListDocument(html);
                    if (!doc) {
                        const failedDoc = new DOMParser().parseFromString(html, 'text/html');
                        report('html-parse', failedDoc.querySelector('.u-noJsOnly') ? 'no-js-placeholder' : 'list-markup-missing');
                    }
                    else report(null, null);
                    return doc;
                });
            }).catch(error => {
                report('html-request', options.signal && options.signal.aborted ? 'aborted' : 'network-error');
                return null;
            });

        return fetch(full, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' }, signal: options.signal })
            .then(response => {
                if (!response.ok) {
                    report('json-response', 'http-' + response.status);
                    return fetchHtmlPage();
                }
                return response.text().then(text => {
                    let html = text;
                    try {
                        const payload = JSON.parse(text);
                        html = (payload.html && (payload.html.content || payload.html)) || payload.content || '';
                        if (payload.status && payload.status !== 'ok') {
                            report('json-payload', 'server-status-' + String(payload.status).replace(/[^a-z0-9_-]/gi, '').slice(0, 24));
                            return fetchHtmlPage();
                        }
                    } catch (error) {
                        if (/^[\s]*[\[{]/.test(text)) {
                            report('json-parse', 'invalid-json');
                            return fetchHtmlPage();
                        }
                    }
                    const doc = parseListDocument(html);
                    if (doc) { report(null, null); return doc; }
                    const failedDoc = new DOMParser().parseFromString(String(html), 'text/html');
                    report('json-parse', failedDoc.querySelector('.u-noJsOnly') ? 'no-js-placeholder' : 'list-markup-missing');
                    return fetchHtmlPage();
                });
            }).catch(() => {
                if (options.signal && options.signal.aborted) {
                    report('json-request', 'aborted');
                    return null;
                }
                report('json-request', 'network-error');
                return fetchHtmlPage();
            });
    }

    // Resolve followed-list thread and latest-post targets in bounded same-origin batches.
    // A post-only alert can be joined safely when its exact post ID is the row's latest post.
    // Report each page as soon as it resolves an image so visible alert icons need not wait for later pages.
    function fetchFollowedThreadThumbsForTargets(hrefs, postIds, hasCompleteSnapshot, onResolved) {
        const pending = new Set((hrefs || []).map(href => thumbThreadKey(sameSiteThumbTarget(href))).filter(Boolean));
        const pendingPosts = new Set((postIds || []).map(String).filter(id => /^\d+$/.test(id)));
        if (watchedSyncFlight) {
            return watchedSyncFlight.then(result => result && result.complete
                ? 0
                : fetchFollowedThreadThumbsForTargets(hrefs, postIds, hasCompleteSnapshot, onResolved));
        }
        // A complete snapshot already covered every followed row. Re-fetching cannot add a safe
        // relation for an unmatched post ID; exact thread URLs can still refresh an expired image.
        if (hasCompleteSnapshot) pendingPosts.clear();
        if (!pending.size && !pendingPosts.size) return Promise.resolve(0);
        const visited = new Set();
        let pages = 0;
        const maxPages = WATCHED_INDEX_MAX_PAGES;
        const watchedTarget = sameSiteThumbTarget(navHref('watchedThreads', 'watched', 'watchedThreads2') || '/watched/threads');
        if (!watchedTarget) return Promise.resolve(0);
        const watchedPath = watchedTarget.pathname.replace(/\/+$/, '') || '/';

        const collect = doc => {
            if (!doc || !doc.querySelectorAll) return Promise.resolve(0);
            pages++;
            const rows = Array.from(doc.querySelectorAll('.structItem--thread'));
            let pageResolvedThumb = false;
            let latestLinkCount = 0;
            let latestPostIdentityCount = 0;
            rows.forEach(row => {
                const link = row.querySelector('.structItem-title a[href*="/threads/"], .structItem-title a[href]');
                if (!link) return;
                const href = link.getAttribute('href') || '';
                const target = sameSiteThumbTarget(href);
                const id = thumbThreadKey(target);
                if (!id && !pendingPosts.size) return;
                const latest = latestThreadPostLink(row);
                if (latest) latestLinkCount++;
                const latestPost = thumbPostKey(sameSiteThumbTarget(latest && latest.getAttribute('href'))).replace(/^p:/, '');
                if (latestPost) latestPostIdentityCount++;
                const thumb = threadThumbUrl(row);
                if (!thumb) return;
                if (pending.has(id)) {
                    thumbCachePut(href, thumb, 'listing');
                    if (thumbCacheGet(href)) {
                        pending.delete(id);
                        pageResolvedThumb = true;
                    }
                }
                if (latestPost && pendingPosts.has(latestPost)) {
                    // This is an exact post-to-thread relation from the forum's own watched row.
                    thumbCachePut(href, thumb, 'listing', latest.getAttribute('href'));
                    if (thumbCachePut(href, thumb, 'listing', '/posts/' + latestPost + '/')) {
                        pendingPosts.delete(latestPost);
                        pageResolvedThumb = true;
                    }
                }
            });
            if (pageResolvedThumb && onResolved) { try { onResolved(); } catch (error) {} }
            // The native XenForo /latest URL does not disclose the post ID. When every row on
            // this page uses that form, scanning later pages cannot create a safe post join.
            if (pendingPosts.size && rows.length && latestLinkCount === rows.length && !latestPostIdentityCount) {
                pendingPosts.clear();
            }
            return ingestWatchedPageToFollowed(doc).then(() => {
                if ((!pending.size && !pendingPosts.size) || pages >= maxPages) return 0;
                const nextLink = doc.querySelector('.pageNav-jump--next, .pageNavSimple-el--next, a[rel="next"]');
                const next = nextLink && sameSiteThumbTarget(nextLink.getAttribute('href'));
                if (!next || (next.pathname !== watchedPath && !next.pathname.startsWith(watchedPath + '/')) || visited.has(next.href)) return 0;
                visited.add(next.href);
                return watchedSyncDelay().then(() => fetchDoc(next.href, { credentials: 'same-origin' })).then(collect);
            });
        };

        return fetchWatchedDoc().then(collect).then(() => pages);
    }

    // Resolve post-only alerts from the last-post identity captured in the complete watched snapshot.
    // A post ID may identify a thread only when exactly one canonical thread path owns it.
    function watchedSnapshotRowsForPosts(postIds) {
        const ids = Array.from(new Set((postIds || []).map(String).filter(id => /^\d+$/.test(id))));
        return dbMetaGet(watchedIndexMetaKey(watchedIndexSite())).then(snapshot => {
            if (!snapshot || !snapshot.complete || !snapshot.generation) return { complete: false, rows: [] };
            if (!ids.length) return { complete: true, rows: [] };
            return dbWatchedRowsGetByLatestPosts(watchedIndexSite(), snapshot.generation, ids)
                .then(rows => ({ complete: true, rows }));
        }).catch(() => ({ complete: false, rows: [] }));
    }

    let watchedAlertTitleIndexCache = null;
    function watchedAlertTitleKey(value) {
        return String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
    }
    function watchedAlertContextValues(values) {
        return Array.from(new Set((values || []).map(watchedAlertTitleKey).filter(Boolean))).sort();
    }
    function watchedAlertRowContext(row) {
        const tags = watchedAlertContextValues(extractRowBadges(row).map(badge => badge.name));
        const forums = watchedAlertContextValues(Array.from(row.querySelectorAll('a[href]')).map(link => {
            const target = sameSiteThumbTarget(link.getAttribute('href'));
            if (!target || !target.pathname.includes('/forums/')) return '';
            const tail = target.pathname.replace(/\/+$/, '').split('/').pop() || '';
            const id = tail.split('.').pop();
            return /^\d+$/.test(id) ? id : '';
        }));
        return { tags, forums };
    }
    function watchedAlertContextConflicts(signal, candidate) {
        return ['tags', 'forums'].some(key => {
            const left = watchedAlertContextValues(signal && signal[key]);
            const right = candidate[key] || [];
            return left.length > 0 && (right.length === 0 || left.length !== right.length || left.some((value, i) => value !== right[i]));
        });
    }
    function watchedAlertTitleIndex(site, snapshot) {
        const key = site + '|' + snapshot.generation;
        if (watchedAlertTitleIndexCache && watchedAlertTitleIndexCache.key === key) {
            return Promise.resolve(watchedAlertTitleIndexCache.index);
        }
        return dbWatchedRowsGetAll(site, snapshot.generation).then(records => {
            if (records.length !== snapshot.rowCount) return null;
            const index = new Map();
            records.forEach(record => {
                const doc = new DOMParser().parseFromString(record.html || '', 'text/html');
                const row = doc.querySelector('.structItem--thread');
                const link = row && row.querySelector('.structItem-title a[href*="/threads/"]');
                if (!row || !link) return;
                const title = link.cloneNode(true);
                title.querySelectorAll('.label, .prefix').forEach(node => node.remove());
                const titleKey = watchedAlertTitleKey(title.textContent);
                const path = canonicalThreadPath(record.path);
                if (!titleKey || !path) return;
                if (!index.has(titleKey)) index.set(titleKey, new Map());
                index.get(titleKey).set(path, Object.assign({ path, thumbnail_url: record.thumbnail_url || '' }, watchedAlertRowContext(row)));
            });
            watchedAlertTitleIndexCache = { key, index };
            return index;
        }).catch(() => null);
    }
    function watchedSnapshotResolveAlertTitles(entries) {
        const site = watchedIndexSite();
        return dbMetaGet(watchedIndexMetaKey(site)).then(snapshot => {
            if (!snapshot || !snapshot.complete || !snapshot.generation) return { complete: false, generation: '', matches: new Map() };
            return watchedAlertTitleIndex(site, snapshot).then(index => {
                const matches = new Map();
                if (!index) return { complete: true, generation: snapshot.generation, matches };
                (entries || []).forEach(entry => {
                    const signals = entry.signals || [];
                    const titleKeys = new Set(signals.map(signal => watchedAlertTitleKey(signal && signal.title)).filter(Boolean));
                    if (titleKeys.size !== 1 || !signals.length) return;
                    const candidates = index.get(titleKeys.values().next().value);
                    if (!candidates || candidates.size !== 1) return;
                    const candidate = candidates.values().next().value;
                    if (signals.some(signal => watchedAlertContextConflicts(signal, candidate))) return;
                    matches.set(String(entry.id), candidate);
                });
                return { complete: true, generation: snapshot.generation, matches };
            });
        }).catch(() => ({ complete: false, generation: '', matches: new Map() }));
    }

    let lastFollowedFetchTs = 0;
    let followedFetchInFlight = null;
    const FOLLOWED_FETCH_MIN_INTERVAL_MS = 2 * 60 * 1000; // Mínimo de 2 minutos entre buscas automáticas de /watched/threads

    function fetchAndIngestFollowed() {
        const now = Date.now();
        if (now - lastFollowedFetchTs < FOLLOWED_FETCH_MIN_INTERVAL_MS) {
            return Promise.resolve(0);
        }
        if (followedFetchInFlight) {
            return followedFetchInFlight;
        }
        lastFollowedFetchTs = now;
        console.log('[SMG Timeline] Buscando tópicos seguidos em segundo plano...');
        followedFetchInFlight = fetchWatchedDoc()
            .then(doc => {
                if (doc) {
                    return ingestWatchedPageToFollowed(doc).then(count => {
                        console.log('[SMG Timeline] Ingestão concluída: ' + count + ' tópicos processados na tabela followed.');
                        return count;
                    });
                }
                return 0;
            })
            .catch(err => {
                console.warn('[SMG Timeline] Erro ao buscar seguidos em background:', err);
                return 0;
            })
            .finally(() => {
                followedFetchInFlight = null;
            });
        return followedFetchInFlight;
    }

    let isStreamingWatched = false;
    const onWatchedPage = () => /\/watched\/threads(?:\/|$|\?)/.test(location.pathname) || /\/watched\/threads(?:\/|$|\?)/.test(location.href);
    function moveWatchedManageAction() {
        const title = document.querySelector('.p-body-header .p-title');
        if (!title || title.dataset.smgWatchedAction === '1') return;
        const opposite = document.querySelector('.p-body-content form .block-outer-opposite, .p-body-content .block-outer-opposite');
        if (!opposite || !opposite.querySelector('.menuTrigger')) return;
        const action = document.createElement('div');
        action.className = 'p-title-pageAction';
        action.dataset.smgWatchedAction = '1';
        while (opposite.firstChild) action.appendChild(opposite.firstChild);
        if (!action.querySelector('.menuTrigger')) return;
        title.appendChild(action);
        title.dataset.smgWatchedAction = '1';

        const outer = opposite.closest('.block-outer');
        const remainingNav = outer && Array.from(outer.querySelectorAll('.pageNavWrapper, .pageNav'));
        if (outer && !opposite.children.length && (!remainingNav.length || remainingNav.every(node => getComputedStyle(node).display === 'none'))) {
            outer.style.setProperty('display', 'none', 'important');
        }
    }
    function stopWatchedStream() {
        isStreamingWatched = false;
        document.querySelectorAll('.js-replyNewMessageContainer > .structItem--thread, .block--messages .structItem--thread').forEach(el => el.remove());
    }
    // /watched/threads: renderiza um snapshot completo do IndexedDB e sincroniza as páginas nativas em background.
    function streamAllWatchedPages() {
        if (isStreamingWatched || !onWatchedPage()) return;
        const container = document.querySelector('.p-body-content .structItemContainer') || document.querySelector('.structItemContainer');
        if (!container) return;
        isStreamingWatched = true;
        hideWatchedPagination();
        ingestWatchedPageToFollowed(document);
        container.querySelectorAll('.structItem--thread').forEach(decorateWatchedThreadRow);
        bootWatchedIndex();
    }

    function buildFilterBars(roots) {
        if (location.pathname.includes('/watched/threads') || location.href.includes('/watched/threads')) {
            hideWatchedPagination();
            document.querySelectorAll('.pageNavWrapper:not([data-smg-hidden]), .pageNav:not([data-smg-hidden]), nav.pageNavWrapper:not([data-smg-hidden])').forEach(el => {
                el.style.setProperty('display', 'none', 'important');
                el.dataset.smgHidden = '1';
            });
            moveWatchedManageAction();
            eachIn(roots, '.structItem--thread', decorateWatchedThreadRow);
            // o ingest da lista é do stream (1× pra página aberta + 1× por página buscada), não de cada
            // frame de mutação: as linhas que o stream anexa já foram ingeridas com o doc delas.
            streamAllWatchedPages();
            return;
        }
        document.querySelectorAll('.js-replyNewMessageContainer > .structItem--thread, .block--messages .structItem--thread').forEach(el => el.remove());
        eachIn(roots, '.structItem--thread:not([data-smg-decorated])', decorateThreadCard);
        const cl = document.documentElement.classList;
        if (!cl.contains('smg-thread') && !cl.contains('smg-threadlist')) return;   // os 2 sites (SMG + simpcity)
        eachIn(roots, '.block-outer:not([data-smg-bar])', bo => {
            const wrap = bo.querySelector('.pageNavWrapper');
            const bar = document.createElement('div'); bar.className = 'smg-bar';
            const add = g => { if (!g) return; if (bar.children.length) bar.appendChild(smgDivider()); bar.appendChild(g); };
            // ordem: pager · ações(…sino…traduzir) · ORDENAR · mais(•••)
            add(wrap ? smgPagerGroup(wrap) : null);
            add(smgPrimaryActions(bo));
            add(smgSortGroup(bo));
            add(smgMoreButton(bo));
            bo.setAttribute('data-smg-bar', '1');      // marca SEMPRE (mesmo barra vazia) → não re-varre/reconstrói todo frame
            if (!bar.children.length) return;          // nada útil nessa barra → deixa o nativo
            // esconde os nativos (ficam no DOM: proxy-click + scroll infinito leem deles)
            Array.from(bo.children).forEach(c => c.style.setProperty('display', 'none', 'important'));
            bo.insertBefore(bar, bo.firstChild);
        });
        // A barra continua no block-outer; a unificação do header só organiza título, imagem e tags.
        unifyThreadHeader(document.querySelector('.p-body-header[data-smg-thead]'));
    }
