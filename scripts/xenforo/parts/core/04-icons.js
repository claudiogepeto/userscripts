    // core/04-icons.js
    // Owns: every inline SVG icon, the logo, thumbnail placeholders and the favicon.
    // Exposes: svgIcon, ICONS, SMG_LOGO_HTML, smgThumbPh, smgPostKind, smgThreadKind, SIMP_FAVICON, SMG_FAVICON.
    // Depends on: nothing.
    // =========================================================
    // ÍCONES: svgIcon() (wrapper SVG) + ICONS{} (todos os ícones inline)
    // =========================================================
    // stroke-width 1.9 (era 2.25): em 15–20px o traço grosso engorda as junções e as pontas de seta
    // viram bolotas — é o que fazia as setas parecerem "curvas" e os glifos, borrados. 1.9 é o peso
    // que o Lucide/Feather usam nesse tamanho e mantém o desenho legível sem empastar.
    const svgIcon = inner =>
        `<svg class="smg-svg-lucide" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;fill:none !important;stroke:currentColor !important">${inner}</svg>`;

    const ICONS = {
        share: svgIcon('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>'),
        shareDone: svgIcon('<path d="M20 6 9 17l-5-5"/>'),
        search: svgIcon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
        home: svgIcon('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
        alerts: svgIcon('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
        watched: svgIcon('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/><path d="m9 10 2 2 4-4"/>'),
        feed: svgIcon('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m9 8 6 4-6 4Z"/>'),
        save: svgIcon('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>'),
        bookmarks: svgIcon('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>'),
        bookmarkRemove: svgIcon('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/><line x1="15" x2="9" y1="10" y2="10"/>'),
        comment: svgIcon('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
        link: svgIcon('<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>'),
        close: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
        arrowRight: svgIcon('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
        // Heroicons chevron-left: the mobile topbar back button uses its own glyph,
        // lighter than the long arrow used by pagination controls.
        back: svgIcon('<path d="M15.75 19.5 8.25 12l7.5-7.5"/>'),
        newPost: svgIcon('<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M3 15h6"/><path d="M6 12v6"/>'),
        watch: svgIcon('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
        unwatch: svgIcon('<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>'),
        sortDate: svgIcon('<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>'),
        sort: svgIcon('<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>'),
        pageFirst: svgIcon('<polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/>'),
        pagePrev: svgIcon('<polyline points="15 18 9 12 15 6"/>'),
        pageNext: svgIcon('<polyline points="9 18 15 12 9 6"/>'),
        pageLast: svgIcon('<polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/>'),
        goto: svgIcon('<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>'),
        postDown: svgIcon('<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>'),
        scrollTop: svgIcon('<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>'),
        scrollBottom: svgIcon('<path d="M12 17V3"/><path d="m6 11 6 6 6-6"/><path d="M19 21H5"/>'),
        hide: svgIcon('<path d="m6 9 6 6 6-6"/>'),
        show: svgIcon('<path d="m18 15-6-6-6 6"/>'),
        settings: svgIcon('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
        filter: svgIcon('<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>'),
        volume: svgIcon('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'),
        volumeMute: svgIcon('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>'),
        rgPlay: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="display:block"><path d="M7 4.5v15a1 1 0 0 0 1.52.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
        rgPause: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="display:block"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>',
        rgExpand: svgIcon('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>'),
        rgExternal: svgIcon('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>'),
        // barra do player (media/10-redgifs-player): voltar/avançar 5s, volume baixo, repetir, PiP, baixar, mais, check do menu
        rgSkipBack: svgIcon('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
        rgSkipFwd: svgIcon('<path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'),
        volumeLow: svgIcon('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'),
        rgLoop: svgIcon('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
        rgPip: svgIcon('<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="10" width="8" height="8" rx="1"/>'),
        rgDownload: svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
        rgMore: svgIcon('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'),
        rgCheck: svgIcon('<polyline points="20 6 9 17 4 12"/>'),
        info: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
        warn: svgIcon('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>'),
        gallery: svgIcon('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
        typeText: svgIcon('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>'),
        typeImage: svgIcon('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),
        typeVideo: svgIcon('<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>'),
        user: svgIcon('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
        layers: svgIcon('<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.57 3.9a2 2 0 0 0 1.66 0l8.57-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.81-9.17 4.16a2 2 0 0 1-1.66 0L2 12.81"/>'),
        playCircle: svgIcon('<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>'),
        sliders: svgIcon('<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>'),
        keyboard: svgIcon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h8"/>'),
        list: svgIcon('<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>'),
        compass: svgIcon('<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>'),
        flame: svgIcon('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
        users: svgIcon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
        mail: svgIcon('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
        plus: svgIcon('<path d="M5 12h14"/><path d="M12 5v14"/>'),
        star: svgIcon('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'),
        sparkles: svgIcon('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>'),
        activity: svgIcon('<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>'),
        chat: svgIcon('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'),
        help: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
        megaphone: svgIcon('<path d="M4 9.5h3L14 5v14l-7-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/><path d="M18 9.2a4 4 0 0 1 0 5.6"/><path d="M20.5 6.8a7.5 7.5 0 0 1 0 10.4"/>'),
        refresh: svgIcon('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>'),
        checkAll: svgIcon('<path d="m18 6-11 11-5-5"/><path d="m22 10-7.5 7.5-1.5-1.5"/>'),
        login: svgIcon('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>'),
        logout: svgIcon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>'),
        reply: svgIcon('<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>'),
        instagram: svgIcon('<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>'),
        globe: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'),
        barChart: svgIcon('<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>'),
        x: `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="display:block"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    };

    // logo do SMG: wordmark "SMG" (G rosa = acento da marca)
    const SMG_LOGO_HTML = '<span class="smg-logo"><span class="smg-logo-word">SM<span class="smg-logo-accent">G</span></span></span>';
    // FALLBACK DE THUMB (nosso, NUNCA o avatar do autor): superfície AMOLED no visual do skeleton +
    // ícone pelo TIPO do post. Um só pra todo card de thread (lista/grade/artigo/home) e de feed/salvos.
    const SMG_PH_KINDS = { text: 'typeText', link: 'link', video: 'typeVideo', media: 'typeImage' };
    function smgThumbPh(kind) {
        const k = SMG_PH_KINDS[kind] ? kind : 'text';
        return '<div class="smg-ph-inner smg-ph--' + k + '"><span class="smg-ph-ico">' + ICONS[SMG_PH_KINDS[k]] + '</span></div>';
    }
    // tipo do post: pelo HTML do conteúdo (feed/salvos) ou pelo título + etiquetas (card de thread)
    function smgPostKind(html) {
        const s = String(html || '');
        if (/<video|<iframe|data-s9e-mediaembed|redgifs|smg-rg\b|\.(?:mp4|webm|m4v)\b/i.test(s)) return 'video';
        if (/<img[^>]*(?:bbImage|data-url)|\.(?:jpe?g|png|gif|webp|avif)\b/i.test(s)) return 'media';
        if (/<a\b[^>]*href=["']https?:|bbCodeBlock--unfurl/i.test(s)) return 'link';
        return 'text';
    }
    function smgThreadKind(text) {
        const s = String(text || '');
        if (/\b(?:videos?|vids?|clips?|gifs?|webm|mp4|onlyfans|of)\b/i.test(s)) return 'video';
        if (/\b(?:links?|urls?|mega|drive)\b/i.test(s)) return 'link';
        if (/\b(?:pics?|photos?|images?|albums?|galler(?:y|ies)|sets?|leaks?)\b/i.test(s)) return 'media';
        return 'text';
    }
    // SimpCity public favicon for cross-forum links.
    const SIMP_FAVICON =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAA+CAYAAABp/UjKAAAKp0lEQVRoge2aeXBV1R3HP+eub39JXl' +
        '725CWEhCQIVAggEKh1hDpYyzi2DO2UtqNtp+qgUq2K2Np2OtNOW53p2Klbx+kotmhtyzhFilaKUNkG0bIpSwJICCQBspCX5S339o' +
        '/38khyX5KbCIVav38l55z7Ped7lt9yzhPzN2zbhkmQ/2EYgjYFU5QhyLscHXgUma5YfMx1Y4UEZyU7DbN1FVsNh+DmLNewdctL8z' +
        'CiEUt5lqYyN5hBQFfH1NeI49MkwX3VpayZP41sx2DiBbmZbLnpOjYtmkWN12n5NqCr3FJeAqZpqRPAFwqDGG3nLHUlbgc/ubaSV6' +
        '+fzoM1ZbgV+eMJmRP087u5U7i1JBeXorBiUihtOzMeJ9rRnnZAXl0jSxaWugqfC1VVCBUUDDswWQhuLs7hhbqpLA3loUpWnlGF1A' +
        'Z8/GhaJaUeF5FIhDfeeou7l32ZaNeFEckGwiXLOCRBjmad0Uk+D8I0Ufp6R+QQQhB06NxdFeLuSSF0afgNZKmp8rn56bWTcCoy4X' +
        'CYu1Z+jwe37MZ376OoHq9tIRN9bhyqSrFinclKnxtZCIJu65YciF27dhGJRBBCcGtJLiuqQsgi/cpYhCwpycGlyJimyS+fepr3am' +
        'bim/NZFJfbtggAryIjhKCuyGoQK31uZFnGr2sjcvx109v8eM1awuEwQgg+XxhkRpbPnpBZ2RkA7N27l1fOdeMunzQmAf3ISg5ydl' +
        '72oHIBVPgSk6K3nR2RQ3I6eTsQYtWLLxOLxdBliR9Mm4hbtm4xS0kgOYD9J08RqLsBMcxSjoYcR4LH5XBQJRup8hvyAiiSQAjB5P' +
        'IJo/JIus6+gnI2HTwEgF9TWZQfGF2IkTSXeeUVCNme6UsHx4BZm+l1pP5emH9xhbROq7VLh7im8/SRRuJGYkJqM61n1SLko66eRO' +
        'PSInw2bXg6FLkuDn72hBCSEccly0wLXNzjVfm5tvlaXT52NrUkuNNYQouQnacTjf1OJ9+qKB6XR5cAx4BJyHG7yNA1SjyOQf6gID' +
        'eHvnOttjiFEGxvDwMQdOpEOjssfQ7CGyeaUn/fkB+g2O0Y2mRU1GR4GHiysnUNv6ZS7HKgDjhziqIQCHfa5j0fiQHgdDrpOvzhoD' +
        'qLkKNReOlfOwDwaSrfrihmFKdqweQMD0IITNPENE0UReYa2aB6QDkkZnl6lX2rKCUnIR6PY0QGO1OLECHLPN8R5WjjKQAW5AX4Yl' +
        'HOmITkOxOr2N3dTeeFLgDmeTSmZ/kBaGq6uOpy43HbvLlOPcWruD2D6tIegYik8IcPG1L/LysrwKcqtjucl5MJwKvrX6cpmtgOc6' +
        'ZMpsyT8OQ739/L1ubzANRNu8Y274Ik74mTJy3+La0QIQQbw3G27Hkf0zQpcDn42oThA7yh6A/Bj5xspLE3muLs90lHwj00diesY0' +
        'Egi/goMRdAqcfJ1KRXrz/TguqxsSIAsu7gtyfP0ZbcGreF8qjwDp9f9COoayjJ4O68J4NdZzssbT5s76KlJ5GLuBQFR5pQfyBUIf' +
        'hORXHq/61Hj1najGhdm2SdzScSZ0WVJG4pCjLauc8akBBtO1zP1ubzqcMNEIlE2NfWmRLodjrwu0eeoLrczFTodOjQITadahmbEB' +
        'SFZ+pPE40mtscUnxttFBPmUS/6j15Zodsw2dnalipbs2YN6oRK2iMJTikSQerrGZZvXjCDVVPK0WSJcDjM7Y/8EO/s+WMUAvQ4nO' +
        'w5mwglit0ORNfIdj8vaVnq6+vxT6sFYHfrxVBkw96DqF4fMdOkPRLF63aR6Usf0V5/7WdYPXUiDjkRjT/x7HPEblmKpFrTYFuOuy' +
        'WWiHEURaH7o+MjtnUm47OGhgbUjISV2dfeRSQWp6Ojg6OOxKDjpsm53giaqmK2nE7LtXBBHR5VIRaL8eCqVfyxrQ89rzBtW1tCqv' +
        '2e1OBM98jJVWnSxEadbkTy0Df39tEWiXLg0CF8cxYAiVQ+apgIIajwD8955swZvnHnXfwjs4hA8ttxCVmUn83EZP6wY/8BpJyRb4' +
        '4CWmLZ69s6U+b2fDROa28fDZ3dxEWiy7hp0tqXsFzlBflpuf69bx91X11Ow6Iv4Z1WO2JKMaKQ2iwf91RfvHT487t7QRn5mqbfar' +
        'UPye+3NJ9nV30DIrm/DSCcvNfynGtOy7V245vk3vsoqjf9GRoIi7sWwNRML4sLgywqCCJLgp6eHh772c85njsB7yg5Sv/W6vVkDC' +
        'rfeKqVplMtOEM1qbKOpOWaOWUy5vaDCGkwt6RqyLo+qoi0QpYU57KiOoQywBN//5HV7JhUiydUNiqhIyn05Pk2yL2499tiBvrMeY' +
        'PaHu5MhOWZfj/hE8fwlE20Neh0sGytzccb6e3uRgjBunXrWHjHd9mSX44zVDZq2lsb8KfaGOlM5JCyvmTGJ0kSNfljC0wt3EML2m' +
        'WVh9b9ncoZM3ngrW303vZ1MqbOsIjYdKwRd1EIf0kpO/e8B8Ducx24Copw5Reyv8V6izgUmxubceUX4sovZPeOnQBs27efrLKJuP' +
        'ILeerFl2wLEfNf33566CW2EYlgxmPIztFjq6sEZ9PG5pKmASPfOV1tUAwpfqNgDMnGVQgjdoneJz7FJYSta4WaVw5omZ7OxwSsEI' +
        'KBgVGjKkm/2LRo1m8Qwpy/YdsREBMBVlZPmPvEwYYlQvBQOk5ZiNi8YNbqLc3n/4Yw9oDQ76oqefkrZYXLAOZv2G4CzMr2b358Zs' +
        '3nRhujvRcrf0etEKyUBN5it9MscTvNHKduAkWKJB5/4N0PFg/9xsCsVgRdmZoaz1CV1IxpkiBLU8nWVSVTl2sHfuNXlVuH8mTp2h' +
        'w7Y7R1yOOGyBbgUCXBPVWhPblOx/0vHTs1ZeOp1icNw1ArvO7lwPqh3wXd+jOlTr2pMx4v6miP3Y+Jb3Z2Bm5F+XVHLHq0ua/3qJ' +
        '3+L5kQYZoZQiRcYq8RbyvzOt+et2FHXAJipolDlovSffenBdNbgefnrn8nJAvpTgQ+hywRcGp/WV05cQvA/Nd31KT7dqwYz43oVY' +
        'lPhQAgMG0avsuOcXv0Yq/WsCg3+IFLlksydHX4a5D/EsYtZG3d9Ka1MPlSDubj4BNzRq54sBhVTVONYQL0xQ1mvLk7cWUfS6TBis' +
        '03zCsuREYNm2a0QwgcTxw8rrlg0MOiJLD+YCUNrvjWamtznvFryu/dijzoJtspS9TlZpoBTd1sh+eKCzm4dHJk/Y0zH76vOvRNr6' +
        'J095c/O2fKRxmK+uqTR4/fYYfnigvpx01FuS9ciMVS1+yne3qffWhq+dL3Fi+w9Vp61Qj5uPjECBm31Zrx2tYSp6zcLoRp3BTKfm' +
        '315Mr3L+XAxopxC3GoaonAfEwWgiLdtQiou4TjGjM+MVvrUyFXG/6/hBhCMoark4SwHdhdTtiyWibGaRMRjRqm+mJ90+S6DdtewD' +
        'RyEAKXLBOOxez9guwywpYQKWLsUhzKHkxmHe4M5wvEckTijmpqls/oNcx/AgiEIQ2zOpKEIRAMVw8gBDFpnKmzLSHvLKm7sHLbgc' +
        'UZTvVhr6YuE4ICpyQkSZJOxmLGyx90RJ8DWFwc/FVA0+8EONsbST2QNLVEmlfOLl3jUpSFObrG/vbOrnT9XJeTvarC43gEoLGrJ/' +
        '3D4jD4D2YwGf9XHX31AAAAAElFTkSuQmCC';

    // favicon SVG (data-URI, nada hospedado): quadrado arredondado rosa + "S" branca (legível a 16px)
    const SMG_FAVICON = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff62a8"/><stop offset="1" stop-color="#ff2e74"/></linearGradient></defs>' +
        '<rect width="64" height="64" rx="15" fill="url(#g)"/>' +
        '<text x="32" y="45" font-family="Arial,Helvetica,sans-serif" font-size="40" font-weight="800" fill="#fff" text-anchor="middle">S</text>' +
        '</svg>');
