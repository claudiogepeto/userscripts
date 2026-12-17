    // alerts/18-alerts.js
    // Owns: alert row cleanup, grouping, read marks and alert thumbnails (alerts page and popover).
    // Exposes: cleanAlertList, cleanAlertRow, groupAlerts, markAlertRead, repaintAlertThumbs, fitAlertTags.
    // Depends on: core/06-helpers, alerts/19-alerts-popover.
    // =========================================================
    const alertTitleEvidence = new WeakMap();
    const alertTitleThumbnails = new WeakMap();
    let alertTitleThumbnailGeneration = '';
    function setAlertTitleThumbnail(icon, url, generation) {
        if (!icon || !url || !generation) return;
        alertTitleThumbnailGeneration = generation;
        alertTitleThumbnails.set(icon, { url, generation });
    }
    function clearAlertTitleThumbnails(root) {
        alertTitleThumbnailGeneration = '';
        if (!root) return;
        root.querySelectorAll('.smg-al-icon').forEach(icon => {
            if (!alertTitleThumbnails.has(icon)) return;
            alertTitleThumbnails.delete(icon);
            icon.querySelector('img')?.remove();
            icon.classList.remove('smg-al-icon--thumb');
            delete icon.dataset.smgThumbed;
            delete icon.dataset.smgThumbAttempted;
            if (icon.firstElementChild) icon.firstElementChild.hidden = false;
        });
    }

    // FEATURE: alertas "Limpo" — tira ruído do HTML nativo do XF
    // nativo: "<autor> postou no/replied to <chips> <título>. Podem haver/There may be… · hora · marcar-lido"
    // limpo : 3 linhas → (1) tags coloridas  (2) nome do tópico  (3) publicado por @autor · data + botão marcar-lido
    // Simp usa <span class="label label--x">, SMG usa <span class="prefix prefixx"> — pegamos os dois.
    // estratégia: extrai as peças nativas (move = preserva handlers AJAX) e remonta o .contentRow-main do zero.
    // =========================================================

    // marca um alerta como lido NO SERVIDOR (XF) e atualiza o estado local + o contador do sino
    function markAlertRead(li, btn, href) {
        if (!href || btn.dataset.busy) return;
        btn.dataset.busy = '1';
        const csrf = document.documentElement.getAttribute('data-csrf')
            || (document.querySelector('input[name="_xfToken"]') || {}).value || '';
        // XF valida CSRF de POST pelo CORPO (form-urlencoded), não pela query — replicamos o XF.ajax
        fetch(href, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: '_xfToken=' + encodeURIComponent(csrf) + '&_xfResponseType=json&_xfWithData=1'
        })
            .then(r => r.text().then(txt => ({ ok: r.ok, txt })))
            .then(({ ok, txt }) => {
                let j = null; try { j = JSON.parse(txt); } catch (e) {}
                if (!ok || (j && (j.errors || j.errorHtml))) throw new Error('xf');   // falhou no servidor → NÃO marca local
                if (li && li.classList) { li.classList.remove('is-unread'); li.classList.add('smg-al-old'); }   // some o dot + esmaece na hora (virou lida)
                btn.remove();
                const st = (typeof alpopState !== 'undefined' && alpopState && alpopState.alerts) ? alpopState.alerts : null;
                if (st && typeof st.serverUnread === 'number') st.serverUnread = Math.max(0, st.serverUnread - 1);
                alpopSyncCount();
                const nav = document.querySelector('.p-navgroup-link--alerts');   // baixa o contador → o observer sincroniza topbar/dock
                if (nav) {
                    // parte do que ESTÁ NA TELA (atributo do tema ou o nosso valor guardado): em tema que
                    // não popula o data-badge, ler só o atributo dava sempre 0 e marcar lido não descia nada.
                    const base = nav.hasAttribute('data-badge')
                        ? (parseInt(nav.getAttribute('data-badge') || '0', 10) || 0)
                        : (parseInt(gmGet('smg-alerts-count', '0'), 10) || 0);
                    const n = Math.max(0, base - 1);
                    gmSet('smg-alerts-count', String(n));
                    if (n > 0) nav.setAttribute('data-badge', String(n)); else nav.removeAttribute('data-badge');
                }
            })
            .catch(() => { delete btn.dataset.busy; });   // falhou → permite tentar de novo
    }
    // recontagem do badge a partir da lista RECÉM-BUSCADA: sem isso o sino ficava com o número
    // do último F5 (o data-badge só vem no HTML da página), e reabrir o painel trazia alerta novo
    // com contador velho. O observer do 15-listing propaga daqui pra topbar e pro dock.
    function syncAlertBadgeFrom(root) {
        if (!root || !root.querySelectorAll) return;
        const rows = root.querySelectorAll('li.alert');
        if (!rows.length) return;
        const unread = root.querySelectorAll('li.alert.is-unread').length;
        const nav = document.querySelector('.p-navgroup-link--alerts');
        const cur = nav ? (parseInt(nav.getAttribute('data-badge') || '0', 10) || 0) : (parseInt(gmGet('smg-alerts-count', '0'), 10) || 0);
        const st = (typeof alpopState !== 'undefined' && alpopState && alpopState.alerts) ? alpopState.alerts : null;
        const hasMore = st ? Boolean(st.next) : false;
        const n = hasMore ? Math.max(cur, unread) : unread;
        gmSet('smg-alerts-count', String(n));
        if (nav) {
            if (n > 0) nav.setAttribute('data-badge', String(n)); else nav.removeAttribute('data-badge');
        }
    }
    // Notification thumbnails use exact thread or post identities supplied by XenForo.
    function paintAlertThumb(ico) {
        const titleThumbnail = alertTitleThumbnails.get(ico);
        const url = titleThumbnail && titleThumbnail.generation === alertTitleThumbnailGeneration
            ? titleThumbnail.url : thumbCacheGet(ico.dataset.smgThread);
        if (!url || ico.dataset.smgThumbed === url || ico.dataset.failedThumb === url) return false;
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => {
            if (img.parentNode !== ico) return;
            ico.classList.remove('smg-al-icon--thumb');
            img.remove();
            ico.firstElementChild.hidden = false;
            ico.dataset.failedThumb = url;
            delete ico.dataset.smgThumbed;
            delete ico.dataset.smgThumbAttempted;
            refreshAlertThumbs();
        }, { once: true });
        ico.querySelector('img')?.remove();
        ico.firstElementChild.hidden = true;
        ico.dataset.smgThumbed = url;
        ico.classList.add('smg-al-icon--thumb');
        ico.appendChild(img);
        return true;
    }

    function repaintAlertThumbs(root) {
        if (!root) return;
        root.querySelectorAll('.smg-al-icon[data-smg-thread]').forEach(paintAlertThumb);
    }

    // TAGS NUMA LINHA: as que não cabem saem e um chip "+N" diz quantas (o title lista os nomes). Refeito
    // quando a largura muda (o rail é redimensionável): um ResizeObserver pra todas as linhas, que também
    // dispara quando a linha entra no DOM e ganha largura. Esconder chips não muda a largura da caixa → sem laço.
    let alertTagsRO = null;
    function watchAlertTags(box) {
        if (typeof ResizeObserver === 'undefined') return;
        if (!alertTagsRO) {
            alertTagsRO = new ResizeObserver(entries => entries.forEach(en => {
                if (!en.target.isConnected) { alertTagsRO.unobserve(en.target); return; }   // linha saiu (refresh do rail)
                const w = Math.round(en.contentRect.width);
                if (!w || en.target._smgTagsW === w) return;
                en.target._smgTagsW = w;
                fitAlertTags(en.target);
            }));
            // fonte da web chegou depois da medida: os chips crescem sem a caixa mudar de largura → refaz
            if (document.fonts && document.fonts.addEventListener) {
                document.fonts.addEventListener('loadingdone', () => document.querySelectorAll('.smg-al-tags').forEach(fitAlertTags));
            }
        }
        alertTagsRO.observe(box);
    }
    function fitAlertTags(box) {
        if (!box || !box.isConnected) return;
        const chips = Array.from(box.children).filter(c => !c.classList.contains('smg-al-more'));
        let more = box.querySelector(':scope > .smg-al-more');
        chips.forEach(c => c.classList.remove('smg-al-chip--cut'));
        if (more) more.hidden = true;
        const W = box.getBoundingClientRect().width;
        if (!W || chips.length < 2) return;
        const gap = parseFloat(getComputedStyle(box).columnGap) || 6;
        // largura REAL (fracionária): offsetWidth arredonda e, somando 3 chips, sobrava ~1px que o 1º chip
        // (flex-shrink) absorvia cortando o texto ("Onlyf") em vez de virar +N
        const widths = chips.map(c => c.getBoundingClientRect().width);
        const total = widths.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
        const boxRight = box.getBoundingClientRect().right + 0.5;
        const clipped = last => last.getBoundingClientRect().right > boxRight || chips[0].scrollWidth > chips[0].clientWidth + 1;
        if (total <= W - 0.5 && !clipped(chips[chips.length - 1])) return;
        if (!more) { more = document.createElement('span'); more.className = 'smg-al-more'; box.appendChild(more); }
        more.hidden = false;
        more.textContent = '+' + (chips.length - 1);
        const moreW = more.getBoundingClientRect().width;
        let keep = 1, used = widths[0];
        while (keep < chips.length && used + gap + widths[keep] + gap + moreW <= W - 0.5) { used += gap + widths[keep]; keep++; }
        const apply = () => {
            const cut = chips.slice(keep);
            chips.forEach((c, i) => c.classList.toggle('smg-al-chip--cut', i >= keep));
            more.textContent = '+' + cut.length;
            more.title = cut.map(c => (c.textContent || '').trim()).filter(Boolean).join(', ');
        };
        apply();
        // conferência no layout real: nenhum chip visível além do 1º pode ficar cortado (o 1º só encolhe com
        // ellipsis quando está sozinho com o +N). Sobrou corte → mais um chip vai pro +N.
        while (keep > 1 && clipped(more)) { keep--; apply(); }
    }

    function cleanAlertRow(main) {
        if (!main || main.dataset.smgAlert) return;
        // título = nome do tópico. Em alerta de COMENTÁRIO o .fauxBlockLink-blockLink é a palavra "commented"
        // e o tópico vem num <a href="/threads/…"> separado → preferimos o link de thread quando existe.
        const title = main.querySelector('a[href*="/threads/"]') || main.querySelector('.fauxBlockLink-blockLink');
        main.dataset.smgAlert = '1';                                    // marca ANTES do guard → alerta sem tópico não é re-escaneado a cada refresh
        if (!title) return;                                             // tipo de alerta sem tópico: deixa nativo (só i18n)
        const isComment = !!main.querySelector('a[href*="/comments/"]');
        const chips = Array.from(main.querySelectorAll('.label, .prefix'));
        const titleClone = title.cloneNode(true);
        titleClone.querySelectorAll('.label, .prefix').forEach(node => node.remove());
        const titleEvidence = {
            title: (titleClone.textContent || '').replace(/\s+/g, ' ').trim(),
            tags: chips.map(chip => (chip.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean),
            forums: Array.from(main.querySelectorAll('a[href]')).map(link => {
                try {
                    const target = new URL(link.getAttribute('href'), location.href);
                    if (target.origin !== location.origin || !target.pathname.includes('/forums/')) return '';
                    const tail = target.pathname.replace(/\/+$/, '').split('/').pop() || '';
                    const id = tail.split('.').pop();
                    return /^\d+$/.test(id) ? id : '';
                } catch { return ''; }
            }).filter(Boolean),
        };
        // ícone de tipo à ESQUERDA (comentário vs publicação) — diferencia rápido, no lugar da foto removida.
        // Se a THREAD já tiver thumb no cache (colhida de alguma listagem — ver thumbCacheGet), a foto dela
        // entra no lugar do glifo. Zero request extra: ou já sabemos a URL, ou fica o ícone.
        const row = main.parentElement;
        if (row && row.classList.contains('contentRow') && !row.querySelector(':scope > .smg-al-icon')) {
            const ico = document.createElement('span');
            ico.className = 'smg-al-icon' + (isComment ? ' smg-al-icon--comment' : '');
            ico.innerHTML = '<span aria-hidden="true">' + (isComment ? ICONS.comment : ICONS.newPost) + '</span>';
            ico.dataset.smgThread = title.getAttribute('href') || '';
            alertTitleEvidence.set(ico, titleEvidence);
            paintAlertThumb(ico);
            row.insertBefore(ico, row.firstChild);
        }

        const minor = main.querySelector('.contentRow-minor');
        const userLink = main.querySelector('a.username, a[href*="/members/"]');

        // linha 3 — tags: move os chips nativos (com a cor da plataforma) pra fora do título
        const tags = document.createElement('div');
        tags.className = 'smg-al-tags';
        chips.forEach(c => { if (c !== title && !c.contains(title)) { c.classList.add('smg-al-chip'); tags.appendChild(c); } });

        // título: chips já saíram → textContent é só o NOME; separadores ( | / ) viram vírgula
        title.textContent = (title.textContent || '')
            .replace(/[|/]/g, ',').replace(/\s*,\s*/g, ', ')
            .replace(/(?:,\s*)+$/, '').replace(/^\s*,\s*/, '')
            .replace(/\s{2,}/g, ' ').trim();
        title.classList.add('smg-al-title');

        // linha 2 — apenas hora · ✕
        const by = document.createElement('div');
        by.className = 'smg-al-by';
        let markHref = null;
        if (minor) {
            const timeEl = minor.querySelector('time');
            if (timeEl) { timeEl.classList.add('smg-al-time'); by.appendChild(timeEl); }
            const markRead = Array.from(minor.querySelectorAll('a')).find(a => {
                const href = a.getAttribute('href') || '', cls = a.className || '', txt = (a.textContent || '').trim();
                return /alert-toggle|\/alert\/\d+\/(?:un)?read|mark-read|mark_read/i.test(href)
                    || /alert--mark|alertToggle|alertToggler/i.test(cls)
                    || /^(?:mark read|mark unread|marcar como lido|marcar como não lida|unread|não lida)$/i.test(txt);
            });
            markHref = markRead && markRead.getAttribute('href');
        }

        // remonta do zero: (1) tags · (2) nome · (3) publicado-por+data — verbo, boilerplate e foto não voltam
        main.textContent = '';
        if (tags.children.length) { main.appendChild(tags); watchAlertTags(tags); }
        main.appendChild(title);
        if (by.childNodes.length) main.appendChild(by);

        // botão "marcar como lido" SEMPRE visível nas não-lidas — persiste no servidor + atualiza o estado
        const li = main.closest('li.alert') || main.closest('li');
        if (markHref && li) li.dataset.smgMark = markHref;
        if (markHref && li && li.classList && li.classList.contains('is-unread')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'smg-al-read';
            btn.title = i18n('Mark read');
            btn.setAttribute('aria-label', i18n('Mark read'));
            const lbl = document.createElement('span');     // texto "Marcar como lido" — só aparece no mobile (CSS)
            lbl.className = 'smg-al-read-txt';
            lbl.textContent = i18n('Mark read');
            btn.appendChild(lbl);
            btn.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); markAlertRead(li, btn, markHref); });
            main.appendChild(btn);
        }
    }

    // agrupa em "Novas" (não lidas) e "Anteriores" (lidas) — estilo Facebook, com cabeçalho de seção
    function groupAlerts(list) {
        const ol = (list.matches && list.matches('ol, ul')) ? list
                 : (list.querySelector && list.querySelector('ol.listPlain, ul.listPlain, ol, ul'));
        if (!ol || ol.dataset.smgGrouped) return;
        const rows = Array.from(ol.children).filter(li => li.querySelector && li.querySelector('.contentRow-main'));
        if (!rows.length) return;
        ol.dataset.smgGrouped = '1';
        const unread = rows.filter(li => li.classList && li.classList.contains('is-unread'));
        const read = rows.filter(li => unread.indexOf(li) < 0);
        const mkHeader = txt => { const li = document.createElement('li'); li.className = 'smg-al-section'; li.textContent = txt; return li; };
        ol.textContent = '';   // limpa rows + separador nativo + espaços em branco
        if (unread.length) { ol.appendChild(mkHeader(IS_PT ? 'Não lidas' : 'Unread')); unread.forEach(li => ol.appendChild(li)); }
        if (read.length) { ol.appendChild(mkHeader(IS_PT ? 'Lidas' : 'Read')); read.forEach(li => { li.classList.add('smg-al-old'); ol.appendChild(li); }); }
    }

    function cleanAlertList(list) {
        if (!list) return;
        const fresh = [];
        try {
            if (list.classList) list.classList.add('smg-alert-clean');
            list.querySelectorAll('.contentRow-main:not([data-smg-alert])').forEach(main => {
                try { cleanAlertRow(main); fresh.push(main); } catch (e) {}
            });
            groupAlerts(list);
        } catch (e) {}
        // O primeiro passe traduz a árvore nativa já existente. Depois disso, só linhas novas precisam
        // de tradução; revarrer centenas de alertas a cada atualização do contador era trabalho repetido.
        if (!list.dataset.smgI18nDone) {
            i18nDom(list);
            list.dataset.smgI18nDone = '1';
        } else {
            fresh.forEach(row => i18nDom(row));
        }
    }
