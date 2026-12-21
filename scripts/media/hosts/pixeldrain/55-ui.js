    /* ==================================================================== * (6) UI: TOPBAR, VROW E NAVEGAÇÃO */
    function tbtn(ic, label, title, onClick, extra) {
        return el("button", { class: "pdx-item" + (extra ? " " + extra : ""), title: title || label, onClick }, icon(ic), label ? el("span", null, label) : null);
    }
    const vsep = () => el("div", { class: "pdx-vsep" });
    const statCell = (label, cls = "") => el("div", { class: "pdx-stat " + cls }, el("span", { class: "pdx-k" }, label), el("b", { class: "pdx-statv" }, "—"));

    function buildGlobalTopbar(fv) {
        if (fv.querySelector(":scope > .pdx-gtop")) return;
        const uname = (document.querySelector(".button_username") || {}).textContent;
        const gtop = el("div", { class: "pdx-gtop" },
            el("a", { class: "pdx-logo", href: "/", title: "Pixeldrain" }, el("img", { src: "/res/img/pixeldrain_32.png", alt: "pd" })),
            ...SITE_LINKS.map(l => el("a", { class: "pdx-glink", href: l.href, title: l.label }, icon(l.icon), el("span", null, l.label))),
            el("div", { class: "pdx-spacer" }),
            el("a", { class: "pdx-account", href: "/user", title: "Dashboard / Minha conta" }, icon("account_circle"), el("span", null, (uname || "Conta").trim() || "Conta")),
            el("a", { class: "pdx-glink pdx-icononly", href: "/user/settings", title: "Configurações da conta" }, icon("settings"))
        );
        fv.insertBefore(gtop, fv.firstChild);
    }

    let galleryBar = null;
    function buildGalbar(fv) {
        let bar = fv.querySelector(":scope > .pdx-galbar");
        if (bar) return;
        const al = albumInfo(); if (!al) return;
        const links = () => al.files.map(fileDownloadUrl).join("\n") + "\n";
        const stop = e => e.stopPropagation();

        bar = el("div", { class: "pdx-galbar" });

        const topRow = el("div", { class: "pdx-galbar-top" });
        const logoLink = el("a", { class: "pdx-logo-link", href: "/", title: "Pixeldrain" },
            el("img", { src: "/res/img/pixeldrain_32.png", alt: "pd" }),
            el("span", { class: "pdx-logo-title" }, "Pixeldrain")
        );
        const titleEl = el("div", { class: "pdx-galtitle" }, (al.title || "Álbum") + " · " + al.files.length + " arquivos");
        topRow.append(logoLink, titleEl);

        // Barra de ações do bunkr: busca (/ e ?q=), fichas, agrupar, nomes completos, copiar e contador,
        // mais as ações do pixeldrain (zip, copiar todos os links, exportar lista do aria2).
        const visibleFiles = () => Array.from(document.querySelectorAll(".file_viewer .gallery > .file, .file_preview .gallery > .file"))
            .filter(c => c.style.display !== "none").map(galleryFileMeta).filter(Boolean);
        const sort = mediaSortChips({
            kind: "bar",
            mode: gallerySort,
            dirs: { [gallerySort]: gallerySortDir },
            chips: [
                { key: "default", label: "Padrão", title: "Ordem original da lista" },
                { key: "upload", label: "Data de Envio", dir: true, title: "Ordenar por data de envio", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' },
                { key: "title", label: "Data Extraída", dir: true, title: "Ordenar por data extraída do nome do arquivo", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
                { key: "name", label: "A-Z", dir: true, title: "Ordenar por nome alfabético", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="18" x2="8" y2="18"/></svg>' },
                { key: "size", label: "Tamanho", dir: true, title: "Ordenar por tamanho de arquivo", icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>' }
            ],
            onChange: (mode, dir) => {
                gallerySort = mode; gallerySortDir = dir;
                prefs.gallerySort = mode; prefs.gallerySortDir = dir; saveP();
                renderGalleryGroups();
            }
        });
        const action = (ic, label, title, onClick) => {
            const b = el("button", { type: "button", class: "pdx-act-btn", title }, icon(ic), el("span", { class: "label" }, label));
            b.addEventListener("click", onClick);
            return b;
        };
        galleryBar = buildActionBar({
            sort,
            grouped: isGalleryGrouped,
            onGroup: on => { isGalleryGrouped = on; prefs.groupByType = on; saveP(); renderGalleryGroups(); },
            onFullNames: on => document.documentElement.classList.toggle("pdx-full-names", on),
            names: () => visibleFiles().map(x => x.name),
            urls: () => visibleFiles().map(fileDownloadUrl),
            onSearch: applyGalleryFilter,
            extra: [
                action("folder_zip", "Baixar tudo (.zip)", "Baixar o álbum inteiro no Pixeldrain", () => window.open(OFFICIAL.zip(al.lid), "_blank", "noopener")),
                action("content_copy", "Copiar todos", al.files.length + " links — cola no gerenciador", () => copyText(links()).then(() => toast(al.files.length + " links copiados"))),
                action("description", "Exportar .txt", "Lista aria2 -i", () => { downloadText((al.lid || "album") + ".txt", links()); toast("Lista exportada"); })
            ]
        });
        ["keydown", "keyup", "keypress"].forEach(t => galleryBar.input.addEventListener(t, stop));
        const actsRow = galleryBar.bar;

        bar.append(topRow, actsRow);
        fv.insertBefore(bar, fv.firstChild);
    }

    function applyGalleryFilter(q) {
        state.filter = (q || "").trim().toLowerCase();
        try {
            const u = new URL(location.href);
            if (state.filter) u.searchParams.set("q", state.filter); else u.searchParams.delete("q");
            history.replaceState(history.state, "", u.pathname + u.search + u.hash);
        } catch {}

        const cards = document.querySelectorAll(".file_viewer .gallery > .file, .file_preview .gallery > .file");
        let shown = 0;
        cards.forEach(c => {
            const name = (c.dataset.pdxName || c.textContent || "").trim().toLowerCase();
            const vis = !state.filter || name.indexOf(state.filter) !== -1;
            c.style.display = vis ? "" : "none";
            if (vis) shown++;
        });

        const al = albumInfo();
        const t = document.querySelector(".pdx-galtitle");
        if (t && al) {
            t.textContent = (al.title || "Álbum") + " · " + (state.filter ? `${shown} de ${cards.length}` : `${cards.length} arquivos`);
        }
        if (galleryBar) galleryBar.setCount(shown === cards.length ? `Total: ${cards.length} arquivos` : `${shown} de ${cards.length} arquivos`);
    }

    /* TOPBAR DO MODO CONTEÚDO (1 ROW NO DESKTOP ESTILO BUNKR) */
    function buildVideoRowOnce(vrow) {
        const al = albumInfo();
        const multi = !!(al && al.files.length > 1);

        // Lado Esquerdo: Galeria, Logo e Nome do arquivo
        const topRow = el("div", { class: "pdx-vrow-top" });
        const logoLink = el("a", { class: "pdx-logo-link", href: "/", title: "Pixeldrain" },
            el("img", { src: "/res/img/pixeldrain_32.png", alt: "pd" }),
            el("span", { class: "pdx-logo-title" }, "Pixeldrain")
        );
        const fileKindIcon = el("span", { class: "pdx-file-kind-icon", "aria-hidden": "true" });
        const nameEl = el("div", { class: "pdx-name", title: "" }, fileKindIcon, el("span"));
        topRow.append(logoLink, vsep(), nameEl);

        // Lado Direito: Stats, Mirror e Playlist Toggle (só quando fechada)
        const actsRow = el("div", { class: "pdx-vrow-actions" });
        const statsEl = el("div", { class: "pdx-stats" }, statCell("Views"), statCell("Downloads"), statCell("Tamanho"));

        let plBtn = null;
        if (multi) {
            plBtn = el("button", {
                type: "button",
                class: "pdx-item pdx-vrow-playlist",
                style: { display: isSidebarCollapsed ? "inline-flex" : "none" },
                title: "Abrir playlist (p)",
                onClick: () => toggleSidebar()
            });
            plBtn.innerHTML = `${PL_ICONS.playlist} <span>Playlist</span> <span class="pdx-pl-count-badge">${al.files.length}</span>`;
        }

        actsRow.append(
            statsEl,
            vsep(),
            buildMirrorChip()
        );
        if (plBtn) {
            actsRow.append(vsep(), plBtn);
        }

        vrow.append(topRow, el("div", { class: "pdx-spacer" }), actsRow);
    }

    function updateVideoRow(vrow, f) {
        state.file = f;
        const mirror = vrow.querySelector(".pdx-mirror-wrap");
        if (mirror) mirror.hidden = isVideoFile(f);
        if (vrow.dataset.fid === String(f.id)) return;
        vrow.dataset.fid = String(f.id);

        const nameEl = vrow.querySelector(".pdx-name");
        if (nameEl) {
            const displayTitle = f.displayTitle || f.name;
            nameEl.title = f.name;
            const ic = nameEl.querySelector(".pdx-file-kind-icon");
            if (ic) ic.innerHTML = kindSvg(getFileKind(f));
            const sp = nameEl.querySelector("span");
            if (sp) sp.textContent = displayTitle;
        }

        const sv = vrow.querySelectorAll(".pdx-statv");
        if (sv[0]) sv[0].textContent = String(f.views ?? "—");
        if (sv[1]) sv[1].textContent = String(f.downloads ?? "—");
        if (sv[2]) sv[2].textContent = f.size ? fmtSize(f.size) : "—";

        // Sincroniza estado visual do botão de playlist (só visível se sidebar fechada)
        const plBtn = vrow.querySelector(".pdx-vrow-playlist");
        if (plBtn) plBtn.style.display = isSidebarCollapsed ? "inline-flex" : "none";
    }

    function navItem(d) {
        const a = albumInfo();
        if (!a || !a.files.length) return;
        const curIdx = currentIndex();
        const nextIdx = ((curIdx + d) % a.files.length + a.files.length) % a.files.length;
        writePosition(nextIdx + 1);
        location.hash = "#item=" + nextIdx;
    }

    /* Lista com UM arquivo: sai da galeria e abre o item direto no player. location.replace troca só o hash
       (sem entrada nova no histórico) e roda 1× por lista por aba, então voltar à galeria (#gallery / voltar) não
       re-abre → sem loop. Com 1 arquivo setupSidebar já não monta a sidebar, e prefs.sidebarCollapsed não é tocado. */
    const SINGLE_DONE_KEY = "pdx_single_done:";
    let singleTried = false;
    function openSingleItemList() {
        if (singleTried) return false;
        if (location.hash.replace(/^#/, "") === "gallery") { singleTried = true; return false; }
        const al = albumInfo();
        if (!al) return false;   // viewer_data ainda não chegou
        singleTried = true;
        if (al.files.length !== 1) return false;
        try { const nav = performance.getEntriesByType("navigation")[0]; if (nav && nav.type === "back_forward") return false; } catch {}
        const key = SINGLE_DONE_KEY + (al.lid || location.pathname);
        try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, "1"); } catch {}
        location.replace(location.pathname + location.search + "#item=0");
        return true;
    }
