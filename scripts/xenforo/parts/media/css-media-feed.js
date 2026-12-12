    // media/css-media-feed.js
    // Owns: CSS for feed view of the media overlay.
    // Exposes: CSS_MEDIA_FEED.
    // Depends on: --smg-* tokens from styles/01-base.js; composed by core/05-styles.js (order matters).
    // ── CSS: media feed (tiktok mode) ──
    const CSS_MEDIA_FEED = `
            /* ---- vista Feed do overlay de mídia (tiktok): aparece com #smg-media[data-view="feed"] ---- */
            #smg-feed {
                position: absolute;
                inset: 0;
                display: none;
                background: #000;
            }
            #smg-media[data-view="feed"] #smg-feed { display: flex; flex-direction: column; }

            /* aviso único: galeria/feed têm navegação própria. z-index ACIMA do feed/galeria (scrim cobre tudo). */
            #smg-navnotice { position: fixed; inset: 0; z-index: var(--smg-z-max-1); display: flex; align-items: center; justify-content: center; padding: var(--smg-sp-24); background: var(--smg-k-62); -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); }
            .smg-navnotice-card { max-width: 420px; width: 100%; background: var(--smg-s1); border: 1px solid var(--smg-bd); border-radius: var(--smg-card-r); padding: var(--smg-sp-24) var(--smg-sp-24) var(--smg-sp-18); box-shadow: var(--smg-shadow-4); }
            .smg-navnotice-title { font-size: var(--smg-fs-18); font-weight: 700; color: var(--smg-w-95); margin: 0 0 var(--smg-sp-10); }
            .smg-navnotice-text { font-size: var(--smg-fs-14); line-height: 1.5; color: var(--smg-w-60); margin: 0 0 var(--smg-sp-18); }
            .smg-navnotice-ok { display: block; width: 100%; padding: var(--smg-sp-12); border: 0; border-radius: var(--smg-r-10); background: var(--smg-link); color: #fff; font-size: var(--smg-fs-14); font-weight: 650; cursor: pointer; }
            .smg-navnotice-ok:hover { filter: brightness(1.06); }
            .smg-feed-track {
                min-height: 0;
                flex: 1 1 0;
                margin-inline: env(safe-area-inset-left) env(safe-area-inset-right);
                container-type: size;
                overflow: hidden;
                position: relative;
                touch-action: none;
            }
            .smg-feed-reel {
                display: flex;
                flex-direction: column;
                height: 100%;
                will-change: transform;
            }
            .smg-feed-slide {
                position: relative;
                height: 100%;
                width: 100%;
                flex: 0 0 auto;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .smg-feed-media {
                width: 100%;
                height: 100%;
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
                user-select: none;
                -webkit-user-drag: none;
                cursor: zoom-in;
            }
            .smg-feed-media.smg-zoomed { cursor: grab; }
            .smg-feed-media.smg-grabbing { cursor: grabbing; }
            .smg-gif-open { position: absolute; z-index: 3; right: var(--smg-sp-12); bottom: var(--smg-sp-12); padding: var(--smg-sp-8); color: var(--smg-tx); background: var(--smg-s2); border: 1px solid var(--smg-bd2); border-radius: var(--smg-r-8); cursor: pointer; }
            .smg-gif-open[hidden] { display: none; }
            .smg-gif-player { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
            .smg-gif-canvas { max-width: 100%; max-height: 100%; object-fit: contain; }
            .smg-gif-controls { position: absolute; z-index: 3; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; gap: var(--smg-sp-2); padding: var(--smg-sp-24) var(--smg-sp-12) var(--smg-sp-8); color: var(--smg-w-95); background: linear-gradient(to top, var(--smg-k-82), var(--smg-k-45), transparent); opacity: 0; pointer-events: none; transition: opacity var(--smg-dur-20) ease; }
            .smg-gif-player:hover .smg-gif-controls, .smg-gif-player:focus-within .smg-gif-controls, .smg-gif-player.smg-gif-controls-visible .smg-gif-controls { opacity: 1; pointer-events: auto; }
            .smg-gif-row { display: flex; align-items: center; gap: var(--smg-sp-2); min-height: 40px; }
            .smg-gif-controls button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: 0 0 auto; padding: 0; border: 0; border-radius: var(--smg-r-round); color: inherit; background: transparent; cursor: pointer; }
            .smg-gif-controls button:hover { background: var(--smg-w-14); }
            .smg-gif-controls button:focus-visible, .smg-gif-seek:focus-visible { outline: 2px solid var(--smg-link); outline-offset: -2px; }
            .smg-gif-controls button svg { width: 20px; height: 20px; }
            .smg-gif-seek { width: 100%; min-width: 0; margin: 0; accent-color: var(--smg-link); }
            .smg-gif-position { margin-left: var(--smg-sp-8); font: 600 var(--smg-fs-12)/1 var(--smg-mono); font-variant-numeric: tabular-nums; }
            .smg-gif-expand { margin-left: auto; }
            .smg-gif-inline { position: fixed; z-index: var(--smg-z-50); overflow: hidden; pointer-events: none; line-height: 0; }
            .smg-gif-inline[hidden] { display: none; }
            .smg-gif-inline .smg-gif-canvas { width: 100%; height: 100%; pointer-events: auto; }
            .smg-gif-inline .smg-gif-controls, .smg-gif-inline .smg-gif-open { line-height: normal; }
            .smg-feed-embed {
                width: 100%;
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .smg-feed-embed iframe {
                width: 100%;
                width: min(100cqw, 177.778cqh);
                max-width: 100%;
                aspect-ratio: 16 / 9;
                max-height: 100%;
                border: 0;
                border-radius: var(--smg-r-8);
                background: #000;
                pointer-events: none; /* deixa wheel/touch passarem pro feed (senão o iframe engole o scroll) */
            }
            .smg-feed-embed.is-live iframe { pointer-events: auto; } /* tap/click libera os controles do player */
            /* Fit the player's aspect ratio within the space left by the toolbars and previews. */
            .smg-feed-embed .smg-rg {
                height: auto !important;
                width: min(100cqw, calc(100cqh * var(--smg-rg-ratio, 1.7778))) !important;
                max-width: 100% !important;
                max-height: 100% !important;
                margin: 0 !important;
                pointer-events: none;
            }
            .smg-feed-embed.is-live .smg-rg { pointer-events: auto; }
            /* no feed, os CONTROLES sempre clicáveis (mesmo sem is-live) — senão os botões não funcionam lá */
            .smg-feed-embed .smg-rgc-bottom, .smg-feed-embed .smg-rgc-flash button, .smg-feed-embed .smg-rgc-src { pointer-events: auto; }
            .smg-feed-embed .smg-rgc-over { display: none; }   /* no feed já é o visualizador → esconde o botão "abrir no visualizador" */
            /* feed sem slide (carregando / sem mídia): centralizado sobre a pista vazia */
            .smg-feed-empty {
                position: absolute;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: var(--smg-w-60);
                font-size: var(--smg-fs-16);
            }
            .smg-feed-empty[hidden] { display: none; }
            .smg-feed-tools {
                display: flex; align-items: center; gap: var(--smg-sp-4); flex: none;
            }
            .smg-feed-tool, .smg-feed-strip-toggle, .smg-feed-striparrow {
                display: grid; place-items: center; padding: 0; flex: none;
                width: 36px; height: 36px; border: 1px solid var(--smg-bd);
                border-radius: var(--smg-btn-r); color: var(--smg-tx);
                background: var(--smg-s1); cursor: pointer;
            }
            .smg-feed-tools button:hover, .smg-media-previews button:hover { background: var(--smg-s3); }
            .smg-feed-tools button:focus-visible, .smg-media-previews button:focus-visible {
                outline: 2px solid var(--smg-link); outline-offset: -2px;
            }
            .smg-feed-tool:disabled { opacity: .45; cursor: default; }
            #smg-media .smg-provider-load {
                display: inline-flex; align-items: center; justify-content: center;
                min-height: 40px; padding: 0 var(--smg-sp-14);
                border: 1px solid var(--smg-bd2); border-radius: var(--smg-btn-r);
                color: var(--smg-tx); background: var(--smg-s2); cursor: pointer;
            }
            #smg-media .smg-provider-load:focus-visible { outline: 2px solid var(--smg-link); }
            .smg-feed-provider-status { color: var(--smg-tx); }
            .smg-feed-tool.smg-active { color: var(--smg-link); background: var(--smg-link-soft); }
            .smg-feed-tool svg, .smg-media-previews svg { width: 18px; height: 18px; fill: none !important; }
            .smg-feed-counter {
                color: var(--smg-tx); font-size: var(--smg-fs-13); font-variant-numeric: tabular-nums;
                min-width: 6ch; text-align: center; white-space: nowrap;
            }
            .smg-media-previews {
                flex: none; display: grid; justify-items: center;
            }
            .smg-feed-strip-toggle { width: 48px; height: 32px; background: transparent; border-color: transparent; }
            .smg-feed-strip-toggle[aria-expanded="false"] { margin-bottom: env(safe-area-inset-bottom); }
            .smg-feed-strip-toggle[aria-expanded="false"] svg { transform: rotate(180deg); }
            .smg-media-preview-panel {
                width: 100%; min-width: 0; display: flex; align-items: center;
                box-sizing: border-box; border-top: 1px solid var(--smg-bd); background: var(--smg-s1);
                padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
            }
            .smg-media-preview-panel[hidden] { display: none; }
            .smg-feed-strip {
                flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--smg-sp-8);
                padding: var(--smg-sp-6) var(--smg-sp-8); overflow-x: auto; overflow-y: hidden;
                scrollbar-width: thin; scrollbar-color: var(--smg-w-30) transparent;
            }
            .smg-feed-striparrow { margin-inline: var(--smg-sp-4); }
            .smg-feed-striparrow:disabled { visibility: hidden; }
            .smg-feed-thumb {
                flex: none; width: clamp(36px, 9dvh, 64px); aspect-ratio: 1; padding: 0;
                display: grid; place-items: center; overflow: hidden; cursor: pointer;
                border: 2px solid transparent; border-radius: var(--smg-r-8); background: var(--smg-s2);
                opacity: .7;
            }
            .smg-feed-thumb:hover, .smg-feed-thumb:focus-visible { opacity: 1; }
            .smg-feed-thumb[aria-current="true"] { opacity: 1; border-color: var(--smg-link); }
            .smg-feed-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .smg-feed-thumb-embed { color: var(--smg-tx); display: inline-flex; }
            @media (max-width: 600px), (orientation: landscape) and (pointer: coarse) {
                .smg-feed-tool, .smg-feed-strip-toggle { width: 44px; height: 44px; }
                .smg-feed-thumb { width: clamp(44px, 9dvh, 64px); }
                .smg-feed-striparrow { display: none; }
            }
`;
