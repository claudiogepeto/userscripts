    /* ===================== GALERIA (/f/): BARRA DE AÇÕES, ORDEM E AGRUPAMENTO ===================== */
    let isGalleryGrouped = !!prefs.groupByType;

    // Nome limpo + "Data extraída" no card; devolve o nome original do arquivo.
    function decorateGalleryItem(it) {
        const nameEl = it.querySelector(".file-name");
        if (!nameEl) return "";
        if (it.dataset.flTitled) return nameEl.title || nameEl.textContent.trim();
        it.dataset.flTitled = "1";
        const rawName = nameEl.textContent.trim();
        const dt = extractDateFromTitle(rawName);
        nameEl.textContent = cleanTitleWithoutDate(rawName, dt);
        nameEl.title = rawName;
        if (dt && dt.displayDate && !it.querySelector(".fl-card-dates")) {
            const tipEl = el("span", {
                class: "fl-has-tip",
                title: "Data identificada e extraída do nome do arquivo (definida no upload)"
            }, el("span", { class: "fl-tip-icon" }, "ⓘ"));
            const datesWrap = el("div", { class: "fl-card-dates" },
                el("div", { class: "fl-card-date-row" },
                    el("span", { class: "fl-card-date-lbl" }, "Data extraída:"),
                    el("span", { class: "fl-card-date-val" }, dt.displayDate),
                    tipEl
                )
            );
            const infoCont = it.querySelector(".file-info") || nameEl.parentElement;
            if (infoCont) infoCont.appendChild(datesWrap);
        }
        return rawName;
    }

    // Barra de ações do bunkr sobre a lista: busca (/ e ?q=), fichas (sem "Data de Envio": o filester
    // não informa a data de upload), Agrupar por tipo, Nomes completos, Copiar nomes/URLs e contador.
    function setupGalleryGrouping() {
        const list = document.querySelector(".files-list.grid-view");
        if (!list || list.dataset.tbGroupDone) return;
        list.dataset.tbGroupDone = "1";

        let cards = Array.from(list.querySelectorAll(".file-item")).map((it, idx) => {
            const name = decorateGalleryItem(it);
            return { it, idx, page: Number(new URL(location.href).searchParams.get("page")) || 1, name, kind: getMediaKind(name), href: it.getAttribute("href") || (it.querySelector("a[href]") || {}).href || "" };
        });
        if (!cards.length) return;
        const seenSlugs = new Set(cards.map(c => itemSlug(c.it)).filter(Boolean));

        const sortState = { mode: prefs.gallerySort || "default", dir: prefs.gallerySortDir || "desc" };
        let query = mediaGetQ().toLowerCase();
        let headers = [];

        const sort = mediaSortChips({
            kind: "bar",
            mode: sortState.mode,
            dirs: { [sortState.mode]: sortState.dir },
            chips: [
                { key: "default", label: "Padrão", title: "Ordem original da pasta" },
                { key: "title", label: "Data Extraída", dir: true, title: "Ordenar por data extraída do nome do arquivo", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
                { key: "name", label: "A-Z", dir: true, title: "Ordenar por nome alfabético", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="18" x2="8" y2="18"/></svg>' }
            ],
            onChange: (mode, dir) => {
                sortState.mode = mode; sortState.dir = dir;
                prefs.gallerySort = mode; prefs.gallerySortDir = dir; saveP();
                render();
            }
        });
        const visible = () => cards.filter(c => c.match !== false);
        const bar = buildActionBar({
            sort,
            grouped: isGalleryGrouped,
            onGroup: on => { isGalleryGrouped = on; prefs.groupByType = on; saveP(); render(); },
            onFullNames: on => list.classList.toggle("is-full-names", on),
            names: () => visible().map(c => c.name),
            urls: () => visible().map(c => { try { return new URL(c.href, location.origin).href; } catch { return ""; } }).filter(Boolean),
            onSearch: updateSearch
        });
        list.parentNode.insertBefore(bar.bar, list);

        function render() {
            const previousX = window.scrollX, previousY = window.scrollY;
            const ordered = mediaSortItems(cards, sortState.mode, sortState.dir, { name: c => c.name });
            headers.forEach(h => h.hdr.remove());
            headers = [];
            if (!isGalleryGrouped) {
                ordered.forEach(c => list.appendChild(c.it));
                applySearch();
                window.scrollTo(previousX, previousY);
                return;
            }
            const defs = [
                { key: "video", title: "Vídeos", icon: PL_ICONS.video, unit: "vídeos", items: [] },
                { key: "image", title: "Fotos", icon: PL_ICONS.image, unit: "fotos", items: [] },
                { key: "text", title: "Documentos & Textos", icon: PL_ICONS.fileText, unit: "textos", items: [] },
                { key: "other", title: "Outros Arquivos", icon: PL_ICONS.grid, unit: "arquivos", items: [] }
            ];
            ordered.forEach(c => (defs.find(d => d.key === c.kind) || defs[3]).items.push(c));
            defs.forEach(def => {
                if (!def.items.length) return;
                const countEl = el("span", { class: "fl-group-count" });
                const hdr = el("div", { class: "fl-group-header", "data-group": def.key },
                    el("div", { class: "fl-group-header-left" }, el("span", { html: def.icon }), el("span", null, def.title), countEl),
                    el("div", { class: "fl-group-line" })
                );
                headers.push({ hdr, countEl, unit: def.unit, items: def.items });
                list.appendChild(hdr);
                def.items.forEach(c => list.appendChild(c.it));
            });
            applySearch();
            window.scrollTo(previousX, previousY);
        }
        function applySearch() {
            let shown = 0;
            cards.forEach(c => {
                c.match = !query || c.name.toLowerCase().indexOf(query) !== -1;
                c.it.style.display = c.match ? "" : "none";
                if (c.match) shown++;
            });
            headers.forEach(g => {
                const n = g.items.filter(c => c.match).length;
                g.countEl.textContent = `${n} ${n === 1 ? "arquivo" : g.unit}`;
                g.hdr.style.display = n ? "" : "none";
            });
            bar.setCount(shown === cards.length ? `Total: ${cards.length} arquivos` : `${shown} de ${cards.length} arquivos`);
        }

        const folderPath = location.pathname;
        const currentPage = Number(new URL(location.href).searchParams.get("page")) || 1;
        let pageTotal = parseAlbumPage(document, currentPage).total;
        let activePage = currentPage, pendingPageJump = 0;
        let nextPage = currentPage + 1;
        let ended = nextPage > pageTotal, limitReached = false, failed = false, searching = false, searchCancelled = false, searchRun = 0;
        let pageLoadPromise = null, activePageController = null;
        let pageNavigationRun = 0;
        let pageObserver = null;
        const galleryAbort = new AbortController();
        window.addEventListener("pagehide", () => galleryAbort.abort(), { once: true });
        const status = el("button", { type: "button", class: "fl-gallery-load-status", role: "status", "aria-live": "polite" });
        list.after(status);
        const pageControl = el("nav", { class: "fl-gallery-pager", "aria-label": "Paginação da galeria" });
        const previousButton = el("button", { type: "button", class: "fl-gallery-page-button", "aria-label": "Página anterior" }, "Anterior");
        const pageInput = el("input", { type: "number", class: "fl-gallery-page-input", min: "1", max: String(pageTotal), step: "1", inputmode: "numeric", "aria-label": "Número da página" });
        const pageTotalLabel = el("span", { class: "fl-gallery-page-total" }, `/ ${pageTotal}`);
        const goButton = el("button", { type: "button", class: "fl-gallery-page-button" }, "Ir");
        const nextButton = el("button", { type: "button", class: "fl-gallery-page-button", "aria-label": "Próxima página" }, "Próxima");
        pageControl.append(previousButton, pageInput, pageTotalLabel, goButton, nextButton);
        bar.bar.after(pageControl);
        function updatePager() {
            pageInput.value = String(activePage);
            pageInput.max = String(pageTotal);
            pageTotalLabel.textContent = `/ ${pageTotal}`;
            previousButton.disabled = activePage <= 1;
            nextButton.disabled = activePage >= pageTotal || limitReached;
        }
        function scrollToPage(page) {
            const card = cards.find(c => c.page === page) || cards.find(c => c.page > page);
            if (card) {
                card.it.scrollIntoView({ behavior: "smooth", block: "start" });
                activePage = page;
            } else {
                activePage = Math.min(page, pageTotal);
                window.scrollTo({ top: 0, behavior: "smooth" });
            }
            updatePager();
            setTimeout(() => { activePage = Math.min(page, pageTotal); updatePager(); }, 700);
        }
        async function navigateToPage(value) {
            const navigationRun = ++pageNavigationRun;
            const target = normalizeAlbumPageTarget(value, Math.min(pageTotal, 100));
            if (target === null) {
                pageInput.setCustomValidity(`Digite uma página entre 1 e ${Math.min(pageTotal, 100)}.`);
                pageInput.reportValidity();
                pageInput.setCustomValidity("");
                return;
            }
            pendingPageJump = target;
            if (target < nextPage) {
                pendingPageJump = 0;
                scrollToPage(target);
                return;
            }
            while (nextPage <= target && !ended) {
                status.classList.remove("is-retry");
                status.textContent = `Carregando páginas ${nextPage}–${target}…`;
                const loaded = await loadNextGalleryPage(false);
                if (navigationRun !== pageNavigationRun) return;
                if (!loaded) return;
            }
            if (target >= nextPage && !ended) return;
            pendingPageJump = 0;
            scrollToPage(target);
        }
        previousButton.addEventListener("click", () => navigateToPage(activePage - 1));
        nextButton.addEventListener("click", () => navigateToPage(activePage + 1));
        goButton.addEventListener("click", () => navigateToPage(pageInput.value));
        pageInput.addEventListener("keydown", event => {
            if (event.key === "Enter") { event.preventDefault(); navigateToPage(pageInput.value); }
        });
        function loadNextGalleryPage(fromSearch) {
            if (pageLoadPromise) return pageLoadPromise;
            if (ended) return Promise.resolve(true);
            const requestedPage = nextPage;
            const pageController = new AbortController();
            const abortPageLoad = () => pageController.abort();
            if (galleryAbort.signal.aborted) pageController.abort();
            else galleryAbort.signal.addEventListener("abort", abortPageLoad, { once: true });
            if (fromSearch) activePageController = pageController;
            failed = false;
            status.classList.remove("is-retry");
            status.textContent = searching ? `Busca global · consultando página ${requestedPage}… (clique para cancelar)` : `Carregando página ${requestedPage}…`;
            const run = (async () => {
                let received = 0;
                try {
                    await fetchAlbumPages(folderPath, { signal: pageController.signal, noSessionCache: true, startPage: requestedPage, total: pageTotal, maxPages: 1, onPage: (all, page, total, added, limited) => {
                        if (page !== requestedPage) return;
                        pageTotal = total;
                        updatePager();
                        const pageItems = all.slice(-added);
                        pageItems.forEach(it => {
                            const slug = itemSlug(it);
                            if (!slug || seenSlugs.has(slug)) return;
                            seenSlugs.add(slug);
                            const name = decorateGalleryItem(it);
                            cards.push({ it, idx: cards.length, page, name, kind: getMediaKind(name), href: "/d/" + slug });
                            pageObserver?.observe(it);
                            received++;
                        });
                        if (received && !searching) render();
                        if (limited) { ended = true; limitReached = true; }
                        else if (page >= total) ended = true;
                        updatePager();
                    } });
                    nextPage++;
                    if (!searching && !searchCancelled) status.textContent = limitReached ? "Limite de consulta de 100 páginas atingido." : ended ? "Fim da galeria." : "";
                    if (!searching && !ended && !failed && status.getBoundingClientRect().top <= window.innerHeight + 600) {
                        setTimeout(() => {
                            if (!searching && !ended && !failed && !galleryAbort.signal.aborted) loadNextGalleryPage(false);
                        }, 0);
                    }
                    return true;
                } catch (error) {
                    if (error.name === "AbortError") return false;
                    failed = true;
                    status.classList.add("is-retry");
                    status.textContent = "Falha ao carregar. Role novamente para tentar de novo.";
                    return false;
                }
            })();
            pageLoadPromise = run.finally(() => {
                galleryAbort.signal.removeEventListener("abort", abortPageLoad);
                if (activePageController === pageController) activePageController = null;
                pageLoadPromise = null;
            });
            return pageLoadPromise;
        }

        async function searchAllPages(q, runId) {
            searching = true;
            searchCancelled = false;
            status.classList.remove("is-retry");
            while (runId === searchRun && q && !ended) {
                status.classList.add("is-searching");
                status.textContent = `Buscando em todas as páginas · consultando página ${nextPage}${pageTotal > 1 ? ` de pelo menos ${pageTotal}` : ""}… (clique para cancelar)`;
                const ok = await loadNextGalleryPage(true);
                if (runId !== searchRun) return;
                if (!ok) {
                    searching = false;
                    status.classList.remove("is-searching");
                    render();
                    return;
                }
                const foundSoFar = cards.filter(c => c.name.toLowerCase().includes(q)).length;
                status.textContent = `Buscando em todas as páginas · ${foundSoFar} resultados até agora · consultando página ${nextPage}… (clique para cancelar)`;
            }
            if (runId !== searchRun) return;
            searching = false;
            searchCancelled = false;
            status.classList.remove("is-searching");
            render();
            status.textContent = q
                ? `${limitReached ? "Busca limitada" : "Busca concluída"} · ${cards.filter(c => c.match !== false).length} resultados em ${cards.length} arquivos.`
                : limitReached ? "Limite de consulta de 100 páginas atingido." : (ended ? "Fim da galeria." : "");
        }
        function updateSearch(q) {
            ++pageNavigationRun;
            pendingPageJump = 0;
            query = q.toLowerCase();
            applySearch();
            const runId = ++searchRun;
            searching = false;
            searchCancelled = false;
            if (query && !ended) searchAllPages(query, runId);
            else status.textContent = ended ? "Fim da galeria." : "";
        }
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting) && !searching && !failed && !ended) loadNextGalleryPage(false);
        }, { rootMargin: "600px 0px" });
        observer.observe(status);
        let scrollCheckScheduled = false;
        window.addEventListener("scroll", () => {
            if (scrollCheckScheduled) return;
            scrollCheckScheduled = true;
            requestAnimationFrame(() => {
                scrollCheckScheduled = false;
                if (!searching && !failed && !ended && status.getBoundingClientRect().top <= window.innerHeight + 600) loadNextGalleryPage(false);
            });
        }, { passive: true });
        status.addEventListener("click", () => {
            if (searching) {
                ++searchRun;
                searching = false;
                searchCancelled = true;
                activePageController?.abort();
                status.classList.remove("is-searching");
                render();
                status.textContent = `Busca cancelada · ${cards.filter(c => c.match !== false).length} resultados parciais.`;
                return;
            }
            if (!failed) return;
            failed = false;
            if (pendingPageJump) navigateToPage(pendingPageJump);
            else if (query) searchAllPages(query, ++searchRun);
            else loadNextGalleryPage(false);
        });

        pageObserver = new IntersectionObserver(entries => {
            const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
            if (!visible) return;
            const card = cards.find(item => item.it === visible.target);
            if (card && card.page !== activePage) { activePage = card.page; updatePager(); }
        }, { rootMargin: "-15% 0px -75% 0px", threshold: 0 });
        cards.forEach(card => pageObserver.observe(card.it));

        updatePager();
        render();
        if (query) updateSearch(query);
    }
