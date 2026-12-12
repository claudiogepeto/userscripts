    // media/css-grids.js
    // Owns: CSS for masonry items (in-post groups), the media overlay and its gallery view.
    // Exposes: CSS_MEDIA_GRIDS.
    // Depends on: --smg-* tokens from styles/01-base.js; composed by core/05-styles.js (order matters).
    // ── CSS: masonry mosaic (in-post groups) and the gallery overlay ──
    const CSS_MEDIA_GRIDS = `
            /* ---- MOSAICO (motor masonry, 08a): grupo de imagens no post + overlay da galeria ----
               O motor posiciona cada item (transform + width + height inline) e dá a altura do container;
               o CSS só tira os itens do fluxo e faz a mídia preencher a caixa (a caixa já tem a proporção dela,
               então cover não corta nada depois que a proporção real chega). */
            .smg-mason {
                position: relative !important;
                display: block !important;
                box-sizing: border-box !important;
                overflow-anchor: none;
            }
            .smg-mason[data-smg-relayout-done] > * {
                position: absolute !important;
                top: 0 !important;
                left: 0 !important;
                margin: 0 !important;
                box-sizing: border-box !important;
            }
            html.smg-masonry-on .auto-image-grid.smg-mason {
                width: 100% !important;
                max-width: 100% !important;
                padding: 0 !important;
                margin: var(--smg-sp-12) 0 !important;
            }
            /* The laid-out tile takes precedence over solo image wrappers. */
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > * {
                display: block !important;
                margin: 0 !important;
                padding: 0 !important;
                max-width: none !important;
                max-height: none !important;
                min-height: 0 !important;
                overflow: hidden !important;
                isolation: isolate;
                border-radius: var(--smg-img-r) !important;
                background: var(--smg-s2);
            }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] img.bbImage {
                display: block !important;
                width: 100% !important;
                height: 100% !important;
                max-width: none !important;
                max-height: none !important;
                margin: 0 !important;
                object-fit: cover !important;
                border-radius: var(--smg-img-r) !important;
                aspect-ratio: auto !important;
            }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > :not(.smg-mvid) > * {
                width: 100% !important;
                height: 100% !important;
                margin: 0 !important;
            }
            /* VÍDEO no mosaico (.smg-mvid = a caixa do player): o motor dá a caixa na proporção do vídeo (2 colunas
               se deitado); slot, player, iframe e o span do s9e preenchem ela. Teto de altura/16:9 do player solto
               não valem aqui. O player nunca sai do lugar no DOM: só o motor muda posição e tamanho. */
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-mvid {
                background: #000 !important;
                aspect-ratio: auto !important;
            }
            html.smg-masonry-on .smg-mason[data-smg-relayout-done] > .smg-mvid :is(
                .smg-turbo-slot, .smg-rg:not(:fullscreen), .bbMediaWrapper-inner,
                [data-s9e-mediaembed] > span, [data-s9e-mediaembed-iframe], iframe
            ),
            html.smg-masonry-on .smg-mason[data-smg-relayout-done] > [data-s9e-mediaembed].smg-mvid > span {
                position: absolute !important;
                inset: 0 !important;
                display: block !important;
                width: 100% !important;
                height: 100% !important;
                max-width: none !important;
                max-height: none !important;
                min-height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                aspect-ratio: auto !important;
                border-radius: inherit !important;
            }
            html.smg-masonry-on .smg-mason[data-smg-relayout-done] > .smg-mvid iframe {
                box-sizing: border-box !important;
                border: 0 !important;
            }
            /* Cap the player or its outer wrapper once. Its children fill that box. */
            html.smg-masonry-on .smg-mason[data-smg-relayout-done] > .smg-mvid.smg-mason-capped > :is(
                .smg-turbo-slot, .smg-rg:not(:fullscreen), .bbMediaWrapper-inner, iframe
            ),
            html.smg-masonry-on .smg-mason[data-smg-relayout-done] > [data-s9e-mediaembed].smg-mvid.smg-mason-capped > span {
                width: var(--smg-mason-video-w, 100%) !important;
                left: 50% !important;
                right: auto !important;
                transform: translateX(-50%) !important;
            }
            /* link de escape do turbo/cyberdrop (só aparece na falha): por cima do slot, no canto */
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-mvid > .smg-turbo-fallback {
                position: absolute !important; left: var(--smg-sp-8); bottom: var(--smg-sp-8); z-index: var(--smg-z-3);
            }
            /* caixa de imagem morta no mosaico: ocupa o lugar da imagem, conteúdo centrado */
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead {
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;
                justify-content: center !important;
                gap: var(--smg-sp-10) !important;
                padding: var(--smg-sp-16) !important;
                text-align: center !important;
            }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead > * { width: auto !important; height: auto !important; flex: 0 0 auto !important; }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead .smg-dead-text { align-items: center !important; }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead .smg-dead-title,
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead .smg-dead-acts { justify-content: center !important; }
            html.smg-masonry-on .auto-image-grid.smg-mason[data-smg-relayout-done] > .smg-dead .smg-dead-ico svg { width: 26px !important; height: 26px !important; }
            /* The active view's controls and previews reserve space around the media. */
            #smg-media {
                position: fixed; inset: 0; height: 100vh; height: 100dvh;
                z-index: var(--smg-z-overlay); display: none; background: var(--smg-bg);
            }
            #smg-media.open { display: block; }
            #smg-media svg { fill: none !important; }   /* o CSS do fórum preenche svgs — força outline */
            #smg-media .smg-rg svg[fill="currentColor"] { fill: currentColor !important; }   /* EXCEÇÃO: ícones PREENCHIDOS do player (play/pause) — senão o fill:none acima apaga o triângulo de play */
            /* GALERIA: a mídia numa grade masonry de POUCAS colunas + scroll infinito */
            #smg-gallery { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--smg-bg); }
            #smg-media[data-view="feed"] #smg-gallery { display: none; }
            .smg-media-header {
                position: relative; z-index: var(--smg-z-7); flex: none;
                display: flex; flex-flow: row-reverse wrap; align-items: center; justify-content: space-between;
                gap: var(--smg-sp-4) var(--smg-sp-8);
                padding: max(env(safe-area-inset-top), var(--smg-sp-6))
                    max(env(safe-area-inset-right), var(--smg-sp-8)) var(--smg-sp-6)
                    max(env(safe-area-inset-left), var(--smg-sp-8));
            }
            .smg-media-dock { position: relative; flex: none; max-width: 100%; }
            .smg-media-actions { flex: none; }
            .smg-media-actions .smg-nav-btn[data-label]::after {
                top: calc(100% + var(--smg-sp-8));
                bottom: auto;
            }
            .smg-media-dock-panel {
                position: relative; z-index: var(--smg-z-pop-up);   /* (= #smg-post-nav-panel) acima do goto-pop (z 11) p/ os tooltips do hover aparecerem */
                display: flex; flex-direction: row; align-items: center; gap: var(--smg-sp-6); padding: var(--smg-sp-8);
                border-radius: var(--smg-r-pill); background: var(--smg-s1); border: 1px solid var(--smg-w-10);   /* PERF: sem backdrop-filter (dock flutua sobre o scroller mais pesado do script) */
                box-shadow: var(--smg-hl), var(--smg-shadow-3), var(--smg-shadow-1);
            }
            /* botão fechar = .smg-nav-btn com label VISÍVEL (vira pílula, não círculo) */
            .smg-media-close { width: auto !important; border-radius: var(--smg-r-20) !important; padding: 0 var(--smg-sp-16) !important; gap: var(--smg-sp-8); }
            .smg-media-close-label { font-size: var(--smg-fs-14); font-weight: 600; white-space: nowrap; }
            .smg-media-close:hover { background: var(--smg-link) !important; border-color: var(--smg-link) !important; }
            /* seletor Galeria/Feed: o segmento da vista atual fica aceso (aria-pressed + .smg-active) */
            .smg-media-views .smg-nav-btn.smg-active { background: var(--smg-link-strong) !important; border-color: var(--smg-link-strong) !important; color: #fff !important; }
            @media (max-width: 600px), (orientation: landscape) and (pointer: coarse) {
                .smg-media-header :is(.smg-media-dock, .smg-feed-tools) { flex: 1 0 auto; justify-content: center; }
                .smg-media-dock { display: flex; }
                .smg-media-dock-panel { gap: var(--smg-sp-4); padding: 0 var(--smg-sp-4); border-radius: var(--smg-r-14); }
                .smg-media-actions .smg-nav-divider { display: none; }
                .smg-media-close { min-width: 44px !important; padding: 0 !important; }
                .smg-media-close-label { display: none; }
                .smg-media-views .smg-nav-btn { flex: 0 0 44px !important; width: 44px !important; border-radius: var(--smg-r-12) !important; }   /* a dock mobile divide a largura por flex:1 — o seletor tem alvo fixo de 44px */
                .smg-media-dock .smg-nav-divider { margin: 0 var(--smg-sp-4); }
                .smg-media-dock #smg-gal-sort .smg-sort-txt { display: none; }   /* celular: segmentos só com ícone (calendário | chama) → a dock cabe em 402px */
                .smg-media-dock #smg-gal-sort .smg-sort-opt { padding: 0 var(--smg-sp-10); }
                /* mesma dock lisa do desktop: botões sem aro, vista ativa = fundo suave + tinta do tema, paginador em cápsula */
                .smg-media-dock-panel .smg-nav-btn { border: 0 !important; background: transparent !important; color: var(--smg-w-72); box-shadow: none !important; }
                .smg-media-dock-panel .smg-media-views .smg-nav-btn.smg-active { background: var(--smg-link-soft) !important; color: var(--smg-link) !important; }
                .smg-media-dock-panel .smg-nav-pager { padding: var(--smg-sp-2); border-radius: var(--smg-r-14); background: var(--smg-w-04); border: 1px solid var(--smg-w-06); }
                .smg-media-dock-panel .smg-nav-pager .smg-nav-btn { min-width: 44px; height: 44px !important; }
                .smg-media-dock-panel #smg-gal-goto { color: #fff; }
                .smg-media-dock-panel .smg-nav-ico { color: inherit; }   /* o branco fixo da navbar (css-dock-mobile) não vale aqui: o ícone segue o estado do botão */
            }
            /* SCROLLER vertical · cada PÁGINA é uma seção com seu próprio mosaico (motor 08a; anexar não reembaralha as outras) */
            .smg-gallery-grid {
                flex: 1 1 0; min-height: 0; overflow-y: auto; overflow-x: hidden;
                margin-inline: env(safe-area-inset-left) env(safe-area-inset-right);
                padding: 0 var(--smg-sp-14) var(--smg-sp-8);
            }
            /* separador de página "PAGE N" — NÃO sticky (rola junto); linha divisória mais grossa */
            .smg-gallery-pagehdr {
                display: flex; align-items: center; gap: var(--smg-sp-16);
                padding: var(--smg-sp-16) var(--smg-sp-2) var(--smg-sp-12); font-size: var(--smg-fs-12); font-weight: 800; letter-spacing: .08em; text-transform: uppercase;
                color: var(--smg-w-60);
            }
            .smg-gallery-pagehdr::after { content: ""; flex: 1 1 auto; height: 3px; border-radius: var(--smg-r-4); background: var(--smg-bd2); }
            .smg-gallery-page.is-skel .smg-gallery-pagehdr { opacity: 0.55; }
            @media (max-width: 800px) { .smg-gallery-grid { padding-inline: var(--smg-sp-10); } }
            /* tile = item do mosaico: o motor dá posição, largura e altura (proporção da mídia) */
            .smg-gallery-tile { display: block; padding: 0; border: 0; background: var(--smg-s2); border-radius: var(--smg-r-10); overflow: hidden; cursor: pointer; }
            .smg-gallery-tile img { display: block; width: 100%; height: 100%; object-fit: cover; }
            .smg-gallery-tile--embed { background: #000; display: grid; place-items: center; }
            .smg-gallery-tile--embed:focus-within .smg-gallery-max { opacity: 1; }
            .smg-gallery-play { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
            .smg-gallery-play svg { width: 42px; height: 42px; color: var(--smg-w-95); fill: currentColor !important; }
            .smg-gallery-tile--embed iframe { position: absolute; inset: 0; width: 100% !important; height: 100% !important; aspect-ratio: auto !important; max-width: none !important; border: 0 !important; border-radius: 0 !important; }
            /* NOSSO player no tile da galeria: preenche o tile (o iframe antigo tinha isso; sem a regra o .smg-rg colapsa = tile preto) */
            .smg-gallery-tile--embed .smg-rg { position: absolute; inset: 0; width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; margin: 0 !important; border-radius: 0 !important; aspect-ratio: auto !important; }
            .smg-gallery-max { position: absolute; top: 6px; right: 6px; z-index: var(--smg-z-3); width: 30px; height: 30px; border: 0; border-radius: var(--smg-r-8); background: var(--smg-k-55); color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; opacity: 0; transition: opacity var(--smg-dur-15) ease; }
            .smg-gallery-max svg { width: 16px; height: 16px; }
            .smg-gallery-max:hover { background: var(--smg-k-82); }
            .smg-gallery-tile--embed:hover .smg-gallery-max { opacity: 1; }
            @media (hover: none) { .smg-gallery-max { opacity: 1; } }
            .smg-gallery-empty { padding: 44px; text-align: center; color: var(--smg-w-50); }
            /* skeleton da galeria: tiles-fantasma (shimmer) reservam espaço durante o fetch → menos "pulo" da página */
            .smg-gallery-skel { border-radius: var(--smg-r-10); overflow: hidden; background: var(--smg-s2); }
            .smg-gallery-tile--image.is-loading { background: var(--smg-s2); }
            .smg-gallery-tile--image.is-loading img { opacity: 0; }
            .smg-gallery-tile--image img { transition: opacity var(--smg-dur-30) ease; }
`;
