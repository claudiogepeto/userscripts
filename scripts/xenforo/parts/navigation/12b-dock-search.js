    // navigation/12b-dock-search.js
    // Owns: the search popover/dialog and its result pager, inside setupPostNavigation (continued from 12a).
    // Exposes: nothing top-level (local to setupPostNavigation).
    // Depends on: navigation/12a-dock locals, thread/07-posts-misc (createPager), core/06-helpers.
        // ---- search: popover de busca (XenForo /search/search) ----
        const setupSearch = () => {
            harvestPrefixesFromDoc(document);
            let threadId = '', forumId = '', ctxLabel = '';
            let currentScope = 'everywhere';

            function refreshSearchContext() {
                const previousThread = threadId, previousForum = forumId;
                const contentKey = document.documentElement.dataset.contentKey || '';
                threadId = location.pathname.match(/\/threads\/(?:[^/]+\.)?(\d+)(?:\/|$)/)?.[1] ||
                    (location.pathname.includes('/threads/') ? contentKey.match(/^thread-(\d+)$/)?.[1] : '') || '';
                const crumbs = [...document.querySelectorAll('.p-breadcrumbs a[href*="/forums/"], .breadcrumbs a[href*="/forums/"]')];
                const forumPath = /\/forums\/(?:[^/]+\.)?(\d+)(?:\/|$)/;
                const parent = crumbs.reverse().find(link => forumPath.test(link.getAttribute('href') || ''));
                forumId = location.pathname.match(forumPath)?.[1] || parent?.getAttribute('href').match(forumPath)?.[1] || '';
                ctxLabel = parent?.textContent.trim() || i18n('This forum');
                if ((currentScope === 'thread' && previousThread !== threadId) ||
                    (currentScope === 'forum' && previousForum !== forumId)) currentScope = 'everywhere';
                applyScopeUI();
                return previousThread !== threadId || previousForum !== forumId;
            }

            const searchInput = searchPop.querySelector('.smg-search-input');
            // input ATIVO: desktop usa o input REAL da topbar (dropdown); mobile usa o input do próprio modal.
            const getSearchInput = () => (window.innerWidth > 600 && document.querySelector('.smg-tb-search-input')) || searchInput;
            const searchResultsEl = searchPop.querySelector('.smg-search-results');
            const searchAdv = searchPop.querySelector('.smg-search-adv');
            const searchHistEl = searchPop.querySelector('.smg-search-history');
            const searchHistList = searchPop.querySelector('.smg-search-hist-list');
            const searchHistClear = searchPop.querySelector('.smg-search-hist-clear');
            const searchHistBadge = searchPop.querySelector('.smg-search-hist-badge');
            const searchEmptyEl = searchPop.querySelector('.smg-search-empty');

            // action + token do quick-search da própria página (robusto a subdiretório)
            const quickSearchForm = () => document.querySelector('form[data-xf-init="quick-search"]');
            const searchAction = forumSearchAction();
            if (searchAdv) searchAdv.href = searchAction.replace(/search\/?$/, ''); // /search/search -> /search/

            let applyingEntry = false;   // true durante fillFromEntry → segura o re-search por filtro

            const activeSearchBadges = new Set();
            let toggleTitleOnly = null;
            let sortSelect = null;
            let authorInput = null;
            let scopeSelect = null;
            let badgeMultiselect = null;
            let syncSearchToolbar = () => {};

            function applyScopeUI() {
                const isThread = currentScope === 'thread';
                const scoped = isThread || (currentScope === 'forum' && !!ctxLabel);   // tópico vale pelo threadId (mesmo sem título); fórum precisa do nome
                document.documentElement.classList.toggle('smg-search-scoped', scoped);
                const chipText = isThread ? i18n('This thread') : ctxLabel;   // TÓPICO: rótulo curto fixo (nomes de tópico podem ser enormes); FÓRUM: nome
                const kind = isThread ? '' : i18n('Forum');                   // tópico não precisa de tag — o rótulo já diz
                Array.prototype.forEach.call(document.querySelectorAll('.smg-tb-search-chip, .smg-search-chip'), ch => {
                    ch.hidden = !scoped;
                    const t = ch.querySelector('.smg-search-chip-t'); if (t) t.textContent = chipText;
                    let k = ch.querySelector('.smg-search-chip-k');
                    if (scoped && kind) { if (!k) { k = document.createElement('span'); k.className = 'smg-search-chip-k'; ch.insertBefore(k, t); } k.textContent = kind; }
                    else if (k) k.remove();
                });
                const ph = isThread ? i18n('Search in this thread') : (scoped ? (i18n('Search in') + ' ' + ctxLabel) : i18n('Search the forum…'));
                if (searchInput) searchInput.placeholder = ph;
                const tb = document.querySelector('.smg-tb-search-input'); if (tb) tb.placeholder = ph;
                const scSel = searchPop.querySelector('.smg-search-scope-select');
                if (scSel) {
                    for (const [scope, id] of [['thread', threadId], ['forum', forumId]]) {
                        const option = scSel.querySelector('option[value="' + scope + '"]');
                        option.hidden = option.disabled = !id;
                    }
                    scSel.value = currentScope;
                }
                syncSearchToolbar();
            }
            function unscope() { currentScope = 'everywhere'; applyScopeUI(); researchOnFilter(); try { getSearchInput().focus(); } catch (e) {} }
            // × do chip (delegado → cobre o chip da topbar E o do modal)
            document.addEventListener('pointerdown', e => {
                if (e.target.closest && (e.target.closest('.smg-search-chip-x') || e.target.closest('.smg-search-chip'))) {
                    e.preventDefault();
                }
            });
            document.addEventListener('click', e => {
                if (e.target.closest && (e.target.closest('.smg-search-chip-x') || e.target.closest('.smg-search-chip'))) {
                    e.preventDefault();
                    e.stopPropagation();
                    unscope();
                }
            });
            refreshSearchContext();

            // defaults configuráveis (engrenagem da barra) — DECLARADOS AQUI (antes do bloco que os usa no setup); comando explícito sempre vence
            const CFG_TITLES = 'smg-search-def-titles', CFG_ORDER = 'smg-search-def-order', CFG_LIKE = 'smg-search-like';
            let cfgTitles = localStorage.getItem(CFG_TITLES) === '1';                 // só-títulos por padrão (busca global/fórum)
            let cfgOrder = localStorage.getItem(CFG_ORDER) === '1';                   // por data por padrão
            let cfgLike = (localStorage.getItem(CFG_LIKE) ?? '1') === '1';            // wildcard de parte da palavra

            // BUSCA AVANÇADA (na barra): com query → abre os RESULTADOS NATIVOS numa nova aba (POST, igual o inline → garantido),
            // já com o escopo/filtros atuais; a página de resultados tem o painel pra refinar. Sem query → o form de busca avançada.
            const advUrl = searchAction.replace(/search\/?$/, '');   // /search/search → /search/
            Array.prototype.forEach.call(document.querySelectorAll('.smg-search-adv'), a => { a.href = advUrl; a.title = i18n('Advanced'); });   // href base (ctrl/middle-click)
            function currentSearch() {
                return {
                    q: getSearchInput().value.trim(), by: authorInput?.value.trim() || '',
                    scope: currentScope, titles: currentScope !== 'thread' && (toggleTitleOnly?.checked ?? cfgTitles),
                    order: (sortSelect ? sortSelect.value === 'date' : cfgOrder) ? 'date' : '',
                    badges: [...activeSearchBadges].sort(),
                    context: currentScope === 'thread' ? location.hostname + '/thread/' + threadId
                        : currentScope === 'forum' ? location.hostname + '/forum/' + forumId : '',
                };
            }
            function searchFields(search) {
                const token = quickSearchForm()?.querySelector('input[name="_xfToken"]')?.value ||
                    document.querySelector('input[name="_xfToken"]')?.value || document.documentElement.dataset.csrf || '';
                const fields = [['_xfToken', token]];
                const ids = search.badges.map(badge => {
                    const key = searchBadgeKey(badge);
                    return globalPrefixMap.get(key);
                });
                const nativePrefixes = search.scope !== 'thread' && ids.length > 0 && ids.every(Boolean);
                if (nativePrefixes) ids.forEach(id => fields.push(['c[prefixes][]', id]));
                const keywords = search.q || (!nativePrefixes ? search.badges.join(' ') : '');
                const normalized = flexibleSearchKeywords(keywords, cfgLike);
                if (normalized) fields.push(['keywords', normalized]);
                if (search.scope === 'thread' && threadId) fields.push(['c[thread]', threadId], ['search_type', 'post']);
                else if (search.scope === 'threads' || (!normalized && nativePrefixes)) fields.push(['search_type', 'thread']);
                if (search.scope === 'forum' && forumId) fields.push(['c[nodes][0]', forumId], ['c[child_nodes]', '1']);
                if (search.scope === 'watched') fields.push(['c[watched]', '1']);
                if (search.titles) fields.push(['c[title_only]', '1']);
                if (search.order) fields.push(['order', 'date']);
                if (search.by) fields.push(['c[users]', search.by]);
                return fields;
            }
            function hasSearchCriteria(search) {
                return search.q || search.by || search.badges.length || search.scope === 'watched';
            }
            function openAdvanced() {
                const search = currentSearch();
                if (!hasSearchCriteria(search)) { window.open(advUrl, '_blank', 'noopener'); return; }
                const fields = searchFields(search);
                const f = document.createElement('form'); f.method = 'post'; f.action = searchAction; f.target = '_blank'; f.rel = 'noopener'; f.style.display = 'none';
                fields.forEach(kv => { const i = document.createElement('input'); i.type = 'hidden'; i.name = kv[0]; i.value = kv[1]; f.appendChild(i); });
                document.body.appendChild(f); f.submit(); setTimeout(() => f.remove(), 0);
            }
            document.addEventListener('click', e => { const adv = e.target.closest && e.target.closest('.smg-search-adv'); if (adv) { e.preventDefault(); openAdvanced(); } });

            // CONFIG de defaults da busca (engrenagem na barra) — portalizada no body, igual o tooltip
            const cfgPortal = document.createElement('div'); cfgPortal.className = 'smg-search-cfg-portal';
            const cfgRow = (key, label, on) => '<label class="smg-search-cfg-row"><input type="checkbox" data-cfg="' + key + '"' + (on ? ' checked' : '') + '><span>' + label + '</span></label>';
            cfgPortal.innerHTML = '<div class="smg-search-cfg-head">' + i18n('Search defaults') + '</div>' +
                cfgRow(CFG_TITLES, i18n('Search titles only by default'), cfgTitles) +
                cfgRow(CFG_ORDER, i18n('Newest first by default'), cfgOrder) +
                cfgRow(CFG_LIKE, i18n('Match partial words'), cfgLike);
            document.body.appendChild(cfgPortal);
            cfgPortal.addEventListener('change', e => {
                const k = e.target.getAttribute && e.target.getAttribute('data-cfg'); if (!k) return;
                const on = !!e.target.checked; localStorage.setItem(k, on ? '1' : '0');
                if (k === CFG_TITLES) {
                    cfgTitles = on;
                    if (toggleTitleOnly) toggleTitleOnly.checked = on;
                } else if (k === CFG_ORDER) {
                    cfgOrder = on;
                    if (sortSelect) sortSelect.value = on ? 'date' : 'relevance';
                } else if (k === CFG_LIKE) cfgLike = on;
                syncSearchToolbar();
                researchOnFilter();   // re-busca com o novo default (se já tem query)
            });
            function closeCfg() { cfgPortal.classList.remove('open'); document.querySelectorAll('.smg-search-cfg').forEach(b => b.classList.remove('open')); }
            document.addEventListener('click', e => {
                const g = e.target.closest && e.target.closest('.smg-search-cfg');
                if (g) {
                    e.preventDefault(); e.stopPropagation();
                    const willOpen = !cfgPortal.classList.contains('open');
                    closeCfg();
                    if (willOpen) {
                        const r = g.getBoundingClientRect();
                        cfgPortal.classList.add('open');
                        g.classList.add('open');
                        const w = cfgPortal.offsetWidth || 240;
                        let left = r.right - w;
                        if (left < 8) left = 8;
                        if (left + w > window.innerWidth - 8) left = window.innerWidth - 8 - w;
                        cfgPortal.style.left = Math.round(left) + 'px';
                        let top = r.bottom + 6;
                        const h = cfgPortal.offsetHeight || 160;
                        if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
                        cfgPortal.style.top = Math.round(top) + 'px';
                    }
                    return;
                }
                if (!e.target.closest('.smg-search-cfg-portal')) closeCfg();
            });

            // TECLADO: Backspace no início do input remove o chip de contexto ("Neste tópico") → vira "em tudo"
            document.addEventListener('keydown', e => {
                if (e.key !== 'Backspace') return;
                const inp = e.target; if (!inp.matches || !inp.matches('.smg-tb-search-input, .smg-search-input')) return;
                if (currentScope !== 'everywhere' && (inp.value === '' || ((inp.selectionStart || 0) === 0 && (inp.selectionEnd || 0) === 0))) {
                    e.preventDefault();
                    unscope();
                }
            });

            // MENU DE COMANDOS (Alt+Down): paleta pra escolher !a/!tag/!w/!sn/!st/!t/!i com teclado ou clique — descobrível sem decorar
            const CMD_ITEMS = [
                { code: '!t', ins: '!t ', label: i18n('Search titles only') },
                { code: '!i', ins: '!i ', label: i18n('search post text') },
                { code: '!a', ins: '!a ', label: i18n('author') },
                { code: '!tag', ins: '!tag ', label: i18n('tags / prefix') },
                { code: '!w', ins: '!w ', label: i18n('watched threads') },
                { code: '!sn', ins: '!sn ', label: i18n('by date') },
                { code: '!st', ins: '!st ', label: i18n('Relevance') },
            ];
            const cmdMenu = document.createElement('div'); cmdMenu.className = 'smg-search-cmd';
            cmdMenu.innerHTML = '<div class="smg-search-cmd-head">' + i18n('Search commands') + '</div>' +
                CMD_ITEMS.map((c, i) => '<button type="button" class="smg-search-cmd-item" data-i="' + i + '"><code>' + c.code + '</code><span>' + c.label + '</span></button>').join('');
            document.body.appendChild(cmdMenu);
            let cmdSel = -1;
            let cmdBtnEl = null;   // botão ⇥ que abriu (ganha .open e serve de âncora)
            // âncora = o PRÓPRIO botão ⇥ da barra visível (antes abria colado na esquerda da barra inteira)
            function cmdAnchorFor(el) {
                const bar = (el && el.closest && el.closest('.smg-tb-search, .smg-search-bar'))
                    || (window.innerWidth > 600 && document.querySelector('.smg-tb-search'))
                    || searchPop.querySelector('.smg-search-bar');
                if (!bar) return null;
                return bar.querySelector('.smg-search-cmdbtn') || bar;
            }
            function cmdOpen(anchor) {
                const a = (anchor && anchor.classList && anchor.classList.contains('smg-search-cmdbtn')) ? anchor : cmdAnchorFor(anchor);
                if (!a) return;
                cmdMenu.classList.add('open');                       // mede já visível (offsetWidth/Height)
                cmdBtnEl = a.classList.contains('smg-search-cmdbtn') ? a : null;
                if (cmdBtnEl) cmdBtnEl.classList.add('open');
                const r = a.getBoundingClientRect();
                const w = cmdMenu.offsetWidth, h = cmdMenu.offsetHeight;
                let left = r.right - w;                              // alinhado pela DIREITA do botão…
                left = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - w - 8));   // …e preso na viewport
                let top = r.bottom + 6;
                if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);       // sem espaço abaixo → abre acima
                cmdMenu.style.left = left + 'px';
                cmdMenu.style.top = top + 'px';
                cmdSetSel(0);
            }
            function cmdClose() {
                cmdMenu.classList.remove('open'); cmdSel = -1;
                if (cmdBtnEl) { cmdBtnEl.classList.remove('open'); cmdBtnEl = null; }
            }
            function cmdSetSel(i) {
                const items = cmdMenu.querySelectorAll('.smg-search-cmd-item'); if (!items.length) return;
                cmdSel = (i + items.length) % items.length;
                items.forEach((el, j) => el.classList.toggle('sel', j === cmdSel));
            }
            function cmdInsert(i) {
                const c = CMD_ITEMS[i]; if (!c) return;
                const inp = getSearchInput(); const v = inp.value.replace(/\s+$/, '');
                inp.value = (v ? v + ' ' : '') + c.ins;
                cmdClose(); inp.focus();
                try { const L = inp.value.length; inp.setSelectionRange(L, L); } catch (e) {}
                inp.dispatchEvent(new Event('input', { bubbles: true }));   // re-avalia (flags re-buscam; !a espera o nome)
            }
            cmdMenu.addEventListener('mousedown', e => { const it = e.target.closest && e.target.closest('.smg-search-cmd-item'); if (it) { e.preventDefault(); cmdInsert(+it.dataset.i); } });
            // CAPTURE: roda ANTES dos handlers de Enter→buscar; com o menu aberto, intercepta a navegação/seleção
            document.addEventListener('keydown', e => {
                if (!e.target.matches || !e.target.matches('.smg-tb-search-input, .smg-search-input')) return;
                const open = cmdMenu.classList.contains('open');
                if (e.key === 'Tab' && open) { cmdClose(); return; }
                if (e.key === 'ArrowDown' && e.altKey && !open) { e.preventDefault(); cmdOpen(e.target); return; }
                if (!open) return;
                if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); cmdSetSel(cmdSel + 1); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); cmdSetSel(cmdSel - 1); }
                else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); cmdInsert(cmdSel); }
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cmdClose(); }
                else cmdClose();   // qualquer outra tecla → fecha e segue digitando
            }, true);
            // fora = fecha. O PRÓPRIO ⇥ fica de fora: senão o mousedown fechava e o click reabria (o toggle nunca desligava).
            document.addEventListener('mousedown', e => { if (cmdMenu.classList.contains('open') && !(e.target.closest && (e.target.closest('.smg-search-cmd') || e.target.closest('.smg-search-cmdbtn') || e.target.closest('.smg-tb-search-input, .smg-search-input')))) cmdClose(); });
            window.addEventListener('resize', () => { if (cmdMenu.classList.contains('open')) cmdClose(); });   // âncora se move → fecha (em vez de flutuar solto)
            document.addEventListener('click', e => {
                const b = e.target.closest && e.target.closest('.smg-search-cmdbtn'); if (!b) return;
                e.preventDefault(); e.stopPropagation();
                if (cmdMenu.classList.contains('open')) cmdClose(); else { cmdOpen(b); try { getSearchInput().focus(); } catch (x) {} }
            });

            // NORMALIZAÇÃO DE DIACRÍTICOS / ACENTOS (Unicode Unaccent):
            function removeAccents(str) {
                if (!str) return '';
                return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            }

            // ---- histórico (últimos 1000, COMPARTILHADO entre os fóruns via GM storage) ----
            const SEARCH_HISTORY_KEY = 'smg-search-history';
            const HIST_CHUNK = 20;   // linhas por lote: render incremental no scroll (nunca monta as 1000 de uma vez)
            const HIST_MAX = 1000;
            const SCOPE_LABEL = { everywhere: 'Everywhere', threads: 'Threads', forum: 'This forum', thread: 'This thread', watched: 'Watched' };
            let histShown = 0;       // linhas já renderizadas na lista (índice do próximo lote)

            // gmGet/gmSet usam GM_*Value (mesmo storage do script em todos os domínios), com fallback localStorage
            // PERF: parse 1× por sessão (cache) — o JSON.parse de até 1000 entradas (~100KB) rodava a CADA
            // keystroke <3 chars (clearResults→renderHistory). Outra aba gravar não invalida o cache: staleness
            // aceitável (resolve no F5); esta aba sempre escreve via saveHistory, que atualiza o cache.
            let histCache = null;
            const loadHistory = () => { if (histCache) return histCache; try { histCache = JSON.parse(gmGet(SEARCH_HISTORY_KEY, '[]')) || []; } catch { histCache = []; } return histCache; };
            const saveHistory = arr => { histCache = arr; gmSet(SEARCH_HISTORY_KEY, JSON.stringify(arr)); };

            const histKey = e => JSON.stringify([
                e.q || '', e.by || '', e.scope || '', !!e.titles, e.order || '', e.badges || [], e.context || '',
            ]);

            function addHistory(entry) {
                if (!hasSearchCriteria(entry)) return;
                const k = histKey(entry);
                const arr = loadHistory().filter(e => histKey(e) !== k); // dedupe: move pro topo
                arr.unshift(entry);
                saveHistory(arr.slice(0, HIST_MAX));
            }

            function removeHistory(entry) {   // só persiste — a linha sai do DOM no handler do × (sem re-render → scroll preservado)
                const k = histKey(entry);
                saveHistory(loadHistory().filter(e => histKey(e) !== k));
            }

            // reconstrói o TEXTO da barra (keywords limpas) a partir de uma entrada do histórico
            function entryToBar(e) {
                return (e.q || '').trim();
            }
            function fillFromEntry(e) {
                applyingEntry = true;
                getSearchInput().value = entryToBar(e);
                if (authorInput) {
                    authorInput.value = e.by || '';
                }
                if (toggleTitleOnly) {
                    toggleTitleOnly.checked = !!e.titles;
                }
                if (sortSelect) {
                    sortSelect.value = (e.order === 'date') ? 'date' : 'relevance';
                }
                activeSearchBadges.clear();
                if (Array.isArray(e.badges)) e.badges.filter(badge => typeof badge === 'string').forEach(badge => activeSearchBadges.add(badge));
                badgeMultiselect?.updateBadges(getAllSearchBadges());
                currentScope = Object.hasOwn(SCOPE_LABEL, e.scope) ? e.scope : 'everywhere';
                const restored = currentSearch();
                if ((currentScope === 'thread' && !threadId) || (currentScope === 'forum' && !forumId) ||
                    (e.context && e.context !== restored.context)) currentScope = 'everywhere';
                applyScopeUI();
                updateSearchClearButtons();
                applyingEntry = false;
            }
            function applyHistoryEntry(e) { fillFromEntry(e); doSearch(true); }            // clique na linha: busca direto (grava)
            function sendToBar(e) { fillFromEntry(e); getSearchInput().focus(); }       // ↖ manda pra barra SEM buscar (ajusta filtros e busca depois)
            function openOnOther(e) {                                                   // ↗ abre a MESMA busca no OUTRO fórum (simpcity ↔ smg)
                const payload = { q: e.q || '', by: e.by || '', titles: !!e.titles, threads: e.scope === 'threads', order: e.order || '' };
                window.open(crossSiteSearchUrl(payload), '_blank', 'noopener');
            }

            function buildHistRow(e) {
                const row = document.createElement('div');
                row.className = 'smg-search-hist-item';
                const tags = [];
                if (e.scope && e.scope !== 'everywhere') tags.push(i18n(SCOPE_LABEL[e.scope] || e.scope));
                if (e.q && e.by) tags.push(i18n('author') + ': ' + e.by);
                if (e.order === 'date') tags.push(i18n('by date'));
                if (Array.isArray(e.badges)) tags.push(...e.badges);
                const titleTag = e.titles ? i18n('Search titles only') : '';
                const detailTags = tags;
                const otherLabel = CROSS_SITE_SEARCH_TARGET.name;
                row.innerHTML =
                    '<button type="button" class="smg-search-hist-query">' +
                        '<span class="smg-search-hist-q"></span>' +
                        (detailTags.length ? '<span class="smg-search-hist-meta"></span>' : '') +
                        (titleTag ? '<span class="smg-search-hist-titles"></span>' : '') +
                    '</button><div class="smg-search-hist-acts">' +
                        '<button type="button" class="smg-search-hist-act smg-search-hist-edit" aria-label="' + i18n('Edit in search bar') + '" title="' + i18n('Edit in search bar') + '">' + svgIcon('<line x1="17" y1="17" x2="7" y2="7"/><polyline points="7 17 7 7 17 7"/>') + '</button>' +
                        '<button type="button" class="smg-search-hist-act smg-search-hist-cross" aria-label="' + i18n('Search on') + ' ' + otherLabel + '" title="' + i18n('Search on') + ' ' + otherLabel + '">' + svgIcon('<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>') + '</button>' +
                        '<button type="button" class="smg-search-hist-act smg-search-hist-remove" aria-label="' + i18n('Remove') + '">' + ICONS.close + '</button>' +
                    '</div>';
                row.querySelector('.smg-search-hist-q').textContent = e.q || (e.by ? i18n('author') + ': ' + e.by : tags[0] || i18n('Search'));
                if (detailTags.length) row.querySelector('.smg-search-hist-meta').textContent = detailTags.join(' · ');
                if (titleTag) row.querySelector('.smg-search-hist-titles').textContent = titleTag;
                row.querySelector('.smg-search-hist-query').addEventListener('click', () => applyHistoryEntry(e));
                row.querySelector('.smg-search-hist-edit').addEventListener('click', ev => { ev.stopPropagation(); sendToBar(e); });
                row.querySelector('.smg-search-hist-cross').addEventListener('click', ev => { ev.stopPropagation(); openOnOther(e); });
                row.querySelector('.smg-search-hist-remove').addEventListener('click', ev => {
                    ev.stopPropagation();
                    const returnFocus = ev.currentTarget === document.activeElement
                        ? ((row.nextElementSibling || row.previousElementSibling)?.querySelector('.smg-search-hist-query') || getSearchInput()) : null;
                    removeHistory(e);                       // persiste
                    row.remove();                           // tira SÓ a linha (sem re-render → o scroll fica onde está)
                    returnFocus?.focus({ preventScroll: true });
                    histShown = Math.max(0, histShown - 1);
                    const all = loadHistory();
                    searchHistBadge.textContent = all.length;
                    if (!all.length) { renderHistory(); return; }   // zerou → estado vazio
                    // lista ficou curta demais pra rolar → repõe a linha removida
                    if (histShown < all.length && searchHistList.scrollHeight - searchHistList.scrollTop - searchHistList.clientHeight < 220) appendHistChunk(all, 1);
                });
                return row;
            }
            // anexa as próximas n linhas a partir de histShown (render incremental — as ~1000 nunca montam de uma vez)
            function appendHistChunk(all, n) {
                const end = Math.min(all.length, histShown + n);
                for (let i = histShown; i < end; i++) { const row = buildHistRow(all[i]); searchHistList.appendChild(row); i18nDom(row); }
                histShown = end;
            }
            function renderHistory() {
                const all = loadHistory();
                if (!all.length) { searchHistEl.hidden = true; searchEmptyEl.hidden = false; return; }   // sem histórico → estado vazio (não um toco só com a toolbar)
                searchEmptyEl.hidden = true;
                searchHistEl.hidden = false;
                searchHistBadge.textContent = all.length;
                // lista SEMPRE scrollável: mostra ~6 linhas e rola pro resto, carregando em lotes (sem "Show all")
                searchHistList.classList.add('smg-search-hist-list--scroll');
                searchHistList.scrollTop = 0;
                searchHistList.innerHTML = '';
                histShown = 0;
                appendHistChunk(all, HIST_CHUNK);
            }
            // perto do fundo → próximo lote (rAF-throttled, passive — padrão onScrollRaf, mas no scroll DA LISTA)
            let histScrollTick = false;
            searchHistList.addEventListener('scroll', () => {
                if (histScrollTick) return;
                histScrollTick = true;
                requestAnimationFrame(() => {
                    histScrollTick = false;
                    if (searchHistList.scrollHeight - searchHistList.scrollTop - searchHistList.clientHeight >= 220) return;
                    const all = loadHistory();
                    if (histShown < all.length) appendHistChunk(all, HIST_CHUNK);
                });
            }, { passive: true });

            searchHistClear.addEventListener('click', () => {
                if (!confirm(i18n('Clear all recent searches?'))) return;   // confirma antes de apagar
                saveHistory([]); renderHistory();
            });

            // mobile: mantém o sheet ACIMA do teclado e sem passar do topo da tela (visualViewport)
            const vv = window.visualViewport;
            function syncSearchKeyboard() {
                if (!vv || !searchOverlay.classList.contains('open')) return;
                if (window.innerWidth > 600) {
                    searchPop.style.bottom = ''; searchPop.style.maxHeight = '';
                    searchPop.style.removeProperty('--smg-kb-top');
                    searchPop.style.removeProperty('--smg-kb-h');
                    searchPop.classList.remove('is-kb');
                    return;
                }
                const top = Math.max(0, Math.round(vv.offsetTop));
                const h = Math.max(120, Math.round(vv.height));
                const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
                searchPop.style.setProperty('--smg-kb-top', top + 'px');
                searchPop.style.setProperty('--smg-kb-h', h + 'px');
                searchPop.classList.toggle('is-kb', kb > 40);
            }
            if (vv) { vv.addEventListener('resize', syncSearchKeyboard); vv.addEventListener('scroll', syncSearchKeyboard); }

            // DROPDOWN (desktop): ancora o pop abaixo do input REAL da topbar. MODAL (mobile/sem topbar): centralizado, como antes.
            const isDrop = () => window.innerWidth > 600 && !!document.querySelector('.smg-tb-search-input');
            function positionDrop() {
                const bar = document.querySelector('.smg-tb-search'); if (!bar) return;
                const r = bar.getBoundingClientRect();
                const w = Math.min(Math.max(r.width, 460), window.innerWidth - 16);
                let left = r.left; if (left + w > window.innerWidth - 8) left = window.innerWidth - 8 - w; if (left < 8) left = 8;
                // writes guardados: o followDrop roda por frame — só escreve quando a âncora moveu de fato
                const t = (r.bottom + 8) + 'px', l = left + 'px', ww = w + 'px';
                if (searchPop.style.top !== t) searchPop.style.top = t;
                if (searchPop.style.left !== l) searchPop.style.left = l;
                if (searchPop.style.width !== ww) searchPop.style.width = ww;
            }
            // A topbar pode encolher durante uma transição e mudar de posição ao rolar. Observa apenas
            // esses eventos: um rAF contínuo mantinha a aba fazendo layout mesmo quando nada se movia.
            let dropPositionRaf = 0;
            let dropResizeObserver = null;
            let dropPositionBound = false;
            function scheduleDropPosition() {
                if (dropPositionRaf) return;
                dropPositionRaf = requestAnimationFrame(() => {
                    dropPositionRaf = 0;
                    if (searchOverlay.classList.contains('open') && searchPop.classList.contains('smg-search-pop--drop')) positionDrop();
                });
            }
            function bindDropPositioning() {
                if (dropPositionBound) return;
                dropPositionBound = true;
                const bar = document.querySelector('.smg-tb-search');
                if (typeof ResizeObserver !== 'undefined' && bar) {
                    dropResizeObserver = new ResizeObserver(scheduleDropPosition);
                    dropResizeObserver.observe(bar);
                }
                window.addEventListener('resize', scheduleDropPosition, { passive: true });
                window.addEventListener('scroll', scheduleDropPosition, { passive: true });
                if (bar) bar.addEventListener('transitionend', scheduleDropPosition);
            }
            function unbindDropPositioning() {
                dropPositionBound = false;
                if (dropResizeObserver) { dropResizeObserver.disconnect(); dropResizeObserver = null; }
                window.removeEventListener('resize', scheduleDropPosition);
                window.removeEventListener('scroll', scheduleDropPosition);
                if (dropPositionRaf) { cancelAnimationFrame(dropPositionRaf); dropPositionRaf = 0; }
                const bar = document.querySelector('.smg-tb-search');
                if (bar) bar.removeEventListener('transitionend', scheduleDropPosition);
            }
            let searchLocked = false;   // o modal trava o fundo; o dropdown do desktop não (pareado no closeSearch)
            function openSearch() {
                if (searchOverlay.classList.contains('open')) return;
                refreshSearchContext();
                badgeMultiselect?.updateBadges(getAllSearchBadges());
                refreshPrefixHarvest(() => badgeMultiselect?.updateBadges(getAllSearchBadges()));
                closePopovers();
                clearResults();   // some com os resultados da busca anterior + re-renderiza o histórico
                searchHistList.scrollTop = 0;   // sempre abre no topo da lista
                applyScopeUI();   // reflete o chip de contexto + placeholder ao abrir
                const drop = isDrop();
                searchOverlay.classList.toggle('smg-search-overlay--drop', drop);
                searchPop.classList.toggle('smg-search-pop--drop', drop);
                if (!drop) { unbindDropPositioning(); searchPop.style.top = ''; searchPop.style.left = ''; searchPop.style.width = ''; }
                searchOverlay.classList.add('open');
                if (drop) { bindDropPositioning(); positionDrop(); }
                // modal (mobile): o mesmo dos bottom sheets — trava o fundo (senão a página rola atrás
                // enquanto você digita) e o "voltar" do celular fecha a busca em vez de sair da página.
                // No dropdown do desktop, nada disso.
                if (!drop && !searchLocked) { searchLocked = true; smgModalOpen(searchPop, () => closeSearch(true)); }
                document.documentElement.classList.add('smg-search-open');   // mostra o botão Buscar dentro do input da topbar (CSS)
                updateSearchClearButtons();
                // foco síncrono mantém o gesto p/ abrir o teclado no mobile (no desktop o input já é o da topbar, foco é no-op)
                getSearchInput().focus({ preventScroll: true });
                if (!drop) { syncSearchKeyboard(); setTimeout(syncSearchKeyboard, 260); }   // mobile: ajusta acima do teclado
            }

            function closeSearch(fromPop) {   // fromPop === true: o "voltar" já consumiu o estado do modal
                closeCfg();
                unbindDropPositioning();
                clearTimeout(searchDebounce);
                invalidateSearch();
                searchOverlay.classList.remove('open');
                if (searchLocked) { searchLocked = false; smgModalClose(searchPop, fromPop === true); }
                document.documentElement.classList.remove('smg-search-open');
                searchPop.style.bottom = ''; searchPop.style.maxHeight = '';   // limpa pra animação de saída
                searchPop.style.removeProperty('--smg-kb-top'); searchPop.style.removeProperty('--smg-kb-h');
                searchPop.classList.remove('is-kb');
                searchPop.style.top = ''; searchPop.style.left = ''; searchPop.style.width = '';   // limpa o posicionamento do dropdown
            }

            function doSearch(addToHistory) {
                refreshSearchContext();
                const search = currentSearch();
                if (!hasSearchCriteria(search)) return;
                if (addToHistory) addHistory({ ...search, t: Date.now() });
                const fields = searchFields(search);
                const key = JSON.stringify(fields.filter(([name]) => name !== '_xfToken' && name !== 'c[title_only]'));
                const query = searchWords(searchSocialHandle(search.q));
                const requestKey = JSON.stringify([key, search.titles, cfgLike]);
                const options = { titles: search.titles, date: search.order === 'date', prefix: cfgLike };
                if (resultsSearch?.key === key && resultsSearch.options.prefix === options.prefix &&
                    resultsSearch.options.titles !== search.titles && !resultsSearch.nativeTitles &&
                    (!search.titles || searchPager.cursor || searchHasMatches([...resultRows.values()], { ...search, query, options }))) {
                    resultsSearch.options = options;
                    showResultRows();
                    return;
                }
                if (requestKey === pendingSearch) return;
                const keywords = fields.find(([name]) => name === 'keywords')?.[1] || '';
                const plain = keywords.split(' OR ').map(term => term.replace(/\*$/, '')).join(' ');
                const plainFields = fields.map(([name, value]) => [name, name === 'keywords' ? plain : value]);
                const attempts = keywords === plain ? [] : [plainFields];
                if (search.titles && plain) attempts.push(plainFields.filter(([name]) => name !== 'c[title_only]'));
                runSearchInline(fields, { ...search, key, query, options, attempts }, requestKey);
            }

            let searchSeq = 0, searchAbort = null, pendingSearch = '';
            let resultsSearch = null, resultTerms = [], resultRows = new Map();
            let searchSentinelEl = null, resultList;
            const searchLoadingMarkup = '<div class="smg-search-rloading" role="status" aria-label="' + i18n('Loading…') + '">' +
                '<span class="smg-search-skeleton"></span>'.repeat(3) + '</div>';
            const visitedSearchPages = new Set();

            function invalidateSearch() {
                searchSeq++;
                pendingSearch = '';
                searchPager.reset(null);
                resultRows.clear();
                resultsSearch = null;
                removeSearchSentinel();
                if (searchAbort) { searchAbort.abort(); searchAbort = null; }
            }

            function removeSearchSentinel() {
                if (!searchSentinelEl) return;
                if (searchSentinelEl.contains(document.activeElement)) {
                    (resultList?.querySelector('a:last-child') || getSearchInput()).focus();
                }
                searchSentinelEl.remove();
                searchSentinelEl = null;
            }

            function nextSearchPage(doc, base) {
                const href = doc.querySelector('.pageNav-jump--next, .pageNavSimple-el--next, a[rel="next"]')?.getAttribute('href');
                if (!href) return null;
                try {
                    const url = new URL(href, base);
                    url.hash = '';
                    return url.origin === location.origin ? url.href : null;
                } catch { return null; }
            }

            function nextLiteralTitlePage(page) {
                if (!page.next || page.next === page.url) return null;
                const resultPath = new URL(page.url).pathname;
                return /\/search\/\d+\/?$/.test(resultPath) && new URL(page.next).pathname === resultPath ? page.next : null;
            }

            async function requestSearchPage(url, fields, signal) {
                const response = fields ? await fetch(searchAction, {
                    method: 'POST', body: new URLSearchParams(fields).toString(), credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal,
                }) : await fetch(url, { credentials: 'same-origin', signal });
                const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
                const resolved = response.url || url || location.href;
                return { rows: parseSearchResults(doc, resolved), next: nextSearchPage(doc, resolved), url: resolved, ok: response.ok };
            }

            function eligibleSearchRows(rows, search) {
                if (!search.badges.length) return rows;
                const selected = search.badges.map(searchBadgeKey);
                return rows.filter(row => selected.some(key => row.badges.has(key)));
            }

            function searchHasMatches(rows, search) {
                return orderSearchResults(eligibleSearchRows(rows, search), search.query, search.options).length > 0;
            }

            const searchPager = createPager({
                root: [searchResultsEl, searchPop],
                near: 350,
                load: async (cursor, signal) => {
                    const page = typeof cursor === 'string' ? await requestSearchPage(cursor, null, signal)
                        : await requestSearchPage(null, cursor, signal);
                    return page.ok || page.rows.length ? page : null;
                },
                apply: (page, cursor) => {
                    if (Array.isArray(cursor)) {
                        // A fallback only follows a completed stream with no matching title.
                        resultRows.clear();
                        visitedSearchPages.clear();
                        resultsSearch.nativeTitles = cursor.some(([name]) => name === 'c[title_only]');
                    }
                    visitedSearchPages.add(page.url);
                    const added = addResultRows(page.rows);
                    showResultRows();
                    const next = (page.next && !visitedSearchPages.has(page.next) && page.next) ||
                        (!searchHasMatches([...resultRows.values()], resultsSearch) ? resultsSearch.attempts.shift() : null);
                    return { next, added };
                },
                enabled: () => !!searchSentinelEl?.isConnected,
                onFail: () => 'retry',
                onState: kind => {
                    if (!searchSentinelEl) return;
                    if (kind === 'end') { removeSearchSentinel(); showResultRows(); return; }
                    const button = searchSentinelEl.querySelector('button');
                    const status = searchSentinelEl.querySelector('[role="status"]');
                    button.hidden = kind !== 'error';
                    button.textContent = i18n('Retry');
                    status.textContent = kind === 'loading' ? i18n('Loading…') : '';
                    if (kind === 'idle' && !searchHasMatches([...resultRows.values()], resultsSearch)) {
                        setTimeout(() => searchPager.check(), 0);
                    }
                },
            });

            function renderSearchCard(r, terms) {
                const a = document.createElement('a');
                a.className = 'smg-search-result'; a.href = r.href;
                if (r.photo) {
                    const f = document.createElement('span'); f.className = 'smg-search-result-fig';
                    const img = document.createElement('img'); img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.alt = '';
                    img.src = r.photo;
                    img.addEventListener('error', () => f.remove(), { once: true });
                    f.appendChild(img); a.appendChild(f);
                }
                const main = document.createElement('span'); main.className = 'smg-search-result-main';
                const tr = document.createElement('span'); tr.className = 'smg-search-result-titlerow';
                (r.labels || []).forEach(l => tr.appendChild(l.cloneNode(true)));
                const t = document.createElement('span'); t.className = 'smg-search-result-title'; setHL(t, r.title, terms); tr.appendChild(t);
                main.appendChild(tr);
                if (r.snippet) { const s = document.createElement('span'); s.className = 'smg-search-result-snippet'; setHL(s, r.snippet, terms); main.appendChild(s); }
                if (r.meta) { const m = document.createElement('span'); m.className = 'smg-search-result-meta'; m.textContent = r.meta; main.appendChild(m); }
                a.appendChild(main);
                a.addEventListener('click', () => { commitCurrentSearch(); closeSearch(); });
                return a;
            }

            async function runSearchInline(fields, search, requestKey) {
                invalidateSearch();
                pendingSearch = requestKey;
                const seq = searchSeq;
                const ctrl = searchAbort = typeof AbortController === 'function' ? new AbortController() : null;
                searchHistEl.hidden = true;
                searchEmptyEl.hidden = true;
                searchResultsEl.hidden = false;
                searchResultsEl.innerHTML = searchLoadingMarkup;
                visitedSearchPages.clear();

                try {
                    let entries = fields;
                    const requestId = entries => new URLSearchParams(entries).toString();
                    const attempted = new Set([requestId(entries)]);
                    let page = await requestSearchPage(null, entries, ctrl?.signal);
                    while (seq === searchSeq && (!page.next || page.next === page.url) &&
                        !searchHasMatches(page.rows, search) && search.attempts.length) {
                        const candidate = search.attempts.shift();
                        attempted.add(requestId(candidate));
                        try {
                            const fallback = await requestSearchPage(null, candidate, ctrl?.signal);
                            if (fallback.ok || fallback.rows.length) {
                                page = fallback;
                                entries = candidate;
                            }
                        } catch (err) {
                            if (err.name === 'AbortError') throw err;
                        }
                    }
                    if (seq !== searchSeq) return;
                    if (!page.ok && !page.rows.length) throw new Error('Search request failed');
                    visitedSearchPages.add(page.url);
                    search.nativeTitles = entries.some(([name]) => name === 'c[title_only]');
                    const next = (page.next && !visitedSearchPages.has(page.next) ? page.next : null) ||
                        (!searchHasMatches(page.rows, search) ? search.attempts.shift() : null);
                    paintResults(page.rows, next, search);

                    const literal = search.query[0];
                    if (search.options.date || search.scope === 'thread' || search.query.length !== 1 ||
                        [...literal].length !== 3) return;
                    const isExact = row => searchWords(row.title).join(' ') === literal;
                    if (eligibleSearchRows(page.rows, search).some(isExact)) return;

                    // Keep the initial cards off-screen until the bounded exact-title lookup
                    // completes, so its higher-ranked result does not suddenly displace them.
                    const staged = document.createDocumentFragment();
                    while (searchResultsEl.firstChild) staged.appendChild(searchResultsEl.firstChild);
                    searchResultsEl.innerHTML = searchLoadingMarkup;
                    try {

                    // A short literal title query can still put the exact title on page two.
                    // Check at most two pages and keep the primary search's own pagination.
                    const lookup = new URLSearchParams(fields);
                    lookup.set('keywords', literal);
                    lookup.set('c[title_only]', '1');
                    const lookupId = requestId(lookup);
                    const isPrimaryQuery = requestId(entries) === lookupId;
                    if (!isPrimaryQuery && attempted.has(lookupId)) return;
                    search.attempts = search.attempts.filter(attempt => requestId(attempt) !== lookupId);
                    const exactRows = rows => eligibleSearchRows(rows, search).filter(isExact);
                    let matches;
                    try {
                        const literalPage = isPrimaryQuery ? page : await requestSearchPage(null, lookup, ctrl?.signal);
                        if (seq !== searchSeq || !literalPage.ok) return;
                        matches = exactRows(literalPage.rows);
                        const literalNext = !matches.length && nextLiteralTitlePage(literalPage);
                        if (literalNext) {
                            if (literalNext === next) {
                                if (searchPager.cursor === next) await searchPager.more();
                                return;
                            }
                            if (exactRows([...resultRows.values()]).length) return;
                            const secondPage = await requestSearchPage(literalNext, null, ctrl?.signal);
                            if (seq !== searchSeq || !secondPage.ok) return;
                            matches = exactRows(secondPage.rows);
                        }
                    } catch { return; }
                    let foundExact = false;
                    matches.forEach(row => {
                        const key = searchResultKey(row);
                        const current = [...resultRows.values()].find(item => searchResultKey(item) === key);
                        if (current && isExact(current)) return;
                        if (current) resultRows.delete(current.href);
                        resultRows.set(row.href, row);
                        foundExact = true;
                    });
                    if (foundExact) showResultRows();
                    } finally {
                        if (seq === searchSeq) {
                            searchResultsEl.replaceChildren(staged);
                            if (!searchHasMatches([...resultRows.values()], search)) searchPager.check();
                        }
                    }
                } catch (err) {
                    if (seq === searchSeq && err.name !== 'AbortError') {
                        searchResultsEl.innerHTML = '<div class="smg-search-noresults">' + i18n('Search failed') + '</div>';
                    }
                } finally {
                    if (seq === searchSeq) pendingSearch = '';
                }
            }

            function parseSearchResults(doc, base) {
                const out = [];
                doc.querySelectorAll('.block-body .contentRow, .block-body .structItem--thread').forEach(row => {
                    const link = searchTitleLink(row);
                    if (!link) return;
                    let href;
                    try { href = new URL(link.getAttribute('href'), base); } catch { return; }
                    if (href.origin !== location.origin) return;
                    const titleEl = link.closest(SEARCH_RESULT_TITLE) || link.parentElement;
                    const labels = [...titleEl.querySelectorAll(SEARCH_RESULT_BADGE)]
                        .filter(el => !el.parentElement.closest(SEARCH_RESULT_BADGE));
                    const badges = new Map(extractRowBadges(row).map(badge => [searchBadgeKey(badge.name), badge]));
                    const thumbEl = row.querySelector('.dcThumbnail');
                    const photo = thumbEl ? dcThumbUrl(thumbEl) : '';
                    out.push({
                        href: href.href, title: searchTitleText(link), badges,
                        snippet: row.querySelector('.contentRow-snippet')?.textContent.replace(/\s+/g, ' ').trim() || '',
                        meta: row.querySelector('.contentRow-minor')?.textContent.replace(/\s+/g, ' ').trim() || '',
                        photo: /no_image|defaultThumbnail/i.test(photo) ? '' : photo,
                        labels: labels.map(label => {
                            const span = document.createElement('span');
                            span.className = label.className;
                            span.textContent = label.textContent;
                            return span;
                        }),
                    });
                });
                return out;
            }

            function commitCurrentSearch() {
                addHistory({ ...currentSearch(), t: Date.now() });
            }
            // termos p/ highlight = keywords digitadas (sem aspas/wildcard), ≥2 chars
            function hlTerms() {
                const kw = searchSocialHandle(getSearchInput().value.trim());
                const terms = kw.split(/\s+/).map(s => s.replace(/["*]/g, '').trim()).filter(s => s.length >= 2);
                const unspaced = kw.replace(/[\s\-_.]+/g, '').trim();
                if (unspaced.length >= 3 && !terms.includes(unspaced)) {
                    terms.push(unspaced);
                }
                const camel = kw.replace(/([a-z])([A-Z])/g, '$1 $2').split(/\s+/).map(s => s.trim()).filter(s => s.length >= 2);
                camel.forEach(w => { if (!terms.includes(w)) terms.push(w); });

                const unaccented = removeAccents(kw);
                if (unaccented && unaccented !== kw) {
                    unaccented.split(/\s+/).map(s => s.replace(/["*]/g, '').trim()).filter(s => s.length >= 2).forEach(w => {
                        if (!terms.includes(w)) terms.push(w);
                    });
                }

                return terms;
            }
            // escreve `text` em `el` envolvendo as ocorrências dos termos em <mark> (text nodes → SEM injeção de HTML).
            // como a busca usa wildcard de prefixo, o termo "fileste" destaca a palavra inteira "filester" ([\w] após o termo).
            function setHL(el, text, terms) {
                el.textContent = '';
                if (!terms.length || !text) { el.textContent = text || ''; return; }
                const esc = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\w]*');
                let re; try { re = new RegExp('(' + esc.join('|') + ')', 'ig'); } catch (e) { el.textContent = text; return; }
                let last = 0, m;
                while ((m = re.exec(text))) {
                    if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
                    const mk = document.createElement('mark'); mk.className = 'smg-search-hl'; mk.textContent = m[0];
                    el.appendChild(mk);
                    last = m.index + m[0].length;
                    if (re.lastIndex === m.index) re.lastIndex++;   // guarda contra match vazio
                }
                if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
            }
            function searchResultKey(row) {
                try {
                    const url = new URL(row.href, location.origin);
                    const thread = url.pathname.match(/\/threads\/(?:[^/]+\.)?(\d+)(?:\/|$)/);
                    return thread ? 'thread:' + thread[1] : url.href;
                } catch { return row.href; }
            }

            function addResultRows(rows) {
                const before = resultRows.size;
                const keys = new Set([...resultRows.values()].map(searchResultKey));
                rows.forEach(row => {
                    const key = searchResultKey(row);
                    if (!keys.has(key)) { keys.add(key); resultRows.set(row.href, row); }
                });
                return resultRows.size - before;
            }

            function showResultRows() {
                const focused = document.activeElement;
                const resultsScroll = searchResultsEl.scrollTop;
                const popScroll = searchPop.scrollTop;
                const eligible = eligibleSearchRows([...resultRows.values()], resultsSearch);
                const ordered = orderSearchResults(eligible, resultsSearch.query, resultsSearch.options);
                resultList.replaceChildren(...ordered.map(row => {
                    if (!row.card) row.card = renderSearchCard(row, resultTerms);
                    return row.card;
                }));
                if (!ordered.length) {
                    if (!searchPager.ended) resultList.innerHTML = searchLoadingMarkup;
                    else {
                        const empty = document.createElement('div');
                        empty.className = 'smg-search-noresults';
                        empty.setAttribute('role', 'status');
                        empty.textContent = i18n(resultsSearch.badges.length ? 'No results with selected filters' : 'No results');
                        resultList.appendChild(empty);
                    }
                }
                if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
                searchResultsEl.scrollTop = resultsScroll;
                searchPop.scrollTop = popScroll;
            }

            function paintResults(results, nextUrl, search) {
                resultsSearch = search;
                resultTerms = hlTerms();
                searchPager.reset(nextUrl);
                resultList = document.createElement('div');
                resultList.className = 'smg-search-results-list';
                searchResultsEl.replaceChildren(resultList);
                addResultRows(results);
                showResultRows();
                if (!searchPager.ended) {
                    searchSentinelEl = document.createElement('div');
                    searchSentinelEl.className = 'smg-search-sentinel';
                    const more = document.createElement('button');
                    more.type = 'button';
                    more.hidden = true;
                    more.textContent = i18n('Retry');
                    more.addEventListener('click', () => searchPager.more());
                    const status = document.createElement('span');
                    status.setAttribute('role', 'status');
                    searchSentinelEl.appendChild(status);
                    searchSentinelEl.appendChild(more);
                    searchResultsEl.appendChild(searchSentinelEl);
                    if (!searchHasMatches([...resultRows.values()], search)) setTimeout(() => searchPager.check(), 0);
                }
            }
            function updateSearchClearButtons() {
                const curVal = getSearchInput().value.trim();
                document.querySelectorAll('.smg-search-clear').forEach(btn => {
                    const bar = btn.closest('.smg-search-bar, .smg-tb-search');
                    const inp = bar ? bar.querySelector('.smg-search-input, .smg-tb-search-input') : null;
                    const val = inp ? inp.value.trim() : curVal;
                    btn.hidden = !val;
                });
            }
            function clearResults() {   // volta pro histórico — sem re-render se ele JÁ está na tela (era rebuild por keystroke)
                invalidateSearch();
                removeSearchSentinel();
                if (!searchResultsEl.hidden) { searchResultsEl.hidden = true; searchResultsEl.innerHTML = ''; }
                if (searchHistEl.hidden && searchEmptyEl.hidden) renderHistory();
                updateSearchClearButtons();
            }
            // DEBOUNCE: busca enquanto digita (não grava histórico; só Enter/Buscar grava). Delegado: vale pro input da topbar E do modal + autor.
            let searchDebounce = null;
            function onSearchInput() {
                clearTimeout(searchDebounce);
                invalidateSearch();
                const kw = getSearchInput().value.trim();
                const by = authorInput ? authorInput.value.trim() : '';
                const hasBadges = activeSearchBadges && activeSearchBadges.size > 0;
                const titleOnly = currentScope !== 'thread' && (toggleTitleOnly?.checked ?? cfgTitles);
                if (kw.length < 3 && !(titleOnly && kw) && !by && !hasBadges && currentScope !== 'watched') { clearResults(); return; }
                searchDebounce = setTimeout(() => doSearch(false), 420);
            }
            document.addEventListener('input', e => {
                if (e.target && e.target.matches && e.target.matches('.smg-tb-search-input, .smg-search-input')) {
                    updateSearchClearButtons();
                    onSearchInput();
                }
            });
            // mudança de FILTRO (escopo via chip) re-busca JÁ (sem debounce) se já existe query. Hoisted → ok no init.
            function researchOnFilter() {
                if (applyingEntry) return;
                const kw = getSearchInput().value.trim();
                const by = authorInput ? authorInput.value.trim() : '';
                const hasBadges = activeSearchBadges && activeSearchBadges.size > 0;
                const titleOnly = currentScope !== 'thread' && (toggleTitleOnly?.checked ?? cfgTitles);
                clearTimeout(searchDebounce);
                if (kw.length < 3 && !(titleOnly && kw) && !by && !hasBadges && currentScope !== 'watched') { clearResults(); return; }
                doSearch(false);
            }

            searchInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') { e.preventDefault(); clearTimeout(searchDebounce); doSearch(true); }
                else if (e.key === 'Escape') closePopovers();
            });
            searchPop.querySelector('.smg-search-go').addEventListener('click', () => { clearTimeout(searchDebounce); doSearch(true); });

            function getAllSearchBadges() {
                const badges = new Map();
                document.querySelectorAll('.structItem--thread, .smg-thead-hero, .p-body-main .contentRow').forEach(row => {
                    extractRowBadges(row).forEach(badge => {
                        const key = searchBadgeKey(badge.name);
                        if (key) badges.set(key, { ...badge, name: key });
                    });
                });
                resultRows.forEach(row => row.badges.forEach((badge, key) => {
                    if (key && !badges.has(key)) badges.set(key, { ...badge, name: key });
                }));
                [...globalPrefixMap.keys(), ...activeSearchBadges].forEach(name => {
                    const key = searchBadgeKey(name);
                    if (key && !badges.has(key)) badges.set(key, {
                        name: key, type: 'prefix', className: KNOWN_XF_PREFIXES[key] || 'label label--misc',
                    });
                });
                return [...badges.values()];
            }

            document.addEventListener('smg:page', () => {
                harvestPrefixesFromDoc(document);
                if (!refreshSearchContext()) return;
                clearTimeout(searchDebounce);
                clearResults();
            });

            // Toolbar de Filtros Completa no Search Global (Organizada em 2 Rows)
            const searchToolbarEl = searchPop.querySelector('.smg-search-global-toolbar');
            if (searchToolbarEl) {
                searchToolbarEl.innerHTML = '';

                // ===== ÍCONES MONOCROMÁTICOS DOS SELECTS =====
                const SCOPE_ICONS = {
                    everywhere: ICONS.globe,
                    watched: ICONS.star || ICONS.watched,
                    threads: ICONS.chat,
                    thread: ICONS.comment || ICONS.chat,
                    forum: ICONS.chat
                };
                const SORT_ICONS = {
                    relevance: ICONS.barChart,
                    date: ICONS.sortDate
                };

                // ===== TOOLBAR UNIFICADA (PAINEL INTEGRADO) =====
                searchToolbarEl.innerHTML = `
                    <div class="smg-search-tb-row">
                        <div class="smg-search-select-wrap">
                            <span class="smg-search-select-ic" aria-hidden="true">${ICONS.globe}</span>
                            <select class="smg-search-scope-select" aria-label="${IS_PT ? 'Escopo da busca' : 'Search scope'}">
                                <option value="everywhere">${IS_PT ? 'Todo o fórum' : 'Everywhere'}</option>
                                <option value="watched">${IS_PT ? 'Tópicos seguidos' : 'Watched'}</option>
                                <option value="threads">${IS_PT ? 'Tópicos' : 'Threads'}</option>
                                <option value="thread">${i18n('This thread')}</option>
                                <option value="forum">${i18n('This forum')}</option>
                            </select>
                        </div>
                        <div class="smg-search-select-wrap">
                            <span class="smg-search-select-ic" aria-hidden="true">${ICONS.barChart}</span>
                            <select class="smg-search-sort-select" aria-label="${IS_PT ? 'Ordenação' : 'Sort order'}">
                                <option value="relevance">${IS_PT ? 'Relevância' : 'Relevance'}</option>
                                <option value="date">${IS_PT ? 'Mais recentes' : 'Newest'}</option>
                            </select>
                        </div>
                        <label class="smg-ios-toggle" title="${i18n('Match every search term in the title')}">
                            <input type="checkbox" class="smg-toggle-title-only"${cfgTitles ? ' checked' : ''}>
                            <span class="smg-ios-switch"></span>
                            <span class="smg-ios-label">${i18n('Search titles only')}</span>
                        </label>
                        <button type="button" class="smg-search-author-trigger" title="${IS_PT ? 'Filtrar por autor' : 'Filter by author'}" aria-label="${IS_PT ? 'Filtrar por autor' : 'Filter by author'}">
                            ${ICONS.user}
                        </button>
                        <div class="smg-search-tb-spacer"></div>
                        <button type="button" class="smg-search-cfg" title="${i18n('Search defaults')}">${ICONS.sliders}</button>
                        <a class="smg-search-adv" href="${searchAction.replace(/search\/?$/, '') || '/search/'}" target="_blank" rel="noopener" title="${i18n('Advanced')}">
                            <span>${IS_PT ? 'Filtro avançado' : 'Advanced'}</span>
                            <span class="smg-ext-ic">${svgIcon('<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>')}</span>
                        </a>
                    </div>
                    <div class="smg-search-author-row" hidden>
                        <span class="smg-search-author-ic">${ICONS.user}</span>
                        <input type="text" class="smg-search-author-inp" placeholder="${IS_PT ? 'Filtrar por autor…' : 'Filter by author…'}" spellcheck="false" autocomplete="off">
                        <button type="button" class="smg-search-author-clear" title="${i18n('Clear')}" aria-label="${i18n('Clear')}" hidden>${ICONS.close}</button>
                        <button type="button" class="smg-search-author-close" title="${IS_PT ? 'Concluir' : 'Done'}" aria-label="${IS_PT ? 'Concluir' : 'Done'}">${ICONS.close}</button>
                    </div>
                `;

                scopeSelect = searchToolbarEl.querySelector('.smg-search-scope-select');
                sortSelect = searchToolbarEl.querySelector('.smg-search-sort-select');
                toggleTitleOnly = searchToolbarEl.querySelector('.smg-toggle-title-only');
                const authorTrigger = searchToolbarEl.querySelector('.smg-search-author-trigger');
                const authorRow = searchToolbarEl.querySelector('.smg-search-author-row');
                authorInput = searchToolbarEl.querySelector('.smg-search-author-inp');
                const authorClear = searchToolbarEl.querySelector('.smg-search-author-clear');
                const authorClose = searchToolbarEl.querySelector('.smg-search-author-close');

                const updateSelectIcon = (sel, map) => {
                    if (!sel) return;
                    const wrap = sel.closest('.smg-search-select-wrap');
                    const ic = wrap?.querySelector('.smg-search-select-ic');
                    if (ic && map[sel.value]) ic.innerHTML = map[sel.value];
                };

                sortSelect.value = cfgOrder ? 'date' : 'relevance';
                syncSearchToolbar = () => {
                    updateSelectIcon(scopeSelect, SCOPE_ICONS);
                    updateSelectIcon(sortSelect, SORT_ICONS);
                    toggleTitleOnly.disabled = currentScope === 'thread';
                };
                applyScopeUI();

                badgeMultiselect = createBadgeMultiselect({
                    getBadges: getAllSearchBadges, activeBadges: activeSearchBadges, onChange: researchOnFilter,
                });
                searchToolbarEl.querySelector('.smg-search-tb-row').insertBefore(badgeMultiselect, authorTrigger);
                scopeSelect.addEventListener('change', () => {
                    currentScope = scopeSelect.value;
                    updateSelectIcon(scopeSelect, SCOPE_ICONS);
                    applyScopeUI();
                    researchOnFilter();
                });

                sortSelect.addEventListener('change', () => {
                    updateSelectIcon(sortSelect, SORT_ICONS);
                    researchOnFilter();
                });

                toggleTitleOnly.addEventListener('change', () => {
                    researchOnFilter();
                });

                const openAuthorRow = () => {
                    searchToolbarEl.classList.add('author-open');
                    authorRow.hidden = false;
                    authorClear.hidden = !authorInput.value;
                    try { authorInput.focus(); authorInput.select(); } catch (e) {}
                };

                const closeAuthorRow = () => {
                    searchToolbarEl.classList.remove('author-open');
                    authorRow.hidden = true;
                    const uname = (authorInput.value || '').trim();
                    authorTrigger.classList.toggle('has-value', !!uname);
                    authorTrigger.title = uname ? `${IS_PT ? 'Autor' : 'Author'}: ${uname}` : (IS_PT ? 'Filtrar por autor' : 'Filter by author');
                };

                authorTrigger.addEventListener('click', (e) => {
                    e.preventDefault();
                    openAuthorRow();
                });

                authorClose.addEventListener('click', (e) => {
                    e.preventDefault();
                    closeAuthorRow();
                });

                authorClear.addEventListener('click', (e) => {
                    e.preventDefault();
                    authorInput.value = '';
                    authorClear.hidden = true;
                    commitAuthor();
                    try { authorInput.focus(); } catch (e) {}
                });

                let authorDebounce = null;
                const commitAuthor = () => {
                    const uname = (authorInput.value || '').trim();
                    authorTrigger.classList.toggle('has-value', !!uname);
                    authorTrigger.title = uname ? `${IS_PT ? 'Autor' : 'Author'}: ${uname}` : (IS_PT ? 'Filtrar por autor' : 'Filter by author');
                    authorClear.hidden = !uname;
                    researchOnFilter();
                };
                authorInput.addEventListener('input', () => {
                    clearTimeout(authorDebounce);
                    authorDebounce = setTimeout(commitAuthor, 350);
                });
                authorInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        clearTimeout(authorDebounce);
                        commitAuthor();
                        closeAuthorRow();
                        doSearch(true);
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        closeAuthorRow();
                    }
                });
            }

            // Limpar busca (✕) no input
            document.addEventListener('click', e => {
                const clearBtn = e.target.closest && e.target.closest('.smg-search-clear');
                if (!clearBtn) return;
                e.preventDefault();
                e.stopPropagation();
                const bar = clearBtn.closest('.smg-search-bar, .smg-tb-search');
                const inp = bar ? bar.querySelector('.smg-search-input, .smg-tb-search-input') : getSearchInput();
                if (inp) {
                    inp.value = '';
                    updateSearchClearButtons();
                    clearResults();
                    inp.focus();
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            });

            // Extrair handle ao colar link de rede social no input
            document.addEventListener('paste', e => {
                const inp = e.target;
                if (!inp || !inp.matches || !inp.matches('.smg-tb-search-input, .smg-search-input')) return;
                const pasted = (e.clipboardData || window.clipboardData)?.getData('text');
                if (pasted) {
                    const handle = searchSocialHandle(pasted);
                    if (handle && handle !== pasted.trim()) {
                        e.preventDefault();
                        inp.value = handle;
                        updateSearchClearButtons();
                        inp.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }
            });

            // Atalho "/" foca a busca no desktop (estilo GitHub/YouTube)
            window.addEventListener('keydown', e => {
                if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    const active = document.activeElement;
                    const tag = active ? (active.tagName || '').toLowerCase() : '';
                    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (active && active.isContentEditable)) {
                        return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    openSearch();
                    const inp = getSearchInput();
                    if (inp) {
                        try {
                            inp.focus({ preventScroll: true });
                            inp.select();
                        } catch (err) {}
                    }
                }
            });

            btnSearch.addEventListener('click', e => {
                e.stopPropagation();
                if (searchOverlay.classList.contains('open')) closeSearch();
                else openSearch();
            });

            // fechar: botão X, clique no backdrop (modal), Esc
            searchPop.querySelector('.smg-search-close').addEventListener('click', closeSearch);
            searchOverlay.addEventListener('click', e => { if (e.target === searchOverlay) closeSearch(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape' && searchOverlay.classList.contains('open')) closeSearch(); });

            // abrir/fechar disparado pela topbar (input real) via eventos custom — desacopla do escopo do dock
            document.addEventListener('smg-search-open', openSearch);
            document.addEventListener('smg-search-close', closeSearch);
            // DROPDOWN (desktop): o overlay é pointer-events:none, então o clique-no-backdrop não vale — fecha ao clicar FORA do pop e da search bar
            document.addEventListener('pointerdown', e => {
                if (!searchOverlay.classList.contains('open') || !searchPop.classList.contains('smg-search-pop--drop')) return;
                if (searchPop.contains(e.target) || (e.target.closest && e.target.closest('.smg-tb-search, .smg-search-cmd, .smg-search-cfg-portal'))) return;   // portais (paleta/config) ficam no body → não contam como "fora"
                closeSearch();
            }, true);
            window.addEventListener('resize', () => { if (searchOverlay.classList.contains('open') && searchPop.classList.contains('smg-search-pop--drop')) positionDrop(); });
            // arrastar pra baixo fecha o modal de busca (mobile; não no dropdown do desktop)
            addSwipeClose(searchPop, closeSearch, () => searchOverlay.classList.contains('open') && !searchPop.classList.contains('smg-search-pop--drop'));
            closeDockSearch = closeSearch;
        };
        setupSearch();
