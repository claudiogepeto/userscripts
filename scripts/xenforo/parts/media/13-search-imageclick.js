    // media/13-search-imageclick.js
    // Owns: the search results panel and the image-click feed (click a post image to open the media overlay).
    // Exposes: buildSearchResultsPanel, setupImageClickFeed, imageUrlOf.
    // Depends on: media/14-feed-lightbox, core/06-helpers.
    // ── part 13: painel inline na página de resultados (buildSearchResultsPanel) + clique na imagem abre o feed (setupImageClickFeed) ──
    // =========================================================
    // FEATURE: painel de busca INLINE na página de RESULTADOS (search_results)
    // Input pré-preenchido (edição rápida da query) + filtros direto no header: escopo · ordenar
    // (relevância ⇄ data) · só-títulos · autor · link pro form avançado pré-preenchido (?searchform=1).
    // A URL canônica do XF carrega TODOS os params da busca (q / t / o / g / c[...]) — é o que deixa
    // o link re-executável quando o cache expira — então dá pra reconstruir os campos e re-POSTar
    // /search/search (mesmo caminho do quick-search; mexer no GET não re-roda confiável). Params sem
    // UI própria (c[newer_than], prefixos, grouped…) PASSAM DIRETO → editar não perde restrição nenhuma.
    // Filtros (escopo/ordenar/só-títulos) aplicam NA HORA (navega); query/autor aplicam no Enter/Buscar.
    // =========================================================
    let rsPanelDone = false;
    document.addEventListener('smg:page', () => { rsPanelDone = false; });
    function buildSearchResultsPanel() {
        if (rsPanelDone) return;
        if ((document.documentElement.getAttribute('data-template') || '') !== 'search_results') return;
        const header = document.querySelector('.p-body-header');
        if (!header) return;   // header ainda não parseado → tenta no próximo frame

        const sp = new URLSearchParams(location.search);
        const q0 = sp.get('q') || '';
        const by0 = sp.get('c[users]') || '';
        if (!q0 && !by0 && !Array.from(sp.keys()).some(key => key.startsWith('c['))) return;   // busca sem params reconstruíveis (ex.: /search/member) → não monta
        rsPanelDone = true;

        // estado atual lido da URL
        const nativeTitles = sp.get('c[title_only]') === '1';
        let titlesOn = nativeTitles;
        let orderDate = (sp.get('o') || '') === 'date';
        const nodeIds = [];
        sp.forEach((v, k) => { if (/^c\[nodes\]/.test(k) && v) nodeIds.push(v); });
        const inThread = sp.get('c[thread]') || '';
        const tParam = sp.get('t') || '';
        let scope = inThread ? 'thread' : nodeIds.length ? 'forum' : sp.get('c[watched]') === '1' ? 'watched'
            : tParam === 'thread' ? 'threads' : tParam ? 'type' : 'everywhere';
        const SCOPES = [{ v: 'everywhere', label: i18n('Everywhere') }, { v: 'threads', label: i18n('Threads') }];
        if (isLoggedIn() || scope === 'watched') SCOPES.push({ v: 'watched', label: i18n('Watched') });
        if (nodeIds.length) SCOPES.push({ v: 'forum', label: i18n('This forum') });
        if (inThread) SCOPES.push({ v: 'thread', label: i18n('This thread') });
        if (scope === 'type') SCOPES.push({ v: 'type', label: tParam });   // tipo sem UI própria (profile_post…) — preserva como veio

        const panel = document.createElement('div');
        panel.id = 'smg-rs-panel';
        panel.innerHTML =
            '<div class="smg-search-bar">' +
                '<span class="smg-search-lupa">' + ICONS.search + '</span>' +
                '<input type="text" class="smg-search-input smg-rs-q" placeholder="Search the forum…" enterkeyhint="search" autocapitalize="off" autocomplete="off" spellcheck="false">' +
                '<button type="button" class="smg-search-go"><span class="smg-search-go-ic">' + ICONS.search + '</span>' + i18n('Search') + '</button>' +
            '</div>' +
            '<div class="smg-search-toolbar">' +
                '<div class="smg-search-scope">' +
                    '<button type="button" class="smg-search-scope-btn">' +
                        '<span class="smg-search-scope-cur"></span>' +
                        '<span class="smg-search-scope-chev">' + svgIcon('<path d="m6 9 6 6 6-6"/>') + '</span>' +
                    '</button>' +
                    '<div class="smg-search-scope-list" hidden></div>' +
                '</div>' +
                '<button type="button" class="smg-search-order-btn">' +
                    '<span class="smg-search-order-ic">' + svgIcon('<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>') + '</span>' +
                    '<span class="smg-search-order-cur"></span>' +
                '</button>' +
                '<button type="button" class="smg-search-switch" role="switch" title="Match every search term in the title">' +
                    '<span class="smg-search-switch-track"><span class="smg-search-switch-thumb"></span></span>' +
                    '<span>' + i18n('Search titles only') + '</span>' +
                '</button>' +
                '<button type="button" class="smg-search-author-btn" aria-label="Author" title="Filter by author">' + svgIcon('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>') + '</button>' +
                '<a class="smg-search-adv" title="Advanced" aria-label="Advanced">' + ICONS.sliders + '</a>' +
            '</div>' +
            '<div class="smg-search-author-wrap" hidden>' +
                '<input type="text" class="smg-search-by" placeholder="Author (optional)">' +
            '</div>';

        const qInput = panel.querySelector('.smg-rs-q');
        const byInput = panel.querySelector('.smg-search-by');
        const authorWrap = panel.querySelector('.smg-search-author-wrap');
        const authorBtn = panel.querySelector('.smg-search-author-btn');
        const titlesSw = panel.querySelector('.smg-search-switch');
        const orderBtn = panel.querySelector('.smg-search-order-btn');
        const orderCur = panel.querySelector('.smg-search-order-cur');
        const scopeBtn = panel.querySelector('.smg-search-scope-btn');
        const scopeCur = panel.querySelector('.smg-search-scope-cur');
        const scopeList = panel.querySelector('.smg-search-scope-list');

        qInput.value = q0;
        byInput.value = by0;
        // form avançado PRÉ-PREENCHIDO com esta busca (mesmo link que o XF usa no título)
        panel.querySelector('.smg-search-adv').href = location.pathname + (location.search ? location.search + '&' : '?') + 'searchform=1';

        function submit() {
            const q = qInput.value.trim(), by = byInput.value.trim();
            const terms = q === q0 ? q.replace(/\s+OR\s+/g, ' ') : q;
            const finalKeywords = titlesOn && scope !== 'thread' ? searchWords(searchSocialHandle(terms)).join(' ')
                : q === q0 ? q0 : flexibleSearchKeywords(q, (localStorage.getItem('smg-search-like') ?? '1') === '1');
            const fields = [['keywords', finalKeywords]];
            if (scope === 'threads') fields.push(['search_type', 'thread']);
            else if (scope === 'type' && tParam) fields.push(['search_type', tParam]);
            else if (scope === 'thread' && inThread) fields.push(['c[thread]', inThread], ['search_type', 'post']);
            else if (scope === 'watched') {
                fields.push(['c[watched]', '1']);
                if (tParam) fields.push(['search_type', tParam]);
            }
            else if (scope === 'forum') {
                nodeIds.forEach((id, i) => fields.push(['c[nodes][' + i + ']', id]));
                const cn = sp.get('c[child_nodes]'); if (cn) fields.push(['c[child_nodes]', cn]);
            }
            if (titlesOn && scope !== 'thread') fields.push(['c[title_only]', '1']);
            if (by) fields.push(['c[users]', by]);
            if (orderDate) fields.push(['order', 'date']);   // omitido = relevance (default do XF)
            // o resto da URL passa direto (newer_than/prefixos/…) — só ficam de fora as chaves com UI própria acima
            sp.forEach((v, k) => {
                if (k === 'q' || k === 't' || k === 'o' || k === 'g' || k === 'page' || k === 'searchform'
                    || k === 'c[users]' || k === 'c[title_only]' || k === 'c[thread]' || k === 'c[watched]' || k === 'c[child_nodes]' || /^c\[nodes\]/.test(k)) return;
                fields.push([k, v]);
            });
            if (sp.get('g')) fields.push(['grouped', sp.get('g')]);   // g (URL) ⇄ grouped (form)
            const qsForm = document.querySelector('form[data-xf-init="quick-search"]');
            const action = forumSearchAction();
            const token = qsForm?.querySelector('input[name="_xfToken"]')?.value
                || document.querySelector('input[name="_xfToken"]')?.value
                || document.documentElement.getAttribute('data-csrf') || '';
            fields.push(['_xfToken', token]);
            postForm(action, fields);
        }

        // ESCOPO — menu dropdown (mesmo componente do dialog); trocar aplica na hora
        function closeScope() { scopeList.hidden = true; scopeBtn.classList.remove('open'); }
        function paintScope() {
            const s = SCOPES.find(x => x.v === scope) || SCOPES[0];
            scopeCur.textContent = s.label;
            scopeList.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.scope === scope));
        }
        SCOPES.forEach(s => {
            const opt = document.createElement('button');
            opt.type = 'button';
            opt.dataset.scope = s.v;
            opt.textContent = s.label;
            opt.addEventListener('click', () => { closeScope(); if (scope !== s.v) { scope = s.v; paintScope(); submit(); } });
            scopeList.appendChild(opt);
        });
        scopeBtn.addEventListener('click', e => {
            e.stopPropagation();
            const willOpen = scopeList.hidden;
            scopeList.hidden = !willOpen;
            scopeBtn.classList.toggle('open', willOpen);
        });
        smgPopover({
            inside: t => !!(t.closest && t.closest('#smg-rs-panel .smg-search-scope')),
            isOpen: () => !scopeList.hidden,
            close: closeScope,
            alive: () => scopeList.isConnected,
        });

        // ORDENAR — chip-toggle relevância ⇄ data; trocar aplica na hora (é o &o=date da URL)
        function paintOrder() {
            const lbl = i18n(orderDate ? 'Date' : 'Relevance');
            orderCur.textContent = lbl;
            const tip = !orderDate
                ? (IS_PT ? 'Ordenação atual: por relevância. Clique para ordenar por data' : 'Current sort: by relevance. Click to sort by date')
                : (IS_PT ? 'Ordenação atual: por data. Clique para ordenar por relevância' : 'Current sort: by date. Click to sort by relevance');
            orderBtn.title = tip; orderBtn.setAttribute('aria-label', tip);
        }
        orderBtn.addEventListener('click', () => { orderDate = !orderDate; paintOrder(); submit(); });

        // SÓ TÍTULOS — switch; trocar aplica na hora
        function paintTitles() { titlesSw.classList.toggle('on', titlesOn); titlesSw.setAttribute('aria-checked', titlesOn ? 'true' : 'false'); }
        titlesSw.addEventListener('click', () => {
            titlesOn = !titlesOn;
            paintTitles();
            if ((nativeTitles && !titlesOn) || qInput.value.trim() !== q0 || byInput.value.trim() !== by0) {
                submit();
                return;
            }
            saveSearchFilters();
            applyFilters();
        });

        // AUTOR — ícone 👤 revela o campo (aplica no Enter/Buscar)
        function syncAuthor() { authorBtn.classList.toggle('has-value', !!byInput.value.trim()); }
        authorBtn.addEventListener('click', () => {
            const willOpen = authorWrap.hidden;
            authorWrap.hidden = !willOpen;
            authorBtn.classList.toggle('open', willOpen);
            if (willOpen) byInput.focus();
        });
        byInput.addEventListener('input', syncAuthor);
        if (by0) { authorWrap.hidden = false; authorBtn.classList.add('open'); }

        [qInput, byInput].forEach(inp => inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }));
        panel.querySelector('.smg-search-go').addEventListener('click', submit);

        titlesSw.disabled = scope === 'thread';
        paintScope(); paintOrder(); paintTitles(); syncAuthor();

        const rowRoots = new Set();
        const searchRows = [];
        document.querySelectorAll('.p-body-main .block-body .contentRow, .p-body-main .structItem--thread').forEach(row => {
            const link = searchTitleLink(row);
            const root = row.closest('.block-row, .structItem--thread') || row;
            if (!link || rowRoots.has(root)) return;
            rowRoots.add(root);
            searchRows.push({ root, title: searchTitleText(link), badges: extractRowBadges(root) });
        });
        const badgeMap = new Map();
        const groups = new Map();
        searchRows.forEach(row => {
            row.badges.forEach(badge => badgeMap.set(searchBadgeKey(badge.name), badge));
            const parent = row.root.parentElement;
            if (!groups.has(parent)) groups.set(parent, []);
            groups.get(parent).push(row);
        });

        const query = searchWords(q0.replace(/\s+OR\s+/g, ' '));
        const prefix = (localStorage.getItem('smg-search-like') ?? '1') === '1';
        const titleMatches = new Set(orderSearchResults(searchRows, query, { titles: true, date: true, prefix }));
        const activeBadges = new Set();
        const filterKey = 'smg-search-page-tags';
        const filterUrl = new URL(location.href);
        filterUrl.searchParams.delete('page');
        filterUrl.pathname = filterUrl.pathname.replace(/\/page-\d+\/?$/, '/');
        filterUrl.hash = '';
        try {
            const saved = JSON.parse(sessionStorage.getItem(filterKey) || 'null');
            if (saved?.url === filterUrl.href) {
                if (Array.isArray(saved.badges)) saved.badges.filter(badge => typeof badge === 'string').forEach(badge => activeBadges.add(badge));
                if (typeof saved.titles === 'boolean') titlesOn = saved.titles;
                paintTitles();
            }
        } catch {}
        function saveSearchFilters() {
            try { sessionStorage.setItem(filterKey, JSON.stringify({ url: filterUrl.href, badges: [...activeBadges], titles: titlesOn })); }
            catch {}
        }
        const empty = document.createElement('div');
        empty.className = 'smg-search-noresults';
        empty.setAttribute('role', 'status');
        empty.hidden = true;
        empty.textContent = i18n('No results with selected filters');
        const applyFilters = () => {
            const strictTitle = titlesOn && scope !== 'thread' && query.length > 0;
            const activeKeys = new Set([...activeBadges].map(searchBadgeKey));
            searchRows.forEach(row => {
                const matchesTags = !activeKeys.size || row.badges.some(badge => activeKeys.has(searchBadgeKey(badge.name)));
                row.root.classList.toggle('smg-search-filtered-out', !matchesTags || (strictTitle && !titleMatches.has(row)));
            });
            empty.hidden = !searchRows.length || (!activeKeys.size && !strictTitle) || !searchRows.every(row => row.root.classList.contains('smg-search-filtered-out'));
        };
        if (!orderDate && query.length) {
            groups.forEach(rows => {
                const ordered = orderSearchResults(rows, query, {
                    titles: false, date: false, prefix,
                });
                if (ordered.every((row, index) => row === rows[index])) return;
                const slots = rows.map(row => {
                    const slot = document.createComment('');
                    row.root.before(slot);
                    return slot;
                });
                slots.forEach((slot, i) => slot.replaceWith(ordered[i].root));
            });
        }
        activeBadges.forEach(name => {
            const key = searchBadgeKey(name);
            if (!badgeMap.has(key)) badgeMap.set(key, { name, type: 'tag', className: 'tagItem' });
        });
        if (badgeMap.size) {
            const ms = createBadgeMultiselect({
                badges: [...badgeMap.values()], activeBadges,
                onChange: () => {
                    saveSearchFilters();
                    applyFilters();
                },
            });
            panel.querySelector('.smg-search-toolbar').insertBefore(ms, orderBtn);
        }
        if (searchRows.length) {
            header.after(empty);
            applyFilters();
        }

        // monta logo abaixo da linha de termos do header (ou do título, se ela não existir)
        const anchor = header.querySelector('.p-description') || header.querySelector('.p-title');
        if (anchor) anchor.insertAdjacentElement('afterend', panel);
        else header.appendChild(panel);
        i18nDom(panel);
    }

    // =========================================================
    // FEATURE: clicar na imagem abre o modo feed naquela imagem
    // =========================================================

    // absUrl está definido centralmente em 06-helpers.js

    // URL da imagem em resolução cheia: href do <a> (se for imagem) senão o src
    // URL cheia da imagem clicada: o resolver das imagens (08) e, se ele não achar nada melhor, a própria src
    // (src pode ser um placeholder lazy data:image/gif 1x1 → usa a URL real do data-*)
    function imageUrlOf(img) {
        const full = resolveFullImageUrl(img);
        if (full) return full;
        let src = img.getAttribute('src') || img.src || '';
        if (!src || /^data:/i.test(src)) src = img.getAttribute('data-src') || img.getAttribute('data-url') || img.getAttribute('data-original') || src;
        return absUrl(getBigUrl(src));
    }

    let imageClickBound = false;
    function setupImageClickFeed() {
        if (imageClickBound) return;
        imageClickBound = true;
        // intercepta o clique nas imagens (capture, pra ganhar do lightbox nativo do XenForo)
        window.addEventListener('click', e => {
            if (!e.target.closest) return;
            if (e.target.closest('.smg-gif-open, .smg-gif-player')) return;
            let img = e.target.closest('img.bbImage, .bbImage');
            if (!img) {
                // imagem ÚNICA (inline) fica dentro de <a href=imagem target=_blank>; o <a> é block e mais largo que a img
                // (centralizada) → clicar na área do <a> ao lado da imagem abria o link. Pega o <a> que embrulha uma bbImage.
                const a = e.target.closest('a');
                if (a && !a.classList.contains('smg-imglink-fallback')) img = a.querySelector('img.bbImage, .bbImage');
                if (!img) return;
            }
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            const targetUrl = imageUrlOf(img);
            openMediaFeed(targetUrl);
            const smgLink = (img.dataset && img.dataset.smgLink) || (img.closest('a') ? img.closest('a').getAttribute('href') : '') || '';
            const gbx = goonboxViewer(smgLink);
            if (gbx && !img.dataset.smgFull) {
                goonboxResolve(smgLink, res => {
                    if (!res || !res.original) return;
                    img.dataset.smgFull = res.original;
                    const link = img.closest('a');
                    if (link) link.href = res.original;
                    const feed = document.getElementById('smg-feed');
                    if (feed && mediaView() === 'feed') {
                        feed.querySelectorAll('img.smg-feed-media').forEach(fi => {
                            if (fi.dataset.src === targetUrl || fi.dataset.src === res.medium || fi.src === targetUrl || fi.src === res.medium) {
                                fi.dataset.src = res.original;
                                fi.src = res.original;
                            }
                        });
                    }
                }, img);
            }
        }, true);
    }
