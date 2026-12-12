    // styles/10-footer.js
    // Owns: the stock XenForo and UIX footer layout, preferences, utility links and credits.
    // Exposes: CSS_FOOTER.
    // Depends on: --smg-* tokens from styles/01-base.js.
    const CSS_FOOTER = `
            html:is(.smg-sc, .smg-smg) .p-footer {
                background: var(--smg-s1) !important;
                color: var(--smg-tx);
                border-top: 1px solid var(--smg-bd) !important;
            }
            /* Each theme may add a separate inner wrapper for an ad. The native
               background on those wrappers should not leak through the footer. */
            html.smg-smg .p-footer > .p-footer-inner,
            html.smg-smg .p-footer .uix_copyrightBlock { background: transparent !important; }
            html.smg-smg .p-footer > .p-footer-inner:not(:has(.p-footer-linkList, .p-footer-copyright, a[href], button, form)):is(
                :empty,
                :has(> :only-child:is(div, ins):empty:not([id], [data-xf-init], [data-ad-slot], [data-ad-client])),
                :has(> :only-child[data-ad-status="unfilled"]),
                :has(> :only-child > :only-child[data-ad-status="unfilled"])
            ) { display: none !important; }
            .p-footer .p-footer-inner:has(.p-footer-linkList) {
                box-sizing: border-box;
                padding: var(--smg-sp-20) var(--smg-sp-12) var(--smg-sp-16);
            }
            /* UIX puts the utility links alongside the native row inside a wrapper. */
            .p-footer :is(.p-footer-row, .p-footer-inner > :has(> .p-footer-row-opposite)) {
                display: flex !important;
                align-items: center;
                flex-wrap: wrap;
                gap: var(--smg-sp-8) var(--smg-sp-16);
                margin: 0 !important;
            }
            .p-footer .p-footer-inner > :is(.p-footer-row, :has(> .p-footer-row-opposite)) {
                padding: var(--smg-sp-8) var(--smg-sp-10);
                border: 1px solid var(--smg-bd);
                border-radius: var(--smg-card-r);
                background: var(--smg-s2);
            }
            .p-footer :is(.p-footer-row-main, .p-footer-row-opposite) {
                float: none !important;
                min-width: 0;
                margin: 0 !important;
            }
            .p-footer .p-footer-row-opposite { flex: 1 1 360px; }
            .p-footer .p-footer-linkList {
                display: flex !important;
                align-items: center;
                flex-wrap: wrap;
                gap: var(--smg-sp-4);
                margin: 0 !important;
                padding: 0 !important;
                list-style: none;
            }
            .p-footer .p-footer-row-opposite .p-footer-linkList { justify-content: flex-end; }
            .p-footer .p-footer-linkList > li { min-width: 0; max-width: 100%; margin: 0 !important; }
            .p-footer .p-footer-linkList > li > :is(a, button) {
                display: inline-flex;
                align-items: center;
                gap: var(--smg-sp-6);
                min-height: 36px;
                max-width: 100%;
                box-sizing: border-box;
                padding: var(--smg-sp-4) var(--smg-sp-8);
                border-radius: var(--smg-btn-r);
                color: var(--smg-w-85) !important;
                font-size: var(--smg-fs-13);
                line-height: 1.3;
                white-space: normal;
                overflow-wrap: anywhere;
                text-decoration: none;
            }
            .p-footer .p-footer-row-main .p-footer-linkList > li > :is(a, button) {
                border: 1px solid var(--smg-bd);
                background: var(--smg-w-04);
            }
            .p-footer .p-footer-linkList > li > :is(a, button):hover {
                color: var(--smg-link) !important;
                background: var(--smg-link-soft);
            }
            .p-footer .p-footer-linkList > li > :is(a, button):focus-visible,
            .p-footer .p-footer-copyright a:focus-visible {
                outline: 2px solid var(--smg-link);
                outline-offset: 2px;
            }
            .p-footer .p-footer-inner > .p-footer-copyright { margin: var(--smg-sp-12) 0 0 !important; }
            .p-footer .p-footer-copyrightRow {
                padding: var(--smg-sp-10) var(--smg-sp-12);
                border-top: 1px solid var(--smg-bd);
                background: var(--smg-bg) !important;
            }
            .p-footer .p-footer-copyright {
                color: var(--smg-w-60);
                font-size: var(--smg-fs-12);
                line-height: 1.5;
                text-align: center;
                overflow-wrap: anywhere;
            }
            .p-footer .p-footer-copyright:empty { display: none; }
            .p-footer .p-footer-copyright a { color: var(--smg-w-72); text-underline-offset: 2px; }
            .p-footer .p-footer-copyright a:hover { color: var(--smg-link); text-decoration: underline; }
            @media (max-width: 800px) {
                .p-footer .p-footer-inner > :is(.p-footer-row, :has(> .p-footer-row-opposite)) {
                    align-items: stretch;
                    flex-direction: column;
                }
                .p-footer .p-footer-row-opposite {
                    flex: 0 0 auto;
                    padding-top: var(--smg-sp-6);
                    border-top: 1px solid var(--smg-bd);
                }
                .p-footer .p-footer-row-opposite .p-footer-linkList { justify-content: flex-start; }
            }
            @media (max-width: 600px) {
                .p-footer .p-footer-linkList > li > :is(a, button) { min-height: 40px; }
            }
    `;
