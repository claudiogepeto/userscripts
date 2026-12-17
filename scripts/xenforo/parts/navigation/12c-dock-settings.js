    // navigation/12c-dock-settings.js
    // Owns: the settings panel (one switch per SETTINGS_META entry), listing filter/sort popovers and dock wiring;
    // closes setupPostNavigation opened in 12a.
    // Exposes: nothing top-level (local to setupPostNavigation).
    // Depends on: core/02-config (SETTINGS_META, FEATURES), feed/06b-feed-db, feed/22-feed-sync, navigation/12a-dock locals.
        // Settings are a native modal opened by the dock, options sheet or floating button.
        const settingsModal = document.createElement('dialog');
        settingsModal.id = 'smg-settings-modal';
        settingsModal.setAttribute('aria-labelledby', 'smg-settings-title');
        const SET_ICONS = {
            Threads: ICONS.list, Feed: ICONS.feed, Topics: ICONS.gallery, Homepage: ICONS.home,
            Navigation: ICONS.sliders, Shortcuts: ICONS.keyboard, About: ICONS.info,
        };
        const SET_TUNABLES = [
            { key: 'smg-feed-retention-days', label: i18n('Keep posts for (days)'), desc: i18n('Sets how long followed posts stay in the local feed.'), min: 7, max: 90, def: 30 },
        ];
        const qAttr = s => (s || '').toLowerCase().replace(/["<>]/g, '');
        const setToggleRow = it =>
            '<label class="smg-set-row" data-q="' + qAttr(i18n(it.label) + ' ' + ((it.desc && (IS_PT ? it.desc.pt : it.desc.en)) || '')) + '">' +
                '<span class="smg-set-text">' +
                    '<span class="smg-set-label">' + i18n(it.label) + '</span>' +
                    (it.desc ? '<span class="smg-set-desc" id="smg-set-desc-' + it.key + '">' + (IS_PT ? it.desc.pt : it.desc.en) + '</span>' : '') +
                '</span>' +
                '<input type="checkbox" role="switch" aria-label="' + i18n(it.label) + '" aria-describedby="smg-set-desc-' + it.key + '" data-feat="' + it.key + '"' + (FEATURES[it.key] ? ' checked' : '') + '>' +
                '<span class="smg-switch" aria-hidden="true"></span>' +
            '</label>';
        const setSliderRow = it => {
            const v = parseInt(gmGet(it.key, ''), 10) || it.def;
            return '<label class="smg-set-slider" data-q="' + qAttr(it.label + ' ' + it.desc) + '">' +
                '<span class="smg-set-slidertop"><span class="smg-set-label">' + it.label + '</span><span class="smg-set-val" aria-hidden="true">' + v + '</span></span>' +
                '<span class="smg-set-desc">' + it.desc + '</span>' +
                '<input type="range" aria-label="' + it.label + '" data-tune="' + it.key + '" min="' + it.min + '" max="' + it.max + '" step="' + (it.step || 1) + '" value="' + v + '">' +
            '</label>';
        };
        const dbActionsHtml = `
            <div class="smg-set-action-card" data-q="limpar feed timeline reset posts clear database">
                <div class="smg-set-text">
                    <span class="smg-set-label">${IS_PT ? 'Limpar feed' : 'Clear feed'}</span>
                    <span class="smg-set-desc">${IS_PT ? 'Remove todos os posts salvos localmente no feed e redefine as páginas salvas das threads.' : 'Removes all locally saved feed posts and resets thread saved pages.'}</span>
                </div>
                <button type="button" class="smg-set-btn-danger smg-btn-clear-timeline">${IS_PT ? 'Limpar feed' : 'Clear feed'}</button>
            </div>
            <div class="smg-set-action-card" data-q="limpar seguidos reset cache watched threads clear database">
                <div class="smg-set-text">
                    <span class="smg-set-label">${IS_PT ? 'Limpar Cache de Seguidos' : 'Clear Followed Cache'}</span>
                    <span class="smg-set-desc">${IS_PT ? 'Limpa a tabela local de tópicos seguidos (apenas dados locais, não deixa de seguir nada no fórum).' : 'Clears local table of followed threads (local data only, does not unfollow anything on forum).'}</span>
                </div>
                <button type="button" class="smg-set-btn-danger smg-btn-clear-followed">${IS_PT ? 'Limpar Seguidos' : 'Clear Followed'}</button>
            </div>`;
        const watchedSyncSettingsHtml = '<div class="smg-set-watched-sync" data-q="' + qAttr(i18n('Sync followed threads') + ' ' + i18n('Show saved sync status and update the complete followed list.')) + '">' +
            '<p class="smg-set-watched-state" role="status" aria-live="polite"></p><p class="smg-set-watched-date"></p>' +
            '<div class="smg-set-watched-actions"><button type="button" class="smg-set-btn smg-set-watched-run">' + i18n('Sync now') + '</button>' +
            '<button type="button" class="smg-set-btn smg-set-watched-cancel" hidden>' + i18n('Cancel sync') + '</button></div></div>';
        const versionHtml = '<dl class="smg-set-version" data-q="' + qAttr(i18n('About') + ' ' + i18n('Version')) + '">' +
            '<dt class="smg-set-label">' + i18n('Version') + '</dt><dd class="smg-set-ver"></dd></dl>';
        const SET_SECTIONS = SETTINGS_META.concat({ section: 'About', groups: [{ html: versionHtml }] });
        const dockPositionHtml = '<label class="smg-set-row" data-q="' + qAttr(i18n('Dock position') + ' ' + i18n('Moves the floating dock on desktop and mobile.')) + '">' +
            '<span class="smg-set-text"><span class="smg-set-label">' + i18n('Dock position') + '</span>' +
            '<span class="smg-set-desc">' + i18n('Moves the floating dock on desktop and mobile.') + '</span></span>' +
            '<select class="smg-set-position" aria-label="' + i18n('Dock position') + '">' + DOCK_POSITIONS.map(position =>
                '<option value="' + position + '">' + i18n(position[0].toUpperCase() + position.slice(1)) + '</option>').join('') +
            '</select></label>';
        const dockSizeHtml = '<label class="smg-set-row" data-q="' + qAttr(i18n('Dock size') + ' ' + i18n('Changes the size of the floating dock.')) + '">' +
            '<span class="smg-set-text"><span class="smg-set-label">' + i18n('Dock size') + '</span>' +
            '<span class="smg-set-desc">' + i18n('Changes the size of the floating dock.') + '</span></span>' +
            '<select class="smg-set-size" aria-label="' + i18n('Dock size') + '">' + DOCK_SIZES.map(size =>
                '<option value="' + size + '">' + i18n(size[0].toUpperCase() + size.slice(1)) + '</option>').join('') +
            '</select></label>';
        const setRail = SET_SECTIONS.map((s, i) =>
            '<button type="button" class="smg-set-tab' + (s.section === 'About' ? ' smg-set-tab--about' : '') + '" aria-pressed="' + (i === 0) + '" aria-controls="smg-settings-section-' + i + '">' +
                '<span aria-hidden="true">' + (SET_ICONS[s.section] || ICONS.settings) + '</span>' + i18n(s.section) +
            '</button>').join('');
        const setGroup = g =>
            '<div class="smg-set-sub">' +
                (g.title ? '<h4 class="smg-set-subtitle">' + i18n(g.title) + '</h4>' : '') +
                '<div class="smg-set-group">' +
                (g.title === 'Dock' ? dockPositionHtml + dockSizeHtml +
                    '<div class="smg-set-action-card" data-q="' + qAttr(i18n('Hide dock')) + '">' +
                    '<button type="button" class="smg-set-reset smg-set-hide-dock">' + i18n('Hide dock') + '</button></div>' : '') +
                (g.items ? g.items.map(setToggleRow).join('') : '') +
                (g.title === 'Followed posts' ? SET_TUNABLES.map(setSliderRow).join('') : '') +
                (g.html || '') +
                '</div></div>';
        const setContent = SET_SECTIONS.map((s, i) =>
            '<section class="smg-set-sec" id="smg-settings-section-' + i + '"' + (i === 0 ? '' : ' hidden') + '>' +
                '<h3 class="smg-set-sectitle">' + i18n(s.section) + '</h3>' +
                s.groups.map(setGroup).join('') +
                (s.section === 'Threads' ? setGroup({ title: 'Followed list', html: watchedSyncSettingsHtml }) : '') +
                (s.section === 'Feed' ? setGroup({ title: 'Local data', html: dbActionsHtml }) : '') +
            '</section>').join('');
        settingsModal.innerHTML =
            '<div class="smg-set-head"><h2 class="smg-set-title" id="smg-settings-title">' + i18n('Settings') + '</h2><button type="button" class="smg-set-x" autofocus aria-label="' + i18n('Close') + '">' + ICONS.close + '</button></div>' +
            '<div class="smg-set-body">' +
                '<div class="smg-set-rail" role="group" aria-label="' + i18n('Settings categories') + '">' + setRail + '</div>' +
                '<div class="smg-set-main">' +
                    '<div class="smg-set-search"><span class="smg-set-searchic" aria-hidden="true">' + ICONS.search + '</span><input type="search" class="smg-set-q" aria-label="' + i18n('Search settings') + '" placeholder="' + i18n('Search setting…') + '" spellcheck="false" autocomplete="off"></div>' +
                    '<div class="smg-set-content">' + setContent + '<div class="smg-set-empty" role="status" hidden>' + i18n('No settings found') + '</div></div>' +
                '</div>' +
            '</div>' +
            '<div class="smg-set-foot">' +
                '<button type="button" class="smg-set-reset">' + i18n('Restore defaults') + '</button>' +
                '<button type="button" class="smg-set-apply" title="' + i18n('Reload to apply settings') + '">' + i18n('Apply') + '</button>' +
            '</div>';

        document.body.appendChild(settingsModal);
        const dockPositionSelect = settingsModal.querySelector('.smg-set-position');
        dockPositionSelect.value = document.documentElement.dataset.smgDockPosition;
        dockPositionSelect.addEventListener('change', () => {
            const position = dockPositionSelect.value;
            document.documentElement.dataset.smgDockPosition = position;
            navWrapper.classList.remove('smg-nav-away');
            gmSet(DOCK_POSITION_KEY, position);
        });

        const dockSizeSelect = settingsModal.querySelector('.smg-set-size');
        dockSizeSelect.value = document.documentElement.dataset.smgDockSize;
        dockSizeSelect.addEventListener('change', () => {
            const size = dockSizeSelect.value;
            document.documentElement.dataset.smgDockSize = size;
            gmSet(DOCK_SIZE_KEY, size);
        });

        let settingsTrigger;
        function hideSettings() {
            settingsModal.close();
            settingsTrigger?.focus({ preventScroll: true });
            settingsTrigger = null;
        }
        function closeSettings() {
            if (smgModalClose(settingsModal)) hideSettings();
        }
        function openSettings(trigger, sheet) {
            if (settingsModal.open) return;
            closePopovers();
            settingsTrigger = trigger;
            if (sheet) sheet.classList.remove('open');
            settingsModal.showModal();
            smgModalOpen(settingsModal, hideSettings, sheet);
            updateWatchedSyncSettings();
        }

        function updateWatchedSyncSettings() {
            const state = settingsModal.querySelector('.smg-set-watched-state');
            const date = settingsModal.querySelector('.smg-set-watched-date');
            const run = settingsModal.querySelector('.smg-set-watched-run');
            const cancel = settingsModal.querySelector('.smg-set-watched-cancel');
            watchedSyncInfo().then(info => {
                const active = info.state === 'loading';
                let label;
                if (active) label = info.message || i18n('Syncing followed threads');
                else if (info.state === 'error' || info.state === 'partial') label = info.message || i18n('Sync incomplete; retry to resume.');
                else if (info.complete) label = i18n('Complete saved list') + ' · ' + info.rowCount;
                else label = i18n('Not synced yet');
                state.textContent = label;
                date.textContent = info.syncedAt
                    ? i18n('Last complete sync') + ': ' + new Date(info.syncedAt).toLocaleString()
                    : i18n('No complete sync is saved yet.');
                run.disabled = active;
                run.textContent = i18n(active ? 'Syncing…' : info.state === 'error' || info.state === 'partial' ? 'Retry sync' : 'Sync now');
                cancel.hidden = !active;
            }).catch(() => {
                state.textContent = i18n('Sync status unavailable.');
                date.textContent = i18n('No complete sync is saved yet.');
                run.disabled = false;
                cancel.hidden = true;
            });
        }

        const setupSettings = () => {
            btnSettings.setAttribute('aria-haspopup', 'dialog');
            btnSettings.addEventListener('click', () => openSettings(btnSettings));
            settingsModal.addEventListener('cancel', event => {
                event.preventDefault();
                closeSettings();
            });
            settingsModal.addEventListener('keydown', event => {
                event.stopPropagation();
                if (event.key !== 'Escape' || event.isComposing) return;
                event.preventDefault();
                closeSettings();
            });
            settingsModal.addEventListener('click', event => {
                if (event.target !== settingsModal) return;
                const bounds = settingsModal.getBoundingClientRect();
                if (event.clientX < bounds.left || event.clientX > bounds.right ||
                    event.clientY < bounds.top || event.clientY > bounds.bottom) closeSettings();
            });
            // toggles (FEATURES)
            settingsModal.querySelectorAll('input[data-feat]').forEach(inp => {
                inp.addEventListener('change', () => {
                    const feat = inp.dataset.feat;
                    FEATURES[feat] = inp.checked;
                    saveFeatures();
                    if (feat === 'dockLabels') document.documentElement.dataset.smgDockLabels = String(inp.checked);
                    if (feat === 'replaceThumbsWithFull') {
                        applyReplaceThumbsWithFull(inp.checked);
                    }
                });
            });
            // sliders (tunables do feed → gmSet; aplicam na próxima abertura do feed)
            settingsModal.querySelectorAll('input[data-tune]').forEach(inp => {
                inp.addEventListener('input', () => {
                    gmSet(inp.dataset.tune, String(inp.value));
                    const badge = inp.parentElement.querySelector('.smg-set-val'); if (badge) badge.textContent = inp.value;
                });
            });
            const version = typeof GM_info !== 'undefined' ? GM_info.script?.version : null;
            settingsModal.querySelector('.smg-set-ver').textContent = version ? 'v' + version : i18n('Unavailable');
            // Settings persist as they change. Applying reloads features that initialize at startup.
            settingsModal.querySelector('.smg-set-x').addEventListener('click', closeSettings);
            settingsModal.querySelector('.smg-set-watched-run').addEventListener('click', event => {
                if (watchedSyncIsActive()) return;
                openWatchedSyncDialog(event.currentTarget);
                syncWatchedThreads(true);
            });
            settingsModal.querySelector('.smg-set-watched-cancel').addEventListener('click', cancelWatchedSync);
            document.addEventListener('smg:watched-sync', updateWatchedSyncSettings);
            settingsModal.querySelector('.smg-set-hide-dock').addEventListener('click', () => {
                closeSettings();
                hideDock();
            });
            settingsModal.querySelector('.smg-set-apply').addEventListener('click', () => location.reload());
            // restaurar padrões: zera FEATURES + tunables e recarrega
            settingsModal.querySelector('.smg-set-foot .smg-set-reset').addEventListener('click', () => {
                if (!confirm(i18n('Restore default settings?'))) return;
                Object.assign(FEATURES, DEFAULT_FEATURES); saveFeatures();
                gmSet(DOCK_POSITION_KEY, 'bottom');
                gmSet(DOCK_SIZE_KEY, 'standard');
                SET_TUNABLES.forEach(t => gmSet(t.key, ''));   // limpa → volta ao default no código
                location.reload();
            });
            // limpeza do banco de dados (aba Feed)
            const btnClearTimeline = settingsModal.querySelector('.smg-btn-clear-timeline');
            if (btnClearTimeline) {
                btnClearTimeline.addEventListener('click', () => {
                    if (!confirm(IS_PT ? 'Limpar todos os posts salvos no feed e resetar páginas salvas?' : 'Clear all saved feed posts and reset saved pages?')) return;
                    dbClearTimeline().then(() => {
                        toast(IS_PT ? 'Feed limpo com sucesso' : 'Feed cleared successfully');
                    });
                });
            }
            const btnClearFollowed = settingsModal.querySelector('.smg-btn-clear-followed');
            if (btnClearFollowed) {
                btnClearFollowed.addEventListener('click', () => {
                    if (!confirm(IS_PT ? 'Limpar a tabela local de tópicos seguidos? (Isso NÃO deixará de seguir nada no fórum)' : 'Clear local cache of followed threads? (This will NOT unfollow anything on the forum)')) return;
                    dbClearFollowed().then(() => {
                        toast(IS_PT ? 'Cache de tópicos seguidos limpo com sucesso' : 'Followed threads cache cleared successfully');
                    });
                });
            }
            // rail de categorias + busca (filtra entre todas)
            const setTabs = Array.prototype.slice.call(settingsModal.querySelectorAll('.smg-set-tab'));
            const setSecs = Array.prototype.slice.call(settingsModal.querySelectorAll('.smg-set-sec'));
            const setEmpty = settingsModal.querySelector('.smg-set-empty');
            const setQ = settingsModal.querySelector('.smg-set-q');
            const setContentEl = settingsModal.querySelector('.smg-set-content');
            let setActive = 0;
            function setShowTab(i) {
                setActive = i;
                setQ.value = '';
                setEmpty.hidden = true;
                setSecs.forEach((s, j) => { s.hidden = j !== i; s.querySelectorAll('.smg-set-sub, [data-q]').forEach(r => { r.hidden = false; }); });
                setTabs.forEach((t, j) => t.setAttribute('aria-pressed', String(j === i)));
                if (setContentEl) setContentEl.scrollTop = 0;
            }
            setTabs.forEach((t, i) => t.addEventListener('click', e => { e.stopPropagation(); setShowTab(i); }));
            if (setQ) {
                setQ.addEventListener('input', () => {
                    const term = setQ.value.trim().toLowerCase();
                    if (!term) { setShowTab(setActive); return; }
                    setTabs.forEach(t => t.setAttribute('aria-pressed', 'false'));
                    setContentEl.scrollTop = 0;
                    let any = false;
                    setSecs.forEach(s => {
                        s.querySelectorAll('.smg-set-sub').forEach(group => {
                            const rows = Array.from(group.querySelectorAll('[data-q]'));
                            rows.forEach(row => { row.hidden = !row.dataset.q.includes(term); });
                            group.hidden = rows.every(row => row.hidden);
                        });
                        s.hidden = !s.querySelector('.smg-set-sub:not([hidden])');
                        if (!s.hidden) any = true;
                    });
                    if (setEmpty) setEmpty.hidden = any;
                });
            }

            syncSettingsFab();
        };
        function syncSettingsFab() {
            const existingFab = document.getElementById('smg-settings-fab');
            if (!navWrapper.classList.contains('smg-dock-baronly')) {
                if (existingFab) existingFab.remove();
                return;
            }
            if (!existingFab) {
                const fab = document.createElement('button');
                fab.id = 'smg-settings-fab';
                fab.type = 'button';
                fab.title = i18n('Settings');
                fab.setAttribute('aria-label', i18n('Settings'));
                fab.innerHTML = '<span class="smg-nav-ico">' + ICONS.settings + '</span>';   // mesmo wrapper da dock (fill:none → outline, não blob)
                fab.setAttribute('aria-haspopup', 'dialog');
                fab.addEventListener('click', () => openSettings(fab));
                document.body.appendChild(fab);
            }
        }
        setupSettings();

        // ---- filtro e ordenação da listagem (fórum / watched / bookmarks / search) ----
        const setupListSortAndFilter = () => {
            if (!listFilterPop && !sortPop) return;
            const lfBody = listFilterPop ? listFilterPop.querySelector('.smg-lf-body') : null;
            const sortBody = sortPop ? sortPop.querySelector('.smg-sort-body') : null;
            let lfLoaded = false, lfData = null;
            let clientFilterQuery = '';
            let watchedIndexComplete = false;
            let watchedIndexFlight = null;
            const activeClientBadges = new Set();
            let clientBadgeMultiselect = null;
            const serverPrefixMap = new Map();
            let currentSortDir = 'desc';
            let currentLastDays = '0';

            document.addEventListener('smg:watched-index-invalidated', () => {
                watchedIndexComplete = false;
                const state = listFilterPop && listFilterPop.querySelector('.smg-lf-index-state');
                if (state) state.textContent = i18n('Partial list: some followed pages may not be loaded.');
            });
            document.addEventListener('smg:watched-sync', event => {
                if (!event.detail || event.detail.state !== 'complete') return;
                watchedIndexComplete = true;
                const state = listFilterPop && listFilterPop.querySelector('.smg-lf-index-state');
                if (state) state.textContent = i18n('All followed pages are loaded.');
            });

            const lfRow = label => {
                const row = document.createElement('div');
                row.className = 'smg-lf-row';
                if (label) { const l = document.createElement('div'); l.className = 'smg-lf-label'; l.textContent = label; row.appendChild(l); }
                return row;
            };
            function getThreadListContainer() {
                return document.querySelector('.structItemContainer.smg-tl-grid')
                    || document.querySelector('.structItemContainer')
                    || document.querySelector('.block-body.js-threadList')
                    || document.querySelector('.smg-article-grid')
                    || document.querySelector('.p-body-main .block-body');
            }

            const LIST_ITEM_SELECTOR = '.structItem--thread, .structItem--bookmark, .message--articlePreview';
            const listMetaCache = new WeakMap();
            const parseListCount = text => {
                if (!text) return 0;
                const clean = text.replace(/[^0-9.KMkm]/g, '').trim().toUpperCase();
                if (!clean) return 0;
                if (clean.endsWith('M')) return (parseFloat(clean) || 0) * 1000000;
                if (clean.endsWith('K')) return (parseFloat(clean) || 0) * 1000;
                return parseInt(clean, 10) || 0;
            };
            const timeValue = time => {
                if (!time) return 0;
                const ts = parseInt(time.getAttribute('data-timestamp') || time.getAttribute('data-time') || '0', 10);
                if (ts > 10000) return ts;
                const dt = time.getAttribute('datetime');
                if (dt) { const ms = Date.parse(dt); if (!isNaN(ms)) return Math.floor(ms / 1000); }
                return 0;
            };
            function listItemMeta(el) {
                if (!el) return { title: '', author: '', badges: [], tags: [], values: {} };
                const cached = listMetaCache.get(el);
                if (cached) return cached;
                const titleA = el.querySelector('.structItem-title a[href*="/threads/"]')
                    || el.querySelector('.structItem-title a, .contentRow-title a, .articlePreview-title a, h3 a');
                const userA = el.querySelector('.username, [data-user-id], .structItem-parts a');
                const badges = extractRowBadges(el);
                const tags = badges.map(b => (b.name || '').toLowerCase().replace(/^[#\s]+|[#\s]+$/g, '').trim());
                const startTime = el.querySelector('.structItem-startDate time, .contentRow-minor time, time');
                const lastTime = el.querySelector('.structItem-latestDate, .structItem-cell--latest time, .structItem-latestDate time, .structItem-cell--latest .u-dt');
                const reply = el.querySelector('.structItem-cell--meta dt:first-child + dd, .pairs--justified dd');
                const views = el.querySelector('.structItem-cell--meta dl:nth-child(2) dd, .structItem-cell--meta dt:last-of-type + dd');
                const reacts = el.querySelector('.structItem-cell--meta .reactions, [data-reaction-score]');
                const meta = {
                    title: (titleA ? titleA.textContent : '').replace(/\s+/g, ' ').trim().toLowerCase(),
                    author: (userA ? userA.textContent : '').replace(/\s+/g, ' ').trim().toLowerCase(),
                    badges,
                    tags,
                    values: {
                        title: (titleA ? titleA.textContent : '').replace(/\s+/g, ' ').trim().toLowerCase(),
                        post_date: timeValue(startTime),
                        last_post_date: timeValue(lastTime),
                        reply_count: reply ? parseListCount(reply.textContent) : 0,
                        view_count: views ? parseListCount(views.textContent) : 0,
                        first_post_reaction_score: reacts ? (reacts.getAttribute('data-reaction-score') ? parseInt(reacts.getAttribute('data-reaction-score'), 10) || 0 : parseListCount(reacts.textContent)) : 0
                    }
                };
                listMetaCache.set(el, meta);
                return meta;
            }
            function invalidateListMeta(roots) {
                if (!roots) return;
                normalizeRoots(roots).forEach(root => {
                    const row = root.closest && root.closest(LIST_ITEM_SELECTOR);
                    if (row) listMetaCache.delete(row);
                    if (root.matches && root.matches(LIST_ITEM_SELECTOR)) listMetaCache.delete(root);
                    if (root.querySelectorAll) root.querySelectorAll(LIST_ITEM_SELECTOR).forEach(item => listMetaCache.delete(item));
                });
            }

            let featChip = null;
            let starterInput = null;

            function applyForumFilterViaUrl() {
                const url = new URL(location.pathname, location.origin);
                if (currentLastDays && currentLastDays !== '0') url.searchParams.set('last_days', currentLastDays);
                else url.searchParams.set('last_days', '-1');
                if (currentSortOrder) url.searchParams.set('order', currentSortOrder);
                if (currentSortDir) url.searchParams.set('direction', currentSortDir);

                let pIdx = 0;
                activeClientBadges.forEach(badgeKey => {
                    if (serverPrefixMap.has(badgeKey)) {
                        url.searchParams.set(`prefix_id[${pIdx}]`, serverPrefixMap.get(badgeKey));
                        pIdx++;
                    }
                });
                if (featChip && featChip.dataset.on === '1') url.searchParams.set('featured', '1');
                const sv = starterInput ? starterInput.value.trim() : '';
                if (sv) url.searchParams.set('starter', sv);

                dockGo(url.toString());
            }

            function sortListItems(order, direction) {
                if (order) currentSortOrder = order;
                if (listSortTxt) listSortTxt.textContent = getListSortLabel(currentSortOrder);
                if (listSortTxtM) listSortTxtM.textContent = getListSortLabel(currentSortOrder);
                const tip = IS_PT
                    ? `Ordenação atual: por ${getListSortLabel(currentSortOrder)}. Clique para alternar`
                    : `Current sort: by ${getListSortLabel(currentSortOrder)}. Click to change`;
                if (btnListSort) setBtnLabel(btnListSort, tip);
                if (btnListSortM) setBtnLabel(btnListSortM, tip);

                const listContainer = getThreadListContainer();
                if (!listContainer) return;
                if (/\/watched\/threads(?:\/|$)/.test(location.pathname) && watchedVirtualCount() != null) {
                    watchedVirtualSetSort(currentSortOrder, direction || currentSortDir, { scrollToTop: true });
                    return;
                }
                const items = Array.from(listContainer.querySelectorAll(LIST_ITEM_SELECTOR));
                if (items.length < 2) return;
                const activeOrder = order || currentSortOrder;
                const entries = items.map(el => ({ el, value: listItemMeta(el).values[activeOrder] }));
                entries.sort((a, b) => {
                    const va = a.value, vb = b.value;
                    let res = 0;
                    if (typeof va === 'string') res = va.localeCompare(vb);
                    else res = va - vb;
                    return direction === 'desc' ? -res : res;
                });

                const frag = document.createDocumentFragment();
                entries.forEach(entry => frag.appendChild(entry.el));
                listContainer.appendChild(frag);
            }

            const sortOptions = [
                { key: 'last_post_date', label: '🕒 ' + (IS_PT ? 'Última mensagem' : 'Last message') },
                { key: 'post_date', label: '📅 ' + (IS_PT ? 'Primeira mensagem' : 'First message') },
                { key: 'title', label: '🔤 ' + (IS_PT ? 'Título' : 'Title') },
                { key: 'reply_count', label: '💬 ' + (IS_PT ? 'Respostas' : 'Replies') },
                { key: 'view_count', label: '👁️ ' + (IS_PT ? 'Visualizações' : 'Views') },
                { key: 'first_post_reaction_score', label: '❤️ ' + (IS_PT ? 'Curtidas' : 'Likes') }
            ];

            const periodOptions = [
                { value: '0', label: IS_PT ? 'A qualquer momento' : 'Any time' },
                { value: '7', label: IS_PT ? '7 dias' : '7 days' },
                { value: '14', label: IS_PT ? '14 dias' : '14 days' },
                { value: '30', label: IS_PT ? '30 dias' : '30 days' },
                { value: '60', label: IS_PT ? '2 meses' : '2 months' },
                { value: '90', label: IS_PT ? '3 meses' : '3 months' },
                { value: '182', label: IS_PT ? '6 meses' : '6 months' },
                { value: '365', label: IS_PT ? '1 ano' : '1 year' }
            ];

            function buildSortPop() {
                if (!sortBody) return;
                sortBody.innerHTML = '';

                // 1. Ordenar por
                const sRow = lfRow(IS_PT ? 'Ordenar por' : 'Sort by');
                sRow.className = 'smg-lf-row smg-lf-sort-row';
                const grid = document.createElement('div');
                grid.className = 'smg-lf-sort-grid';

                sortOptions.forEach(opt => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'smg-lf-sort-opt' + (currentSortOrder === opt.key ? ' active' : '');
                    btn.textContent = opt.label;
                    btn.dataset.sort = opt.key;
                    btn.addEventListener('click', () => {
                        currentSortOrder = opt.key;
                        grid.querySelectorAll('.smg-lf-sort-opt').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        if (listSortTxt) listSortTxt.textContent = getListSortLabel(currentSortOrder);
                        if (listSortTxtM) listSortTxtM.textContent = getListSortLabel(currentSortOrder);
                        const tip = IS_PT
                            ? `Ordenação atual: por ${getListSortLabel(currentSortOrder)}. Clique para alternar`
                            : `Current sort: by ${getListSortLabel(currentSortOrder)}. Click to change`;
                        if (btnListSort) setBtnLabel(btnListSort, tip);
                        if (btnListSortM) setBtnLabel(btnListSortM, tip);
                        sortListItems(currentSortOrder, currentSortDir);
                    });
                    grid.appendChild(btn);
                });
                sRow.appendChild(grid);
                sortBody.appendChild(sRow);

                // 2. Direção
                const dRow = lfRow(IS_PT ? 'Direção' : 'Direction');
                const dirGroup = document.createElement('div');
                dirGroup.className = 'smg-lf-dir-group';
                dirGroup.innerHTML = `
                    <button type="button" class="smg-lf-dir-opt ${currentSortDir === 'desc' ? 'active' : ''}" data-dir="desc">↓ ${IS_PT ? 'Decrescente' : 'Descending'}</button>
                    <button type="button" class="smg-lf-dir-opt ${currentSortDir === 'asc' ? 'active' : ''}" data-dir="asc">↑ ${IS_PT ? 'Crescente' : 'Ascending'}</button>
                `;
                dirGroup.querySelectorAll('.smg-lf-dir-opt').forEach(btn => {
                    btn.addEventListener('click', () => {
                        currentSortDir = btn.dataset.dir;
                        dirGroup.querySelectorAll('.smg-lf-dir-opt').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        sortListItems(currentSortOrder, currentSortDir);
                    });
                });
                dRow.appendChild(dirGroup);
                sortBody.appendChild(dRow);

                // 3. Última atualização / Período
                const pRow = lfRow(IS_PT ? 'Última atualização' : 'Last updated');
                const pSelect = document.createElement('select');
                pSelect.className = 'smg-lf-select';
                periodOptions.forEach(p => {
                    const opt = document.createElement('option');
                    opt.value = p.value;
                    opt.textContent = p.label;
                    if (p.value === currentLastDays) opt.selected = true;
                    pSelect.appendChild(opt);
                });
                pSelect.addEventListener('change', () => {
                    currentLastDays = pSelect.value;
                });
                pRow.appendChild(pSelect);
                sortBody.appendChild(pRow);

                // 4. Se houver formulário do servidor, botão de Aplicar / Recarregar
                if (lfData && lfData.token) {
                    const apply = document.createElement('button');
                    apply.type = 'button';
                    apply.className = 'smg-lf-apply';
                    apply.textContent = IS_PT ? 'Filtrar / Recarregar' : 'Filter / Reload';
                    apply.addEventListener('click', () => {
                        if (/\/forums\//i.test(location.pathname)) {
                            applyForumFilterViaUrl();
                        } else {
                            const fields = [['_xfToken', lfData.token], ['apply', '1']];
                            if (currentSortOrder) fields.push(['order', currentSortOrder]);
                            if (currentSortDir) fields.push(['direction', currentSortDir]);
                            if (currentLastDays) fields.push(['last_days', currentLastDays]);
                            postForm(lfData.action, fields);
                        }
                    });
                    sortBody.appendChild(apply);
                }

                i18nDom(sortBody);
            }

            function getPageBadges() {
                const badgeMap = new Map();
                const container = getThreadListContainer();
                const virtualBadges = /\/watched\/threads(?:\/|$)/.test(location.pathname) && watchedVirtualGetBadges();
                const items = virtualBadges ? [] : (container ? Array.from(container.querySelectorAll(LIST_ITEM_SELECTOR)) : []);
                (virtualBadges || []).forEach(b => {
                    const name = (b.name || '').trim();
                    const key = normalizeTag(name);
                    if (name && key && !badgeMap.has(key)) badgeMap.set(key, Object.assign({}, b));
                });
                items.forEach(row => {
                    const bList = listItemMeta(row).badges;
                    bList.forEach(b => {
                        const name = (b.name || '').trim();
                        if (!name) return;
                        const k = name.toLowerCase().replace(/^[#\s]+|[#\s]+$/g, '').trim();
                        if (!badgeMap.has(k)) {
                            badgeMap.set(k, { name: name.replace(/^[#\s]+|[#\s]+$/g, '').trim(), type: b.type, className: b.className, style: b.style, count: 0 });
                        }
                        badgeMap.get(k).count++;
                    });
                });
                if (serverPrefixMap && serverPrefixMap.size > 0) {
                    serverPrefixMap.forEach((prefixId, nameKey) => {
                        if (!badgeMap.has(nameKey)) {
                            let cls = KNOWN_XF_PREFIXES[nameKey] ? KNOWN_XF_PREFIXES[nameKey] : 'label label--misc';
                            if (!cls.includes('label')) cls = 'label ' + cls;
                            const displayName = nameKey.charAt(0).toUpperCase() + nameKey.slice(1);
                            badgeMap.set(nameKey, { name: displayName, type: 'prefix', className: cls, style: '', count: 0 });
                        }
                    });
                }
                return Array.from(badgeMap.values());
            }

            function applyLocalFilter(userInitiated) {
                const container = getThreadListContainer();
                if (!container) return;
                const q = clientFilterQuery.toLowerCase().trim();
                const activeSelectedTags = new Set(Array.from(activeClientBadges).map(normalizeTag));
                if (/\/watched\/threads(?:\/|$)/.test(location.pathname) && watchedVirtualCount() != null) {
                    const total = watchedVirtualCount();
                    const visible = watchedVirtualSetFilter(q, activeSelectedTags, { scrollToTop: !!userInitiated });
                    const countText = visible === total
                        ? (IS_PT ? `${total} tópicos` : `${total} threads`)
                        : (IS_PT ? `${visible} de ${total} tópicos` : `${visible} of ${total} threads`);
                    const popCount = listFilterPop && listFilterPop.querySelector('.smg-lf-counter');
                    if (popCount) popCount.textContent = countText;
                    return;
                }
                const items = Array.from(container.querySelectorAll(LIST_ITEM_SELECTOR));

                let visible = 0;
                items.forEach(row => {
                    const meta = listItemMeta(row);
                    const title = meta.title;
                    const author = meta.author;
                    const threadTags = meta.tags;

                    const badgeMatch = activeSelectedTags.size === 0 || threadTags.some(t => activeSelectedTags.has(t));
                    const queryMatch = !q || title.includes(q) || author.includes(q) || threadTags.some(t => t.includes(q));

                    const show = badgeMatch && queryMatch;
                    if (show) {
                        row.style.removeProperty('display');
                        row.classList.remove('smg-hidden');
                        visible++;
                    } else {
                        row.style.setProperty('display', 'none', 'important');
                        row.classList.add('smg-hidden');
                    }
                });

                // Ocultar separadores de scroll infinito cujas threads estejam todas ocultas
                document.querySelectorAll('.smg-inf-sep').forEach(sep => {
                    let curr = sep.nextElementSibling;
                    let hasVisible = false;
                    let hasAnyItem = false;
                    while (curr && !curr.classList.contains('smg-inf-sep')) {
                        if (curr.matches(LIST_ITEM_SELECTOR)) {
                            hasAnyItem = true;
                            if (curr.style.display !== 'none' && !curr.classList.contains('smg-hidden')) {
                                hasVisible = true;
                                break;
                            }
                        }
                        curr = curr.nextElementSibling;
                    }
                    if (hasAnyItem && !hasVisible) {
                        sep.style.setProperty('display', 'none', 'important');
                    } else {
                        sep.style.removeProperty('display');
                    }
                });

                const countText = (visible === items.length)
                    ? (IS_PT ? `${items.length} tópicos` : `${items.length} threads`)
                    : (IS_PT ? `${visible} de ${items.length} tópicos` : `${visible} of ${items.length} threads`);

                if (listFilterPop) {
                    const popCount = listFilterPop.querySelector('.smg-lf-counter');
                    if (popCount) popCount.textContent = countText;
                }


                let emptyEl = container.querySelector('.smg-watched-empty');
                if (visible === 0 && items.length > 0) {
                    if (!emptyEl) {
                        emptyEl = document.createElement('div');
                        emptyEl.className = 'smg-watched-empty';
                        emptyEl.textContent = i18n('No matching threads found.');
                        container.appendChild(emptyEl);
                    }
                } else if (emptyEl) {
                    emptyEl.remove();
                }
            }

            window.smgReapplyFilters = roots => {
                try {
                    invalidateListMeta(roots);
                    if (clientBadgeMultiselect && typeof clientBadgeMultiselect.updateBadges === 'function') {
                        clientBadgeMultiselect.updateBadges(getPageBadges());
                    }
                    if (clientFilterQuery || activeClientBadges.size > 0) {
                        applyLocalFilter();
                    }
                } catch (e) {}
            };

            function buildClientListFilter() {
                if (!lfBody) return;
                lfBody.innerHTML = '';

                // Top row: Counter + Clear button
                const topRow = document.createElement('div');
                topRow.className = 'smg-lf-headrow';
                const container = getThreadListContainer();
                const virtualCount = /\/watched\/threads(?:\/|$)/.test(location.pathname) ? watchedVirtualCount() : null;
                const totalItems = virtualCount == null ? (container ? container.querySelectorAll(LIST_ITEM_SELECTOR).length : 0) : virtualCount;
                topRow.innerHTML = `
                    <span class="smg-lf-counter">${IS_PT ? `${totalItems} tópicos` : `${totalItems} threads`}</span>
                    <button type="button" class="smg-lf-reset-btn">${i18n('Clear filters')}</button>
                `;
                lfBody.appendChild(topRow);
                if (/\/watched\/threads(?:\/|$)/.test(location.pathname)) {
                    const state = document.createElement('div');
                    state.className = 'smg-lf-index-state';
                    state.textContent = watchedIndexComplete
                        ? i18n('All followed pages are loaded.')
                        : i18n('Partial list: some followed pages may not be loaded.');
                    lfBody.appendChild(state);
                }

                // Search row (instant search input)
                const searchingWatched = /\/watched\/threads(?:\/|$)/.test(location.pathname);
                const sRow = lfRow(searchingWatched ? i18n('Search all followed threads') : i18n('Search in page'));
                const sInput = document.createElement('input');
                sInput.type = 'text';
                sInput.className = 'smg-lf-input';
                sInput.placeholder = i18n('Filter by title, author or tag…');
                sInput.value = clientFilterQuery;
                sRow.appendChild(sInput);
                lfBody.appendChild(sRow);

                sInput.addEventListener('input', () => {
                    clientFilterQuery = sInput.value;
                    applyLocalFilter(true);
                });

                // Multiselect dropdown de Badges & Tags
                const bRow = lfRow(IS_PT ? 'Badges & Tags' : 'Badges & Tags');
                clientBadgeMultiselect = createBadgeMultiselect({
                    badges: getPageBadges(),
                    activeBadges: activeClientBadges,
                    placeholder: i18n('Search tags…'),
                    buttonLabel: IS_PT ? 'Filtrar por Badges / Tags' : 'Filter by Badges / Tags',
                    onChange: () => applyLocalFilter(true)
                });
                bRow.appendChild(clientBadgeMultiselect);
                lfBody.appendChild(bRow);

                // Reset button listener
                topRow.querySelector('.smg-lf-reset-btn').addEventListener('click', () => {
                    clientFilterQuery = '';
                    sInput.value = '';
                    activeClientBadges.clear();
                    if (clientBadgeMultiselect && typeof clientBadgeMultiselect.reset === 'function') {
                        clientBadgeMultiselect.reset();
                    }
                    applyLocalFilter(true);
                });

                i18nDom(lfBody);
                applyLocalFilter();
            }

            function buildListFilter(form) {
                lfData = { action: form.getAttribute('action') || location.pathname, token: form.querySelector('input[name="_xfToken"]')?.value || '' };
                const orderOrig = form.querySelector('select[name="order"]');
                const dirOrig = form.querySelector('select[name="direction"]');
                const lastOrig = form.querySelector('select[name="last_days"]');
                if (orderOrig?.value) {
                    currentSortOrder = orderOrig.value;
                    if (listSortTxt) listSortTxt.textContent = getListSortLabel(currentSortOrder);
                    if (listSortTxtM) listSortTxtM.textContent = getListSortLabel(currentSortOrder);
                    const tip = IS_PT
                        ? `Ordenação atual: por ${getListSortLabel(currentSortOrder)}. Clique para alternar`
                        : `Current sort: by ${getListSortLabel(currentSortOrder)}. Click to change`;
                    if (btnListSort) setBtnLabel(btnListSort, tip);
                    if (btnListSortM) setBtnLabel(btnListSortM, tip);
                }
                if (dirOrig?.value) currentSortDir = dirOrig.value;
                if (lastOrig?.value) currentLastDays = lastOrig.value;

                serverPrefixMap.clear();
                harvestPrefixesFromDoc(form);
                const prefixSelect = form.querySelector('select[name="prefix_id[]"]') || form.querySelector('select[name*="prefix"]');
                if (prefixSelect) {
                    Array.from(prefixSelect.querySelectorAll('option')).forEach(opt => {
                        if (opt.value && opt.value !== '-1' && opt.value !== '') {
                            const txt = (opt.textContent || '').replace(/\s+/g, ' ').trim();
                            if (txt) {
                                const k = txt.toLowerCase().replace(/^[#\s]+|[#\s]+$/g, '').trim();
                                serverPrefixMap.set(k, opt.value);
                                if (opt.selected) {
                                    activeClientBadges.add(k);
                                }
                            }
                        }
                    });
                }

                if (sortBody) buildSortPop();
                if (!lfBody) return;
                lfBody.innerHTML = '';

                // Top row: Counter + Clear button
                const topRow = document.createElement('div');
                topRow.className = 'smg-lf-headrow';
                const container = getThreadListContainer();
                const totalItems = container ? container.querySelectorAll(LIST_ITEM_SELECTOR).length : 0;
                topRow.innerHTML = `
                    <span class="smg-lf-counter">${IS_PT ? `${totalItems} tópicos` : `${totalItems} threads`}</span>
                    <button type="button" class="smg-lf-reset-btn">${i18n('Clear filters')}</button>
                `;
                lfBody.appendChild(topRow);

                // Busca rápida na página
                const sRow = lfRow(i18n('Search in page'));
                const sInput = document.createElement('input');
                sInput.type = 'text';
                sInput.className = 'smg-lf-input';
                sInput.placeholder = i18n('Filter by title, author or tag…');
                sInput.value = clientFilterQuery;
                sRow.appendChild(sInput);
                lfBody.appendChild(sRow);
                sInput.addEventListener('input', () => {
                    clientFilterQuery = sInput.value;
                    applyLocalFilter(true);
                });

                // Em destaque (toggle)
                const featOrig = form.querySelector('input[name="featured"]');
                featChip = null;
                if (featOrig) {
                    const row = lfRow('');
                    featChip = document.createElement('button');
                    featChip.type = 'button';
                    featChip.className = 'smg-chip smg-chip-toggle' + (featOrig.checked ? ' active' : '');
                    featChip.dataset.on = featOrig.checked ? '1' : '0';
                    featChip.innerHTML = '<span class="smg-chip-check">' + svgIcon('<path d="M20 6 9 17l-5-5"/>') + '</span>' + (IS_PT ? 'Apenas em destaque' : 'Featured only');
                    featChip.addEventListener('click', () => { const on = featChip.dataset.on !== '1'; featChip.dataset.on = on ? '1' : '0'; featChip.classList.toggle('active', on); });
                    row.appendChild(featChip);
                    lfBody.appendChild(row);
                }

                // Multiselect dropdown de Badges & Tags
                const isForumListing = /\/forums\//i.test(location.pathname);
                const bRow = lfRow(IS_PT ? 'Badges & Tags' : 'Badges & Tags');
                clientBadgeMultiselect = createBadgeMultiselect({
                    badges: getPageBadges(),
                    activeBadges: activeClientBadges,
                    placeholder: i18n('Search tags…'),
                    buttonLabel: IS_PT ? 'Filtrar por Badges / Tags' : 'Filter by Badges / Tags',
                    onChange: () => {
                        // Apenas atualiza o conjunto activeClientBadges, não recarrega automaticamente
                    }
                });
                bRow.appendChild(clientBadgeMultiselect);
                lfBody.appendChild(bRow);

                // Iniciado por
                const starterOrig = form.querySelector('input[name="starter"]');
                starterInput = null;
                if (starterOrig) {
                    const row = lfRow(IS_PT ? 'Iniciado por' : 'Started by');
                    starterInput = document.createElement('input');
                    starterInput.type = 'text';
                    starterInput.className = 'smg-lf-input';
                    starterInput.placeholder = IS_PT ? 'Nome de usuário' : 'Username';
                    starterInput.value = starterOrig.value || '';
                    row.appendChild(starterInput);
                    lfBody.appendChild(row);
                }

                // Reset button listener
                topRow.querySelector('.smg-lf-reset-btn').addEventListener('click', () => {
                    clientFilterQuery = '';
                    sInput.value = '';
                    activeClientBadges.clear();
                    if (clientBadgeMultiselect && typeof clientBadgeMultiselect.reset === 'function') {
                        clientBadgeMultiselect.reset();
                    }
                    if (featChip) { featChip.dataset.on = '0'; featChip.classList.remove('active'); }
                    if (starterInput) starterInput.value = '';
                    if (isForumListing) {
                        applyForumFilterViaUrl();
                        return;
                    }
                    applyLocalFilter();
                });

                // Filtrar
                const apply = document.createElement('button');
                apply.type = 'button';
                apply.className = 'smg-lf-apply';
                apply.textContent = IS_PT ? 'Filtrar' : 'Filter';
                apply.addEventListener('click', () => {
                    applyForumFilterViaUrl();
                });
                lfBody.appendChild(apply);
                i18nDom(lfBody);
            }

            const tryBuild = form => {
                if (!form) return false;
                try { buildListFilter(form); } catch (err) { console.warn('[smg] erro ao montar filtro', err); buildClientListFilter(); buildSortPop(); }
                return true;
            };

            const loadViaNative = () => {
                const trigger = document.querySelector('.filterBar-menuTrigger');
                const menuBody = document.querySelector('.filterBar .js-filterMenuBody');
                if (!trigger || !menuBody) { buildClientListFilter(); buildSortPop(); return; }
                if (tryBuild(menuBody.querySelector('form'))) return;

                const closeNative = () => document.querySelectorAll('.menu[data-href*="filters"], .menu.is-active, [data-menu="menu"]').forEach(m => {
                    if (m.classList.contains('is-active') || (m.getAttribute('data-href') || '').includes('filters')) {
                        m.classList.remove('is-active');
                        m.setAttribute('aria-hidden', 'true');
                    }
                });
                const hide = document.createElement('style');
                hide.textContent = '.menu[data-href*="filters"], .filterBar .menu, .menu.js-filterMenuBody, .menu.is-active { opacity: 0 !important; pointer-events: none !important; visibility: hidden !important; }';
                document.head.appendChild(hide);
                const sy = window.scrollY;
                trigger.click();

                let tries = 0;
                const poll = setInterval(() => {
                    const f = menuBody.querySelector('form');
                    if (f) {
                        clearInterval(poll);
                        tryBuild(f);
                        closeNative();
                        window.scrollTo(0, sy);
                        setTimeout(() => hide.remove(), 100);
                    } else if (++tries > 60) {
                        clearInterval(poll);
                        closeNative();
                        hide.remove();
                        buildClientListFilter();
                        buildSortPop();
                    }
                }, 100);
            };

            function loadListFilter(forceSort) {
                if (lfLoaded) {
                    if (location.pathname.includes('/watched/') || location.pathname.includes('/bookmarks') || !document.querySelector('.filterBar-menuTrigger')) {
                        if (/\/watched\/threads(?:\/|$)/.test(location.pathname) && !watchedIndexComplete) {
                            loadWatchedListForFilter();
                        } else {
                            buildClientListFilter();
                            buildSortPop();
                        }
                    } else if (forceSort) {
                        buildSortPop();
                    }
                    return;
                }
                lfLoaded = true;
                if (location.pathname.includes('/watched/') || location.pathname.includes('/bookmarks') || !document.querySelector('.filterBar-menuTrigger')) {
                    if (/\/watched\/threads(?:\/|$)/.test(location.pathname)) loadWatchedListForFilter();
                    else { buildClientListFilter(); buildSortPop(); }
                    return;
                }
                const url = document.querySelector('.filterBar .menu[data-href]')?.getAttribute('data-href');
                if (!url) { loadViaNative(); return; }
                const tok = (document.documentElement.getAttribute('data-csrf') || '').trim();
                fetch(url + (url.includes('?') ? '&' : '?') + '_xfResponseType=json&_xfWithData=1' + (tok ? '&_xfToken=' + encodeURIComponent(tok) : ''), { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                    .then(r => r.text())
                    .then(text => {
                        let h = text;
                        try {
                            const j = JSON.parse(text);
                            if (j && j.html && typeof j.html === 'object' && j.html.content) h = j.html.content;
                            else if (j && typeof j.html === 'string') h = j.html;
                        } catch {}
                        const form = new DOMParser().parseFromString(h, 'text/html').querySelector('form');
                        if (!tryBuild(form)) loadViaNative();
                    })
                    .catch(err => { console.warn('[smg] erro no fetch do filtro', err); loadViaNative(); });
            }

            function loadWatchedListForFilter() {
                if (watchedIndexFlight) return watchedIndexFlight;
                if (!lfBody || typeof drainWatchedThreads !== 'function') {
                    watchedIndexComplete = false;
                    buildClientListFilter();
                    buildSortPop();
                    return Promise.resolve();
                }
                lfBody.replaceChildren();
                const status = document.createElement('div');
                status.className = 'smg-lf-index-state';
                status.textContent = i18n('Loading all followed pages…');
                lfBody.appendChild(status);
                watchedIndexFlight = drainWatchedThreads().then(result => {
                    watchedIndexComplete = !!(result && result.complete);
                    buildClientListFilter();
                    buildSortPop();
                }).catch(() => {
                    watchedIndexComplete = false;
                    buildClientListFilter();
                    buildSortPop();
                }).then(() => { watchedIndexFlight = null; });
                return watchedIndexFlight;
            }

            if (btnListFilter) {
                btnListFilter.addEventListener('click', e => {
                    e.stopPropagation();
                    if (navWrapper.classList.contains('listfilter-open')) { closePopovers(); return; }
                    openDockPop('listfilter-open');
                    loadListFilter();
                });
            }

            if (btnListSort) {
                btnListSort.addEventListener('click', e => {
                    e.stopPropagation();
                    if (navWrapper.classList.contains('listsort-open')) { closePopovers(); return; }
                    openDockPop('listsort-open');
                    if (!lfLoaded) loadListFilter(true);
                    else buildSortPop();
                });
            }
        };
        setupListSortAndFilter();

        // The dock popovers share outside-click and Escape handling.
        smgPopover({
            inside: t => [mobilePagePop, postSortPop, listFilterPop, sortPop, ...pageTriggers, ...sortTriggers, btnListFilter, btnListFilterM, btnListSort, btnListSortM]
                .some(el => el && el.contains(t))
                || threadActions.contains(t) || btnThreadMore.contains(t) || btnThreadMoreM.contains(t)
                || !!(t.closest && t.closest('.filterBar')),   // exceção: não fecha ao usar o loader nativo
            isOpen: () => !threadActions.hidden || !!dockControlPopover || ['listfilter-open', 'listsort-open'].some(c => navWrapper.classList.contains(c)),
            close: () => closePopovers(),
            place: () => { placeThreadActions(); placeDockControl(); },
        });

        // ---- helpers de post ----
        let lastPostScan = 0, lastScanHeight = 0;
        function refreshPosts() {   // scroll infinito anexa posts DEPOIS do build → re-materializa a lista (só quando cresce)
            const h = document.documentElement.scrollHeight;
            if (h === lastScanHeight) return;   // nada anexado desde o último scan → poupa o qSA doc-wide + closest por anchor
            lastScanHeight = h;
            const p = queryDockPosts();
            if (p.length > posts.length) posts = p;
        }
        // sondagem "cheguei no fim da lista?" (scroll infinito anexou posts) — throttled 800ms.
        // O estado dos botões é constante; o scroll só verifica quando o último post
        // entrou na área de pré-carregamento.
        function pollEndOfList() {
            const now = Date.now();
            if (now - lastPostScan <= 800) return;
            lastPostScan = now;
            // "perto do fim?" só precisa do ÚLTIMO anchor (1 rect) — getCurrentPostIndex() lia o rect de
            // TODOS os posts até o atual (O(N) num thread fundo) só pra gatear este refresh
            const last = posts[posts.length - 1];
            if (last && last.getBoundingClientRect().top < window.innerHeight * 2) refreshPosts();
        }

        // ---- scroll topo / fundo (substituem o nav de post) ----
        btnUp.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        btnDown.addEventListener('click', () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));

        // ---- watch thread ----
        function getWatchButton() {
            return document.querySelector('.p-body :is(.buttonGroup, .p-title-pageAction) [data-sk-watch][data-sk-unwatch]');
        }

        const paintWatch = on => {
            const tip = on
                ? (IS_PT ? 'Seguindo este tópico. Clique para deixar de seguir' : 'Watching this thread. Click to unwatch')
                : (IS_PT ? 'Seguir este tópico (receber notificações)' : 'Watch thread (receive updates)');
            [btnWatch, btnWatchM].filter(Boolean).forEach(b => {
                setBtnIcon(b, on ? ICONS.unwatch : ICONS.watch);
                setBtnLabel(b, tip);
                b.classList.toggle('smg-active', on);   // destaca quando seguindo
            });
        };
        function updateWatchIcon() { paintWatch(smgIsWatching(getWatchButton())); }

        btnWatch.addEventListener('click', async () => {
            const watchBtn = getWatchButton();
            if (!watchBtn) return;
            const wasWatching = smgIsWatching(watchBtn);
            paintWatch(!wasWatching);   // REATIVO: vira o estado na hora (otimista)
            watchBtn.click();
            const confirmBtn = await waitForElement('.overlay button[type="submit"].button--primary');
            confirmBtn?.click();
            setTimeout(() => {
                updateWatchIcon();                  // re-sincroniza com o real (corrige se errou)
                const nowWatching = smgIsWatching(getWatchButton());
                // sincroniza o NOSSO banco do feed com a mudança: passou a seguir → adiciona a thread (puxa posts já); deixou de seguir → remove
                if (nowWatching && !wasWatching) safe(ingestCurrentThreadPageIfFollowed);
                else if (!nowWatching && wasWatching) safe(feedRemoveCurrentThread);
            }, 1500);
        });

        updateWatchIcon();

        // ---- paginação ----
        // ---- sort ----
        function updateSortIcon() {
            const label = i18n('Sort by') + ' · ' + i18n(sortIsDate ? 'Date' : 'Reactions');
            sortTriggers.forEach(trigger => {
                setBtnIcon(trigger, sortIsDate ? ICONS.sortDate : ICONS.flame);
                setBtnLabel(trigger, label);
            });
            const selected = sortIsDate ? 'date' : 'reactions';
            postSortPop.querySelectorAll('button').forEach(option => {
                option.setAttribute('aria-pressed', String(option.dataset.sort === selected));
            });
        }

        function choosePostSort(wantDate) {
            if (wantDate === sortIsDate) return;
            const targetUrl = getSortHref(wantDate);
            if (!targetUrl) return;
            sortIsDate = wantDate;
            updateSortIcon();
            dockGo(targetUrl);
        }

        sortTriggers.forEach(trigger => trigger.addEventListener('click', () => {
            if (isThread) toggleDockControl(trigger, postSortPop, postSortPop.querySelector('[aria-pressed="true"]'));
        }));
        postSortPop.querySelectorAll('button').forEach(option => {
            option.addEventListener('click', () => {
                closeDockControl(true);
                choosePostSort(option.dataset.sort === 'date');
            });
        });

        updateSortIcon();

        // ---- estado inicial dos botões (1×) + sondagem de fim-de-lista no scroll ----

        onScrollRaf(pollEndOfList);
    }
