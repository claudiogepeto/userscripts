    // navigation/css-settings.js
    // Owns: CSS for settings panel.
    // Exposes: CSS_SETTINGS.
    // Depends on: --smg-* tokens from styles/01-base.js; composed by core/05-styles.js (order matters).
    // ── CSS: settings panel ──
    const CSS_SETTINGS = `
            #smg-settings-modal {
                position: fixed;
                inset: 0;
                margin: auto;
                box-sizing: border-box;
                width: min(820px, calc(100% - var(--smg-sp-24)));
                height: min(690px, calc(100dvh - max(32px, env(safe-area-inset-top) + env(safe-area-inset-bottom))));
                max-width: none;
                max-height: none;
                padding: 0;
                overflow: hidden;
                border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-sheet-r);
                background: var(--smg-s1);
                color: var(--smg-tx);
                color-scheme: dark;
                box-shadow: var(--smg-pop-shadow);
            }
            #smg-settings-modal[open] { display: flex; flex-direction: column; }
            #smg-settings-modal::backdrop { background: var(--smg-scrim); }
            .smg-set-head {
                display: grid;
                grid-template-columns: 44px minmax(0, 1fr) 44px;
                align-items: center;
                padding: var(--smg-sp-6) var(--smg-sp-12);
                border-bottom: 1px solid var(--smg-bd);
            }
            .smg-set-title { grid-column: 2; margin: 0; text-align: center; font-size: var(--smg-fs-18); font-weight: 750; color: inherit; }
            .smg-set-x { grid-column: 3; width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: var(--smg-btn-r); background: transparent; color: var(--smg-w-72); cursor: pointer; }
            .smg-set-x:hover { background: var(--smg-w-08); color: var(--smg-tx); }
            .smg-set-x svg { width: 18px; height: 18px; fill: none !important; }
            .smg-set-search {
                display: flex;
                align-items: center;
                gap: var(--smg-sp-8);
                min-height: 42px;
                box-sizing: border-box;
                margin: var(--smg-sp-14) var(--smg-sp-20) var(--smg-sp-8);
                padding: var(--smg-sp-6) var(--smg-sp-12);
                border: 1px solid var(--smg-bd);
                border-radius: var(--smg-input-r);
                background: var(--smg-s2);
            }
            .smg-set-search:focus-within { border-color: var(--smg-link); }
            .smg-set-searchic { flex: 0 0 auto; display: inline-flex; color: var(--smg-w-50); }
            .smg-set-searchic svg { width: 16px; height: 16px; fill: none !important; }
            .smg-set-q { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; color: #fff; font: inherit; font-size: var(--smg-fs-14); }
            .smg-set-q::placeholder { color: var(--smg-w-50); }
            .smg-set-body { display: flex; min-height: 0; flex: 1; }
            .smg-set-rail {
                display: flex;
                flex: 0 0 216px;
                flex-direction: column;
                gap: var(--smg-sp-4);
                box-sizing: border-box;
                overflow: auto;
                padding: var(--smg-sp-12);
                border-right: 1px solid var(--smg-bd);
                background: var(--smg-bg);
            }
            .smg-set-tab { flex: 0 0 auto; min-height: 42px; border: 0; border-radius: var(--smg-tab-r); display: flex; align-items: center; gap: var(--smg-sp-8); padding: var(--smg-sp-6) var(--smg-sp-10); text-align: left; background: transparent; color: var(--smg-w-85); font: inherit; font-size: var(--smg-fs-13); cursor: pointer; }
            .smg-set-tab > span { display: inline-flex; flex: none; }
            .smg-set-tab svg { width: 18px; height: 18px; fill: none !important; }
            .smg-set-tab:hover { background: var(--smg-w-08); }
            .smg-set-tab[aria-pressed="true"] { background: var(--smg-link-soft); color: var(--smg-link); font-weight: 700; }
            .smg-set-tab--about { margin-top: auto; }
            .smg-set-sec[hidden], .smg-set-sub[hidden], .smg-set-group > [hidden], .smg-set-empty[hidden] { display: none; }
            .smg-set-sub + .smg-set-sub { margin-top: var(--smg-sp-16); }
            .smg-set-subtitle { margin: 0 0 var(--smg-sp-6); font-size: var(--smg-fs-13); font-weight: 700; color: var(--smg-w-72); }
            .smg-set-group { border: 1px solid var(--smg-bd); border-radius: var(--smg-r-14); background: var(--smg-s2); }
            .smg-set-group > :not([hidden]) ~ :not([hidden]) { border-top: 1px solid var(--smg-bd); }
            @media (min-width: 601px) {
                .smg-set-tab::after {
                    content: ''; margin-inline-start: auto; width: 6px; height: 6px;
                    flex: none; border-block-start: 1px solid; border-inline-end: 1px solid;
                    transform: rotate(45deg); opacity: .65;
                }
            }
            .smg-set-main { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; }
            .smg-set-content { flex: 1; min-width: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; padding: 0 var(--smg-sp-20) var(--smg-sp-16); }
            .smg-set-sectitle { margin: 0; font-size: var(--smg-fs-22); font-weight: 750; color: var(--smg-tx); padding: var(--smg-sp-12) 0 var(--smg-sp-14); }
            .smg-set-row { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--smg-sp-14); padding: var(--smg-sp-14); cursor: pointer; }
            .smg-set-group > :first-child { border-radius: var(--smg-r-14) var(--smg-r-14) 0 0; }
            .smg-set-group > :last-child { border-end-start-radius: var(--smg-r-14); border-end-end-radius: var(--smg-r-14); }
            .smg-set-row:hover { background: var(--smg-w-06); }
            .smg-set-text { display: flex; flex-direction: column; gap: var(--smg-sp-4); min-width: 0; }
            .smg-set-label { font-size: var(--smg-fs-14); font-weight: 600; color: var(--smg-w-95); line-height: 1.3; }
            .smg-set-desc { font-size: var(--smg-fs-12); color: var(--smg-w-72); line-height: 1.4; }
            .smg-set-row .smg-switch { margin-top: var(--smg-sp-2); }
            .smg-switch { position: relative; flex: 0 0 auto; width: 40px; height: 23px; border-radius: var(--smg-r-pill); background: var(--smg-w-14); border: 1px solid var(--smg-w-12); transition: background var(--smg-dur-15) ease; }
            .smg-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 17px; height: 17px; border-radius: var(--smg-r-round); background: #fff; transition: transform var(--smg-dur-20) cubic-bezier(.2,.8,.3,1); box-shadow: var(--smg-shadow-1); }
            .smg-set-row input[type="checkbox"] { position: absolute; opacity: 0; pointer-events: none; }
            .smg-set-row input:checked + .smg-switch { background: var(--smg-link); border-color: var(--smg-link); }
            #smg-settings-modal :is(button, select, input[type="range"]):focus-visible,
            .smg-set-row input:focus-visible + .smg-switch { outline: 2px solid var(--smg-link); outline-offset: 2px; }
            .smg-set-position, .smg-set-size {
                max-width: 65%;
                min-height: 40px;
                padding: 0 var(--smg-sp-8);
                border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-input-r);
                background: var(--smg-s2);
                color: var(--smg-tx);
                font: inherit;
            }
            .smg-set-row:has(.smg-set-position, .smg-set-size) {
                align-items: center;
            }
            .smg-set-row input:checked + .smg-switch::after { transform: translateX(17px); }
            .smg-set-slider { display: flex; flex-direction: column; gap: var(--smg-sp-10); padding: var(--smg-sp-14); }
            .smg-set-slidertop { display: flex; align-items: center; justify-content: space-between; gap: var(--smg-sp-10); }
            .smg-set-val { flex: 0 0 auto; color: var(--smg-link); font-weight: 700; background: var(--smg-link-soft); border-radius: var(--smg-r-6); padding: var(--smg-sp-2) var(--smg-sp-8); font-size: var(--smg-fs-13); min-width: 38px; text-align: center; font-variant-numeric: tabular-nums; }
            .smg-set-slider input[type=range] { width: 100%; accent-color: var(--smg-link); cursor: pointer; }
            .smg-set-action-card {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--smg-sp-12);
                padding: var(--smg-sp-14);
            }
            .smg-set-btn-danger {
                flex: 0 0 auto;
                padding: var(--smg-sp-6) var(--smg-sp-12);
                border-radius: var(--smg-btn-r);
                border: 1px solid rgba(244,63,94,0.3);
                background: rgba(244,63,94,0.12);
                color: #fb7185;
                font: inherit;
                font-size: var(--smg-fs-13);
                font-weight: 700;
                cursor: pointer;
                transition: background var(--smg-dur-12), border-color var(--smg-dur-12), color var(--smg-dur-12);
            }
            .smg-set-btn-danger:hover {
                background: rgba(244,63,94,0.22);
                border-color: rgba(244,63,94,0.5);
                color: #fff;
            }
            .smg-set-btn-danger:active {
                transform: scale(0.96);
            }
            .smg-set-empty { padding: var(--smg-sp-32) var(--smg-sp-16); text-align: center; color: var(--smg-w-50); font-size: var(--smg-fs-14); }
            .smg-set-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--smg-sp-10); padding: var(--smg-sp-10) var(--smg-sp-16); border-top: 1px solid var(--smg-bd); }
            .smg-set-reset { min-height: 40px; border: 0; background: transparent; color: var(--smg-w-72); font: inherit; font-size: var(--smg-fs-13); font-weight: 600; padding: var(--smg-sp-6) var(--smg-sp-10); border-radius: var(--smg-btn-r); cursor: pointer; }
            .smg-set-reset:hover { color: #fb7185; background: rgba(244,63,94,0.1); }
            .smg-set-apply {
                margin-inline-start: auto;
                min-height: 40px;
                min-width: 100px;
                padding: var(--smg-sp-6) var(--smg-sp-16);
                border: 1px solid var(--smg-link);
                border-radius: var(--smg-btn-r);
                background: var(--smg-link-strong);
                background: color-mix(in srgb, var(--smg-link-strong) 72%, var(--smg-bg));
                color: var(--smg-w-95);
                font: inherit;
                font-size: var(--smg-fs-13);
                font-weight: 750;
                cursor: pointer;
            }
            .smg-set-apply:hover { filter: brightness(1.12); }
            .smg-set-version {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: var(--smg-sp-8);
                margin: 0;
                padding: var(--smg-sp-12);
            }
            .smg-set-ver {
                margin: 0;
                padding: var(--smg-sp-4) var(--smg-sp-8);
                border-radius: var(--smg-r-6);
                background: var(--smg-s3);
                color: var(--smg-tx);
                font-size: var(--smg-fs-12);
                font-variant-numeric: tabular-nums;
            }
            #smg-watched-sync-modal {
                position: fixed;
                inset: 0;
                margin: auto;
                box-sizing: border-box;
                width: min(520px, calc(100% - var(--smg-sp-24)));
                max-width: none;
                max-height: calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - var(--smg-sp-32));
                padding: 0;
                overflow: auto;
                border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-sheet-r);
                background: var(--smg-s1);
                color: var(--smg-tx);
                color-scheme: dark;
                box-shadow: var(--smg-pop-shadow);
            }
            #smg-watched-sync-modal[open] { display: flex; flex-direction: column; }
            #smg-watched-sync-modal::backdrop { background: var(--smg-scrim); }
            .smg-wsync-head { display: flex; align-items: center; justify-content: space-between; gap: var(--smg-sp-12); padding: var(--smg-sp-14) var(--smg-sp-16); border-bottom: 1px solid var(--smg-bd); }
            .smg-wsync-head h2 { margin: 0; font-size: var(--smg-fs-18); font-weight: 750; }
            .smg-wsync-close { width: 40px; height: 40px; display: grid; place-items: center; border: 0; border-radius: var(--smg-btn-r); background: transparent; color: var(--smg-w-72); cursor: pointer; }
            .smg-wsync-close:hover { background: var(--smg-w-08); color: var(--smg-tx); }
            .smg-wsync-close svg { width: 18px; height: 18px; fill: none !important; }
            .smg-wsync-body { display: grid; gap: var(--smg-sp-16); padding: var(--smg-sp-20) var(--smg-sp-16); }
            .smg-wsync-body p { margin: 0; color: var(--smg-w-85); line-height: 1.5; }
            .smg-wsync-progress { width: 100%; height: 6px; accent-color: var(--smg-link); }
            .smg-wsync-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--smg-sp-8); padding: var(--smg-sp-12) var(--smg-sp-16); border-top: 1px solid var(--smg-bd); }
            .smg-wsync-actions button, .smg-set-watched-actions button {
                min-height: 40px;
                padding: var(--smg-sp-6) var(--smg-sp-12);
                border: 1px solid var(--smg-bd2);
                border-radius: var(--smg-btn-r);
                background: var(--smg-s2);
                color: var(--smg-tx);
                font: inherit;
                cursor: pointer;
            }
            .smg-wsync-actions .smg-wsync-cancel, .smg-set-watched-actions .smg-set-watched-cancel { color: var(--smg-link); }
            .smg-wsync-actions button:focus-visible, .smg-set-watched-actions button:focus-visible, .smg-wsync-close:focus-visible { outline: 2px solid var(--smg-link); outline-offset: 2px; }
            .smg-set-watched-sync { padding: var(--smg-sp-14); }
            .smg-set-watched-sync p { margin: 0; color: var(--smg-w-72); font-size: var(--smg-fs-13); line-height: 1.5; }
            .smg-set-watched-date { margin-top: var(--smg-sp-6) !important; font-size: var(--smg-fs-12) !important; }
            .smg-set-watched-actions { display: flex; flex-wrap: wrap; gap: var(--smg-sp-8); margin-top: var(--smg-sp-12); }
            .smg-wsync-actions button[hidden], .smg-set-watched-actions button[hidden] { display: none; }

            @media (max-width: 600px) {
                .smg-set-body { flex-direction: column; }
                .smg-set-rail { flex: 0 0 auto; flex-direction: row; padding: var(--smg-sp-6) var(--smg-sp-8); border-right: 0; border-bottom: 1px solid var(--smg-bd); overscroll-behavior-inline: contain; }
                .smg-set-tab--about { margin-top: 0; }
                .smg-set-search { margin-inline: var(--smg-sp-12); }
                .smg-set-content { padding-inline: var(--smg-sp-12); }
                .smg-set-foot { flex-wrap: wrap; padding-inline: var(--smg-sp-10); }
                .smg-set-q { font-size: var(--smg-fs-16); }
                .smg-set-action-card { flex-wrap: wrap; }
                #smg-watched-sync-modal { width: calc(100% - var(--smg-sp-16)); border-radius: var(--smg-sheet-r); }
                .smg-wsync-actions { justify-content: stretch; }
                .smg-wsync-actions button { flex: 1 1 auto; }
            }
            @media (prefers-reduced-motion: reduce) {
                .smg-switch, .smg-switch::after, .smg-set-btn-danger { transition: none; }
            }
            `;
