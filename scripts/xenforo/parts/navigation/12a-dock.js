    // navigation/12a-dock.js
    // Owns: the dock (prev/next/go-to page, options sheet, global links) and the prefix map; opens setupPostNavigation,
    // which 12b and 12c continue (one function across three files: keep them adjacent in the manifest).
    // Exposes: setupPostNavigation, harvestPrefixesFromDoc, refreshPrefixHarvest, globalPrefixMap.
    // Depends on: core/06-helpers (dock buttons, sheets, popovers), thread/07-posts-misc, runtime/22-paint.
    // =========================================================
    // DOCK — navegação (setupPostNavigation): a barra flutuante + busca + filtros + sheet mobile.
    // É a MAIOR função do arquivo. Mapa interno (Cmd+F no texto "// ----"):
    //   layout ....... links da página · page jump · botões · navegação global · navbar mobile · montagem
    //   estado ....... estado da dock · bottom sheet (mobile)
    //   popovers ..... goto · search (+ histórico compartilhado) · settings · filtro por autor · filtro da listagem
    //   posts ........ helpers de post · navegação entre posts · share · save · watch thread · paginação · sort
    //   init ......... estado inicial + atualização dos botões no scroll
    const PREFIX_MAP_STORAGE_KEY = 'smg_known_prefix_ids';
    let globalPrefixMap = new Map();
    try {
        const saved = localStorage.getItem(PREFIX_MAP_STORAGE_KEY);
        if (saved) globalPrefixMap = new Map(JSON.parse(saved));
    } catch (e) {}

    function saveGlobalPrefixMap() {
        try {
            localStorage.setItem(PREFIX_MAP_STORAGE_KEY, JSON.stringify(Array.from(globalPrefixMap.entries())));
        } catch (e) {}
    }

    function harvestPrefixesFromDoc(doc) {
        if (!doc) return;
        doc.querySelectorAll('select[name="c[prefixes][]"] option, select[name="prefix_id[]"] option, select[name*="prefix"] option').forEach(opt => {
            const val = opt.value;
            const text = (opt.textContent || '').replace(/\s+/g, ' ').trim();
            if (val && val !== '-1' && val !== '' && !isNaN(val) && text) {
                const k = text.toLowerCase().replace(/^[#\s\[\]]+|[#\s\[\]]+$/g, '').trim();
                globalPrefixMap.set(k, String(val));
            }
        });
        if (globalPrefixMap.size > 0) saveGlobalPrefixMap();
    }

    function refreshPrefixHarvest(cb) {
        if (globalPrefixMap.size < 10) {
            fetch('/search/?type=post', { credentials: 'same-origin' })
                .then(r => r.text())
                .then(html => {
                    harvestPrefixesFromDoc(new DOMParser().parseFromString(html, 'text/html'));
                    if (typeof cb === 'function') cb();
                })
                .catch(() => {
                    fetch('/search/', { credentials: 'same-origin' })
                        .then(r => r.text())
                        .then(html => {
                            harvestPrefixesFromDoc(new DOMParser().parseFromString(html, 'text/html'));
                            if (typeof cb === 'function') cb();
                        })
                        .catch(() => {});
                });
        }
    }

    // Coleta do DOM atual (prefixos remotos são colhidos lazily ao abrir busca/filtros)
    harvestPrefixesFromDoc(document);

    let syncThreadDockActions = () => {};

    function setupPostNavigation() {
        let closeDockSearch = () => {};
        // já montado: sai cedo (não re-escaneia posts a cada mutação)
        if (document.getElementById('smg-post-nav-wrapper')) {
            markNavbarReady();
            return;
        }

        // anchors de cada post (ignora respostas em quote); fallback .message. Re-consultado a cada página
        // (refreshDockPage): guardar o array da 1ª página prendia o body dela vivo depois da soft-nav.
        function queryDockPosts() {
            const anchors = Array.from(document.querySelectorAll('span.u-anchorTarget[id^="post-"]'))
                .filter(el => !el.closest('.message-responseRow'));
            return anchors.length ? anchors : Array.from(document.querySelectorAll('.message'));
        }
        let posts = queryDockPosts();

        // dock é global: monta em qualquer página. Os grupos de navegação/ação
        // (e a fiação deles) só fazem sentido numa thread.
        const onThreadUrl = /\/threads\//.test(location.pathname) || document.documentElement.classList.contains('smg-thread');
        if (onThreadUrl && posts.length === 0) return; // espera os posts da thread carregarem
        let isThread = onThreadUrl && posts.length > 0;

        posts.forEach(el => {
            if (el instanceof HTMLElement) el.style.scrollMarginTop = '0px';
        });

        // ---- links da página (casados por CLASSE/HREF, não por texto → funcionam em PT, EN, etc.) ----
        // sort tabs / URLs: a de reação tem ?order=reaction_score no href; a de data é a sem order=
        function getSortHref(wantDate) {
            let dateHref = null, reactHref = null;
            document.querySelectorAll('.tabs--standalone .tabs-tab, .block-outer-opposite--postSortFilter .tabs-tab, a.smg-bar-sorttoggle').forEach(t => {
                const h = t.getAttribute('href') || t.href || '';
                if (/order=reaction/i.test(h)) reactHref = h;
                else if (h && !/order=/i.test(h) && /\/threads\//i.test(h)) dateHref = h;
            });
            if (wantDate && dateHref) return dateHref;
            if (!wantDate && reactHref) return reactHref;

            try {
                const u = new URL(window.location.href);
                u.pathname = u.pathname.replace(/\/page-\d+.*$/, '/'); // reseta paginação para o início da thread na nova ordenação (padrão XenForo)
                if (wantDate) {
                    u.searchParams.delete('order');
                } else {
                    u.searchParams.set('order', 'reaction_score');
                }
                u.hash = '';
                return u.toString();
            } catch (e) {
                return null;
            }
        }

        let sortIsDate = !/reaction/i.test(window.location.search || '');

        // ---- page jump (goto): página atual (URL) + total, via readPageJump ----
        let pageJump = (() => {
            const pj = readPageJump();
            return pj ? { tpl: pj.tpl, current: pj.cur, max: pj.max } : null;
        })();

        // ---- botões ----
        let btnWatchM, btnListFilterM, btnListSortM, btnViewToggleM;
        const btnMediaM = makeDockButton({ id: 'smg-thread-media-m', icon: ICONS.gallery, label: 'Media' });
        btnMediaM.addEventListener('click', e => { e.stopPropagation(); openMedia('gallery'); });
        const btnSearch = makeDockButton({ id: 'smg-thread-search', icon: ICONS.search, label: 'Search' });
        const btnWatch = makeDockButton({
            id: 'smg-thread-watch',
            icon: ICONS.watch,
            label: IS_PT ? 'Seguir este tópico (receber notificações)' : 'Watch thread (receive updates)',
        });
        const btnPostSortPop = makeDockButton({ id: 'smg-post-sort-pop-trigger', icon: ICONS.sort, label: 'Sort by' });
        const btnPostSortPopM = makeDockButton({ id: 'smg-post-sort-pop-trigger-m', icon: ICONS.sort, label: 'Sort by' });
        const sortTriggers = [btnPostSortPop, btnPostSortPopM];
        sortTriggers.forEach(trigger => {
            trigger.setAttribute('aria-controls', 'smg-post-sort-pop');
            trigger.setAttribute('aria-expanded', 'false');
        });

        let currentSortOrder = (new URLSearchParams(location.search).get('order')) || 'last_post_date';
        const getListSortLabel = k => {
            if (k === 'first_post_reaction_score') return IS_PT ? 'Curtidas' : 'Likes';
            if (k === 'view_count') return IS_PT ? 'Vistas' : 'Views';
            if (k === 'reply_count') return IS_PT ? 'Respostas' : 'Replies';
            if (k === 'title') return IS_PT ? 'Título' : 'Title';
            return IS_PT ? 'Data' : 'Date';
        };
        const getListSortTip = () => IS_PT
            ? `Ordenação atual: por ${getListSortLabel(currentSortOrder)}. Clique para alternar`
            : `Current sort: by ${getListSortLabel(currentSortOrder)}. Click to change`;
        let listSortTxt = null, listSortTxtM = null;
        const btnGoto = makeDockButton({ id: 'smg-post-goto', icon: ICONS.layers, label: 'Page navigation' });
        const btnMobilePageBtn = makeDockButton({ id: 'smg-mobile-page-btn', icon: ICONS.layers, label: 'Page navigation' });
        const btnPagePrev = makeDockLink({ id: 'smg-dock-page-prev', icon: ICONS.pagePrev, label: 'Prev page', href: location.href });
        const btnPageNext = makeDockLink({ id: 'smg-dock-page-next', icon: ICONS.pageNext, label: 'Next page', href: location.href });
        const btnPagePrevM = makeDockLink({ id: 'smg-dock-page-prev-m', icon: ICONS.pagePrev, label: 'Prev page', href: location.href });
        const btnPageNextM = makeDockLink({ id: 'smg-dock-page-next-m', icon: ICONS.pageNext, label: 'Next page', href: location.href });
        const pageArrowLinks = [btnPagePrev, btnPageNext, btnPagePrevM, btnPageNextM];
        pageArrowLinks.forEach(link => link.classList.add('smg-dock-page-arrow'));
        const desktopPageArrows = document.createElement('div');
        desktopPageArrows.className = 'smg-dock-page-arrows';
        desktopPageArrows.append(btnPagePrev, btnPageNext);
        const desktopPagerStack = document.createElement('div');
        desktopPagerStack.className = 'smg-dock-pager-stack';
        desktopPagerStack.append(btnGoto, desktopPageArrows);
        const mobilePageArrows = document.createElement('div');
        mobilePageArrows.className = 'smg-dock-page-arrows';
        mobilePageArrows.append(btnPagePrevM, btnPageNextM);
        const mobilePagerStack = document.createElement('div');
        mobilePagerStack.className = 'smg-dock-pager-stack smg-dock-pager-stack--mobile';
        mobilePagerStack.append(btnMobilePageBtn, mobilePageArrows);
        pageArrowLinks.forEach(link => link.addEventListener('click', event => {
            if (!link.hasAttribute('href') || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            dockGo(link.href);
        }));
        const pageTriggers = [btnGoto, btnMobilePageBtn];
        pageTriggers.forEach(trigger => {
            trigger.classList.add('smg-dock-page-trigger');
            const count = document.createElement('span');
            count.className = 'smg-dock-page-count';
            count.setAttribute('aria-hidden', 'true');
            trigger.querySelector('.smg-nav-ico').setAttribute('aria-hidden', 'true');
            trigger.appendChild(count);
            trigger.setAttribute('aria-controls', 'smg-mobile-page-pop');
            trigger.setAttribute('aria-expanded', 'false');
        });

        const mobilePagePop = document.createElement('div');
        mobilePagePop.id = 'smg-mobile-page-pop';
        mobilePagePop.className = 'smg-dock-control-pop';
        mobilePagePop.hidden = true;
        mobilePagePop.setAttribute('role', 'group');
        mobilePagePop.setAttribute('aria-labelledby', 'smg-mp-title');
        mobilePagePop.innerHTML = `
            <div class="smg-mp-head">
                <h2 id="smg-mp-title">${i18n('Page navigation')}</h2>
                <button type="button" class="smg-mp-close" aria-label="${i18n('Close')}">${ICONS.close}</button>
            </div>
            <form class="smg-mp-goto" novalidate>
                <input type="number" class="smg-mobile-page-input" min="1" step="1" inputmode="numeric" required
                    aria-label="${i18n('Go to page')}" aria-describedby="smg-mp-total">
                <span id="smg-mp-total" class="smg-mp-max"></span>
                <button type="submit" class="smg-mp-go">${i18n('Go')}</button>
                <span id="smg-mp-error" class="smg-mp-error" role="alert" hidden></span>
            </form>
            <div class="smg-mp-links"></div>`;
        const pageCommands = [
            { id: 'first', label: 'First page', icon: ICONS.pageFirst, page: state => state.current > 1 ? 1 : 0 },
            { id: 'prev', label: 'Prev page', icon: ICONS.pagePrev, page: state => state.current > 1 ? state.current - 1 : 0 },
            { id: 'next', label: 'Next page', icon: ICONS.pageNext, page: state => state.current < state.max ? state.current + 1 : 0 },
            { id: 'last', label: 'Last page', icon: ICONS.pageLast, page: state => state.current < state.max ? state.max : 0 },
        ];
        const pageLinkHost = mobilePagePop.querySelector('.smg-mp-links');
        pageCommands.forEach(command => {
            const link = document.createElement('a');
            link.id = 'smg-post-page-' + command.id;
            link.className = 'smg-mp-btn smg-mp-' + command.id;
            link.title = i18n(command.label);
            link.setAttribute('aria-label', link.title);
            link.innerHTML = command.icon;
            link.addEventListener('click', event => {
                if (!link.hasAttribute('href') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                closeDockControl();
                dockGo(link.href);
            });
            command.link = link;
            pageLinkHost.appendChild(link);
        });

        const mpInput = mobilePagePop.querySelector('.smg-mobile-page-input');
        const mpTotal = mobilePagePop.querySelector('.smg-mp-max');
        const mpError = mobilePagePop.querySelector('.smg-mp-error');

        function jumpUrl(n) {
            if (!pageJump?.tpl || !n) return '';
            let url = n <= 1 ? pageJump.tpl.replace(/\/page-%page%/, '/') : pageJump.tpl;
            url = url.replace('%page%', String(n));
            if (location.search && url.indexOf('?') < 0 && /[?&]order=/.test(location.search)) url += location.search;
            return url;
        }

        function paintDockPager() {
            desktopPagerStack.hidden = !pageJump;
            mobilePagerStack.hidden = !pageJump;
            pageArrowLinks.forEach((link, index) => {
                const isPrev = index % 2 === 0;
                const n = pageJump && (isPrev ? pageJump.current - 1 : pageJump.current + 1);
                const url = n && n >= 1 && n <= pageJump.max ? jumpUrl(n) : '';
                if (url) link.setAttribute('href', url);
                else link.removeAttribute('href');
                link.hidden = !pageJump;
                link.setAttribute('aria-disabled', String(!url));
                link.tabIndex = url ? 0 : -1;
            });
            pageTriggers.forEach(trigger => {
                trigger.hidden = !pageJump;
                trigger.disabled = !pageJump;
                trigger.querySelector('.smg-dock-page-count').textContent = pageJump ? `${pageJump.current}/${pageJump.max}` : '';
                trigger.setAttribute('aria-label', pageJump
                    ? i18n('Page {current} of {total}').replace('{current}', pageJump.current).replace('{total}', pageJump.max)
                    : i18n('Page navigation'));
            });
            pageCommands.forEach(({ link, page }) => {
                const url = pageJump && jumpUrl(page(pageJump));
                if (url) link.setAttribute('href', url);
                else link.removeAttribute('href');
                link.toggleAttribute('disabled', !url);
                link.setAttribute('aria-disabled', String(!url));
                link.tabIndex = url ? 0 : -1;
            });
            if (pageJump) {
                mpInput.max = pageJump.max;
                mpTotal.textContent = i18n('of {total}').replace('{total}', pageJump.max);
            }
        }
        paintDockPager();

        function clearPageError() {
            mpInput.removeAttribute('aria-invalid');
            mpInput.setAttribute('aria-describedby', 'smg-mp-total');
            mpError.hidden = true;
        }
        mpInput.addEventListener('input', clearPageError);
        mobilePagePop.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            if (!pageJump) return;
            const n = mpInput.valueAsNumber;
            if (!Number.isInteger(n) || n < 1 || n > pageJump.max) {
                mpError.textContent = i18n('Enter a whole page number from 1 to {total}.').replace('{total}', pageJump.max);
                mpError.hidden = false;
                mpInput.setAttribute('aria-invalid', 'true');
                mpInput.setAttribute('aria-describedby', 'smg-mp-total smg-mp-error');
                mpInput.focus({ preventScroll: true });
                return;
            }
            const url = jumpUrl(n);
            if (!url) return;
            closeDockControl(true);
            dockGo(url);
        });
        mobilePagePop.querySelector('.smg-mp-close').addEventListener('click', () => closeDockControl(true));
        pageTriggers.forEach(trigger => trigger.addEventListener('click', () => {
            if (!pageJump) return;
            mpInput.value = pageJump.current;
            clearPageError();
            toggleDockControl(trigger, mobilePagePop, mpInput);
            if (!mobilePagePop.hidden) mpInput.select();
        }));

        // troca de página (navegação interna) e scroll infinito: relê o paginador
        // DESTA página. O objeto da página anterior não pode continuar na dock.
        function dockGo(url) {
            if (!url) return;
            if (typeof window.smgSoftNavigate === 'function') window.smgSoftNavigate(url);
            else {
                try { window.location.href = url; } catch (e) {}
            }
        }
        function syncDockListMode() {
            const root = document.documentElement;
            const thread = root.classList.contains('smg-thread');
            const list = root.classList.contains('smg-threadlist') && !thread;
            if (!navWrapper) return;
            navWrapper.classList.toggle('smg-dock-as-list', list);
            navWrapper.classList.toggle('smg-dock-baronly', !list && !thread);
        }
        function refreshDockPage() {
            posts = queryDockPosts();
            syncDockListMode();
            closePopovers();
            sortIsDate = !/reaction/i.test(location.search || '');
            if (typeof updateSortIcon === 'function') updateSortIcon();
            currentSortOrder = (new URLSearchParams(location.search).get('order')) || 'last_post_date';
            if (listSortTxt) listSortTxt.textContent = getListSortLabel(currentSortOrder);
            if (listSortTxtM) listSortTxtM.textContent = getListSortLabel(currentSortOrder);
            if (typeof updateWatchIcon === 'function') updateWatchIcon();
            if (typeof markActiveNav === 'function') markActiveNav();
            const pj = readPageJump();
            pageJump = pj ? { tpl: pj.tpl, current: pj.cur, max: pj.max } : null;
            paintDockPager();
        }
        document.addEventListener('smg:page', () => {
            const root = document.documentElement;
            const nextThread = root.classList.contains('smg-thread');   // mesma regra da página (thread_view, /posts/, /goto/)
            const nextList = !nextThread && (!!document.querySelector('.structItem--thread, .structItem--bookmark, .message--articlePreview')
                || /\/forums\/|\/watched\/|\/account\/bookmarks|\/bookmarks\/|\/search\//.test(location.pathname)
                || /^forum_view/.test(root.getAttribute('data-template') || '')
                || root.getAttribute('data-template') === 'search_results');
            const nextKind = nextThread ? 'thread' : nextList ? 'list' : 'general';
            if (nextKind !== dockPageKind) {
                isThread = nextThread;
                isList = nextList;
                dockPageKind = nextKind;
                navWrapper.classList.toggle('smg-dock-as-list', isList);
                navWrapper.classList.toggle('smg-dock-baronly', !isThread && !isList);
                arrangeDesktopDock();
                syncDockRouteControls();
            }
            closeThreadActions(false);
            syncThreadDockActions();
            refreshDockPage();
        });

        // o scroll infinito chama isto pra refletir a página que está na tela
        smgUpdateDockPage = n => {
            if (!pageJump) return;
            pageJump.current = n;
            paintDockPager();
        };

        // modo mídia: UM botão abre o overlay (Galeria; o seletor da dock dele leva ao Feed)
        const btnMedia = makeDockButton({ id: 'smg-thread-media', icon: ICONS.gallery, label: 'Media' });
        btnMedia.addEventListener('click', e => { e.stopPropagation(); openMedia('gallery'); });

        const btnUp = makeDockButton({ id: 'smg-scroll-top', icon: ICONS.scrollTop, label: IS_PT ? 'Rolar para o topo da página' : 'Scroll to top' });        // (era "Prev post") → rola pro topo
        const btnDown = makeDockButton({ id: 'smg-scroll-bottom', icon: ICONS.scrollBottom, label: IS_PT ? 'Rolar para o final da página' : 'Scroll to bottom' }); // (era "Next post") → rola pro fim

        // listagem (fórum/busca/watched/bookmarks): paginação na dock + botão de filtro
        const onListUrl = !!document.querySelector('.structItem--thread, .structItem--bookmark')
            || !!document.querySelector('.message--articlePreview')                      // article view (forum_view_type_article)
            || /\/forums\//.test(location.pathname)                                       // qualquer página de fórum
            || /\/watched\//.test(location.pathname)                                      // threads seguidas
            || /\/account\/bookmarks|\/bookmarks\//.test(location.pathname)              // favoritos
            || /^forum_view/.test(document.documentElement.getAttribute('data-template') || '')
            || document.documentElement.getAttribute('data-template') === 'search_results'
            || /\/search\//.test(location.pathname);
        // A dock nasce uma vez. Se a primeira página não for lista, o filtro nunca
        // existiria depois de uma navegação interna. Os botões ficam no DOM e o CSS
        // só os mostra em html.smg-threadlist.
        const btnListFilter = makeDockButton({ id: 'smg-list-filter', icon: ICONS.filter, label: IS_PT ? 'Filtrar tópicos (tags, autor, status)' : 'Filter threads' });
        const btnListSort = makeDockButton({ id: 'smg-list-sort', icon: ICONS.sort, label: getListSortTip() });
        if (btnListSort) {
            btnListSort.classList.add('smg-nav-labeled', 'smg-sort-pill');
            listSortTxt = Object.assign(document.createElement('span'), {
                className: 'smg-nav-btn-text',
                textContent: getListSortLabel(currentSortOrder)
            });
            btnListSort.appendChild(listSortTxt);
        }

        // alternar lista/grade (onde há .structItem--thread: fórum e threads seguidas)
        let viewMode = gmGet('smg-threadview', 'grid');   // grid é o default (toggle lista/grade segue existindo)
        const getViewToggleLabel = m => m === 'grid'
            ? (IS_PT ? 'Visualização atual: Grade. Clique para alternar para Lista' : 'Current view: Grid. Click to switch to List')
            : (IS_PT ? 'Visualização atual: Lista. Clique para alternar para Grade' : 'Current view: List. Click to switch to Grid');
        const btnViewToggle = makeDockButton({ id: 'smg-view-toggle', icon: viewMode === 'grid' ? ICONS.list : ICONS.gallery, label: getViewToggleLabel(viewMode) });
        if (btnViewToggle) btnViewToggle.addEventListener('click', () => {
            viewMode = viewMode === 'grid' ? 'list' : 'grid';
            gmSet('smg-threadview', viewMode);
            document.documentElement.classList.toggle('smg-tv-grid', viewMode === 'grid');
            [btnViewToggle, btnViewToggleM].filter(Boolean).forEach(b => {
                setBtnIcon(b, viewMode === 'grid' ? ICONS.list : ICONS.gallery);
                setBtnLabel(b, getViewToggleLabel(viewMode));
            });
        });

        let isList = !isThread && onListUrl && (!!pageJump || !!btnListFilter || !!btnListSort || !!btnViewToggle);
        let dockPageKind = isThread ? 'thread' : isList ? 'list' : 'general';

        // ---- navegação global (links) — base do fórum via quick-search (vale em qualquer página) ----
        const boardBase = forumSearchAction().replace(/search\/search\/?$/, '') || '/';
        // VISITANTE: alertas/seguindo/timeline/conta só existem com login → a navbar mobile troca esse
        // bloco por um único botão "Entrar" (antes levava o deslogado pro muro de login em 4 caminhos).
        const dockLoggedIn = isLoggedIn();
        const btnHome = makeDockLink({ id: 'smg-nav-home', icon: ICONS.home, label: 'Home', href: boardBase });

        // sino de alertas da navbar mobile: abre o drawer da lista (badge via updateAlertsUnreadBadge)
        const btnBell = dockLoggedIn ? makeDockLink({ id: 'smg-nav-bell', icon: ICONS.alerts, label: 'Alerts', href: boardBase + 'account/alerts' }) : null;
        if (btnBell) {
            btnBell.setAttribute('data-smg-inplace', '');
            btnBell.addEventListener('click', e => {
                e.preventDefault();
                toggleAlertsPopover();
            });
        }
        const btnTimeline = dockLoggedIn ? makeDockLink({ id: 'smg-nav-timeline', icon: ICONS.feed, label: 'Feed', href: boardBase + '?view=feed' }) : null;   // espelha o item central da topbar (river das seguidas)
        const btnLogin = dockLoggedIn ? null : makeDockLink({ id: 'smg-nav-login', icon: ICONS.login, label: 'Log in', href: loginHref() });
        if (btnLogin) wireAuthClick(btnLogin, 'login');
        // discover/user: só na navbar inferior (mobile); abrem bottom sheets montados no buildTopbar.
        // são links (fallback caso a topbar esteja off); com a topbar, o wireSheet faz preventDefault e abre o sheet.
        const btnDiscover = makeDockLink({ id: 'smg-nav-discover', icon: ICONS.compass, label: 'Discover', href: boardBase + 'whats-new/' });
        const btnUser = dockLoggedIn ? makeDockLink({ id: 'smg-nav-user', icon: ICONS.user, label: 'Account', href: boardBase + 'account/' }) : null;
        // modo feed · galeria · baixar mídia: MOVIDOS pro header da thread (smg-bar, ver 17-thread-filterbar.js).
        const btnSettings = makeDockButton({ id: 'smg-nav-settings', icon: ICONS.settings, label: 'Settings' });

        // ---- navbar mobile estilo Instagram: profile vira avatar circular + item da página atual fica "ativo" (ícone preenchido) ----
        // (só visível no mobile — no desktop a nav central some e sobra a engrenagem; aqui é inofensivo)
        const navAvatar = btnUser && document.querySelector('.p-navgroup-link--user .avatar');
        if (navAvatar) {
            const ico = btnUser.querySelector('.smg-nav-ico');
            if (ico) { ico.innerHTML = ''; ico.appendChild(navAvatar.cloneNode(true)); ico.classList.add('smg-nav-ico--avatar'); }
        }
        if (btnUser) {
            btnUser.setAttribute('aria-haspopup', 'dialog');
            btnUser.setAttribute('data-smg-inplace', '');   // abre o sheet de conta, nunca navega
            btnUser.addEventListener('click', e => {
                e.preventDefault();
                e.stopPropagation();
                const uSheet = document.getElementById('smg-user-sheet');
                if (uSheet) {
                    smgSheetOpen(uSheet);
                } else {
                    const tbUser = document.querySelector('.p-navgroup-link--user');
                    if (tbUser) tbUser.click();
                }
            });
        }
        function markActiveNav() {
            const path = location.pathname;
            [btnHome, btnTimeline, btnBell, btnUser, btnDiscover].forEach(b => { if (b) b.classList.remove('smg-nav-active'); });
            const on = btn => { if (btn) btn.classList.add('smg-nav-active'); };
            if (/[?&]view=feed/.test(location.search)) on(btnTimeline);
            else if (document.documentElement.classList.contains('smg-home-page') || path === boardBase || path === '/') on(btnHome);

            else if (/\/account\/alerts/.test(path)) on(btnBell);
            else if (/\/account(\/|$)/.test(path)) on(btnUser);
            else if (/\/whats-new(\/|$)/.test(path)) on(btnDiscover);
        }
        markActiveNav();

        // ---- montagem (esquerda: navegação · centro: global · direita: ações) ----
        const panel = document.createElement('div');
        panel.id = 'smg-post-nav-panel';

        // navegação principal (+config) — no desktop só sobra a engrenagem; no mobile vira a navbar inferior
        // navbar mobile = 5 itens (espelha a topbar, que tem a Timeline): início · timeline · buscar · alertas · user.
        // Discover fica no DOM (escondido via CSS) → o wireSheet/sheet de opções ainda o alcança.
        // (a engrenagem fica escondida no mobile e some atrás do FAB de opções; no desktop tudo some e sobra ela)
        const centralBtns = [btnHome, btnTimeline, btnSearch, btnBell, btnUser, btnLogin].filter(Boolean);   // busca no centro da navbar; engrenagem saiu daqui → vai pra ESQUERDA da dock; visitante troca alertas/timeline/conta por "Entrar"
        const centralGroup = makeGroup(...centralBtns);
        centralGroup.classList.add('smg-nav-center');

        // botão que abre o bottom sheet de opções (só aparece no mobile)
        const btnSheet = makeDockButton({ id: 'smg-dock-sheet-btn', icon: ICONS.sliders, label: 'Options' });
        btnSheet.setAttribute('aria-controls', 'smg-sheet');
        btnSheet.setAttribute('aria-haspopup', 'dialog');
        centralGroup.appendChild(btnSheet);

        btnListFilterM = makeDockButton({ id: 'smg-list-filter-m', icon: ICONS.filter, label: IS_PT ? 'Filtrar tópicos (tags, autor, status)' : 'Filter threads' });
        btnListFilterM.addEventListener('click', e => {
            e.stopPropagation();
            btnListFilter.click();
        });
        btnListSortM = makeDockButton({ id: 'smg-list-sort-m', icon: ICONS.sort, label: getListSortTip() });
        btnListSortM.classList.add('smg-nav-labeled', 'smg-sort-pill');
        listSortTxtM = Object.assign(document.createElement('span'), {
            className: 'smg-nav-btn-text',
            textContent: getListSortLabel(currentSortOrder)
        });
        btnListSortM.appendChild(listSortTxtM);
        btnListSortM.addEventListener('click', e => {
            e.stopPropagation();
            btnListSort.click();
        });
        btnViewToggleM = makeDockButton({ id: 'smg-view-toggle-m', icon: viewMode === 'grid' ? ICONS.list : ICONS.gallery, label: getViewToggleLabel(viewMode) });
        btnViewToggleM.addEventListener('click', () => btnViewToggle.click());

        // Barra de contexto do mobile: UMA só, com os controles de tópico e de lista. A dock nasce uma vez e a
        // navegação interna troca o tipo de página; o CSS (html.smg-thread / html.smg-threadlist) mostra o grupo
        // certo. Cada botão vive num lugar só: o mesmo nó na barra e num grupo do desktop era MOVIDO pro grupo
        // (escondido no celular) e sumia da barra.
        btnWatchM = makeDockButton({
            id: 'smg-thread-watch-m',
            icon: ICONS.watch,
            label: IS_PT ? 'Seguir este tópico (receber notificações)' : 'Watch thread (receive updates)',
        });
        btnWatchM.addEventListener('click', () => btnWatch.click());
        const btnUpM = makeDockButton({ id: 'smg-scroll-top-m', icon: ICONS.scrollTop, label: IS_PT ? 'Rolar para o topo da página' : 'Scroll to top' });
        btnUpM.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        const btnDownM = makeDockButton({ id: 'smg-scroll-bottom-m', icon: ICONS.scrollBottom, label: IS_PT ? 'Rolar para o final da página' : 'Scroll to bottom' });
        btnDownM.addEventListener('click', () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));
        const threadMoreLabel = 'More thread actions';
        const btnThreadMore = makeDockButton({ id: 'smg-thread-more', icon: ICONS.rgMore, label: threadMoreLabel });
        const btnThreadMoreM = makeDockButton({ id: 'smg-thread-more-m', icon: ICONS.rgMore, label: threadMoreLabel });
        [btnThreadMore, btnThreadMoreM].forEach(button => {
            button.hidden = true;
            button.setAttribute('aria-haspopup', 'menu');
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-controls', 'smg-thread-actions');
        });
        const contextBar = document.createElement('div');
        contextBar.className = 'smg-dock-thread-bar';
        contextBar.append(btnUpM, btnDownM, btnPostSortPopM, btnListSortM, btnListFilterM, btnViewToggleM, btnMediaM, btnWatchM, btnThreadMoreM, mobilePagerStack);

        const dockCaptions = [
            [btnSheet, 'Options'], [btnHome, 'Home'], [btnTimeline, 'Feed'],
            [btnSearch, 'Search'], [btnBell, 'Alerts'], [btnUser, 'Account'], [btnLogin, 'Log in'],
            [btnWatch, 'Follow'], [btnWatchM, 'Follow'], [btnMedia, 'Media'], [btnMediaM, 'Media'],
            [btnPostSortPop, 'Sort'], [btnPostSortPopM, 'Sort'], [btnListFilter, 'Filter'], [btnListFilterM, 'Filter'],
            [btnListSort, 'Sort'], [btnListSortM, 'Sort'], [btnViewToggle, 'View'], [btnViewToggleM, 'View'],
            [btnThreadMore, 'More'], [btnThreadMoreM, 'More'],
            [btnPagePrev, 'Prev page'], [btnPageNext, 'Next page'],
            [btnPagePrevM, 'Prev page'], [btnPageNextM, 'Next page'],
        ];
        dockCaptions.forEach(([button, label]) => {
            if (!button) return;
            const caption = document.createElement('span');
            caption.className = 'smg-dock-caption';
            caption.setAttribute('aria-hidden', 'true');
            caption.textContent = i18n(label);
            button.appendChild(caption);
        });

        // O arranjo do desktop segue o tipo da página ATUAL, não o do nascimento: a dock sobrevive à navegação
        // interna (home → tópico), e montar só uma vez deixava o tópico com o arranjo da lista (sort fora de
        // ordem, sem subir/descer). Remonta o painel com os mesmos nós sempre que o tipo muda.
        function arrangeDesktopDock() {
            if (isThread) {
                // seguir + mídia (galeria/feed) — a mídia saiu do cabeçalho fixo do tópico e mora aqui
                const actionsGroup = makeGroup(btnWatch, btnMedia, btnThreadMore);
                actionsGroup.className = 'smg-nav-group smg-side--desktop-only smg-dock-thread-actions';
                const pagenavGroup = makeGroup(btnPostSortPop, desktopPagerStack);
                pagenavGroup.className = 'smg-nav-group smg-side--desktop-only smg-dock-page-controls';
                const scrollGroup = makeGroup(btnUp, btnDown);
                scrollGroup.className = 'smg-nav-group smg-side--desktop-only';

                panel.replaceChildren(
                    btnSettings, makeDivider(),
                    contextBar,
                    actionsGroup, makeDivider(),
                    centralGroup, makeDivider(),
                    pagenavGroup, makeDivider(),
                    scrollGroup
                );
            } else {
                const listBtns = [desktopPagerStack, btnListFilter, btnListSort, btnViewToggle];
                const listGroup = makeGroup(...listBtns.filter(Boolean));
                listGroup.className = 'smg-nav-group smg-side--desktop-only smg-dock-page-controls';
                panel.replaceChildren(btnSettings, makeDivider(), contextBar, centralGroup, makeDivider(), listGroup);
            }
        }
        arrangeDesktopDock();

        const navWrapper = document.createElement('div');
        navWrapper.id = 'smg-post-nav-wrapper';
        // sem ações de thread/lista, no desktop sobraria só a engrenagem → marca p/ esconder a dock
        if (!isThread && !isList) navWrapper.classList.add('smg-dock-baronly');

        // handle pra reabrir quando a dock for ocultada manualmente
        const handle = document.createElement('button');
        handle.id = 'smg-dock-handle';
        handle.type = 'button';
        handle.title = i18n('Show dock');
        handle.setAttribute('aria-label', i18n('Show dock'));
        handle.dataset.label = i18n('Show dock');
        handle.innerHTML = ICONS.show;

        const postSortPop = document.createElement('div');
        postSortPop.id = 'smg-post-sort-pop';
        postSortPop.className = 'smg-dock-control-pop';
        postSortPop.hidden = true;
        postSortPop.setAttribute('role', 'group');
        postSortPop.setAttribute('aria-label', i18n('Sort by'));
        for (const [value, label, icon] of [['date', 'Date', ICONS.sortDate], ['reactions', 'Reactions', ICONS.flame]]) {
            const option = document.createElement('button');
            option.type = 'button';
            option.dataset.sort = value;
            option.innerHTML = icon;
            option.append(i18n(label));
            postSortPop.appendChild(option);
        }

        // busca: dialog modal (montado no body, dentro de um overlay com backdrop escuro)
        const searchPop = document.createElement('div');
        searchPop.id = 'smg-search-pop';
        searchPop.innerHTML =
            '<div class="smg-search-bar">' +
                '<span class="smg-search-lupa">' + ICONS.search + '</span>' +
                '<button type="button" class="smg-search-chip" hidden><span class="smg-search-chip-t"></span><span class="smg-search-chip-x" aria-label="' + i18n('Clear') + '">' + ICONS.close + '</span></button>' +
                '<input type="text" class="smg-search-input" placeholder="Search the forum…" enterkeyhint="search" autocapitalize="off" autocomplete="off" spellcheck="false">' +
                '<span class="smg-search-acts">' +
                    '<button type="button" class="smg-search-clear" aria-label="' + i18n('Clear search') + '" title="' + i18n('Clear') + '" hidden>' + ICONS.close + '</button>' +
                    '<span class="smg-search-kbd" title="Press Esc to close">esc</span>' +
                    '<button type="button" class="smg-search-close" aria-label="Close">' + ICONS.close + '</button>' +
                '</span>' +
            '</div>' +
            '<div class="smg-search-toolbar smg-search-global-toolbar"></div>' +
            // filtros vêm de COMANDOS na barra (by:/sort:/posts:/title:). `by` fica oculto (ref interna p/ c[users]).
            '<input type="text" class="smg-search-by" hidden>' +
            '<div class="smg-search-results" hidden></div>' +
            '<div class="smg-search-history" hidden>' +
                '<div class="smg-search-hist-head">' +
                    '<span class="smg-search-hist-title">Recent searches</span>' +
                    '<span class="smg-search-hist-badge"></span>' +
                    '<button type="button" class="smg-search-hist-clear">Clear</button>' +   // lista sempre rola (sem "Show all") → só sobrou limpar
                '</div>' +
                '<div class="smg-search-hist-list"></div>' +
            '</div>' +
            '<div class="smg-search-empty" hidden>' +
                '<span class="smg-search-empty-ic">' + ICONS.search + '</span>' +
                '<span class="smg-search-empty-t">Search the forum</span>' +
                '<span class="smg-search-empty-s">Type at least 3 characters to see results</span>' +
                '<span class="smg-search-empty-hint"><span class="smg-search-tabkey">Alt+↓</span><code>!t</code><code>!i</code><code>!a</code><code>!sn</code></span>' +
            '</div>' +
            '<div class="smg-search-foot">' +
                '<span class="smg-search-hint">Enter to search</span>' +
                '<button type="button" class="smg-search-go"><span class="smg-search-go-ic">' + ICONS.search + '</span>Search</button>' +
            '</div>';

        // backdrop (portal escuro) + dialog, fora da dock (o transform da dock no desktop quebraria o position:fixed)
        const searchOverlay = document.createElement('div');
        searchOverlay.id = 'smg-search-overlay';
        searchOverlay.appendChild(searchPop);
        document.body.appendChild(searchOverlay);
        i18nDom(searchOverlay);

        // popovers de filtro e ordenação da listagem (fórum) — conteúdo carregado sob demanda
        const listFilterPop = btnListFilter ? document.createElement('div') : null;
        if (listFilterPop) {
            listFilterPop.id = 'smg-listfilter-pop';
            listFilterPop.innerHTML = '<span class="smg-pop-title">' + (IS_PT ? 'Filtro' : 'Filter') + '</span><div class="smg-lf-body">' + (IS_PT ? 'Carregando…' : 'Loading…') + '</div>';
        }

        const sortPop = btnListSort ? document.createElement('div') : null;
        if (sortPop) {
            sortPop.id = 'smg-listsort-pop';
            sortPop.innerHTML = '<span class="smg-pop-title">' + (IS_PT ? 'Ordenar' : 'Sort') + '</span><div class="smg-sort-body"></div>';
        }

        // backdrop dos popovers do dock (filtro/ordenar) — vira o scrim do bottom sheet no mobile.
        // clicar nele fecha via o handler de clique-fora (não está dentro de nenhum pop/botão).
        const dockBackdrop = document.createElement('div');
        dockBackdrop.className = 'smg-dock-backdrop';
        navWrapper.append(panel, handle, postSortPop, mobilePagePop, dockBackdrop);
        if (listFilterPop) navWrapper.append(listFilterPop);
        if (sortPop) navWrapper.append(sortPop);
        document.body.appendChild(navWrapper);
        i18nDom(navWrapper);
        // o arranjo dos botões é por CSS (classes da página); aqui só o FAB, que existe ou não conforme a dock tem ações
        function mountAccountOptions() {
            const account = document.querySelector('#smg-user-sheet .smg-csheet-body');
            if (!account || account.contains(btnSheet)) return;
            btnSheet.classList.add('smg-tb-poprow', 'smg-user-options');
            const label = document.createElement('span');
            label.className = 'smg-tb-poptitle';
            label.textContent = i18n('Options');
            btnSheet.appendChild(label);
            account.prepend(btnSheet);
        }
        document.addEventListener('smg:account-menu-ready', mountAccountOptions);
        mountAccountOptions();

        function syncDockRouteControls() {
            if (typeof syncSettingsFab === 'function') syncSettingsFab();
        }
        syncDockRouteControls();
        markNavbarReady();

        // ---- estado da dock: ocultar manual + auto-hide no scroll (só no celular) ----

        // No desktop a dock é uma ilha flutuante e não atrapalha; no celular ela é uma barra
        // colada embaixo, comendo tela em toda rolagem de leitura. Some ao descer, volta ao subir
        // (o gesto de subir é o de "quero navegar"), e volta sempre no topo da página.
        // rAF + limiar de 6px: scroll é o evento mais quente da página, e sem o limiar o tremor
        // do dedo/momentum faz a barra piscar.
        // navLastY começa em 0: a dock monta no boot (scrollY é 0), logo depois das escritas de scrollMarginTop
        // em cada post; ler scrollY aqui forçava o layout da página inteira. O 1º scroll acerta a base.
        let navLastY = 0, navAway = false, navTick = false;
        const isMobileNav = () => window.matchMedia('(max-width: 600px)').matches
            && document.documentElement.dataset.smgDockPosition === 'bottom';
        function syncNavAway() {
            navTick = false;
            const y = Math.max(0, window.scrollY || 0);
            const dy = y - navLastY;
            if (!isMobileNav() || !threadActions.hidden) { navLastY = y; if (navAway) { navAway = false; navWrapper.classList.remove('smg-nav-away'); } return; }
            if (Math.abs(dy) < 6) return;                 // ruído: não conta como intenção
            navLastY = y;
            const away = dy > 0 && y > 140;               // desceu E já saiu da região do topo
            if (away === navAway) return;
            navAway = away;
            navWrapper.classList.toggle('smg-nav-away', away);
        }
        window.addEventListener('scroll', () => {
            if (navTick) return;
            navTick = true;
            requestAnimationFrame(syncNavAway);
        }, { passive: true });

        let manualHidden = localStorage.getItem(DOCK_HIDDEN_KEY) === '1';

        function applyManualHidden() {
            navWrapper.classList.toggle('manual-hidden', manualHidden);
            panel.inert = manualHidden;
        }

        // ocultar agora vem de dentro das Settings
        function hideDock() {
            closePopovers();
            manualHidden = true;
            localStorage.setItem(DOCK_HIDDEN_KEY, '1');
            applyManualHidden();
            handle.focus({ preventScroll: true });
        }

        handle.addEventListener('click', () => {
            manualHidden = false;
            localStorage.setItem(DOCK_HIDDEN_KEY, '0');
            applyManualHidden();
        });

        applyManualHidden();

        // ---- bottom sheet de opções (mobile): o botão à direita abre tudo aqui ----
        const setupOptionsSheet = () => {
            const sheet = document.createElement('div');
            sheet.id = 'smg-sheet';
            sheet.innerHTML =
                '<div class="smg-sheet-panel">' +
                    '<div class="smg-sheet-grip"></div>' +
                    '<div class="smg-sheet-body"></div>' +
                '</div>';
            document.body.appendChild(sheet);

            const sheetPanel = sheet.querySelector('.smg-sheet-panel');
            const sheetBody = sheet.querySelector('.smg-sheet-body');

            const closeSheet = () => smgSheetClose(sheet);   // trava do fundo + botão voltar moram no helper

            const sheetItem = (iconHtml, label, onClick, disabled) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'smg-sheet-item' + (disabled ? ' smg-sheet-disabled' : '');
                const ico = document.createElement('span'); ico.className = 'smg-sheet-ico'; ico.innerHTML = iconHtml;   // iconHtml = SVG controlado pelo script
                const lbl = document.createElement('span'); lbl.className = 'smg-sheet-lbl'; lbl.textContent = label;   // label pode ser username (filtro por autor) → textContent, NUNCA innerHTML
                b.append(ico, lbl);
                // stopPropagation: senão o clique borbulha até o handler de "fora" e fecha
                // o popover que acabamos de abrir (config/goto/filtro)
                b.addEventListener('click', e => { e.stopPropagation(); onClick(); });
                return b;
            };
            // lê ícone+label+ESTADO atuais do botão da dock e delega o clique (mantém estado sincronizado)
            const fromBtn = btn => {
                if (!btn) return null;   // botão de membro ausente (visitante) → o addSection filtra
                const item = sheetItem(
                    btn.querySelector('.smg-nav-ico')?.innerHTML || '',
                    btn.dataset.label || '',
                    () => { if (btn.disabled) return; closeSheet(); btn.click(); },
                    btn.disabled
                );
                // espelha o estado ativo (watch seguindo, filtro aplicado, etc.) — lido a cada abertura do sheet
                if (btn.classList.contains('smg-active')) item.classList.add('smg-active');
                return item;
            };

            function rebuildSheet() {
                sheetBody.innerHTML = '';

                const addSection = (title, items) => {
                    items = items.filter(Boolean);
                    if (!items.length) return;
                    const h = document.createElement('div');
                    h.className = 'smg-sheet-title';
                    h.textContent = title;
                    const grid = document.createElement('div');
                    grid.className = 'smg-sheet-grid';
                    items.forEach(it => grid.appendChild(it));
                    sheetBody.append(h, grid);
                };

                const showSettings = sheetItem(ICONS.settings, i18n('Settings'), () => {
                    openSettings(btnSheet.closest('#smg-user-sheet') ? btnUser : btnSheet, sheet);
                });
                showSettings.setAttribute('aria-haspopup', 'dialog');
                addSection('General', [
                    showSettings,
                    sheetItem(ICONS.hide, 'Hide dock', () => { closeSheet(); hideDock(); }),
                ]);
                // Discover/Following saíram da navbar (5 itens) → continuam alcançáveis por aqui
                // (fromBtn delega o click: Discover abre o sheet do wireSheet; Following abre a página de seguidos)
                addSection('Explore', [
                    fromBtn(btnDiscover),
                    dockLoggedIn ? sheetItem(ICONS.watched, i18n('Following'), () => { closeSheet(); dockGo(boardBase + 'watched/threads'); }) : null,
                ]);
                if (isThread) {
                    addSection('Post', [btnWatch].map(b => b && fromBtn(b)));
                    addSection('View', [
                        sheetItem(ICONS.gallery, i18n('Media'), () => { closeSheet(); openMedia('gallery'); }),
                    ]);
                    addSection('Navigation', [fromBtn(btnUp), fromBtn(btnDown)]);
                } else if (isList) {
                    const listItems = [];
                    if (btnListFilter) listItems.push(btnListFilter);
                    if (btnListSort) listItems.push(btnListSort);
                    if (btnViewToggle) listItems.push(btnViewToggle);
                    addSection('Page', listItems.map(b => b && fromBtn(b)));
                }
                i18nDom(sheetBody);
            }

            btnSheet.addEventListener('click', () => {
                rebuildSheet();
                smgSheetOpen(sheet, btnSheet.closest('#smg-user-sheet'));
                sheet.querySelector('button')?.focus({ preventScroll: true });
            });
            // scrim + arrasto + Esc: mesmo comportamento dos sheets da topbar (antes este tinha um
            // drag próprio, que engatava em QUALQUER ponto do painel e brigava com o scroll da lista)
            wireSheetClose(sheet, sheetPanel);
        };
        setupOptionsSheet();

        const threadActions = document.createElement('div');
        threadActions.id = 'smg-thread-actions';
        threadActions.className = 'smg-bar-pop';
        threadActions.setAttribute('role', 'menu');
        threadActions.tabIndex = -1;
        threadActions.setAttribute('aria-label', i18n(threadMoreLabel));
        threadActions.hidden = true;
        document.body.appendChild(threadActions);
        let threadActionsTrigger = null;

        function getDockThreadActions() {
            const sortLinks = new Set([getSortHref(true), getSortHref(false)].filter(Boolean).map(absUrl));
            const watch = getWatchButton();
            const watchHref = watch?.getAttribute('href');
            const scopes = document.querySelectorAll('.p-body .block-outer, .p-body-header .p-title-pageAction, .p-body .smg-discussion-toggle, .p-body .smgTranslator-globalBtn');
            return smgNativeThreadActions(scopes, el => {
                const href = el.getAttribute('href');
                return (watch && el.matches('[data-sk-watch][data-sk-unwatch]')) || (watchHref && href === watchHref)
                    || el.matches('[data-xf-click="scroll-to"]:is([href="#top"], [href="#bottom"])')
                    || (href && sortLinks.has(absUrl(href)));
            });
        }

        syncThreadDockActions = () => {
            const available = document.documentElement.classList.contains('smg-thread') && getDockThreadActions().length > 0;
            btnThreadMore.hidden = btnThreadMoreM.hidden = !available;
            if (!available) closeThreadActions();
        };
        function closeThreadActions(restore = threadActions.contains(document.activeElement)) {
            if (!threadActionsTrigger) return;
            threadActions.hidden = true;
            threadActionsTrigger.setAttribute('aria-expanded', 'false');
            if (restore) threadActionsTrigger.focus({ preventScroll: true });
            threadActionsTrigger = null;
        }
        function placeThreadActions() {
            if (!threadActionsTrigger) return;
            const trigger = threadActionsTrigger.getBoundingClientRect();
            const position = document.documentElement.dataset.smgDockPosition;
            threadActions.style.maxWidth = position === 'left' ? Math.max(1, innerWidth - trigger.right - 16) + 'px'
                : position === 'right' ? Math.max(1, trigger.left - 16) + 'px' : '';
            const width = threadActions.offsetWidth;
            const height = threadActions.offsetHeight;
            const x = position === 'left' ? trigger.right + 8 : position === 'right' ? trigger.left - width - 8
                : (trigger.left + trigger.right - width) / 2;
            const y = position === 'bottom' ? trigger.top - height - 8 : (trigger.top + trigger.bottom - height) / 2;
            threadActions.style.left = Math.max(8, Math.min(x, innerWidth - width - 8)) + 'px';
            threadActions.style.top = Math.max(8, Math.min(y, innerHeight - height - 8)) + 'px';
        }
        const threadMenuItems = () => Array.from(threadActions.querySelectorAll('button:not(:disabled)'));
        function openThreadActions(trigger, last = false) {
            if (threadActionsTrigger === trigger) { closeThreadActions(true); return; }
            closePopovers();
            const items = getDockThreadActions();
            if (!items.length) { syncThreadDockActions(); return; }
            threadActions.replaceChildren(...items.map(({ el, label }) => {
                const row = document.createElement('button');
                row.type = 'button';
                row.className = 'smg-bar-poprow';
                row.setAttribute('role', 'menuitem');
                row.tabIndex = -1;
                row.textContent = label;
                row.disabled = el.matches(':disabled, [aria-disabled="true"], .is-disabled');
                const current = el.getAttribute('aria-current') || (el.matches('.is-active, [aria-selected="true"]') ? 'true' : '');
                if (current) row.setAttribute('aria-current', current);
                row.addEventListener('click', () => {
                    closeThreadActions(true);
                    if (el.isConnected && !el.matches(':disabled, [aria-disabled="true"], .is-disabled')) el.click();
                });
                return row;
            }));
            threadActionsTrigger = trigger;
            threadActions.hidden = false;
            trigger.setAttribute('aria-expanded', 'true');
            placeThreadActions();
            const enabled = threadMenuItems();
            ((last ? enabled.at(-1) : enabled[0]) || threadActions).focus({ preventScroll: true });
        }
        [btnThreadMore, btnThreadMoreM].forEach(trigger => {
            trigger.addEventListener('click', () => openThreadActions(trigger));
            trigger.addEventListener('keydown', event => {
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                event.preventDefault();
                openThreadActions(trigger, event.key === 'ArrowUp');
            });
        });
        threadActions.addEventListener('keydown', event => {
            if (event.key === 'Tab') { closeThreadActions(true); return; }
            const items = threadMenuItems();
            const index = items.indexOf(document.activeElement);
            const next = event.key === 'Home' ? items[0] : event.key === 'End' ? items.at(-1)
                : event.key === 'ArrowDown' ? items[(index + 1) % items.length]
                : event.key === 'ArrowUp' ? items[(index - 1 + items.length) % items.length] : null;
            if (!next) return;
            event.preventDefault();
            next.focus({ preventScroll: true });
        });
        window.addEventListener('resize', () => {
            if (threadActionsTrigger?.getClientRects().length) placeThreadActions();
            else closeThreadActions(false);
        });
        syncThreadDockActions();

        let dockControlTrigger = null;
        let dockControlPopover = null;
        let dockControlObserver = null;

        function closeDockControl(restoreFocus = false) {
            if (!dockControlPopover) return;
            const trigger = dockControlTrigger;
            dockControlPopover.hidden = true;
            dockControlPopover.classList.remove('open');
            dockControlTrigger = dockControlPopover = null;
            dockControlObserver?.disconnect();
            trigger.classList.remove('smg-active');
            trigger.setAttribute('aria-expanded', 'false');
            if (restoreFocus) trigger.focus({ preventScroll: true });
        }

        function placeDockControl() {
            if (!dockControlPopover) return;
            const trigger = dockControlTrigger;
            const pop = dockControlPopover;
            if (!panel.getClientRects().length) return;
            if (!trigger.getClientRects().length) { closeDockControl(); return; }
            const position = document.documentElement.dataset.smgDockPosition;
            const dock = panel.getBoundingClientRect();
            const wrapper = navWrapper.getBoundingClientRect();
            const button = trigger.getBoundingClientRect();
            const viewport = window.visualViewport;
            const gap = 8;
            const minX = (viewport?.offsetLeft || 0) + gap;
            const minY = (viewport?.offsetTop || 0) + gap;
            const maxX = minX + (viewport?.width ?? window.innerWidth) - 2 * gap;
            const maxY = minY + (viewport?.height ?? window.innerHeight) - 2 * gap;
            const leftRail = position === 'left';
            const rightRail = position === 'right';
            const bottom = leftRail || rightRail ? maxY : Math.min(dock.top - gap, maxY);
            const availableWidth = leftRail ? maxX - dock.right - gap
                : rightRail ? dock.left - minX - gap : maxX - minX;
            pop.style.maxWidth = Math.max(0, availableWidth) + 'px';
            pop.style.maxHeight = Math.max(0, bottom - minY) + 'px';
            const { width, height } = pop.getBoundingClientRect();
            const centeredX = button.left + (button.width - width) / 2;
            const left = leftRail ? dock.right + gap : rightRail ? dock.left - width - gap
                : Math.max(minX, Math.min(centeredX, maxX - width));
            const centeredY = button.top + (button.height - height) / 2;
            const top = leftRail || rightRail ? Math.max(minY, Math.min(centeredY, bottom - height)) : bottom - height;
            pop.style.left = (left - wrapper.left) + 'px';
            pop.style.top = (top - wrapper.top) + 'px';
        }

        function toggleDockControl(trigger, popover, focus) {
            if (dockControlTrigger === trigger) { closeDockControl(true); return; }
            closePopovers();
            dockControlTrigger = trigger;
            dockControlPopover = popover;
            trigger.classList.add('smg-active');
            trigger.setAttribute('aria-expanded', 'true');
            popover.hidden = false;
            popover.classList.add('open');
            placeDockControl();
            if (!dockControlPopover) return;
            if (typeof ResizeObserver === 'function') {
                dockControlObserver ||= new ResizeObserver(placeDockControl);
                dockControlObserver.observe(panel);
                dockControlObserver.observe(popover);
            }
            focus?.focus({ preventScroll: true });
        }
        window.addEventListener('resize', placeDockControl);
        window.visualViewport?.addEventListener('resize', placeDockControl);
        window.visualViewport?.addEventListener('scroll', placeDockControl);
        panel.addEventListener('scroll', placeDockControl, { passive: true });

        function closePopovers(fromPop, keepModal) {
            if (!keepModal) smgModalClose(navWrapper, fromPop === true);
            navWrapper.classList.remove('listfilter-open', 'listsort-open');
            closeDockControl(dockControlPopover?.contains(document.activeElement));
            if (searchOverlay.classList.contains('open')) closeDockSearch();
            closeThreadActions();
        }
        const isMobileSheet = () => window.innerWidth <= 600;
        // abre um popover da dock; no celular filtro e ordenação são bottom sheets → modal único
        // (trava do fundo + "voltar" fecha). Trocar de um sheet pro outro reaproveita o mesmo estado.
        function openDockPop(cls) {
            const wasModal = smgModalIsOpen(navWrapper);
            closePopovers(false, true);
            navWrapper.classList.add(cls);
            if (isMobileSheet() && !wasModal) smgModalOpen(navWrapper, () => closePopovers(true));
            else if (!isMobileSheet() && wasModal) smgModalClose(navWrapper);
        }
        if (listFilterPop) addSwipeClose(listFilterPop, closePopovers, () => isMobileSheet() && navWrapper.classList.contains('listfilter-open'));
        if (sortPop) addSwipeClose(sortPop, closePopovers, () => isMobileSheet() && navWrapper.classList.contains('listsort-open'));
