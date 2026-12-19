    // core/06-helpers.js
    // Owns: shared helpers: URL/proxy decoding, text and title cleanup, fetchDoc/postForm, toast, sheet/modal/popover
    // registries (smgSheetOpen, smgModalOpen, smgPopover, wireSheetClose), dock buttons, pagination helpers, thumbnail cache.
    // Exposes: toast, smgPopover, smgSheetOpen/Close, smgModalOpen/Close, fetchDoc, postForm, absUrl, eachIn, onScrollRaf, makeLazyIO, trackObserver, releaseObserversIn, pagerMax, ...
    // Depends on: core/02-config, core/03-i18n, core/04-icons.
    // =========================================================
    // HELPERS: text / url
    // =========================================================

    function absUrl(u) {
        if (!u || !String(u).trim()) return '';
        try { return new URL(u, location.href).href; } catch (e) { return u; }
    }

    function cleanProxyString(str) {
        if (!str || typeof str !== 'string') return '';
        let s = str.trim().replace(/&amp;/g, '&');
        const cut = s.search(/["'<>\s]/);
        if (cut >= 0) s = s.slice(0, cut);
        return s.trim();
    }

    function isProxyUrl(url) {
        if (!url || typeof url !== 'string') return false;
        return /[\/?](goto\/link-confirmation|redirect\/?|link-proxy\/?|proxy\.php)/i.test(url);
    }

    function b64decode(s) {
        if (!s) return null;
        let str = String(s).trim();
        try { str = decodeURIComponent(str); } catch (e) {}
        str = str.replace(/-/g, '+').replace(/_/g, '/');
        while (str.length % 4) str += '=';
        for (const t of [str, s]) {
            try {
                const r = atob(t);
                if (r) {
                    try {
                        const utf8 = decodeURIComponent(escape(r));
                        if (utf8) return utf8;
                    } catch (e) {}
                    return r;
                }
            } catch (e) {}
        }
        return null;
    }

    function rawParam(href, key) {
        if (!href) return null;
        const cleanHref = String(href).replace(/&amp;/g, '&');
        const m = cleanHref.match(new RegExp('[?&]' + key + '=([^&#]+)'));
        if (m) {
            let val = m[1];
            try { val = decodeURIComponent(val); } catch (e) {}
            return cleanProxyString(val);
        }
        try {
            const u = new URL(cleanHref, location.href);
            const val = u.searchParams.get(key);
            return val ? cleanProxyString(val) : null;
        } catch (e) {}
        return null;
    }

    function decodeProxyHrefOnce(href) {
        if (!href || typeof href !== 'string') return null;
        const clean = cleanProxyString(href);
        let target = null;
        if (/\/goto\/link-confirmation/i.test(clean)) {
            target = rawParam(clean, 'url') || rawParam(clean, 'to');
        } else if (/\/redirect\/?/i.test(clean)) {
            target = rawParam(clean, 'to') || rawParam(clean, 'url') || rawParam(clean, 'link');
        } else if (/\/proxy\.php/i.test(clean)) {
            target = rawParam(clean, 'link') || rawParam(clean, 'url');
        } else if (/\/link-proxy\/?/i.test(clean)) {
            target = rawParam(clean, 'url') || rawParam(clean, 'link') || rawParam(clean, 'to');
        } else if (/[\/?](goto\/link-confirmation|redirect|link-proxy|proxy\.php)/i.test(clean)) {
            target = rawParam(clean, 'url') || rawParam(clean, 'to') || rawParam(clean, 'link');
        }
        if (!target) return null;
        target = cleanProxyString(target);
        if (/^https?:\/\//i.test(target) || isProxyUrl(target)) return target;
        const decoded = b64decode(target);
        if (decoded) {
            const cleanedDecoded = cleanProxyString(decoded);
            if (/^https?:\/\//i.test(cleanedDecoded) || isProxyUrl(cleanedDecoded)) return cleanedDecoded;
        }
        return null;
    }

    function decodeProxyHref(href) {
        if (!href || typeof href !== 'string' || !isProxyUrl(href)) return null;
        let current = href;
        for (let i = 0; i < 6; i++) {
            if (!isProxyUrl(current) && /^https?:\/\//i.test(current)) break;
            const next = decodeProxyHrefOnce(current);
            if (!next || next === current) break;
            current = next;
        }
        if (/^https?:\/\//i.test(current) && !isProxyUrl(current)) return current;
        return null;
    }

    // id de VÍDEO do turbo/saint numa URL (/embed/ID, /v/ID ou /ID). '' p/ outras páginas: /a/ID é álbum, não vídeo.
    function turboMediaId(url) {
        const m = String(url || '').match(/(?:turbo\.cr|saint2?\.(?:su|to|cr))\/(?:(embed|v)\/)?([a-zA-Z0-9_-]+)(\/[a-zA-Z0-9_-])?/i);
        if (!m || (!m[1] && m[3])) return '';
        return m[2];
    }

    function resolveProxyHref(href) {
        if (!href || typeof href !== 'string') return '';
        let trimmed = cleanProxyString(href);
        if (!trimmed) return '';
        trimmed = trimmed.replace(/^https?:\/\/(?:[a-z0-9-]+\.)?(saint2?\.(?:su|to|cr))\b/i, 'https://turbo.cr');
        const decoded = decodeProxyHref(trimmed);
        if (decoded && /^https?:/i.test(decoded) && !isProxyUrl(decoded)) {
            return decoded.replace(/^https?:\/\/(?:[a-z0-9-]+\.)?(saint2?\.(?:su|to|cr))\b/i, 'https://turbo.cr');
        }
        return trimmed;
    }

    function getBigUrl(url) {
        // imgbox NÃO segue a convenção .md/.th: thumb = thumbs2.imgbox.com/.../HASH_t.jpg,
        // original = images2.imgbox.com/.../HASH_o.jpg (o `_b` é um CROP quadrado, não serve). Sobe pro original.
        if (/\bimgbox\.com\//i.test(url) && /_t\.(?:jpe?g|png|gif|webp)(?:$|[?#])/i.test(url))
            return url.replace(/\/\/thumbs(\d*)\.imgbox\.com\//i, '//images$1.imgbox.com/').replace(/_t(\.(?:jpe?g|png|gif|webp))(?=$|[?#])/i, '_o$1');
        // pixhost: thumb = t{N}.pixhost.{tld}/thumbs/{gal}/{file}  →  full = img{N}.pixhost.{tld}/images/{gal}/{file}
        // TLD solto de propósito: o host migrou de .to pra .cc e a regra presa em .to deixava de subir
        // a imagem — o post ficava com a thumb de 150px e o link apontando pra página /show/.
        if (/\/\/t\d*\.pixhost\.[a-z.]+\/thumbs\//i.test(url))
            return url.replace(/\/\/t(\d*)\.pixhost\.([a-z.]+)\/thumbs\//i, '//img$1.pixhost.$2/images/');
        return url.replace('.md.', '.').replace('.th.', '.');
    }

    // inverso do getBigUrl: insere `.md.` antes da extensão → tier MÉDIO dos hosts que seguem a convenção
    // (imgbox/pixhost/…). Usado nos previews da galeria (tile = médio, perf; o feed abre o full no clique).
    // URL sem extensão de imagem reconhecida (ou que já é .md./.th.) volta intacta → quem usa cai no full por fallback.
    function getMedUrl(url) {
        if (!url || /\.(?:md|th)\./i.test(url)) return url;
        return url.replace(/(\.(?:jpe?g|png|gif|webp|avif|bmp))(\?|#|$)/i, '.md$1$2');
    }

    // copia texto pra área de transferência e chama done() no sucesso. A clipboard API falha em contexto
    // não-seguro/sem permissão → cai no textarea + execCommand('copy').
    function copyText(text, done) {
        const fallback = () => {
            try {
                const ta = document.createElement('textarea');
                ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
                document.body.appendChild(ta); ta.focus(); ta.select();
                document.execCommand('copy'); ta.remove(); done();
            } catch (e) {}
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
        else fallback();
    }

    // TOAST: confirmação curta e não bloqueante. Um único container (role=status, aria-live=polite)
    // empilha as mensagens no centro de baixo — acima da dock quando ela existe —, cada uma some
    // sozinha em ~2,5 s, e o hover pausa a contagem. kind: 'success' (padrão) | 'info' | 'error'.
    const TOAST_MS = 2500, TOAST_MAX = 4;
    function toast(msg, kind) {
        if (!msg || !document.body) return null;
        kind = kind === 'error' || kind === 'info' ? kind : 'success';
        let box = document.getElementById('smg-toasts');
        if (!box) {
            box = document.createElement('div');
            box.id = 'smg-toasts';
            box.className = 'smg-toasts';
            box.setAttribute('role', 'status');
            box.setAttribute('aria-live', 'polite');
            document.body.appendChild(box);
        }
        box.classList.toggle('is-over-dock', !!document.getElementById('smg-post-nav-wrapper'));
        const el = document.createElement('div');
        el.className = 'smg-toast smg-toast--' + kind;
        el.innerHTML = '<span class="smg-toast-ic">' + (kind === 'error' ? ICONS.warn : kind === 'info' ? ICONS.info : ICONS.shareDone) + '</span><span class="smg-toast-msg"></span>';
        el.querySelector('.smg-toast-msg').textContent = String(msg);
        const close = () => {
            if (el.classList.contains('is-out')) return;
            clearTimeout(el._smgT);
            el.classList.remove('is-in');
            el.classList.add('is-out');
            setTimeout(() => el.remove(), 220);
        };
        let left = TOAST_MS, started = 0;
        const arm = () => { started = Date.now(); el._smgT = setTimeout(close, left); };
        el.addEventListener('mouseenter', () => { clearTimeout(el._smgT); left = Math.max(600, left - (Date.now() - started)); });
        el.addEventListener('mouseleave', arm);
        box.appendChild(el);
        while (box.children.length > TOAST_MAX) box.firstElementChild.remove();
        requestAnimationFrame(() => el.classList.add('is-in'));
        arm();
        return el;
    }

    // tag comparável: minúscula, sem '#' nem espaço nas pontas
    function normalizeTag(s) {
        return (s || '').toLowerCase().replace(/^[#\s]+|[#\s]+$/g, '').trim();
    }

    const SEARCH_RESULT_TITLE = '.contentRow-title, .contentRow-header, h3, .structItem-title';
    const SEARCH_RESULT_BADGE = '.labelLink, .label, .prefix, [class*="label--"], [class*="prefix--"], .tagItem, a[href*="/tags/"]';

    function searchSocialHandle(str) {
        if (!str) return '';
        let s = str.trim();
        const m = s.match(/(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|threads\.net|twitter\.com|x\.com|tiktok\.com|onlyfans\.com|fansly\.com|patreon\.com|t\.me|telegram\.me|youtube\.com|reddit\.com\/(?:user|u))\/(?:@)?([a-zA-Z0-9_.-]+)/i);
        if (m && m[1]) {
            s = m[1];
        } else if (/^@([a-zA-Z0-9_.-]+)$/.test(s)) {
            s = s.slice(1);
        }
        return s.replace(/[/?#].*$/, '').replace(/[/]$/, '').trim();
    }

    function forumSearchAction() {
        const action = document.querySelector('form[data-xf-init="quick-search"]')?.getAttribute('action');
        if (!action) return '/search/search';
        try {
            const base = document.querySelector('base[href]') ? document.baseURI : new URL('/', location.href);
            const url = new URL(action, base);
            if (url.origin === location.origin && /\/search\/search\/?$/.test(url.pathname)) return url.pathname;
        } catch {}
        return '/search/search';
    }

    function flexibleSearchKeywords(text, prefix) {
        return [...new Set(searchWords(searchSocialHandle(text)))].map(word =>
            prefix && word.length >= 3 ? word + '*' : word).join(' OR ');
    }

    function searchWords(text) {
        return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    }

    function searchTitleLink(row) {
        const sections = ['.contentRow-title', '.structItem-title', 'h3', '.contentRow-header', '.contentRow-main'];
        for (const selector of sections) {
            const section = row.matches(selector) ? row : row.querySelector(selector);
            if (!section) continue;
            const links = section.matches('a[href]') ? [section] : section.querySelectorAll('a[href]');
            const title = Array.from(links).find(link => !link.matches('.username, .avatar, ' + SEARCH_RESULT_BADGE) &&
                !link.closest('.contentRow-snippet, .contentRow-minor, .contentRow-extra'));
            if (title) return title;
        }
        return null;
    }

    function searchTitleText(link) {
        if (!link) return '';
        const clone = link.cloneNode(true);
        clone.querySelectorAll(SEARCH_RESULT_BADGE).forEach(el => el.remove());
        return clone.textContent.replace(/\s+/g, ' ').trim();
    }

    function searchBadgeKey(value) {
        return normalizeTag(value).replace(/^[\[\]\s]+|[\[\]\s]+$/g, '').replace(/\s+/g, ' ');
    }

    // Match tiers first, then term coverage and title length. Equal scores keep server order.
    function orderSearchResults(rows, query, options) {
        const phrase = query.join(' ');
        const compact = query.join('');
        const terms = [...new Set(query)];
        if (!terms.length) return rows;
        const scored = rows.map(row => {
            const words = searchWords(row.title);
            const title = words.join(' ');
            const whole = terms.filter(term => words.includes(term)).length;
            const matched = terms.filter(term => words.some(word =>
                word === term || (options.prefix && term.length >= 3 && word.startsWith(term)))).length;
            const exact = title === phrase;
            const joinedMatch = (words.length === 1 || query.length === 1) && words.join('') === compact;
            const partial = terms.some(term => term.length >= 3 && words.some(word => word.includes(term)));
            const tier = exact ? 7 : joinedMatch ? 6 : (' ' + title + ' ').includes(' ' + phrase + ' ') ? 5
                : whole === terms.length ? 4 : matched === terms.length ? 3 : matched ? 2 : partial ? 1 : 0;
            return { row, tier, whole, matchesTitle: exact || joinedMatch || matched === terms.length, matched, length: words.length };
        }).filter(entry => !options.titles || entry.matchesTitle);
        if (!options.date) {
            scored.sort((a, b) => b.tier - a.tier || b.whole - a.whole || b.matched - a.matched ||
                (a.tier >= 2 ? a.length - b.length : 0));
        }
        return scored.map(entry => entry.row);
    }

    // posição do 1º padrão que casa com o texto (ordem de prioridade); 999 = nenhum
    function getPatternOrder(patterns, text) {
        for (let i = 0; i < patterns.length; i++) {
            if (patterns[i].test(text)) return i;
        }
        return 999;
    }

    function cleanText(text) {
        return text.replace('.md', '').replace('.th', '');
    }

    function canonicalThreadPath(str) {
        if (!str) return '';
        try {
            const u = new URL(str, location.href);
            let p = u.pathname;
            p = p.replace(/\/(unread|latest|page-\d+|post-\d+).*$/, '').replace(/\/+$/, '') + '/';
            return p;
        } catch (e) {
            return (str || '').replace(/\/(unread|latest|page-\d+|post-\d+).*$/, '').replace(/\/+$/, '') + '/';
        }
    }

    // <time> do XF → epoch em segundos (data-timestamp/data-time; senão o ISO do datetime). 0 se não houver.
    function timeTs(t) {
        if (!t) return 0;
        const ts = parseInt(t.getAttribute('data-timestamp') || t.getAttribute('data-time') || '0', 10) || 0;
        if (ts) return ts;
        const ms = Date.parse(t.getAttribute('datetime') || '');
        return isNaN(ms) ? 0 : Math.floor(ms / 1000);
    }

    function structItemTs(it) {
        if (!it || !it.querySelector) return 0;
        return timeTs(it.querySelector('.structItem-latestDate, .structItem-cell--latest time, .structItem-latestDate time, .structItem-cell--latest .u-dt'));
    }

    const KNOWN_XF_PREFIXES = {
        'oficial': 'label label--green',
        'trans': 'label label--trans',
        'femboy': 'label label--trans',
        'ftm': 'label label--misc',
        'mtf': 'label label--misc',
        'post-op': 'label label--misc',
        'vtuber': 'label label--vtuber',
        'asmr': 'label label--asmr',
        'celeb': 'label label--celeb',
        'patreon': 'label label--patreon',
        'twitch': 'label label--twitch',
        'youtube': 'label label--youtube',
        'kick': 'label label--kick',
        'onlyfans': 'label label--onlyfans',
        'tiktok': 'label label--tiktok',
        'instagram': 'label label--insta',
        'insta': 'label label--insta',
        'professional sites': 'label label--professional-modelling-sites',
        'manyvids': 'label label--manyvids',
        'reddit': 'label label--reddit',
        'fantrie': 'label label--fantrie',
        'fanfix': 'label label--fanfix',
        'boosty': 'label label--boosty',
        'cam girls': 'label label--camgirls',
        'camgirls': 'label label--camgirls',
        'gumroad': 'label label--gumroad',
        'snapchat': 'label label--snapchat',
        '𝕏': 'label label--x',
        'x': 'label label--x',
        'fansly': 'label label--fansly',
        'xxx': 'label label--xxx',
        'tumblr': 'label label--asian',
        'pornhub': 'label label--pornhub',
        'cosplay': 'label label--cosplay',
        'asian': 'label label--NEWasian',
        'indian': 'label label--NEWasian',
        't h i c c': 'label label--thicc',
        'thicc': 'label label--thicc',
        'h u n g': 'label label--thicc',
        'hung': 'label label--thicc',
        'bbw': 'label label--thicc',
        'milf': 'label label--thicc',
        'petite': 'label label--thicc',
        'teen': 'label label--asian',
        'ebony': 'label label--asian',
        'latina': 'label label--asian',
        'feet': 'label label--asian',
        'retired': 'label label--misc',
        // Novos Mapeados
        'passes': 'label label--passes',
        'playboy': 'label label--playboy',
        'kofi': 'label label--kofi',
        'ko-fi': 'label label--kofi',
        'fantia': 'label label--fantia',
        'jvid': 'label label--jvid',
        'afreecatv': 'label label--afreecatv',
        'afreeca tv': 'label label--afreecatv',
        'afreecaᵀⱽ': 'label label--afreecatv',
        'twitter': 'label label--twitter',
        'pixiv': 'label label--twitter',
        'request': 'label label--requests',
        'requests': 'label label--requests',
        'brasil': 'label label--brazil',
        'brazil': 'label label--brazil',
        'brasileiras': 'label label--brazil',
        'brasileira': 'label label--brazil',
        'hentai': 'label label--hentai',
        'doujin': 'label label--hentai',
        'doujinshi': 'label label--hentai',
        '3d': 'label label--3d',
        'ai': 'label label--ai',
        'ai audio': 'label label--ai',
        'privacy': 'label label--privacylogo',
        'xvideos': 'label label--xvideoslogo',
        // Países Asiáticos
        'japan': 'label label--japan',
        'japão': 'label label--japan',
        'japao': 'label label--japan',
        'korea': 'label label--korea',
        'coréia': 'label label--korea',
        'coreia': 'label label--korea',
        'south korea': 'label label--korea',
        'china': 'label label--china',
        'thailand': 'label label--thailand',
        'tailândia': 'label label--thailand',
        'tailandia': 'label label--thailand',
        'philippines': 'label label--philippines',
        'filipinas': 'label label--philippines',
        'indonesia': 'label label--indonesia',
        'indonésia': 'label label--indonesia',
        'taiwan': 'label label--taiwan',
        'vietnam': 'label label--vietnam',
        'vietnã': 'label label--vietnam',
        'vietna': 'label label--vietnam',
        'hong kong': 'label label--hong_kong',
        'hong_kong': 'label label--hong_kong',
        'hongkong': 'label label--hong_kong',
        'singapore': 'label label--singapore',
        'singapura': 'label label--singapore',
        'malaysia': 'label label--malaysia',
        'malásia': 'label label--malaysia',
        'malasia': 'label label--malaysia',
    };

    function extractRowBadges(row) {
        if (!row) return [];
        const badges = [];
        const seen = new Set();
        // 1. Prefixes / Labels nativos (ignora container labelLink pra pegar o span interno com a classe real)
        row.querySelectorAll('.label, .prefix, [class*="label--"], [class*="prefix--"]').forEach(el => {
            if (el.classList.contains('labelLink') && el.querySelector('.label, .prefix')) return;
            if (el.closest('.smg-thead-tags')) return;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            const k = txt.toLowerCase();
            if (txt && txt.length > 0 && txt.length < 40 && !seen.has(k)) {
                seen.add(k);
                let cls = KNOWN_XF_PREFIXES[k] || Array.from(el.classList).filter(c => !c.startsWith('smg-') && c !== 'labelLink').join(' ');
                if (!cls.includes('label')) cls = 'label ' + cls;
                badges.push({ name: txt, type: 'prefix', className: cls, style: el.getAttribute('style') || '' });
            }
        });
        // 2. Tags (#tag, .tagItem, a[href*="/tags/"])
        row.querySelectorAll('.tagItem, a[href*="/tags/"], .structItem-tags a, .tagList a').forEach(el => {
            if (el.closest('.smg-thead-tags')) return;
            const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
            const txt = raw.replace(/^#/, '').trim();
            const k = txt.toLowerCase();
            if (txt && txt.length > 0 && txt.length < 40 && !seen.has(k)) {
                seen.add(k);
                badges.push({ name: txt, type: 'tag', className: 'tagItem', style: '' });
            }
        });
        return badges;
    }

    function extractCleanTitleAndPrefixes(rootEl, fallbackTitle) {
        if (!rootEl) return { title: fallbackTitle || '', prefixesHtml: '' };
        const clone = rootEl.cloneNode(true);
        // Remove avisos injetados, botões de ação e scripts
        clone.querySelectorAll('.smg-notices, .smg-notices-collapse, .smg-thead-controls, .smg-thead-actions, .p-title-pageAction, .button, .action, .menu, .contentRow-badge, .contentRow-extra, .contentRow-actions, .tagList, .js-tagList, .p-title-tagList, .tagList-icon, .structItem-tags, script, style, noscript').forEach(el => el.remove());

        const PREFIX_SEL = 'a.labelLink, .label, .prefix, [class*="label--"], [class*="prefix"]';
        const seenTexts = new Set();
        const cleanLabels = [];
        clone.querySelectorAll(PREFIX_SEL).forEach(el => {
            // Se o elemento estiver dentro de outro label correspondente, ignora
            if (el.parentElement && el.parentElement.closest(PREFIX_SEL)) return;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!txt || seenTexts.has(txt.toLowerCase())) {
                el.remove();
                return;
            }
            seenTexts.add(txt.toLowerCase());
            cleanLabels.push(el.cloneNode(true));
            el.remove();
        });
        const prefixesHtml = cleanLabels.map(l => l.outerHTML).join(' ');
        let title = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        // Remove prefixos acidentais ou ações vazadas
        title = title.replace(/^(?:Post in thread\s*|Mensagem no tópico\s*|Post no tópico\s*|Mensagem\s*|Tópico\s*|Thread\s*|Edit\s*|Editar\s*)+/i, '')
                     .replace(/Avisos.*$/i, '')
                     .replace(/\s+Tags\s+Tags\b[\s\S]*$/i, '')
                     .replace(/^['"‘’“”]+|['"‘’“”]+$/g, '')
                     .trim();
        return { title: title || fallbackTitle || '', prefixesHtml: prefixesHtml };
    }

    const PREFIX_CATEGORY_MAP = {
        // Brasileiras
        'brasil': 'Brasileiras', 'brazil': 'Brasileiras', 'brasileiras': 'Brasileiras', 'brasileira': 'Brasileiras',
        // Sites & Plataformas
        'onlyfans': 'Sites & Plataformas', 'fansly': 'Sites & Plataformas', 'patreon': 'Sites & Plataformas',
        'tiktok': 'Sites & Plataformas', 'instagram': 'Sites & Plataformas', 'insta': 'Sites & Plataformas',
        'twitch': 'Sites & Plataformas', 'youtube': 'Sites & Plataformas', 'kick': 'Sites & Plataformas',
        'reddit': 'Sites & Plataformas', 'snapchat': 'Sites & Plataformas', 'x': 'Sites & Plataformas',
        '𝕏': 'Sites & Plataformas', 'twitter': 'Sites & Plataformas', 'manyvids': 'Sites & Plataformas',
        'fanfix': 'Sites & Plataformas', 'fantrie': 'Sites & Plataformas', 'boosty': 'Sites & Plataformas',
        'gumroad': 'Sites & Plataformas', 'cam girls': 'Sites & Plataformas', 'camgirls': 'Sites & Plataformas',
        'pornhub': 'Sites & Plataformas', 'xxx': 'Sites & Plataformas', 'tumblr': 'Sites & Plataformas',
        'professional sites': 'Sites & Plataformas', 'passes': 'Sites & Plataformas', 'playboy': 'Sites & Plataformas',
        'kofi': 'Sites & Plataformas', 'ko-fi': 'Sites & Plataformas', 'fantia': 'Sites & Plataformas',
        'jvid': 'Sites & Plataformas', 'afreecatv': 'Sites & Plataformas', 'afreeca tv': 'Sites & Plataformas',
        'afreecaᵀⱽ': 'Sites & Plataformas', 'pixiv': 'Sites & Plataformas', 'privacy': 'Sites & Plataformas',
        'xvideos': 'Sites & Plataformas',
        // Trans
        'trans': 'Trans', 'femboy': 'Trans', 'ftm': 'Trans', 'mtf': 'Trans', 'post-op': 'Trans', 'trap': 'Trans',
        // Animação & Arte
        'hentai': 'Animação & Arte', 'doujin': 'Animação & Arte', 'doujinshi': 'Animação & Arte',
        '3d': 'Animação & Arte', 'ai': 'Animação & Arte', 'ai audio': 'Animação & Arte',
        // Gênero e Tipo
        'cosplay': 'Gênero e Tipo', 'asian': 'Gênero e Tipo', 'indian': 'Gênero e Tipo',
        't h i c c': 'Gênero e Tipo', 'thicc': 'Gênero e Tipo', 'h u n g': 'Gênero e Tipo', 'hung': 'Gênero e Tipo',
        'bbw': 'Gênero e Tipo', 'milf': 'Gênero e Tipo', 'petite': 'Gênero e Tipo', 'teen': 'Gênero e Tipo',
        'ebony': 'Gênero e Tipo', 'latina': 'Gênero e Tipo', 'feet': 'Gênero e Tipo', 'retired': 'Gênero e Tipo',
        // Países Asiáticos
        'japan': 'Países Asiáticos', 'japão': 'Países Asiáticos', 'japao': 'Países Asiáticos',
        'korea': 'Países Asiáticos', 'coréia': 'Países Asiáticos', 'coreia': 'Países Asiáticos', 'south korea': 'Países Asiáticos',
        'china': 'Países Asiáticos',
        'thailand': 'Países Asiáticos', 'tailândia': 'Países Asiáticos', 'tailandia': 'Países Asiáticos',
        'philippines': 'Países Asiáticos', 'filipinas': 'Países Asiáticos',
        'indonesia': 'Países Asiáticos', 'indonésia': 'Países Asiáticos',
        'taiwan': 'Países Asiáticos',
        'vietnam': 'Países Asiáticos', 'vietnã': 'Países Asiáticos', 'vietna': 'Países Asiáticos',
        'hong kong': 'Países Asiáticos', 'hong_kong': 'Países Asiáticos', 'hongkong': 'Países Asiáticos',
        'singapore': 'Países Asiáticos', 'singapura': 'Países Asiáticos',
        'malaysia': 'Países Asiáticos', 'malásia': 'Países Asiáticos', 'malasia': 'Países Asiáticos',
        // Criadores & Mídia
        'vtuber': 'Criadores & Mídia', 'asmr': 'Criadores & Mídia', 'celeb': 'Criadores & Mídia',
        // Outros & Tags
        'oficial': 'Outros & Tags', 'request': 'Outros & Tags', 'requests': 'Outros & Tags'
    };

    function getBadgeCategory(name, type) {
        if (type === 'tag') return 'Outros & Tags';
        const k = (name || '').toLowerCase().trim();
        return PREFIX_CATEGORY_MAP[k] || 'Outros & Tags';
    }

    // =========================================================
    // HELPERS: dom
    // =========================================================

    // estado de "seguindo" SEM depender de idioma: a label atual === data-sk-unwatch ⇒ seguindo
    // (o XF alterna o texto do botão entre data-sk-watch e data-sk-unwatch; comparamos com o attr)
    function smgIsWatching(w) {
        if (!w) return false;
        const label = ((w.querySelector('.button-text') || w).textContent || '').trim().toLowerCase();
        const un = (w.getAttribute('data-sk-unwatch') || '').trim().toLowerCase();
        return !!un && label === un;
    }

    function waitForElement(selector, timeout = 5000) {
        return new Promise(resolve => {
            const existing = document.querySelector(selector);

            if (existing) {
                resolve(existing);
                return;
            }

            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);

                if (el) {
                    observer.disconnect();
                    resolve(el);
                }
            });

            observer.observe(document.body, { childList: true, subtree: true });

            setTimeout(() => {
                observer.disconnect();
                resolve(null);
            }, timeout);
        });
    }

    // cabeçalhos de PREFETCH: o fórum marca o alerta como lido em qualquer GET normal da thread;
    // buscas em segundo plano (sync da timeline, posts salvos) não podem consumir a notificação.
    const XF_PREFETCH_HEADERS = { 'X-Moz': 'prefetch', 'X-Purpose': 'prefetch', 'Purpose': 'prefetch' };

    // GET same-origin → parseia a resposta HTML num Document. `opts` passam direto pro fetch:
    // alguns callers OMITEM X-Requested-With de propósito (querem a página inteira, não o parcial
    // AJAX do XF); outros mandam (querem o parcial). O .text()→parse é que era repetido em toda parte.
    function fetchDoc(url, opts) {
        return fetch(url, opts)
            .then(r => {
                if (r.status === 429) {
                    const retryHeader = r.headers && r.headers.get ? r.headers.get('Retry-After') : null;
                    const retrySec = parseInt(retryHeader || '0', 10) || 0;
                    riverHandle429(retrySec);
                    return null;
                }
                if (!r.ok) return null;
                return r.text().then(html => {
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    // onde o servidor parou depois de um redirect (/posts/N, /threads/x/latest → .../page-9)
                    if (r.redirected && r.url) doc.smgLandedUrl = r.url;
                    return doc;
                });
            })
            .catch(err => {
                console.warn('[SMG] Erro de rede em fetchDoc:', err);
                return null;
            });
    }

    // monta um <form> POST oculto com os campos [nome, valor] e submete (navega p/ o resultado).
    // usado pela busca e pelo filtro da listagem — ambos POSTam pro endpoint nativo do XenForo.
    function postForm(action, fields) {
        const f = document.createElement('form');
        f.method = 'post';
        f.action = action;
        f.style.display = 'none';
        fields.forEach(([n, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = n; i.value = v; f.appendChild(i); });
        document.body.appendChild(f);
        f.submit();
    }

    // href "seguro": neutraliza esquemas perigosos (javascript:/data:/vbscript:) vindos de href lidos
    // da página, deixando passar http(s)/relativo/âncora. Defesa contra href poisoned (servidor comprometido/XSS armazenado).
    function safeHref(url) {
        return /^\s*(javascript|data|vbscript):/i.test(url || '') ? '#' : (url || '#');
    }

    // Normaliza o escopo de um pass incremental. O observer pode entregar um pai e vários filhos na
    // mesma leva; manter todos faz a mesma subárvore ser percorrida repetidamente. A raiz mais externa
    // cobre os descendentes e, portanto, torna o custo previsível mesmo quando o XF injeta lotes aninhados.
    function normalizeRoots(roots) {
        const mark = res => { res._normalized = true; return res; };
        if (!roots) return mark([document.body]);
        if (roots._normalized) return roots;
        const raw = roots.nodeType ? [roots] : Array.from(roots);
        if (raw.length <= 1) return mark(raw[0] && raw[0].nodeType === 1 ? [raw[0]] : []);
        if (raw.some(r => r === document.body || r === document.documentElement)) return mark([document.body]);
        const valid = raw.filter(root => root && root.nodeType === 1);
        const depthMap = new Map();
        const depthOf = node => {
            let d = depthMap.get(node);
            if (d !== undefined) return d;
            d = 0;
            for (let p = node.parentElement; p; p = p.parentElement) d++;
            depthMap.set(node, d);
            return d;
        };
        valid.sort((a, b) => depthOf(a) - depthOf(b));
        const result = [];
        valid.forEach(root => {
            if (result.some(parent => parent === root || parent.contains(root))) return;
            result.push(root);
        });
        return mark(result);
    }

    // roda fn em cada elemento que casa `selector` DENTRO dos roots dados (incluindo cada root, se ele
    // mesmo casar). Também considera o ancestral que contém uma mutação: se um span novo foi inserido
    // dentro de um card, o card ainda pode ser o dono do pass. `seen` fecha a última possibilidade de
    // duplicação quando dois seletores/raízes apontam para o mesmo elemento.
    function eachIn(roots, selector, fn) {
        const seen = new Set();
        normalizeRoots(roots).forEach(root => {
            if (root !== document.body && root !== document.documentElement) {
                const ancestor = root.closest && root.closest(selector);
                if (ancestor && !seen.has(ancestor)) { seen.add(ancestor); fn(ancestor); }
            }
            if (root.matches && root.matches(selector) && !seen.has(root)) { seen.add(root); fn(root); }
            root.querySelectorAll(selector).forEach(node => {
                if (seen.has(node)) return;
                seen.add(node);
                fn(node);
            });
        });
    }

    // listener de scroll throttled por requestAnimationFrame (no máx 1 fn por frame; passive).
    // o flag de "já agendado" fica encapsulado aqui (era repetido na dock/topbar/scroll infinito).
    // Devolve o unsubscribe: quem vive só enquanto a página vive (scroll infinito) solta no soft-nav.
    function onScrollRaf(fn) {
        let tick = false;
        const onScroll = () => {
            if (tick) return;
            tick = true;
            requestAnimationFrame(() => { tick = false; fn(); });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }

    // =========================================================
    // HELPERS: ui builders
    // =========================================================

    // base dos botões da dock: <button> ou <a> com o MESMO visual (id · classe · tamanho · ícone · tooltip).
    function makeDockEl(tag, { id, icon, label = '', fontSize = 20 }) {
        const el = document.createElement(tag);
        el.id = id;
        if (tag === 'button') el.type = 'button';
        el.className = 'smg-nav-btn';
        el.style.setProperty('--smg-btn-fs', fontSize + 'px');

        // icon-only: label vira tooltip (data-label) + aria-label + title
        if (label) {
            label = i18n(label);
            el.dataset.label = label;
            el.setAttribute('aria-label', label);
            el.setAttribute('title', label);
        }

        const ico = document.createElement('span');
        ico.className = 'smg-nav-ico';
        ico.innerHTML = icon;
        el.appendChild(ico);

        return el;
    }
    function makeDockButton(opts) { return makeDockEl('button', opts); }
    // botão que é link de navegação (mesmo visual da dock, mas <a>)
    function makeDockLink(opts) { const a = makeDockEl('a', opts); a.href = opts.href; return a; }

    function setBtnIcon(btn, icon) {
        const ico = btn.querySelector('.smg-nav-ico');
        if (ico) ico.innerHTML = icon;
    }

    // atualiza o tooltip/aria/title
    function setBtnLabel(btn, label) {
        if (!btn) return;
        label = i18n(label);
        btn.dataset.label = label;
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
    }

    function makeDivider() {
        const divider = document.createElement('div');
        divider.className = 'smg-nav-divider';
        return divider;
    }

    function makeGroup(...buttons) {
        const group = document.createElement('div');
        group.className = 'smg-nav-group';
        buttons.filter(Boolean).forEach(btn => group.appendChild(btn));
        return group;
    }

    // ordenação como controle SEGMENTADO (Data | Reações): as duas opções sempre visíveis e a atual acesa,
    // em vez de um rótulo que só muda de cor. Continua sendo UM botão (o clique alterna); o dono do botão
    // ignora o clique no segmento que já está ativo (sortSegClickIsNoop).
    function makeSortSegments(btn) {
        btn.classList.remove('smg-nav-labeled');
        btn.classList.add('smg-sort-seg');
        const old = btn.querySelector('.smg-nav-btn-text');
        if (old) old.remove();
        const segs = document.createElement('span');
        segs.className = 'smg-sort-segs';
        segs.innerHTML =
            '<span class="smg-sort-opt" data-sort="date"><span class="smg-sort-ic">' + ICONS.sortDate + '</span><span class="smg-sort-txt"></span></span>' +
            '<span class="smg-sort-opt" data-sort="reactions"><span class="smg-sort-ic">' + ICONS.flame + '</span><span class="smg-sort-txt"></span></span>';
        segs.querySelector('[data-sort="date"] .smg-sort-txt').textContent = i18n('Date');
        segs.querySelector('[data-sort="reactions"] .smg-sort-txt').textContent = i18n('Reactions');
        btn.appendChild(segs);
    }
    function setSortSegments(btn, isDate) {
        if (btn) btn.dataset.sort = isDate ? 'date' : 'reactions';
    }
    function sortSegClickIsNoop(e, isDate) {
        const opt = e && e.target && e.target.closest ? e.target.closest('.smg-sort-opt') : null;
        return !!opt && opt.dataset.sort === (isDate ? 'date' : 'reactions');
    }

    // arrastar pra baixo fecha (bottom sheets / modais mobile). Engata SÓ no topo (~64px = grip/header) → não
    // conflita com o scroll do conteúdo. isActive() opcional gate (ex.: só quando o sheet está aberto + mobile).
    // DRAWER (drawer: { isFull, setFull }): duas alturas, metade e cheia (classe .is-full no CSS). O arrasto muda a
    // altura ao vivo; ao soltar encaixa na mais próxima, e abaixo da metade vira o arrasto de fechar de sempre.
    const DRAWER_HALF = 0.58;   // fração da tela na altura "metade" — igual ao --smg-drawer-half do CSS (58dvh)
    function addSwipeClose(panel, closeFn, isActive, drawer) {
        if (!panel || typeof closeFn !== 'function') return;
        let y0 = 0, dy = 0, h0 = 0, drag = false;
        const viewportHeight = () => window.visualViewport?.height || window.innerHeight;
        const halfH = () => Math.round(viewportHeight() * (drawer?.startRatio || DRAWER_HALF));
        const fullH = () => viewportHeight() - (drawer?.startRatio ? 0 : 12);
        panel.addEventListener('touchstart', e => {
            drag = false;
            if (e.touches.length !== 1) return;
            if (isActive && !isActive()) return;
            const r = panel.getBoundingClientRect();
            if (e.touches[0].clientY - r.top > 64) return;   // toque fora da zona do grip/header → deixa o scroll rolar
            drag = true; y0 = e.touches[0].clientY; dy = 0; h0 = r.height;
            panel.style.transition = 'none';
        }, { passive: true });
        panel.addEventListener('touchmove', e => {
            if (!drag) return;
            dy = e.touches[0].clientY - y0;
            if (!drawer) { if (dy > 0) panel.style.transform = 'translateY(' + dy + 'px)'; return; }
            const h = h0 - dy, half = halfH();
            if (h >= half) { panel.style.height = Math.min(h, fullH()) + 'px'; panel.style.transform = ''; }
            else { panel.style.height = half + 'px'; panel.style.transform = 'translateY(' + (half - h) + 'px)'; }
        }, { passive: true });
        panel.addEventListener('touchend', () => {
            if (!drag) return;
            drag = false;
            panel.style.transition = '';
            panel.style.transform = '';
            panel.style.height = '';
            if (!drawer) { if (dy > 90) closeFn(); return; }   // passou do limiar → fecha (a transição do CSS leva pro translateY(100%))
            const h = h0 - dy, half = halfH();
            if (h < half - 90) { closeFn(); return; }
            drawer.setFull(h > (half + fullH()) / 2);
        });
    }

    // ---- bottom sheets (mobile): abrir/fechar com as garantias que faltavam ----
    // Cada sheet fazia só classList.add('open'), e faltavam as duas coisas que um bottom sheet
    // precisa ter no celular:
    //   • TRAVA DO FUNDO — sem ela a página atrás rolava junto (o arrasto no sheet e o toque no
    //     scrim iam pro documento), e ao fechar você voltava num lugar diferente de onde estava.
    //     A trava é position:fixed + top negativo, não overflow:hidden: no Safari iOS o
    //     overflow:hidden no html é ignorado quando já existe scroll em curso.
    //   • BOTÃO VOLTAR — com o sheet aberto, o "voltar" do Android saía da página. Empurramos um
    //     estado no history por abertura; o popstate fecha o sheet no lugar de navegar. Quem
    //     fecha por gesto/scrim consome esse estado (history.back) pra não deixar lixo.
    // Os três sheets (opções da dock, discover/conta, alertas) passam por aqui.
    const smgSheets = { open: [], scrollY: 0, locks: 0, backEchoes: [] };
    // trava/destrava contadas: o modal de busca também usa (ele não é um .smg-sheet, mas no
    // mobile é um bottom sheet igual) e sobreposições não podem destravar uma à outra
    function smgLockScroll() {
        if (smgSheets.locks++) return;
        smgSheets.scrollY = window.scrollY || window.pageYOffset || 0;
        document.body.style.top = (-smgSheets.scrollY) + 'px';
        document.documentElement.classList.add('smg-sheet-lock');
    }
    function smgUnlockScroll() {
        if (!smgSheets.locks || --smgSheets.locks) return;
        document.documentElement.classList.remove('smg-sheet-lock');
        document.body.style.top = '';
        window.scrollTo(0, smgSheets.scrollY);       // devolve exatamente onde estava
    }
    // MODAL (bottom sheet, busca e rail de alertas no celular): UM mecanismo. Abrir trava o fundo e
    // empurra um estado no history; o "voltar" fecha o modal do topo; fechar por gesto/scrim/Esc
    // consome o estado (history.back). key = o elemento; onPop = como a UI fecha quando o voltar chega.
    // fromPop/fromNav: quem já mexeu no history (popstate, navegação) não pode dar outro back.
    const smgModalIsOpen = key => smgSheets.open.some(m => m.key === key);
    function smgModalOpen(key, onPop, replaceKey) {
        if (!key || smgModalIsOpen(key)) return;
        const top = smgSheets.open[smgSheets.open.length - 1];
        if (top && top.key === replaceKey) {
            // Reuse the history entry when the options sheet opens the settings dialog.
            smgSheets.open[smgSheets.open.length - 1] = { key, onPop };
            return;
        }
        smgLockScroll();
        smgSheets.open.push({ key, onPop });
        try { history.pushState({ smgSheet: true }, ''); } catch (e) {}
    }
    function smgModalClose(key, fromPop) {
        const i = smgSheets.open.findIndex(m => m.key === key);
        if (i === -1) return false;                 // já fechado → nada a desfazer (corta o eco do popstate)
        smgSheets.open.splice(i, 1);
        smgUnlockScroll();
        // O eco desse history.back() chega depois; guarde a URL de origem para não confundi-lo com Voltar.
        if (!fromPop) {
            const href = location.href;
            smgSheets.backEchoes.push(href);
            try { history.back(); } catch (e) { smgSheets.backEchoes.pop(); }
        }
        return true;
    }
    function smgCloseModalsForNavigation() {
        let closed = 0;
        while (smgSheets.open.length) {
            const top = smgSheets.open[smgSheets.open.length - 1];
            if (!smgModalClose(top.key, true)) break;
            if (typeof top.onPop === 'function') top.onPop();
            closed++;
        }
        return closed;
    }
    function smgSheetOpen(sheet, replaceSheet) {
        if (!sheet || smgModalIsOpen(sheet)) return;
        replaceSheet?.classList.remove('open');
        sheet.classList.remove('is-full');
        smgModalOpen(sheet, () => sheet.classList.remove('open'), replaceSheet);
        sheet.classList.add('open');
    }
    function smgSheetClose(sheet, fromPop) {
        if (smgModalClose(sheet, fromPop)) sheet.classList.remove('open');
    }
    function smgHandleModalPopstate() {
        // A UI fecha antes de history.back() entregar seu popstate. Correlacione o eco pela
        // URL para não consumir um Voltar real que chegue primeiro; se a URL mudou, esse
        // evento já é navegação do usuário e não deve ser descartado.
        const echo = smgSheets.backEchoes.indexOf(location.href);
        if (echo !== -1) { smgSheets.backEchoes.splice(0, echo + 1); return true; }
        smgSheets.backEchoes.length = 0;
        const top = smgSheets.open[smgSheets.open.length - 1];
        if (top && smgModalClose(top.key, true)) top.onPop();
        return false;
    }

    // POPOVER: UM registro pra fechar clicando fora, no Esc e reposicionar no scroll. Cada popover
    // diz o que é "dentro" (elementos ou função), como fechar e se está aberto. Exceções por opção:
    // escape:false (quem trata o Esc em cascata), place() (posição fixa que segue o scroll),
    // alive() (popover de uma página que o soft-nav trocou sai do registro e chama onDispose).
    const smgPopovers = new Set();
    function smgPopInside(p, t) {
        return typeof p.inside === 'function' ? !!p.inside(t) : (p.inside || []).some(el => el && el.contains(t));
    }
    function smgPopPrune() {
        smgPopovers.forEach(p => { if (p.alive && !p.alive()) { smgPopovers.delete(p); if (p.onDispose) p.onDispose(); } });
    }
    function smgPopover(entry) {
        if (!smgPopovers.size) {
            document.addEventListener('click', e => {
                smgPopPrune();
                smgPopovers.forEach(p => { if (p.isOpen() && !smgPopInside(p, e.target)) p.close(); });
            }, true);
            document.addEventListener('keydown', e => {
                if (e.key !== 'Escape') return;
                smgPopovers.forEach(p => { if (p.escape !== false && p.isOpen()) p.close(); });
            });
            window.addEventListener('scroll', () => {
                smgPopovers.forEach(p => { if (p.place && p.isOpen()) p.place(); });
            }, { passive: true });
        }
        smgPopovers.add(entry);
        return entry;
    }
    // liga scrim (toque no fundo), arrasto pra baixo e Esc de uma vez — todo sheet quer os três
    function wireSheetClose(sheet, panel) {
        if (!sheet) return;
        sheet.addEventListener('click', e => { if (e.target === sheet) smgSheetClose(sheet); });
        const drawer = sheet.classList.contains('smg-sheet--drawer')
            ? { setFull: full => sheet.classList.toggle('is-full', full) }
            : null;
        addSwipeClose(panel || sheet.firstElementChild, () => smgSheetClose(sheet), () => sheet.classList.contains('open'), drawer);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) smgSheetClose(sheet); });
    }

    // =========================================================
    // HELPERS: paginação + estado compartilhado entre features
    // =========================================================

    // total de páginas pelo paginador de `root`: links /page-N e ?page=N, o "X of Y"/"X de Y" do pageNavSimple
    // e o max do input do page-jump. 0 se nada disso existir.
    function pagerMax(root) {
        let max = 0;
        root.querySelectorAll('.pageNav a[href], .pageNavSimple a[href]').forEach(a => {
            const m = (a.getAttribute('href') || '').match(/(?:\/page-|[?&]page=)(\d+)/);
            if (m) max = Math.max(max, parseInt(m[1], 10));
        });
        const cur = root.querySelector('.pageNavSimple-el--current');
        const sm = cur && cur.textContent.match(/(\d+)\D+(\d+)/);   // "1 of 30" / "1 de 30" / "1 / 30" → 2º nº
        if (sm) max = Math.max(max, parseInt(sm[2], 10) || 0);
        const im = parseInt(root.querySelector('[data-xf-init="page-jump"] input[type="number"]')?.getAttribute('max') || '', 10);
        if (im) max = Math.max(max, im);
        return max;
    }

    // template de URL + página atual/total (dock goto, scroll infinito da thread e do feed).
    // A página atual vem da URL (/page-N) — confiável; o input do page-jump costuma vir
    // vazio/errado no document-end, o que bagunçava a dock e o ponto de partida do scroll.
    // Retorna null em thread de página única.
    function readPageJump() {
        const scope = document.querySelector('.p-body-content') || document.querySelector('.p-body') || document;
        const row = scope.querySelector('[data-xf-init="page-jump"][data-page-url]');
        let tpl = row ? row.getAttribute('data-page-url') : null; // .../page-%page%
        if (!tpl) {
            // tema sem o menu page-jump: deriva o template de um link de paginação
            const href = Array.from(scope.querySelectorAll('.pageNav a[href], .pageNavSimple a[href]'))
                .map(a => a.getAttribute('href') || '')
                .find(h => /\/page-\d+/.test(h));
            if (href) tpl = href.replace(/\/page-\d+/, '/page-%page%');
        }
        if (!tpl) return null; // página única

        const um = location.pathname.match(/\/page-(\d+)/) || location.search.match(/[?&]page=(\d+)/);
        let cur = um ? parseInt(um[1], 10) : 1;

        // total só do paginador desta página. Link de "última página" dentro de um post,
        // da sidebar ou de outra thread na lista não entra — era isso que virava "página 1500".
        const max = Math.max(cur, pagerMax(scope));

        return { tpl, cur: cur || 1, max: max || 1 };
    }

    // =========================================================
    // CACHE de THUMBNAIL por thread (sem request extra)
    // A página de alertas do XF não traz foto da thread, e buscar a thread de cada alerta seria
    // 1 request POR ITEM. Só que toda listagem que já passa pela tela (fórum, seguidas, busca,
    // what's new — e a aba Seguindo do painel) tem .structItem--thread COM a thumb: colhemos dali,
    // de graça, e guardamos por ID de thread. O alerta então pinta a foto direto do cache.
    // Chave = ID numérico (o slug muda quando renomeiam a thread; o id não).
    // =========================================================
    // POR SITE: o GM storage é do SCRIPT, não da origem — simpcity e socialmediagirls dividiriam o mesmo
    // mapa e a thread 12345 de um viraria a foto da thread 12345 do outro. Cada fórum tem o seu.
    const THUMBC_SITE = /socialmediagirls/i.test(location.hostname) ? 'smg' : 'sc';
    const THUMBC_KEY = 'smg-thumb-cache-' + THUMBC_SITE;
    const THUMBC_MAX = 1400, THUMBC_KEEP = 1000;
    const THUMBC_PRIORITY = { header: 1, listing: 2, latest: 3 };
    let thumbCache = null, thumbCacheT = 0, thumbCacheBound = false;
    const thumbCachePending = Object.create(null);

    // URL da thumb da THREAD (não do avatar do autor): simpcity põe no background-image de um <img>
    // 1x1 (.dcThumbnail), SMG usa <img src> real (.dtt-thread-thumbnail). Só esses dois holders contam
    // — um "qualquer <img> da célula" cacheria o avatar do autor como se fosse foto da thread.
    function threadThumbUrl(it) {
        const cell = it.querySelector('.structItem-cell--icon:not(.structItem-cell--iconEnd)') || it;
        const holder = cell.querySelector('.dcThumbnail, .dtt-thread-thumbnail');
        const img = holder && holder.querySelector('img');
        if (!img) return '';
        const bg = (img.style.backgroundImage || '').match(/url\(\s*["']?([^"')]+)/i);
        const u = (bg && bg[1]) || img.getAttribute('data-src') || img.getAttribute('src') || '';
        // a imagem padrão do fórum (no_image, o logo do site) não é foto da thread: sem URL, quem chama usa o placeholder
        return (/^data:/i.test(u) || /defaultThumbnailImage|no_image/i.test(u)) ? '' : u;
    }
    function latestThreadPostLink(row) {
        return row.querySelector('.structItem-latestDate')?.closest('a[href]')
            || row.querySelector('.structItem-cell--latest a[href*="/post-"], .structItem-cell--latest a[href*="/posts/"]');
    }

    function sameSiteThumbTarget(href) {
        if (!href) return null;
        try {
            const url = new URL(href, location.origin);
            return url.origin === location.origin ? url : null;
        } catch { return null; }
    }

    function thumbThreadKey(url) {
        return url?.pathname.match(/\/threads\/(?:[^/]+\.)?(\d+)(?:\/|$)/)?.[1] || '';
    }

    function thumbPostKey(url) {
        if (!url) return '';
        const match = url.pathname.match(/\/posts\/(\d+)\/?$/)
            || (thumbThreadKey(url) && (url.pathname.match(/\/post-(\d+)\/?$/) || url.hash.match(/^#(?:js-)?post-(\d+)$/)));
        if (match) return 'p:' + match[1];
        const id = /\/goto\/post\/?$/.test(url.pathname) && url.searchParams.get('id');
        return id && /^\d+$/.test(id) ? 'p:' + id : '';
    }

    function readThumbCache() {
        try {
            const cache = JSON.parse(gmGet(THUMBC_KEY, '{}'));
            return cache && typeof cache === 'object' && !Array.isArray(cache) ? cache : {};
        } catch { return {}; }
    }

    function thumbCacheAll() {
        return thumbCache || (thumbCache = readThumbCache());
    }
    // ZOOM NO HOVER: a foto do cabeçalho do tópico e as fotos do rail de alertas abrem ampliadas num preview
    // flutuante enquanto o mouse está em cima. Um listener delegado no document (cabeçalho e rail se refazem a
    // cada página); o preview nunca recebe o clique. Só com mouse; o switch (FEATURES.hoverZoom) vale na hora.
    const HOVER_ZOOM_SEL = '.smg-thead-thumb img, .smg-al-icon--thumb img';
    function setupHoverZoom() {
        if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        let box = null, cur = null;
        const hide = () => { cur = null; if (box) box.classList.remove('open'); };
        const show = img => {
            if (!box) {
                box = document.createElement('div');
                box.id = 'smg-hoverzoom';
                box.setAttribute('aria-hidden', 'true');
                box.style.pointerEvents = 'none';
                box.appendChild(document.createElement('img'));
                document.body.appendChild(box);
            }
            box.firstChild.src = img.currentSrc || img.src;
            // ao lado da foto: à direita, ou à esquerda quando não cabe (o rail de alertas fica colado na borda)
            const r = img.getBoundingClientRect();
            const w = Math.min(360, window.innerWidth - 24);
            let x = r.right + 12;
            if (x + w > window.innerWidth - 12) x = Math.max(12, r.left - 12 - w);
            box.style.left = x + 'px';
            box.style.top = Math.min(Math.max(12, r.top), Math.max(12, window.innerHeight - 12 - w)) + 'px';
            box.style.width = w + 'px';
            box.classList.add('open');
        };
        document.addEventListener('mouseover', e => {
            const img = e.target && e.target.closest ? e.target.closest(HOVER_ZOOM_SEL) : null;
            if (!img || img === cur || !FEATURES.hoverZoom) return;
            cur = img;
            show(img);
        }, true);
        document.addEventListener('mouseout', e => { if (cur && e.target === cur) hide(); }, true);
        window.addEventListener('scroll', hide, { passive: true, capture: true });
        document.addEventListener('smg:page', hide);
    }

    function thumbCacheGet(href) {
        const target = sameSiteThumbTarget(href);
        const all = thumbCacheAll();
        const id = thumbThreadKey(target) || all[thumbPostKey(target)]?.thread;
        const rec = all[id];
        return rec && Object.hasOwn(THUMBC_PRIORITY, rec.source) ? rec.u : '';
    }

    function thumbCachePut(href, url, source, postHref) {
        const id = thumbThreadKey(sameSiteThumbTarget(href));
        if (!id || !url || !Object.hasOwn(THUMBC_PRIORITY, source)) return false;
        try { url = new URL(url, location.origin).href; } catch { return false; }
        if (!/^https?:/i.test(url)) return false;

        const all = thumbCacheAll();
        const old = all[id];
        let changed = false;
        const write = (key, rec) => {
            all[key] = rec;
            thumbCachePending[key] = rec;
            changed = true;
        };
        if ((!old || (THUMBC_PRIORITY[old.source] || 0) <= THUMBC_PRIORITY[source]) &&
            (old?.source !== source || old.u !== url)) {
            write(id, { u: url, source, t: Date.now() });
        }

        const postTarget = sameSiteThumbTarget(postHref);
        const postKey = thumbPostKey(postTarget);
        const postThread = thumbThreadKey(postTarget);
        if (postKey && (!postThread || postThread === id) && all[postKey]?.thread !== id) {
            write(postKey, { thread: id, t: Date.now() });
        }
        if (!changed) return false;
        if (!thumbCacheBound) {
            thumbCacheBound = true;
            window.addEventListener('pagehide', () => { if (thumbCacheT) { clearTimeout(thumbCacheT); thumbCacheFlush(); } });
        }
        if (!thumbCacheT) thumbCacheT = setTimeout(thumbCacheFlush, 1500);
        return true;
    }

    function thumbCacheFlush() {
        thumbCacheT = 0;
        const all = readThumbCache();
        Object.entries(thumbCachePending).forEach(([key, rec]) => {
            const current = all[key];
            const priority = THUMBC_PRIORITY[rec.source] || 0;
            const currentPriority = THUMBC_PRIORITY[current?.source] || 0;
            if (priority > currentPriority || (priority === currentPriority && rec.t >= (current?.t || 0))) all[key] = rec;
            delete thumbCachePending[key];
        });
        const keys = Object.keys(all);
        if (keys.length > THUMBC_MAX) {
            keys.sort((a, b) => (all[b].t || 0) - (all[a].t || 0)).slice(THUMBC_KEEP).forEach(k => { delete all[k]; });
        }
        thumbCache = all;
        gmSet(THUMBC_KEY, JSON.stringify(all));
        repaintThreadThumbs();
    }

    function repaintThreadThumbs() {
        repaintAlertThumbs(document.getElementById('smg-alpop'));
        if (location.pathname.includes('/account/alerts')) repaintAlertThumbs(document.querySelector('.p-body'));
        const hero = document.querySelector('.smg-thead-hero');
        if (hero) paintThreadHeaderThumb(hero);
    }

    function harvestThreadThumbs(roots) {
        let fresh = false;
        eachIn(roots, '.structItem--thread:not([data-smg-tc])', it => {
            it.dataset.smgTc = '1';
            const href = it.querySelector('.structItem-title a[href*="/threads/"]')?.getAttribute('href');
            const latest = latestThreadPostLink(it);
            if (thumbCachePut(href, threadThumbUrl(it), 'listing', latest?.getAttribute('href'))) fresh = true;
        });
        if (fresh) repaintThreadThumbs();
    }

    // IntersectionObserver "once": ao entrar na viewport (rootMargin/threshold em opts), des-observa o
    // alvo e roda onEnter(alvo) UMA vez. Centraliza o padrão repetido (thumb/full/turbo/galeria/redgifs-load).
    // Retorna null se o browser não tiver IO → o caller cai no fallback de carregar na hora.
    function makeLazyIO(onEnter, opts) {
        if (!('IntersectionObserver' in window)) return null;
        return trackObserver(new IntersectionObserver((entries, obs) => {
            entries.forEach(en => { if (en.isIntersecting) { obs.unobserve(en.target); onEnter(en.target); } });
        }, opts || {}));
    }

    // Observers de vida longa (IO/RO) que vigiam nós do conteúdo. Eles seguram os alvos: na soft-nav o
    // .p-body que sai é des-observado em todos (releaseObserversIn), senão os nós velhos ficam presos.
    const pageObservers = new Set();
    function trackObserver(o) { if (o) pageObservers.add(o); return o; }
    function releaseObserversIn(root) {
        if (!root || !root.getElementsByTagName || !pageObservers.size) return;
        const list = Array.from(pageObservers);
        const els = root.getElementsByTagName('*');
        list.forEach(o => o.unobserve(root));
        for (let i = 0; i < els.length; i++) for (let j = 0; j < list.length; j++) list[j].unobserve(els[i]);
    }

    // =========================================================
    // FILA DE TRABALHO por PROXIMIDADE DA VIEWPORT (N slots)
    // =========================================================
    // O QUE ELA CONSERTA. Todo pass varre o documento em ORDEM DE DOM, então o trabalho de rede (resolver
    // card de file-host, poster de vídeo, raspar álbum) saía de cima pra baixo: abrir a thread no post #200
    // carregava primeiro os 199 de cima. Pior, disparado tudo de uma vez o gargalo real vira o limite de
    // conexões POR HOST do browser — que é FIFO, ou seja, DE NOVO de cima pra baixo, uma de cada vez.
    // (Era o "carrega do topo até o fim, 1 thumb por vez".)
    //
    // AQUI A ORDEM É DECIDIDA NA HORA DE RODAR, não na hora de enfileirar: sai primeiro o item mais perto da
    // viewport AGORA. Rolar muda a prioridade do que ainda não rodou → o carregamento se propaga a partir de
    // onde o usuário está, pros dois lados. E `limit` slots correm de verdade em paralelo (o browser só
    // serializa por host o que a gente deixar solto ao mesmo tempo).
    //
    // CUSTO: um getBoundingClientRect por item pendente a cada slot liberado. A fila é alimentada por IO com
    // margem de ~1,5-2 telas, então "pendente" é dezenas, não a thread inteira — a varredura é leitura pura
    // (sem escrita no meio) = 1 reflow, na casa do µs. Item que saiu do DOM é descartado na mesma passada.
    function makeTaskQueue(limit) {
        const items = [];   // { fn, el }
        const keyedItems = new Map();
        let active = 0;
        const distOf = el => {
            if (!el) return 0;                       // sem âncora → prioridade neutra (nunca descartado)
            const r = el.getBoundingClientRect();
            const vh = window.innerHeight || 0;
            if (!r.width && !r.height) return 1e7;                     // caixa 0×0 (escondido/ainda sem layout): rect é 0,0 e passaria por "no topo da tela" → vai pro fim
            if (r.bottom >= 0 && r.top <= vh) return 0;               // na tela = máxima
            return r.top > vh ? (r.top - vh) : -r.bottom;             // distância até a borda mais próxima
        };
        // O pump NÃO roda no push: sai num microtask. Sem isso, enquanto houvesse slot livre cada item corria
        // na ordem em que chegou — e como quem alimenta a fila é um IntersectionObserver (que entrega o lote
        // inteiro numa tacada) ou um pass que varre o DOM, "ordem que chegou" = de cima pra baixo, exatamente
        // o que a fila existe pra evitar. Coalescendo o lote, a 1ª escolha já é feita com todos na mão.
        let scheduled = false;
        function schedulePump() {
            if (scheduled) return;
            scheduled = true;
            Promise.resolve().then(() => { scheduled = false; pump(); });
        }
        function pump() {
            if (active >= limit || !items.length) return;
            // Remove detached nodes e ordena uma vez por lote. O algoritmo anterior procurava o mínimo
            // novamente para cada slot, fazendo O(n²) leituras de layout quando muitos embeds entravam juntos.
            for (let i = items.length - 1; i >= 0; i--) {
                const it = items[i];
                if (!it.el || it.el.isConnected) continue;
                items.splice(i, 1);
                if (it.key != null && keyedItems.get(it.key) === it) keyedItems.delete(it.key);
                if (it.onDrop) { try { it.onDrop(); } catch (e) {} }
            }
            if (!items.length) return;
            // Materializa a distância antes do sort: o comparador pode ser chamado várias vezes pelo
            // motor JS, e cada chamada a getBoundingClientRect() pode forçar uma leitura de layout.
            items.forEach(it => { it.distance = distOf(it.el); });
            items.sort((a, b) => Number(!!b.priority) - Number(!!a.priority) || a.distance - b.distance);
            const capacity = limit - active;
            const batch = items.splice(0, capacity);
            batch.forEach(it => {
                if (it.key != null && keyedItems.get(it.key) === it) keyedItems.delete(it.key);
                active++;
                delete it.distance;
                Promise.resolve().then(it.fn).catch(() => {}).finally(() => { active--; pump(); });
            });
        }
        // el = âncora de prioridade (o nó que o trabalho vai preencher). Sem el, o item corre em ordem de chegada.
        // onDrop = chamado se o item for descartado por o el ter saído do DOM (nunca junto com fn).
        return {
            push(fn, el, onDrop, key) {
                if (key != null && keyedItems.has(key)) return;
                const item = { fn, el: el || null, onDrop: onDrop || null, key: key == null ? null : key, priority: false };
                items.push(item);
                if (item.key != null) keyedItems.set(item.key, item);
                schedulePump();
            },
            prioritize(key, el) {
                const item = keyedItems.get(key);
                if (!item) return false;
                item.el = el || item.el;
                item.priority = true;
                schedulePump();
                return true;
            },
            take(key) {
                const item = keyedItems.get(key);
                if (!item) return null;
                const index = items.indexOf(item);
                if (index < 0) return null;
                items.splice(index, 1);
                keyedItems.delete(key);
                schedulePump();
                return { fn: item.fn, el: item.el, onDrop: item.onDrop };
            },
            pending() { return items.length; },
        };
    }

    // =========================================================
    // MÍDIA MORTA: uma caixa de 404 no lugar da mídia (buildDeadBox)
    // =========================================================
    // Antes cada caminho falhava do seu jeito: imagem quebrada virava um chip de texto com a URL crua,
    // redgifs morto virava a faixa "RedGifs unavailable", turbo 404 tinha card próprio. E o pior caso não
    // virava NADA: host que aceita a conexão e nunca responde não dispara load nem error na <img>, então o
    // shimmer girava pra sempre. Agora todos convergem pra esta caixa, no lugar da mídia e do tamanho dela.
    //
    // O CÓDIGO É REAL. O onerror da <img> não informa status nenhum, então quem já falhou leva um HEAD
    // (fila própria, 3 slots, priorizada por viewport igual ao resto) e a caixa troca de "indisponível" pro
    // 404/403/502 de verdade quando a sonda volta. Só sonda o que JÁ morreu — é um conjunto pequeno, e o
    // request não disputa banda com mídia viva.
    const deadProbeCache = new Map();   // url → status (0 = sem resposta); 1× por sessão
    const deadTasks = makeTaskQueue(3);
    // st = status da sonda · undefined = ainda sondando (ou sem como sondar). retry = vale tentar de novo:
    // só o 404/410 é definitivo; o resto (hotlink, limite, host fora, "existe mas não pintou") pode passar.
    function deadReason(st, probing) {
        if (st === undefined) return probing
            ? { code: '', title: 'Couldn’t load', hint: 'Checking what happened…', retry: true }
            : { code: '', title: 'Couldn’t load', hint: 'The host didn’t deliver this file', retry: true };
        if (st === 404 || st === 410) return { code: String(st), title: 'File deleted', hint: 'The host removed this file', retry: false };
        if (st === 401 || st === 403) return { code: String(st), title: 'Blocked by the host', hint: 'It only opens on the host’s own page', retry: true };
        if (st === 429) return { code: '429', title: 'Too many requests', hint: 'Wait a moment and try again', retry: true };
        if (st >= 500) return { code: String(st), title: 'Host is down', hint: 'Try again in a while', retry: true };
        if (st > 0 && st < 400) return { code: '', title: 'Didn’t load here', hint: 'The file is online; it may have been a hiccup', retry: true };
        if (st > 0) return { code: String(st), title: 'Unavailable', hint: 'The host refused this file', retry: true };
        return { code: '', title: 'No response', hint: 'The host didn’t answer', retry: true };
    }
    function deadProbe(url, box, paint) {
        if (deadProbeCache.has(url)) { paint(deadProbeCache.get(url)); return; }
        if (typeof GM_xmlhttpRequest !== 'function') return;   // sem GM_* não dá pra saber o status → fica o selo genérico
        deadTasks.push(() => new Promise(release => {
            let settled = false;
            const done = st => {
                if (settled) return; settled = true;
                deadProbeCache.set(url, st); release();
                if (box.isConnected) paint(st);
            };
            const ask = (method, headers) => GM_xmlhttpRequest({
                method: method, url: url, timeout: 10000, headers: headers,
                onload: r => {
                    // host que não implementa HEAD responde 405/501 pra QUALQUER caminho — inútil pra diagnóstico.
                    // Repete pedindo 1 byte por GET (Range), que é o mínimo pra ler o status verdadeiro.
                    if (method === 'HEAD' && (r.status === 405 || r.status === 501)) { ask('GET', { Range: 'bytes=0-0' }); return; }
                    done(r.status || 0);
                },
                onerror: () => done(0), ontimeout: () => done(0),
            });
            ask('HEAD', {});
        }), box, () => {});
    }
    // url = destino real (a caixa INTEIRA é o link) · opts.aspect = "W / H" p/ manter o tamanho que a mídia tinha
    // · opts.media = true → ocupa a largura do bloco (lugar de player/embed) em vez do tamanho compacto de imagem solta
    // · opts.probeUrl = o que SONDAR, quando difere do que abrir: em jpg6 & cia o link é a PÁGINA do host (que
    //   responde 200 mesmo com a imagem apagada) e quem morreu é o arquivo — sondar a página daria um 200 mentiroso.
    // · opts.onRetry = recoloca a mídia no lugar da caixa e carrega de novo. Com ele a caixa ganha "Tentar de novo",
    //   escondido quando a sonda confirma 404/410 (apagado não volta).
    function buildDeadBox(url, opts) {
        opts = opts || {};
        const a = document.createElement('a');
        a.className = 'smg-dead' + (opts.media ? ' smg-dead--media' : '');
        a.href = url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.title = url || '';
        a.addEventListener('click', e => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const dest = a.href || '';
            if (!/^https?:/i.test(dest)) return;
            e.preventDefault();
            e.stopPropagation();
            window.open(dest, '_blank', 'noopener');
        });
        if (opts.media && opts.aspect) a.style.aspectRatio = opts.aspect;
        let host = '';
        try { host = new URL(url, location.href).hostname.replace(/^www\./, ''); } catch (e) {}
        // ícone · título (+ código HTTP quando há) · dica do que fazer · ações (tentar de novo · abrir no host)
        const ico = document.createElement('span'); ico.className = 'smg-dead-ico'; ico.innerHTML = ICONS.warn;
        const text = document.createElement('span'); text.className = 'smg-dead-text';
        const head = document.createElement('span'); head.className = 'smg-dead-title';
        const title = document.createElement('span');
        const num = document.createElement('b'); num.className = 'smg-dead-num';
        head.append(title, num);
        const hint = document.createElement('span'); hint.className = 'smg-dead-hint';
        text.append(head, hint);
        const acts = document.createElement('span'); acts.className = 'smg-dead-acts';
        let retry = null;
        if (typeof opts.onRetry === 'function') {
            retry = document.createElement('button');
            retry.type = 'button'; retry.className = 'smg-dead-retry';
            retry.innerHTML = ICONS.refresh + '<span>' + i18n('Try again') + '</span>';
            retry.addEventListener('click', e => {
                e.preventDefault(); e.stopPropagation();   // botão dentro do <a>: não abre o host
                deadProbeCache.delete(opts.probeUrl || url);   // a próxima falha sonda de novo (o status pode ter mudado)
                opts.onRetry(a);
            });
            acts.appendChild(retry);
        }
        if (host) {
            const open = document.createElement('span'); open.className = 'smg-dead-host';
            open.textContent = host + ' ↗';
            acts.appendChild(open);
        }
        a.append(ico, text, acts);
        const probeUrl = opts.probeUrl || url;
        // opts.noProbe: quem já sabe que morreu mas cuja URL de destino responde 200 (redgifs = SPA, a página do
        // gif carrega mesmo com o gif apagado) — sondar ali só produziria um "200 · indisponível" mentiroso.
        const probing = opts.status === undefined && !opts.noProbe && !!probeUrl && /^https?:/i.test(probeUrl) && typeof GM_xmlhttpRequest === 'function';
        const paint = (st, pending) => {
            const r = deadReason(st, pending);
            title.textContent = i18n(r.title);
            num.textContent = r.code;
            hint.textContent = i18n(r.hint);
            if (retry) retry.hidden = !r.retry;
            a.classList.toggle('smg-dead--gone', !r.retry);
        };
        paint(opts.status, probing);   // pinta JÁ: com o status quando o caller já sabe (turbo confirma 404 por GET), "verificando" se vai sondar
        if (probing) deadProbe(probeUrl, a, st => paint(st, false));
        return a;
    }

    // =========================================================
    // COMPONENTE: DROPDOWN MULTISELECT DE BADGES COM BUSCA INTERNA
    // Compacto, com pesquisa instantânea, categorias agrupadas/colapsáveis e pills
    // =========================================================
    function createBadgeMultiselect(opts) {
        opts = opts || {};
        const container = document.createElement('div');
        container.className = 'smg-multiselect-container';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'smg-multiselect-btn';
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML =
            `<span class="smg-multiselect-btn-icon">${ICONS.filter || ICONS.sliders}</span>` +
            `<span>${opts.buttonLabel || i18n('Tags')}</span>` +
            `<span class="smg-multiselect-btn-badge" hidden>0</span>` +
            `<span class="smg-multiselect-btn-arrow">${svgIcon('<path d="m6 9 6 6 6-6"/>')}</span>`;
        container.appendChild(btn);

        const pop = document.createElement('div');
        pop.className = 'smg-multiselect-pop';
        pop.hidden = true;

        pop.innerHTML =
            `<div class="smg-multiselect-search-wrap">` +
                `<span class="smg-multiselect-search-icon">${ICONS.search}</span>` +
                `<input type="text" class="smg-multiselect-search" placeholder="${opts.placeholder || i18n('Search tags…')}" autocomplete="off" spellcheck="false">` +
                `<button type="button" class="smg-multiselect-clear-search" hidden>✕</button>` +
            `</div>` +
            `<div class="smg-multiselect-pills-bar" hidden>` +
                `<div class="smg-multiselect-pills"></div>` +
                `<button type="button" class="smg-multiselect-clear-all">${i18n('Clear all')}</button>` +
            `</div>` +
            `<div class="smg-multiselect-list"></div>`;
        container.appendChild(pop);

        const searchInput = pop.querySelector('.smg-multiselect-search');
        const clearSearchBtn = pop.querySelector('.smg-multiselect-clear-search');
        const pillsBar = pop.querySelector('.smg-multiselect-pills-bar');
        const pillsContainer = pop.querySelector('.smg-multiselect-pills');
        const clearAllBtn = pop.querySelector('.smg-multiselect-clear-all');
        const listContainer = pop.querySelector('.smg-multiselect-list');
        const btnBadge = btn.querySelector('.smg-multiselect-btn-badge');

        let currentBadges = opts.badges || [];
        const activeSet = opts.activeBadges || new Set();

        const updateBadgeCount = () => {
            const sz = activeSet.size;
            if (sz > 0) {
                btnBadge.textContent = String(sz);
                btnBadge.hidden = false;
                btn.classList.add('has-active');
                pillsBar.hidden = false;
            } else {
                btnBadge.hidden = true;
                btn.classList.remove('has-active');
                pillsBar.hidden = true;
            }
            renderPills();
        };

        const renderPills = () => {
            pillsContainer.innerHTML = '';
            activeSet.forEach(tagKey => {
                const b = currentBadges.find(x => (x.name || '').toLowerCase() === tagKey) || { name: tagKey, type: 'prefix' };
                const pill = document.createElement('span');
                pill.className = 'smg-multiselect-pill';
                const name = document.createElement('span');
                name.textContent = (b.type === 'tag' ? '#' : '') + b.name;
                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'smg-multiselect-pill-del';
                remove.setAttribute('aria-label', i18n('Remove') + ' ' + b.name);
                remove.textContent = '✕';
                pill.append(name, remove);
                remove.addEventListener('click', (e) => {
                    e.stopPropagation();
                    activeSet.delete(tagKey);
                    updateBadgeCount();
                    renderList();
                    if (opts.onChange) opts.onChange(activeSet);
                });
                pillsContainer.appendChild(pill);
            });
        };

        const renderList = () => {
            const q = (searchInput.value || '').trim().toLowerCase();
            listContainer.innerHTML = '';

            const groups = new Map();
            currentBadges.forEach(b => {
                const cat = getBadgeCategory(b.name, b.type);
                if (!groups.has(cat)) groups.set(cat, []);
                groups.get(cat).push(b);
            });

            let totalMatching = 0;

            groups.forEach((badgeList, catName) => {
                const filtered = badgeList.filter(b => !q || (b.name || '').toLowerCase().includes(q));
                if (!filtered.length) return;
                totalMatching += filtered.length;

                const grp = document.createElement('div');
                grp.className = 'smg-multiselect-group';

                const grpHeader = document.createElement('div');
                grpHeader.className = 'smg-multiselect-group-header';
                grpHeader.innerHTML = `<span class="smg-multiselect-group-title">${catName}</span>`;
                grpHeader.addEventListener('click', () => {
                    grp.classList.toggle('is-collapsed');
                });
                grp.appendChild(grpHeader);

                const grpItems = document.createElement('div');
                grpItems.className = 'smg-multiselect-group-items';

                filtered.forEach(b => {
                    const k = (b.name || '').toLowerCase();
                    const isChecked = activeSet.has(k);

                    const itemLabel = document.createElement('label');
                    itemLabel.className = 'smg-multiselect-item' + (isChecked ? ' is-checked' : '');

                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.checked = isChecked;
                    cb.addEventListener('change', () => {
                        if (cb.checked) activeSet.add(k);
                        else activeSet.delete(k);
                        itemLabel.classList.toggle('is-checked', cb.checked);
                        updateBadgeCount();
                        if (opts.onChange) opts.onChange(activeSet);
                    });

                    const chip = document.createElement('span');
                    chip.className = `smg-badge-chip ${b.className || ''}`;
                    if (b.style) chip.style.cssText = b.style;
                    chip.textContent = (b.type === 'tag' ? '#' : '') + b.name;

                    itemLabel.appendChild(cb);
                    itemLabel.appendChild(chip);
                    grpItems.appendChild(itemLabel);
                });

                grp.appendChild(grpItems);
                listContainer.appendChild(grp);
            });

            if (totalMatching === 0) {
                const empty = document.createElement('div');
                empty.className = 'smg-multiselect-empty';
                empty.textContent = i18n('No badges found.');
                listContainer.appendChild(empty);
            }
        };

        const toggleOpen = (open) => {
            const willOpen = open != null ? open : pop.hidden;
            pop.hidden = !willOpen;
            btn.classList.toggle('is-open', willOpen);
            btn.setAttribute('aria-expanded', String(willOpen));
            if (willOpen) {
                if (opts.getBadges) currentBadges = opts.getBadges();
                renderList();
                updateBadgeCount();
                setTimeout(() => searchInput.focus(), 50);
            }
        };

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleOpen();
        });

        pop.addEventListener('click', e => e.stopPropagation());
        pop.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            toggleOpen(false);
            btn.focus();
        });

        searchInput.addEventListener('input', () => {
            clearSearchBtn.hidden = !searchInput.value;
            renderList();
        });

        clearSearchBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            searchInput.value = '';
            clearSearchBtn.hidden = true;
            renderList();
            searchInput.focus();
        });

        clearAllBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            activeSet.clear();
            updateBadgeCount();
            renderList();
            if (opts.onChange) opts.onChange(activeSet);
        });

        let msMounted = false;
        smgPopover({   // antes: um listener por instância, nunca removido (as instâncias são recriadas)
            inside: [container],
            isOpen: () => !pop.hidden,
            escape: false,
            close: () => toggleOpen(false),
            alive: () => { if (container.isConnected) msMounted = true; return container.isConnected || !msMounted; },
        });

        updateBadgeCount();

        container.container = container;
        container.updateBadges = (newBadges) => {
            currentBadges = newBadges || [];
            updateBadgeCount();
            if (!pop.hidden) renderList();
        };
        container.getActive = () => activeSet;
        container.reset = () => {
            activeSet.clear();
            updateBadgeCount();
            renderList();
        };

        return container;
    }

    // =========================================================
    // EMBED HELPERS (lazy IO, wrappers)
    // =========================================================
    let lazyEmbedIO = null;
    function getLazyEmbedIO() {
        return lazyEmbedIO || (lazyEmbedIO = makeLazyIO(el => { if (el._smgActivate) el._smgActivate(); }, { rootMargin: '4000px 0px' }));
    }

    function markG2wWrappers(roots) {
        eachIn(roots, '.generic2wide-iframe-div:not([data-g2w-up])', div => {
            div.dataset.g2wUp = '1';
            const w = div.closest('.bbWrapper, .message-userContent, .message-content');
            if (w) w.classList.add('smg-has-g2w');
        });
    }

    function isThreadPostElement(el) {
        if (!el || el.nodeType !== 1) return false;

        // 1. Rejeitar se for comentário ou estiver dentro de container de comentários
        // (closest inclui o próprio elemento)
        if (el.closest && el.closest('.comment, .message-responseRow, .message-responses, .js-messageResponses, .js-commentsList, .smg-cc, .js-quickEditTargetComment, .comment-body')) {
            return false;
        }

        // 2. Rejeitar se o ID ou data-content indicar comentário
        const dc = el.getAttribute ? (el.getAttribute('data-content') || '') : '';
        if (/comment/i.test(dc)) return false;
        const id = el.id || '';
        if (/comment/i.test(id)) return false;

        // 3. Rejeitar se estiver dentro de assinatura ou citação
        if (el.closest && el.closest('.message-signature, .bbCodeBlock--quote, .bbCodeQuote')) {
            return false;
        }

        // 4. Deve ser um post legítimo do XenForo
        const hasPostClass = el.classList && (el.classList.contains('message--post') || el.classList.contains('js-post'));
        const isArticleMessage = el.tagName === 'ARTICLE' && el.classList && el.classList.contains('message');
        const hasPostContent = /^post-\d+$/i.test(dc);

        // Se tiver js-post, precisa ser um container de mensagem de post real, não um wrapper genérico
        if (el.classList && el.classList.contains('js-post') && !el.classList.contains('message--post') && !isArticleMessage && !hasPostContent) {
            return false;
        }

        return !!(hasPostClass || isArticleMessage || hasPostContent);
    }
