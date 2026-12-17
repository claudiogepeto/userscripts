    // navigation/css-dock.js
    // Owns: CSS for dock, bottom sheet and go-to popover.
    // Exposes: CSS_DOCK.
    // Depends on: --smg-* tokens from styles/01-base.js; composed by core/05-styles.js (order matters).
    // ── CSS: mobile bar, dock, bottom sheet and goto popover ──
    const CSS_DOCK = `
            /* Mobile: fixed topbar with one height (matching the bottom navbar). Threads swap
               in the context shell; other pages keep the logo and actions. */

            /* no desktop a navegação principal vive na topbar; some da dock (mantém engrenagem + ações).
               no mobile esses botões continuam (viram a navbar inferior) */

            @media (min-width: 601px) {
                #smg-nav-home, #smg-nav-discover, #smg-nav-timeline, #smg-thread-search,
                #smg-nav-bell, #smg-nav-user, #smg-mobile-page-btn { display: none !important; }
                .smg-dock-thread-bar { display: none !important; }
                /* a engrenagem foi pra ESQUERDA → o grupo central (só nav, escondida no desktop) fica vazio: some ele + o divisor seguinte */
                #smg-post-nav-panel > .smg-nav-center,
                #smg-post-nav-panel > .smg-nav-center + .smg-nav-divider { display: none !important; }
                /* páginas sem ações (sobraria só a engrenagem): esconde a dock inteira no desktop */
                #smg-post-nav-wrapper.smg-dock-baronly { display: none !important; }
                html.smg-threadlist:not(.smg-thread) #smg-post-nav-wrapper.smg-dock-as-list { display: block !important; }
            }
            /* FAB de configurações (canto inferior direito) — só é criado nas páginas baronly (JS),
               então é inline-flex por padrão e escondemos no mobile */
            #smg-settings-fab {
                position: fixed; right: 18px; bottom: 18px; z-index: var(--smg-z-dock-under);
                width: 44px; height: 44px; border-radius: var(--smg-r-round); border: 1px solid var(--smg-bd);
                background: var(--smg-s1); color: var(--smg-w-72); cursor: pointer;
                display: inline-flex; align-items: center; justify-content: center;
                box-shadow: var(--smg-shadow-2); transition: color var(--smg-dur-15) ease, background var(--smg-dur-15) ease, transform var(--smg-dur-12) ease;
            }
            #smg-settings-fab .smg-nav-ico { font-size: var(--smg-fs-22); }   /* o svg é 1em → gear de 21px, igual a dock (com fill:none) */
            #smg-settings-fab:hover { color: #fff; background: var(--smg-s2); }
            #smg-settings-fab:active { transform: scale(0.92); }
            @media (max-width: 600px) {
                html {
                    --smg-mobile-topbar-h: 50px;
                    --smg-topbar-reserve: calc(var(--smg-mobile-topbar-h) + env(safe-area-inset-top));
                }
                #smg-topbar-wrap {
                    position: fixed !important; top: 0; left: 0; right: 0; width: 100%;
                    height: calc(var(--smg-mobile-topbar-h) + env(safe-area-inset-top));
                    padding-top: env(safe-area-inset-top); box-sizing: border-box;
                    z-index: var(--smg-z-topbar);
                }
                #smg-topbar {
                    height: var(--smg-mobile-topbar-h); border-bottom-color: var(--smg-w-08);
                }
                #smg-tb-inner {
                    display: flex; width: 100%; max-width: none; height: var(--smg-mobile-topbar-h);
                    padding: 0 var(--smg-sp-12); gap: var(--smg-sp-8); justify-content: space-between;
                }
                .smg-tb-left { flex: 1 1 auto; min-width: 0; gap: 0; }
                .smg-tb-logo { height: 40px; min-width: 0; max-width: 100%; margin-right: 0; }
                .smg-tb-logo img { height: 30px; max-width: 100%; }
                .smg-logo-word { font-size: var(--smg-fs-22); }
                .smg-tb-center { display: none; }
                .smg-tb-actions { display: flex !important; flex: 0 0 auto; gap: var(--smg-sp-2); }
                .smg-tb-actions > * { display: none !important; }
                .smg-tb-actions > .smg-tb-notices-btn { display: inline-flex !important; }
                .smg-tb-act, .smg-tb-account { width: 44px; height: 44px; }
                .smg-tb-act svg { width: 21px; height: 21px; }
                html.smg-topbar-on :target { scroll-margin-top: calc(var(--smg-mobile-topbar-h) + env(safe-area-inset-top)); }

                #smg-settings-fab { display: none !important; }
            }
            /* filtro/ordem/grade da LISTA existem sempre (a dock nasce uma vez). Só aparecem numa listagem. */
            html:not(.smg-threadlist) #smg-list-filter,
            html:not(.smg-threadlist) #smg-list-sort,
            html:not(.smg-threadlist) #smg-view-toggle,
            html:not(.smg-threadlist) #smg-list-filter-m,
            html:not(.smg-threadlist) #smg-list-sort-m,
            html:not(.smg-threadlist) #smg-view-toggle-m { display: none !important; }
            html.smg-thread #smg-list-filter,
            html.smg-thread #smg-list-sort,
            html.smg-thread #smg-view-toggle,
            html.smg-thread #smg-list-filter-m,
            html.smg-thread #smg-list-sort-m,
            html.smg-thread #smg-view-toggle-m { display: none !important; }
            html:not(.smg-thread) #smg-post-sort-pop-trigger,
            html:not(.smg-thread) #smg-thread-watch,
            html:not(.smg-thread) #smg-thread-media,
            html:not(.smg-thread) #smg-post-sort-pop-trigger-m,
            html:not(.smg-thread) #smg-thread-watch-m,
            html:not(.smg-thread) #smg-thread-media-m { display: none !important; }

            html {
                --smg-dock-unit: 40px;
                --smg-dock-icon: 19px;
                --smg-dock-caption-size: var(--smg-fs-12);
                --smg-dock-count-size: var(--smg-fs-12);
                --smg-dock-mobile-target: 48px;
                --smg-dock-mobile-row: 54px;
                --smg-dock-context-row: 52px;
                --smg-dock-page-space: clamp(6px, calc(var(--smg-dock-unit) / 5), 12px);
                --smg-dock-page-label-space: 0px;
                --smg-dock-page-min-height: var(--smg-dock-unit);
                --smg-dock-arrow-shift: 10px;
            }
            html[data-smg-dock-labels="true"] { --smg-dock-page-label-space: var(--smg-sp-2); }
            html[data-smg-dock-size="compact"] {
                --smg-dock-unit: 32px;
                --smg-dock-icon: 16px;
                --smg-dock-caption-size: var(--smg-fs-10);
                --smg-dock-count-size: var(--smg-fs-10);
                --smg-dock-mobile-target: 44px;
                --smg-dock-mobile-row: 46px;
                --smg-dock-context-row: 48px;
                --smg-dock-arrow-shift: 10px;
            }
            html[data-smg-dock-size="large"] {
                --smg-dock-unit: 54px;
                --smg-dock-icon: 24px;
                --smg-dock-caption-size: var(--smg-fs-14);
                --smg-dock-count-size: var(--smg-fs-14);
                --smg-dock-mobile-target: 58px;
                --smg-dock-mobile-row: 64px;
                --smg-dock-context-row: 62px;
                --smg-dock-arrow-shift: 18px;
            }

            /* ---- dock: container ---- */
            #smg-post-nav-wrapper {
                position: fixed;
                inset-inline: 0;
                bottom: 20px;
                width: max-content;
                max-width: calc(100vw - 24px);
                margin-inline: auto;
                z-index: var(--smg-z-dock);
            }
            #smg-post-nav-panel {
                position: relative;
                z-index: var(--smg-z-pop-up); /* acima dos popovers (z 11) p/ os tooltips do hover aparecerem */
                display: flex;
                flex-direction: row;
                align-items: center;
                gap: var(--smg-sp-6);
                padding: var(--smg-sp-10) var(--smg-sp-10);
                border-radius: var(--smg-r-pill);
                background: var(--smg-s1); /* PERF: fundo opaco no lugar do backdrop-filter (blur 22px re-amostrava a página a CADA frame de scroll — dock fixa sobre a thread; mesmo fix já aplicado na topbar/feed) */
                border: 1px solid var(--smg-w-10);
                box-shadow:
                    var(--smg-hl),
                    var(--smg-shadow-3),
                    var(--smg-shadow-1);
                transition: transform var(--smg-dur-30) cubic-bezier(.2,.8,.3,1), opacity var(--smg-dur-30) ease;
            }
            #smg-post-nav-wrapper.manual-hidden #smg-post-nav-panel {
                transform: translateY(230%);
                opacity: 0;
                pointer-events: none;
            }
            /* Side rails float over the page and open popovers toward the content. */
            html[data-smg-dock-position="left"] { --smg-dock-left: max(calc(env(safe-area-inset-left) + var(--smg-sp-8)), var(--smg-dock-content-inset, 0px)); --smg-dock-right: auto; --smg-dock-out: -115%; }
            html[data-smg-dock-position="right"] { --smg-dock-left: auto; --smg-dock-right: max(calc(env(safe-area-inset-right) + var(--smg-sp-8)), var(--smg-dock-content-inset, 0px)); --smg-dock-out: 115%; }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) {
                --smg-dock-side-width: calc(var(--smg-dock-unit) + 20px);
            }
            @media (min-width: 801px) {
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) {
                    --smg-dock-content-inset: calc((100% - var(--smg-cw)) / 2 - var(--smg-dock-side-width) - var(--smg-sp-8));
                }
            }
            html[data-smg-dock-position="left"] #smg-settings-fab { left: calc(env(safe-area-inset-left) + var(--smg-sp-8)); right: auto; }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper {
                inset: calc(env(safe-area-inset-top) + var(--smg-sp-12)) var(--smg-dock-right)
                       calc(env(safe-area-inset-bottom) + var(--smg-sp-12)) var(--smg-dock-left);
                width: var(--smg-dock-side-width);
                margin-inline: 0;
                display: flex;
                flex-direction: column;
                justify-content: center;
                transform: none;
                pointer-events: none;
            }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel {
                flex-direction: column;
                box-sizing: border-box;
                pointer-events: auto;
            }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper.manual-hidden #smg-post-nav-panel {
                transform: translateX(var(--smg-dock-out));
                pointer-events: none;
            }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-dock-handle {
                left: 0; bottom: auto; width: 100%; transform: none; pointer-events: auto;
            }
            @media (min-width: 601px) {
                html.smg-threadlist:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper.smg-dock-as-list { display: flex !important; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-nav-group { flex-direction: column; width: 100%; margin-inline: 0; box-sizing: border-box; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-nav-divider { width: 100%; height: 1px; margin: var(--smg-sp-2) 0; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-nav-btn { flex-shrink: 0; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel :is(#smg-post-goto, .smg-nav-labeled) { min-width: 0 !important; padding-inline: var(--smg-sp-4) !important; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-nav-labeled .smg-nav-btn-text { display: none !important; }

                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper > :is(#smg-listfilter-pop, #smg-listsort-pop),
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper [data-label]::after {
                    top: 50%; bottom: auto; transform: translateY(-50%);
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper > :is(#smg-listfilter-pop, #smg-listsort-pop) {
                    max-width: calc(100vw - var(--smg-dock-side-width) - var(--smg-sp-32));
                }
                html[data-smg-dock-position="left"] #smg-post-nav-wrapper > :is(#smg-listfilter-pop, #smg-listsort-pop),
                html[data-smg-dock-position="left"] #smg-post-nav-wrapper [data-label]::after { left: calc(100% + var(--smg-sp-12)); right: auto; }
                html[data-smg-dock-position="right"] #smg-post-nav-wrapper > :is(#smg-listfilter-pop, #smg-listsort-pop),
                html[data-smg-dock-position="right"] #smg-post-nav-wrapper [data-label]::after { left: auto; right: calc(100% + var(--smg-sp-12)); }
            }
            @media (max-height: 600px) {
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel { overflow-y: auto; overscroll-behavior: contain; }
            }
            .smg-nav-group {
                display: flex;
                flex-direction: row;
                align-items: center;
                gap: var(--smg-sp-6);
            }
            .smg-nav-divider {
                width: 1px;
                height: 28px;
                margin: 0 var(--smg-sp-6);
                flex: 0 0 auto;
                background: linear-gradient(180deg, transparent, var(--smg-w-22) 50%, transparent);
            }

            /* botão que abre o sheet — escondido no desktop, aparece no mobile */
            #smg-dock-sheet-btn { display: none; }

            /* ---- bottom sheet de opções (mobile) ---- */
            #smg-sheet { position: fixed; inset: 0; z-index: var(--smg-z-sheet); display: none; opacity: 0; background: var(--smg-k-55); -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); transition: opacity var(--smg-dur-20) ease; }
            #smg-sheet.open { display: block; opacity: 1; }
            .smg-sheet-panel {
                position: absolute; left: 0; right: 0; bottom: 0;
                padding: var(--smg-sp-10) var(--smg-sp-16) calc(20px + env(safe-area-inset-bottom));
                /* o painel NÃO rola: quem rola é o .smg-sheet-body. Com o overflow aqui, a alça
                   (grip) subia junto com a lista e o gesto de arrastar-pra-fechar sumia. dvh pelo
                   mesmo motivo do sheet da topbar. */
                max-height: 82vh; max-height: 82dvh;
                display: flex; flex-direction: column; overflow: hidden;
                background: var(--smg-s1);
                border-radius: var(--smg-sheet-r) var(--smg-sheet-r) 0 0;
                border-top: 1px solid var(--smg-w-10);
                box-shadow: var(--smg-sheet-shadow);
                transform: translateY(100%);
                transition: transform var(--smg-dur-30) cubic-bezier(.2,.8,.3,1);
            }
            #smg-sheet.open .smg-sheet-panel { transform: translateY(0); }
            .smg-sheet-grip { width: 40px; height: 5px; border-radius: var(--smg-r-pill); background: var(--smg-w-22); margin: var(--smg-sp-4) auto var(--smg-sp-14); flex: none; }
            .smg-sheet-body { overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
            .smg-sheet-title { font-size: var(--smg-fs-11); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--smg-w-50); margin: var(--smg-sp-18) var(--smg-sp-4) var(--smg-sp-12); padding-top: var(--smg-sp-16); border-top: 1px solid var(--smg-w-08); }
            .smg-sheet-body > .smg-sheet-title:first-child { margin-top: var(--smg-sp-2); padding-top: 0; border-top: none; }
            .smg-sheet-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--smg-sp-12) var(--smg-sp-6); }
            /* item = coluna transparente: botão CIRCULAR (mesma linguagem do dock desktop) + label embaixo */
            .smg-sheet-item { display: flex; flex-direction: column; align-items: center; gap: var(--smg-sp-8); padding: 0; border: 0; background: transparent; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
            .smg-sheet-item.smg-sheet-disabled { opacity: .32; pointer-events: none; }
            .smg-sheet-ico {
                width: 46px; height: 46px; border-radius: var(--smg-r-round); box-sizing: border-box;
                display: flex; align-items: center; justify-content: center;
                border: 1px solid var(--smg-w-10); background: var(--smg-w-06);
                color: var(--smg-w-95); font-size: var(--smg-fs-20); line-height: 1;
                transition: background var(--smg-dur-15) ease, border-color var(--smg-dur-15) ease, transform var(--smg-dur-12) ease;
            }
            .smg-sheet-ico svg { width: 1em; height: 1em; fill: none !important; }
            .smg-sheet-item:active .smg-sheet-ico { transform: scale(0.9); background: var(--smg-w-14); }
            /* estado ativo — espelha o .smg-active do dock (watch on, filtro on, etc.) */
            .smg-sheet-item.smg-active .smg-sheet-ico { background: var(--smg-link-strong); border-color: var(--smg-link-strong); color: #fff; }
            .smg-sheet-lbl { font-size: var(--smg-fs-11); line-height: 1.2; text-align: center; color: var(--smg-w-72); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

            /* ---- dock: botões circulares (icon-only) ---- */
            .smg-nav-btn {
                position: relative;
                width: 44px;
                height: 44px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: var(--smg-r-round);
                border: 1px solid var(--smg-w-08);
                background: var(--smg-w-04);
                color: var(--smg-w-95);
                box-sizing: border-box;
                text-decoration: none;
                cursor: pointer;
                -webkit-tap-highlight-color: transparent;
                transition: transform var(--smg-dur-20) cubic-bezier(.2,.8,.3,1), background var(--smg-dur-15) ease, color var(--smg-dur-15) ease, border-color var(--smg-dur-15) ease, box-shadow var(--smg-dur-15) ease;
            }
            .smg-nav-ico {
                position: relative;   /* âncora do badge reativo (alertas) */
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 22px;
                height: 22px;
                font-size: var(--smg-btn-fs, 20px);
                line-height: 1;
                filter: drop-shadow(0 1px 2px var(--smg-k-62));
            }
            /* badge reativo na dock/navbar (contador de alertas) */
            .smg-nav-badge {
                position: absolute; top: -6px; right: -9px; z-index: var(--smg-z-2);
                min-width: 16px; height: 16px; padding: 0 var(--smg-sp-4); box-sizing: border-box;
                border-radius: var(--smg-badge-r); background: #e0245e; color: #fff;
                font-size: var(--smg-fs-10); font-weight: 700; line-height: 1;
                display: flex; align-items: center; justify-content: center;
                font-variant-numeric: tabular-nums; pointer-events: none;
            }
            /* o CSS do fórum sobrescreve o atributo fill="none" e "enche" os SVGs;
               força outline em todos (o ponto do sino tem fill próprio e sobrevive) */
            .smg-nav-ico svg {
                width: 20px;
                height: 20px;
                display: block;
                margin: 0 auto;
            }
            .smg-nav-btn:not(:disabled):hover {
                background: var(--smg-w-14);
                color: #fff;
                border-color: var(--smg-w-22);
                transform: translateY(-4px) scale(1.07);
                box-shadow: var(--smg-shadow-2);
            }
            .smg-nav-btn:not(:disabled):active {
                transform: translateY(-1px) scale(0.96);
            }
            .smg-nav-btn:disabled {
                opacity: 0.3;
                cursor: default;
            }

            /* ---- dock: tooltip (label só no hover) ---- */
            .smg-nav-btn[data-label]::after,
            #smg-dock-handle[data-label]::after {
                content: attr(data-label);
                position: absolute;
                bottom: calc(100% + 12px);
                left: 50%;
                transform: translateX(-50%) translateY(5px);
                padding: var(--smg-sp-6) var(--smg-sp-10);
                border-radius: var(--smg-r-8);
                background: rgba(20,21,25,0.97);
                color: #fff;
                font-size: var(--smg-fs-12);
                font-weight: 500;
                line-height: 1;
                white-space: nowrap;
                border: 1px solid var(--smg-w-10);
                box-shadow: var(--smg-shadow-2);
                opacity: 0;
                pointer-events: none;
                transition: opacity var(--smg-dur-20) ease, transform var(--smg-dur-20) ease;
                z-index: var(--smg-z-9999);
            }
            .smg-nav-btn[data-label]:not(:disabled):hover::after,
            #smg-dock-handle[data-label]:not(:disabled):hover::after {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }

            /* ---- dock: botão com label VISÍVEL (pílula) — ex.: sort mostrando "Data"/"Reações" nas 2 docks ---- */
            .smg-nav-btn.smg-nav-labeled { width: auto !important; height: 44px !important; border-radius: var(--smg-r-20) !important; padding: 0 var(--smg-sp-14) 0 var(--smg-sp-12) !important; gap: var(--smg-sp-6); }
            .smg-nav-btn-text { font-size: var(--smg-fs-13); font-weight: 600; white-space: nowrap; letter-spacing: .01em; line-height: 1; }

            /* ---- dock: handle/aba pra reabrir quando oculta ---- */
            #smg-dock-handle {
                display: none;
                position: absolute;
                left: 50%;
                bottom: 0;
                transform: translateX(-50%);
                width: 60px;
                height: 28px;
                align-items: center;
                justify-content: center;
                border-radius: var(--smg-r-pill);
                border: 1px solid var(--smg-w-12);
                background: var(--smg-s2);
                color: var(--smg-w-95);
                font-size: var(--smg-fs-16);
                cursor: pointer;
                box-shadow:
                    var(--smg-hl),
                    var(--smg-shadow-2);
                transition: transform var(--smg-dur-20) cubic-bezier(.2,.8,.3,1), color var(--smg-dur-15) ease, background var(--smg-dur-15) ease, border-color var(--smg-dur-15) ease, box-shadow var(--smg-dur-15) ease;
            }
            #smg-dock-handle:hover {
                color: #fff;
                background: var(--smg-s3);
                border-color: var(--smg-w-22);
                transform: translateX(-50%) translateY(-3px);
                box-shadow: var(--smg-hl), var(--smg-shadow-2);
            }
            #smg-dock-handle:active {
                transform: translateX(-50%) translateY(-1px) scale(0.97);
            }
            #smg-post-nav-wrapper.manual-hidden #smg-dock-handle {
                display: flex;
            }

            /* Page trigger in the gallery overlay. */
            #smg-gal-goto {
                border-radius: var(--smg-r-12) !important; /* rounded-2xl */
                min-width: 64px !important;
                height: 34px !important;
                padding: 0 var(--smg-sp-10) !important;
            }
            #smg-gal-goto .smg-nav-ico {
                font-size: var(--smg-fs-13) !important;
                font-weight: 700 !important;
                letter-spacing: 0 !important;
                white-space: nowrap !important;
            }

            /* Desktop dock and media toolbar share the same base button styles. */
            @media (min-width: 601px) {
                :is(#smg-post-nav-panel, .smg-media-dock-panel) { gap: var(--smg-sp-4); padding: var(--smg-sp-6); border-radius: var(--smg-r-20); border-color: var(--smg-w-10); background: var(--smg-s1); }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-group { gap: var(--smg-sp-2); }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-divider { height: 24px; margin: 0 var(--smg-sp-4); background: var(--smg-w-10); }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn {
                    width: 40px; height: 40px; border-radius: var(--smg-r-12);
                    border: 0; background: transparent; color: var(--smg-w-72);
                    transition: background var(--smg-dur-15) ease, color var(--smg-dur-15) ease, transform var(--smg-dur-12) ease;
                }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-ico { filter: none; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-ico svg { width: 19px; height: 19px; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn:not(:disabled):hover { background: var(--smg-w-08); color: #fff; border: 0; transform: none; box-shadow: none; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn:not(:disabled):active { transform: scale(0.94); }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn:disabled { opacity: 0.28; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn.smg-active { background: var(--smg-link-soft) !important; border: 0 !important; color: var(--smg-link) !important; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn.smg-nav-labeled { height: 40px !important; border-radius: var(--smg-r-12) !important; padding: 0 var(--smg-sp-12) 0 var(--smg-sp-10) !important; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn.smg-nav-labeled .smg-nav-ico svg { width: 17px; height: 17px; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-nav-btn-text { font-size: var(--smg-fs-13); font-weight: 650; }
                /* Spacing between the pager arrows and the adjacent controls. */
                .smg-media-dock-panel .smg-nav-pager { margin: 0 var(--smg-sp-6); padding: var(--smg-sp-2); }
                .smg-media-dock-panel .smg-nav-pager .smg-nav-btn { width: 36px; height: 36px; border-radius: var(--smg-r-10); }
                .smg-media-dock-panel #smg-gal-goto {
                    width: auto; min-width: 68px !important; height: 36px !important; padding: 0 var(--smg-sp-10) !important;
                    border-radius: var(--smg-r-10) !important; color: #fff;
                }
                .smg-media-dock-panel #smg-gal-goto .smg-nav-ico { width: auto; font-variant-numeric: tabular-nums; }
                /* fechar (overlay de mídia): pílula lisa com rótulo, acende no hover */
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-media-close { height: 40px; padding: 0 var(--smg-sp-14) 0 var(--smg-sp-12) !important; border-radius: var(--smg-r-12) !important; color: var(--smg-w-85); }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-media-close:not(:disabled):hover { background: var(--smg-w-12) !important; color: #fff; }
                :is(#smg-post-nav-panel, .smg-media-dock-panel) .smg-media-close-label { font-size: var(--smg-fs-13); font-weight: 650; }
            }
            /* The page number stays an interactive control with a visible focus state. */
            #smg-post-nav-panel .smg-dock-page-trigger,
            .smg-media-dock-panel :is(.smg-nav-pager, #smg-gal-goto) {
                background: transparent !important;
                border: 0 !important;
                box-shadow: none !important;
                border-radius: 0 !important;
            }
            #smg-post-nav-panel .smg-dock-page-trigger:hover,
            .smg-media-dock-panel #smg-gal-goto:hover { color: var(--smg-link) !important; }
            #smg-post-nav-panel .smg-dock-page-trigger:focus-visible,
            .smg-media-dock-panel #smg-gal-goto:focus-visible {
                outline: 2px solid var(--smg-link) !important;
                outline-offset: -2px;
            }
            .smg-dock-page-trigger[hidden], .smg-dock-control-pop[hidden] { display: none !important; }
            .smg-dock-pager-stack[hidden] { display: none !important; }
            #smg-post-nav-panel .smg-dock-page-arrow[aria-disabled="true"] { opacity: 0.28; pointer-events: none; }
            #smg-post-nav-panel .smg-dock-pager-stack { display: flex; flex-direction: column; align-items: center; gap: var(--smg-sp-2); }
            #smg-post-nav-panel .smg-dock-page-arrows {
                display: flex; width: max-content; align-self: center;
                align-items: center; justify-content: center; gap: 0;
            }
            #smg-post-nav-panel .smg-dock-page-arrows .smg-nav-ico { transition: none; }
            html:not([data-smg-dock-labels="true"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:first-child .smg-nav-ico {
                transform: translateX(var(--smg-dock-arrow-shift));
            }
            html:not([data-smg-dock-labels="true"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:last-child .smg-nav-ico {
                transform: translateX(calc(0px - var(--smg-dock-arrow-shift)));
            }
            #smg-post-nav-panel .smg-dock-page-trigger { gap: var(--smg-sp-4); }
            html[data-smg-dock-position="bottom"] #smg-post-nav-panel .smg-dock-page-trigger {
                padding-inline: calc(var(--smg-sp-4) + var(--smg-dock-page-space) + var(--smg-dock-page-label-space));
            }
            #smg-post-nav-panel .smg-dock-page-trigger > .smg-nav-ico {
                width: auto !important; height: auto !important; flex: 0 0 auto;
            }
            .smg-dock-page-count {
                font-size: var(--smg-dock-count-size); line-height: 1.15;
                font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap;
            }
            html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-page-trigger {
                flex-direction: column; gap: var(--smg-sp-4);
                height: auto !important; min-height: var(--smg-dock-page-min-height);
                padding-block: calc(var(--smg-dock-page-space) + var(--smg-dock-page-label-space));
            }
            html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-pager-stack { width: 100%; }
            html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-page-arrows {
                width: 100%; flex-direction: column; align-self: stretch;
            }
            html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow {
                width: 100% !important; min-width: 0 !important;
            }

            #smg-post-nav-panel { border-color: var(--smg-bd2); }
            #smg-post-nav-panel .smg-nav-btn[hidden] { display: none !important; }
            #smg-thread-actions:not([hidden]) {
                display: flex; transform: none; min-width: 0;
                width: min(240px, calc(100vw - 16px)); max-height: calc(100dvh - 16px);
                box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain;
            }
            #smg-thread-actions .smg-bar-poprow {
                min-height: 36px; height: auto; white-space: normal; flex: none; padding-block: var(--smg-sp-6);
            }
            #smg-thread-actions .smg-bar-poprow:focus-visible {
                outline: 2px solid var(--smg-link); outline-offset: -2px;
            }
            #smg-thread-actions .smg-bar-poprow:disabled { opacity: .5; cursor: default; }
            @media (min-width: 601px) {
                #smg-post-nav-panel {
                    border-radius: var(--smg-r-pill);
                    padding: var(--smg-sp-4);
                    gap: var(--smg-sp-2);
                }
                #smg-post-nav-panel .smg-nav-btn {
                    width: var(--smg-dock-unit); height: var(--smg-dock-unit);
                    border-radius: var(--smg-r-round);
                }
                #smg-post-nav-panel .smg-nav-ico svg { width: var(--smg-dock-icon); height: var(--smg-dock-icon); }
                #smg-post-nav-panel .smg-dock-page-trigger {
                    width: auto; min-width: var(--smg-dock-unit);
                }
            }
            #smg-post-nav-panel .smg-nav-btn:focus-visible {
                outline: 2px solid var(--smg-link); outline-offset: -2px;
            }
            .smg-dock-caption { display: none; }
            html[data-smg-dock-labels="true"] #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) {
                flex-direction: column; gap: var(--smg-sp-2) !important;
            }
            html[data-smg-dock-labels="true"] #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) > .smg-nav-ico {
                flex: 0 0 auto;
            }
            html[data-smg-dock-labels="true"] #smg-post-nav-panel .smg-dock-caption {
                display: block; max-width: 100%; color: inherit; font-size: var(--smg-dock-caption-size);
                font-weight: 600; line-height: 1.15; text-align: center;
                white-space: normal; overflow-wrap: anywhere;
            }
            #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) .smg-nav-btn-text { display: none !important; }
            @media (min-width: 601px) {
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel {
                    padding: var(--smg-sp-4); gap: var(--smg-sp-4);
                }
                html[data-smg-dock-labels="true"] #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) {
                    min-height: var(--smg-dock-unit); height: auto !important;
                    padding-block: var(--smg-sp-4) !important;
                }
                html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) {
                    --smg-dock-side-width: max(calc(var(--smg-dock-unit) + 20px), 58px);
                }
                html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"])
                    #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) { width: 100% !important; }
                html[data-smg-dock-labels="true"][data-smg-dock-position="bottom"] #smg-post-nav-panel {
                    flex-wrap: wrap; justify-content: center;
                }
                html[data-smg-dock-labels="true"][data-smg-dock-position="bottom"]
                    #smg-post-nav-panel .smg-nav-btn:has(.smg-dock-caption) {
                    width: max-content !important; min-width: var(--smg-dock-unit); padding-inline: var(--smg-sp-8);
                }
            }
            /* ---- ORDENAÇÃO segmentada (Data | Reações): as duas opções à vista, a atual em pílula clara.
               Um único botão por baixo (makeSortSegments); a cápsula não reage ao hover como botão. ---- */
            .smg-nav-btn.smg-sort-seg {
                width: auto !important; height: auto !important; padding: var(--smg-sp-2) !important; gap: 0;
                border-radius: var(--smg-r-14) !important; background: var(--smg-w-04) !important; border: 1px solid var(--smg-w-06) !important;
            }
            .smg-nav-btn.smg-sort-seg:not(:disabled):hover { background: var(--smg-w-04) !important; transform: none !important; box-shadow: none !important; }
            .smg-nav-btn.smg-sort-seg::after { display: none !important; }   /* sem tooltip: os rótulos já estão escritos */
            .smg-sort-seg > .smg-nav-ico { display: none !important; }
            /* duas colunas iguais + um "knob" (::before) que DESLIZA até a opção atual na cor do tema.
               Colunas iguais = o knob anda por translateX(100%) sem medir nada no JS. */
            .smg-sort-segs { position: relative; display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 0; isolation: isolate; }
            .smg-sort-segs::before {
                content: ''; position: absolute; z-index: -1; top: 0; bottom: 0; left: 0; width: 50%;
                border-radius: var(--smg-r-10); background: var(--smg-link-strong);
                box-shadow: 0 2px 10px var(--smg-link-soft), inset 0 1px 0 var(--smg-w-22);
                transition: transform var(--smg-dur-30) cubic-bezier(.34,1.36,.5,1), background var(--smg-dur-20) ease;
            }
            .smg-sort-seg[data-sort="reactions"] .smg-sort-segs::before { transform: translateX(100%); }
            .smg-sort-opt {
                display: inline-flex; align-items: center; justify-content: center; gap: var(--smg-sp-6); height: 34px; padding: 0 var(--smg-sp-12) 0 var(--smg-sp-10);
                border-radius: var(--smg-r-10); color: var(--smg-w-55); font-size: var(--smg-fs-13); font-weight: 600; white-space: nowrap; line-height: 1;
                cursor: pointer; transition: color var(--smg-dur-20) ease;
            }
            .smg-sort-opt:hover { color: #fff; }
            .smg-sort-ic { display: inline-flex; transition: transform var(--smg-dur-30) cubic-bezier(.34,1.36,.5,1); }
            .smg-sort-ic svg { width: 15px; height: 15px; fill: none !important; }
            .smg-sort-seg[data-sort="date"] .smg-sort-opt[data-sort="date"],
            .smg-sort-seg[data-sort="reactions"] .smg-sort-opt[data-sort="reactions"] { color: #fff; font-weight: 700; cursor: default; }
            .smg-sort-seg[data-sort="date"] .smg-sort-opt[data-sort="date"] .smg-sort-ic,
            .smg-sort-seg[data-sort="reactions"] .smg-sort-opt[data-sort="reactions"] .smg-sort-ic { transform: scale(1.12); }
            @media (prefers-reduced-motion: reduce) { .smg-sort-segs::before, .smg-sort-ic { transition: none; } }

            /* ---- goto: popover de pular pra uma página (thread e galeria: mesmo visual) ---- */
            .smg-gallery-goto-pop {
                position: absolute;
                top: calc(100% + var(--smg-sp-6));
                left: 50%;
                transform: translateX(-50%) translateY(-6px);
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: var(--smg-sp-12);
                width: min(100%, 268px);
                max-height: 50dvh;
                box-sizing: border-box;
                overflow: auto;
                padding: var(--smg-sp-16) var(--smg-sp-18);
                border-radius: var(--smg-pop-r);
                background: var(--smg-s1);
                border: 1px solid var(--smg-w-10);
                box-shadow: var(--smg-pop-shadow);
                backdrop-filter: blur(20px) saturate(170%);
                -webkit-backdrop-filter: blur(20px) saturate(170%);
                visibility: hidden;
                opacity: 0;
                pointer-events: none;
                transition: opacity var(--smg-dur-20) ease, transform var(--smg-dur-20) ease;
                z-index: var(--smg-z-pop);
            }
            .smg-media-dock.goto-open .smg-gallery-goto-pop {
                visibility: visible;
                opacity: 1;
                pointer-events: auto;
                transform: translateX(-50%) translateY(0);
            }
            .smg-dock-control-pop {
                position: absolute; z-index: var(--smg-z-pop); pointer-events: auto;
                display: grid; gap: var(--smg-sp-8); box-sizing: border-box;
                padding: var(--smg-sp-10); border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-pop-r); background: var(--smg-s1);
                color: var(--smg-tx); box-shadow: var(--smg-pop-shadow);
                overflow: auto; overscroll-behavior: contain;
            }
            #smg-post-sort-pop { width: 168px; gap: var(--smg-sp-2); padding: var(--smg-sp-6); }
            #smg-post-sort-pop button {
                display: flex; align-items: center; gap: var(--smg-sp-8);
                min-height: 44px; padding: 0 var(--smg-sp-10); border: 0;
                border-radius: var(--smg-btn-r); background: transparent; color: inherit;
                font: inherit; font-size: var(--smg-fs-13); cursor: pointer;
            }
            #smg-post-sort-pop button:hover { background: var(--smg-w-08); }
            #smg-post-sort-pop button[aria-pressed="true"] { background: var(--smg-link-soft); color: var(--smg-link); }

            #smg-mobile-page-pop { width: 256px; }
            .smg-mp-head { display: flex; align-items: center; justify-content: space-between; gap: var(--smg-sp-4); }
            .smg-mp-head h2 { margin: 0; font: inherit; font-size: var(--smg-fs-14); font-weight: 700; }
            .smg-mp-goto {
                display: grid; grid-template-columns: minmax(0, 3.5rem) minmax(0, max-content) minmax(48px, 1fr); align-items: center;
                gap: var(--smg-sp-8); margin: 0; padding: var(--smg-sp-6);
                border: 1px solid var(--smg-bd); border-radius: var(--smg-r-12);
                background: var(--smg-s2);
            }
            .smg-mobile-page-input {
                width: 100%; min-width: 0; min-height: 44px; box-sizing: border-box;
                padding: 0 var(--smg-sp-4); border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-btn-r); background: var(--smg-s1); color: inherit;
                font: inherit; font-size: var(--smg-fs-14); font-weight: 700; font-variant-numeric: tabular-nums;
                text-align: center; appearance: textfield;
            }
            .smg-mobile-page-input::-webkit-inner-spin-button { appearance: none; }
            .smg-mp-max { color: var(--smg-w-72); font-size: var(--smg-fs-12); font-variant-numeric: tabular-nums; }
            .smg-mp-error { grid-column: 1 / -1; padding: var(--smg-sp-2) var(--smg-sp-4); font-size: var(--smg-fs-12); }
            .smg-mp-error[hidden] { display: none; }
            .smg-mp-links { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--smg-sp-4); }
            .smg-mp-btn, .smg-mp-go, .smg-mp-close {
                display: inline-flex; align-items: center; justify-content: center;
                min-height: 44px; padding: 0 var(--smg-sp-6); border: 0;
                border-radius: var(--smg-btn-r); background: var(--smg-w-06); color: inherit;
                font: inherit; font-size: var(--smg-fs-13); font-weight: 700; text-decoration: none !important;
                cursor: pointer;
            }
            .smg-mp-go {
                min-width: 48px; min-height: 48px; padding-inline: var(--smg-sp-12);
                background: var(--smg-link-strong); color: var(--smg-w-95);
            }
            .smg-mp-close { width: 44px; background: transparent; }
            .smg-mp-btn:hover, .smg-mp-close:hover { background: var(--smg-w-12); }
            .smg-mp-btn[aria-disabled="true"] { opacity: .4; cursor: default; }
            .smg-mp-btn svg, .smg-mp-close svg { width: 16px; height: 16px; }
            .smg-dock-control-pop :is(a, button, input):focus-visible {
                outline: 2px solid var(--smg-link); outline-offset: -2px;
            }
            .smg-goto-title,
            .smg-pop-title {
                font-size: var(--smg-fs-11);
                font-weight: 600;
                letter-spacing: .06em;
                text-transform: uppercase;
                color: var(--smg-w-55);
            }
            .smg-goto-stepper {
                display: flex;
                align-items: center;
                gap: var(--smg-sp-10);
            }
            .smg-goto-step {
                flex: 0 0 auto;
                width: 40px;
                height: 40px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: var(--smg-btn-r);
                border: 1px solid var(--smg-w-14);
                background: var(--smg-w-08);
                color: #fff;
                font-size: var(--smg-fs-22);
                line-height: 1;
                cursor: pointer;
                user-select: none;
                transition: background var(--smg-dur-15) ease, border-color var(--smg-dur-15) ease, transform var(--smg-dur-12) ease;
            }
            .smg-goto-step:hover {
                background: var(--smg-w-18);
                border-color: var(--smg-w-30);
            }
            .smg-goto-step:active {
                transform: scale(0.9);
            }
            .smg-goto-input {
                width: 78px;
                height: 40px;
                padding: 0 var(--smg-sp-8);
                border-radius: var(--smg-input-r);
                border: 1px solid var(--smg-w-18);
                background: var(--smg-w-08);
                color: #fff;
                font-size: var(--smg-fs-20);
                font-weight: 700;
                text-align: center;
                outline: none;
                font-variant-numeric: tabular-nums;
                -moz-appearance: textfield;
                appearance: textfield;
                transition: border-color var(--smg-dur-15) ease, background var(--smg-dur-15) ease;
            }
            /* esconde os spinners nativos (usamos os botões − / +) */
            .smg-goto-input::-webkit-outer-spin-button,
            .smg-goto-input::-webkit-inner-spin-button {
                -webkit-appearance: none;
                margin: 0;
            }
            .smg-goto-input:focus {
                border-color: var(--smg-w-50);
                background: var(--smg-w-10);
            }
            .smg-goto-max {
                font-size: var(--smg-fs-12);
                color: var(--smg-w-50);
                white-space: nowrap;
            }
            .smg-goto-btn {
                width: 100%;
                padding: var(--smg-sp-10) 0;
                border-radius: var(--smg-btn-r);
                border: 1px solid var(--smg-w-18);
                background: var(--smg-w-14);
                color: #fff;
                font-size: var(--smg-fs-14);
                font-weight: 600;
                cursor: pointer;
                transition: background var(--smg-dur-15) ease, border-color var(--smg-dur-15) ease, transform var(--smg-dur-12) ease;
            }
            .smg-goto-btn:hover {
                background: var(--smg-w-22);
                border-color: var(--smg-w-30);
            }
            .smg-goto-btn:active {
                transform: scale(0.98);
            }
`;
