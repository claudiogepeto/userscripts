    // navigation/css-dock-mobile.js
    // Owns: CSS for mobile navbar dock.
    // Exposes: CSS_DOCK_MOBILE.
    // Depends on: --smg-* tokens from styles/01-base.js; composed by core/05-styles.js (order matters).
    // ── CSS: mobile navbar dock ──
    const CSS_DOCK_MOBILE = `
            /* ---- mobile: a dock vira uma navbar full-width colada embaixo ---- */
            @media (max-width: 600px) {
                html { --smg-dock-arrow-shift: 17px; }
                html[data-smg-dock-size="large"] { --smg-dock-arrow-shift: 17px; }
                .smg-side--desktop-only { display: none !important; }
                html {
                    --smg-navh: calc(var(--smg-dock-mobile-row) + var(--smg-sp-2));
                    --smg-dock-page-min-height: var(--smg-dock-mobile-target);
                    --smg-dock-reserve: 72px;
                }
                /* Thread/list docks add a second mobile row. Use page classes already
                   detected at document-start instead of :has(), which invalidates the
                   root style on every DOM mutation. */
                html.smg-thread, html.smg-threadlist {
                    --smg-navh: calc(var(--smg-dock-mobile-row) + var(--smg-dock-context-row) + var(--smg-sp-8));
                    --smg-dock-reserve: 138px;
                }
                html:is(.smg-thread, .smg-threadlist):has(.smg-dock-pager-stack--mobile:not([hidden])) {
                    --smg-dock-reserve: calc(var(--smg-dock-context-row) + var(--smg-dock-context-row) + var(--smg-dock-mobile-target) + var(--smg-dock-mobile-row) + 32px);
                }
                #smg-post-nav-wrapper {
                    left: 0;
                    right: 0;
                    bottom: 0;
                    transform: none;
                    width: 100%;
                    max-width: none;
                    transition: transform var(--smg-dur-20) cubic-bezier(.2,.8,.3,1);
                }
                /* auto-hide no scroll (ver syncNavAway): desce = some, sobe = volta. O botão de
                   opções é fixed DENTRO do wrapper, então o transform leva ele junto — que é o
                   que se quer: os dois somem e voltam como uma peça só. */
                #smg-post-nav-wrapper.smg-nav-away:not(:focus-within) { transform: translateY(115%); }
                /* respiro pra navbar fixa não cobrir o fim do conteúdo */
                body { padding-bottom: calc(var(--smg-dock-reserve) + env(safe-area-inset-bottom)) !important; }
                /* rede de segurança: conteúdo largo (embed/tabela) no post não vira scroll horizontal da página */
                .bbWrapper, .message-userContent { overflow-x: hidden; }
                #smg-post-nav-panel {
                    display: flex !important;
                    flex-direction: column !important;
                    width: calc(100% - var(--smg-sp-12)) !important;
                    margin-inline: auto;
                    max-width: none !important;
                    box-sizing: border-box !important;
                    padding: 0 !important;
                    padding-bottom: env(safe-area-inset-bottom) !important;
                    border: 1px solid var(--smg-w-08) !important;
                    border-radius: var(--smg-r-20) var(--smg-r-20) 0 0 !important;
                    background: var(--smg-bg) !important;
                    box-shadow: 0 -4px 20px var(--smg-k-45) !important;
                    overflow: visible !important;
                }
                /* navbar = 5 itens (espelha a topbar c/ Timeline): Discover sai da barra; Following (Watched) fica visível */
                #smg-nav-discover { display: none !important; }
                #smg-post-nav-panel::-webkit-scrollbar {
                    display: none;
                }
                .smg-nav-group {
                    gap: var(--smg-sp-4);
                    flex: 0 0 auto;
                }
                .smg-nav-divider {
                    margin: 0 var(--smg-sp-10);
                }
                /* ícones flat estilo Instagram: sem fundo/borda; cada item ocupa fatia igual da barra */
                .smg-nav-btn {
                    flex: 1 1 0;
                    width: auto;
                    min-width: 0;
                    height: 44px;   /* alvo de toque mínimo — abaixo disso erra o dedo */
                    padding: 0;
                    background: transparent;
                    border: none;
                    border-radius: 0;
                    box-shadow: none;
                }
                .smg-nav-btn:not(:disabled):hover {
                    background: transparent;
                    border-color: transparent;
                    box-shadow: none;
                    transform: none;
                    color: #fff;
                }
                .smg-nav-btn:not(:disabled):active {
                    transform: scale(0.86);
                }
                .smg-nav-ico {
                    font-size: var(--smg-fs-24);   /* tamanho de ícone de navbar (era 26 — pesava junto com a barra alta) */
                    filter: none;
                    color: #fff;                             /* ícones brancos (ativo = preenchido, inativo = contorno) */
                    transition: transform var(--smg-dur-12) ease;
                }
                /* item da página atual: ícone na COR DO TEMA (verde/rosa), em CONTORNO (sem preencher → sem "blob"/gradiente) */
                .smg-nav-btn.smg-nav-active .smg-nav-ico { color: var(--smg-link); }
                /* profile = avatar circular (24px, idêntico aos outros ícones da navbar) */
                .smg-nav-ico--avatar {
                    width: 24px !important;
                    height: 24px !important;
                    border-radius: var(--smg-r-round) !important;
                    overflow: visible !important;
                    box-shadow: 0 0 0 1px var(--smg-w-40) !important;
                }
                .smg-nav-ico--avatar .avatar,
                .smg-nav-ico--avatar img,
                .smg-nav-ico--avatar .avatar > img,
                .smg-nav-ico--avatar .avatar > span {
                    width: 24px !important;
                    height: 24px !important;
                    min-width: 0 !important;
                    border-radius: var(--smg-r-round) !important;
                    overflow: hidden !important;
                    display: block !important;
                    font-size: var(--smg-fs-11) !important;
                    line-height: 24px !important;
                    text-align: center !important;
                }
                .smg-nav-active .smg-nav-ico--avatar {
                    box-shadow: 0 0 0 1.5px var(--smg-bg), 0 0 0 2.5px var(--smg-link) !important;
                }
                .smg-nav-btn[data-label]::after {
                    display: none;
                }
                #smg-dock-handle {
                    width: 56px;
                    height: 26px;
                    font-size: var(--smg-fs-15);
                }
                /* search no mobile */
                #smg-search-pop { gap: var(--smg-sp-14); padding: var(--smg-sp-16); border-radius: var(--smg-r-18); }
                #smg-search-pop .smg-search-input {
                    flex: 1 1 160px;
                    min-width: 120px;
                    font-size: var(--smg-fs-16);
                }
                #smg-search-pop .smg-search-acts {
                    width: 100% !important;
                    justify-content: flex-end;
                    padding-top: var(--smg-sp-6);
                    border-top: 1px solid var(--smg-w-08);
                }
                .smg-search-kbd { display: none; }
                .smg-search-go { height: 46px; padding: 0 var(--smg-sp-24); } /* compacto (não ocupa a linha toda) */
                .smg-search-hist-remove, .smg-search-hist-act { opacity: 1; } /* sem hover no touch */

                /* ---- Linha 1: barra de contexto (tópico / lista) ----
                   Uma cápsula acima da navbar. Todo botão tem o mesmo alvo (36px), o mesmo ícone (20px,
                   traço 1.9) e a mesma cor; as pílulas com texto (página, ordenação) usam ícone 16px +
                   texto 13px. Ativo = cor do tema, sem fundo extra. */
                .smg-dock-thread-bar {
                    display: flex !important;
                    flex-direction: row !important;
                    align-items: center !important;
                    gap: var(--smg-sp-2) !important;
                    align-self: stretch !important;
                    width: auto !important;
                    height: var(--smg-dock-context-row) !important;
                    margin: var(--smg-sp-6) var(--smg-sp-8) 0 !important;
                    padding: 0 var(--smg-sp-2) !important;
                    box-sizing: border-box !important;
                    border: 1px solid var(--smg-w-06) !important;
                    border-radius: var(--smg-r-12) !important;
                    background: var(--smg-w-04) !important;
                }
                /* páginas sem controles próprios (home, conta…): só a navbar */
                html:not(.smg-thread):not(.smg-threadlist) .smg-dock-thread-bar { display: none !important; }
                .smg-dock-thread-bar .smg-nav-btn {
                    flex: 1 1 0 !important;
                    min-width: 0 !important;
                    width: auto !important;
                    height: calc(var(--smg-dock-context-row) - 4px) !important;
                    min-height: 0 !important;
                    max-height: none !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: var(--smg-sp-6) !important;
                    margin: 0 !important;
                    padding: 0 var(--smg-sp-4) !important;
                    background: transparent !important;
                    border: none !important;
                    border-radius: var(--smg-r-8) !important;
                    box-shadow: none !important;
                    color: var(--smg-w-72) !important;
                    transition: background var(--smg-dur-15) ease, color var(--smg-dur-15) ease;
                }
                .smg-dock-thread-bar .smg-nav-btn:not(:disabled):active { background: var(--smg-w-08) !important; transform: none; }
                .smg-dock-thread-bar .smg-nav-btn .smg-nav-ico {
                    width: var(--smg-dock-icon) !important;
                    height: var(--smg-dock-icon) !important;
                    font-size: var(--smg-dock-icon) !important;
                    line-height: 1 !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    flex: 0 0 auto !important;
                    color: inherit !important;
                }
                .smg-dock-thread-bar .smg-nav-btn .smg-nav-ico svg {
                    width: var(--smg-dock-icon) !important;
                    height: var(--smg-dock-icon) !important;
                    stroke-width: 1.9 !important;
                    display: block !important;
                }
                .smg-dock-thread-bar:has(> .smg-dock-pager-stack--mobile:not([hidden])) {
                    height: auto !important; min-height: 0 !important; flex-wrap: wrap;
                }
                .smg-dock-thread-bar > .smg-dock-pager-stack--mobile {
                    flex: 0 0 100% !important; width: 100%; align-items: center; padding-block: var(--smg-sp-2);
                }
                .smg-dock-thread-bar .smg-dock-pager-stack--mobile .smg-dock-page-arrows { width: max-content; }
                .smg-dock-thread-bar .smg-dock-pager-stack--mobile .smg-dock-page-arrows .smg-nav-btn {
                    flex: 0 0 var(--smg-dock-mobile-target) !important;
                    width: var(--smg-dock-mobile-target) !important;
                    height: var(--smg-dock-mobile-target) !important;
                }
                html:not([data-smg-dock-labels="true"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:first-child .smg-nav-ico {
                    transform: translateX(var(--smg-dock-arrow-shift));
                }
                html:not([data-smg-dock-labels="true"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:last-child .smg-nav-ico {
                    transform: translateX(calc(0px - var(--smg-dock-arrow-shift)));
                }
                html[data-smg-dock-position="bottom"] #smg-post-nav-panel #smg-mobile-page-btn {
                    flex-basis: auto !important; min-width: max-content !important;
                    padding-inline: calc(min(var(--smg-sp-4) + var(--smg-dock-page-space),
                        2.5vw + var(--smg-dock-page-space) / 5) + var(--smg-dock-page-label-space)) !important;
                }
                html[data-smg-dock-labels="true"] .smg-dock-thread-bar {
                    min-height: var(--smg-dock-context-row); height: auto !important;
                }
                html[data-smg-dock-labels="true"] .smg-dock-thread-bar .smg-nav-btn:has(.smg-dock-caption) {
                    flex-basis: auto !important; height: auto !important;
                    min-height: calc(var(--smg-dock-context-row) - 4px) !important;
                    padding: var(--smg-sp-2) !important;
                }
                #smg-post-nav-panel > .smg-nav-center {
                    display: flex !important;
                    flex-direction: row !important;
                    align-items: center !important;
                    width: 100% !important;
                    height: var(--smg-dock-mobile-row) !important;
                    padding: 0 var(--smg-sp-8) !important;
                    box-sizing: border-box !important;
                    gap: 0 !important;
                    border-top: none !important;
                }
                #smg-post-nav-panel > .smg-nav-center .smg-nav-btn {
                    flex: 1 1 0 !important;
                    width: auto !important;
                    height: var(--smg-dock-mobile-target) !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    background: transparent !important;
                    border: none !important;
                    color: var(--smg-w-85) !important;
                }
                #smg-post-nav-panel > .smg-nav-center .smg-nav-ico {
                    width: var(--smg-dock-icon) !important;
                    height: var(--smg-dock-icon) !important;
                    font-size: var(--smg-fs-24) !important;
                    color: inherit !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                }
                #smg-post-nav-panel > .smg-nav-center .smg-nav-ico svg {
                    width: var(--smg-dock-icon) !important;
                    height: var(--smg-dock-icon) !important;
                    stroke-width: 1.9 !important;
                }
                #smg-post-nav-panel > .smg-nav-center .smg-nav-btn.smg-nav-active { color: var(--smg-link) !important; }
                #smg-post-nav-panel > .smg-nav-divider,
                #smg-nav-settings {
                    display: none !important;
                }
            }

            @media (max-width: 600px) {
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) { --smg-dock-side-width: calc(var(--smg-dock-mobile-target) + 8px); }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-wrapper { top: calc(env(safe-area-inset-top) + 56px); }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel {
                    border: 1px solid var(--smg-bd) !important;
                    width: 100% !important;
                    max-height: 100%;
                    border-radius: var(--smg-r-pill) !important;
                    padding: var(--smg-sp-2) !important;
                    overflow-y: auto !important;
                }
                html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) {
                    --smg-dock-side-width: max(calc(var(--smg-dock-mobile-target) + 8px), 58px);
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel > .smg-dock-thread-bar { display: none !important; }
                html:is(.smg-thread, .smg-threadlist):is([data-smg-dock-position="left"], [data-smg-dock-position="right"])
                    #smg-post-nav-panel > .smg-dock-page-controls {
                    display: flex !important; flex-direction: column; width: 100%;
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-page-controls
                    > :not(.smg-dock-pager-stack, #smg-post-sort-pop-trigger) { display: none !important; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-page-controls .smg-nav-btn {
                    flex: 0 0 auto; width: 100% !important; min-width: 0 !important;
                    height: var(--smg-dock-mobile-target) !important;
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-pager-stack { width: 100%; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-page-arrows { width: max-content; align-self: center; }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-page-arrows .smg-nav-btn {
                    flex: 0 0 var(--smg-dock-mobile-target) !important; width: var(--smg-dock-mobile-target) !important;
                }
                html[data-smg-dock-labels="true"]:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-page-arrows .smg-nav-btn {
                    height: auto !important; min-height: calc(var(--smg-dock-mobile-target) + 4px) !important;
                }
                html:not([data-smg-dock-labels="true"]):is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:first-child .smg-nav-ico {
                    transform: translateX(var(--smg-dock-arrow-shift));
                }
                html:not([data-smg-dock-labels="true"]):is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel .smg-dock-page-arrows .smg-dock-page-arrow:last-child .smg-nav-ico {
                    transform: translateX(calc(0px - var(--smg-dock-arrow-shift)));
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel > .smg-nav-center {
                    flex-direction: column !important;
                    height: auto !important;
                    padding: 0 !important;
                }
                html:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) #smg-post-nav-panel
                    :is(.smg-nav-center .smg-nav-btn, #smg-thread-more) {
                    flex: 0 0 auto !important;
                    width: 100% !important;
                    height: var(--smg-dock-mobile-target) !important;
                }
                html.smg-thread:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-thread-actions {
                    display: contents !important;
                }
                html.smg-thread:is([data-smg-dock-position="left"], [data-smg-dock-position="right"]) .smg-dock-thread-actions > :not(#smg-thread-more) {
                    display: none !important;
                }
            }

`;
