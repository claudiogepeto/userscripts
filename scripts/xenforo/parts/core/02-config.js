    // core/02-config.js
    // Owns: feature toggles (DEFAULT_FEATURES, SETTINGS_META), GM storage helpers and the smg-off kill switch.
    // Exposes: FEATURES, saveFeatures, gmGet, gmSet, smgDisabled, SETTINGS_META, FEATURES_KEY.
    // Depends on: GM_getValue/GM_setValue (localStorage fallback).
    // =========================================================
    // CONFIG
    // =========================================================

    const DEFAULT_FEATURES = {
        autoFullImages: true,       // "Grade de imagens nos posts": qualidade média + grade masonry por post (off = thumbs nativas)
        autoLoadRedgifs: true,      // auto-click nos placeholders de redgifs
        redgifsPlayer: true,        // troca o iframe do redgifs por <video> nativo (mp4 da API); à prova de falha (restaura o iframe)
        autoExpandSpoilers: true,   // abre os spoilers automaticamente
        dockLabels: false,          // Show a short caption on dock icons.
        topBar: true,               // topbar reformulada (ícones + popovers agrupados; esconde a nav nativa)
        keyboardShortcuts: true,    // atalhos de teclado (j/k/[/]/g/v/f//)
        infiniteScrollThreads: true,  // rolagem infinita em tópicos (threads)
        infiniteScrollTimeline: true, // rolagem infinita no feed (chave persistida: não renomear)
        infiniteScrollWatched: true,  // rolagem infinita em fóruns / tópicos seguidos (watched)
        thumbPlaceholders: true,    // marca no lugar de thumb ausente/quebrada (grid/lista)
        replaceThumbsWithFull: false, // substitui miniaturas pelas imagens finais em resolução completa (desabilitado por padrão)
        homeRemake: true,           // reformula a home (cards/atalhos/sidebar pro topo) — off = home original
        customFavicon: true,        // troca a favicon pela marca SMG (SMG only)
        headerNotices: true,        // recolhe os avisos (.notices--block) num iconezinho dentro da página
        unwrapLinks: true,          // pula o aviso de link externo (goto/redirect → URL real)
        revealLikedPosts: true,     // SMG: recarrega o post escondido após reagir (like/medalha)
        imagepondEmbeds: true,      // SMG: troca o iframe do imagepond.net/videos pelo nosso player (scrape do mp4)
        cyberdropEmbeds: true,      // troca o iframe do cyberdrop /e/ (fica em branco atrás do DDoS-Guard) pelo nosso player (API do host)
        directMedia: true,          // embeda mídia DIRETA (susercontent/Shopee, .mp4/.webm/.webp em link cru)
        fileHostCards: true,        // links de file-host (pixeldrain/bunkr/gofile/mega/cyberdrop/…) → card estilizado (thumb/logo + host + tipo)
        groupLinks: true,           // agrupa os links de file-host (GoFile/Bunkr/…) numa barra de chips no post
        shareDirectLink: true,      // Compartilhar copia o link direto do post (em vez de abrir o menu de compartilhamento do XF)
        bookmarksFeed: true,        // /account/bookmarks: substitui a lista nativa por um feed com os posts salvos (igual o feed da home)
        hoverZoom: true,            // foto do cabeçalho do tópico e do rail de alertas amplia num preview flutuante no hover (só mouse)
    };

    // persistência (engrenagem na dock) — GM_*Value com fallback p/ localStorage
    const FEATURES_KEY = 'smg-features';
    const DOCK_HIDDEN_KEY = 'smg-dock-hidden';
    const DOCK_POSITION_KEY = 'smg-dock-position';
    const DOCK_POSITIONS = ['bottom', 'left', 'right'];
    const DOCK_SIZE_KEY = 'smg-dock-size';
    const DOCK_SIZES = ['compact', 'standard', 'large'];
    const gmGet = (k, d) => { try { return typeof GM_getValue === 'function' ? GM_getValue(k, d) : (localStorage.getItem(k) ?? d); } catch { return d; } };
    const gmSet = (k, v) => { try { if (typeof GM_setValue === 'function') GM_setValue(k, v); else localStorage.setItem(k, v); } catch {} };
    // kill-switch global: se o site quebrar com o mod, rode gmSet('smg-off','1') (ou localStorage) e recarregue.
    const smgDisabled = gmGet('smg-off', '0') === '1';

    const FEATURES = (() => {
        let stored = {};
        try { stored = JSON.parse(gmGet(FEATURES_KEY, '{}')) || {}; } catch {}
        const features = { ...DEFAULT_FEATURES, ...stored };
        if (Object.hasOwn(features, 'infiniteScroll')) {
            if (!features.infiniteScroll) {
                features.infiniteScrollThreads = false;
                features.infiniteScrollTimeline = false;
                features.infiniteScrollWatched = false;
            }
            delete features.infiniteScroll;
            gmSet(FEATURES_KEY, JSON.stringify(features));
        }
        return features;
    })();

    function saveFeatures() { gmSet(FEATURES_KEY, JSON.stringify(FEATURES)); }

    // toggles do painel de settings — agrupados por categoria, cada um com descrição do impacto.
    // desc é bilíngue inline ({en,pt}); o label é traduzido pelo i18nDom (dicionário).
    const SETTINGS_META = [
        { section: 'Threads', groups: [
            { title: 'Reading', items: [
                { key: 'infiniteScrollThreads', label: 'Infinite scroll in threads', desc: { en: 'Loads the next thread page automatically when you reach the bottom.', pt: 'Carrega a próxima página do tópico automaticamente ao chegar ao fim.' } },
                { key: 'revealLikedPosts', label: 'Reveal locked posts on reacting', desc: { en: 'On SMG, reloads a like/medal-locked post on its own as soon as you react — no manual refresh.', pt: 'No SMG, recarrega sozinho o post liberado por curtida/medalha assim que você reage, sem atualizar na mão.' } },
                { key: 'autoExpandSpoilers', label: 'Auto-expand spoilers', desc: { en: 'Opens every spoiler in a post as it loads. When off, spoilers stay closed until you click them.', pt: 'Abre todos os spoilers do post assim que ele carrega. Desligado, os spoilers ficam fechados até você clicar.' } },
                { key: 'shareDirectLink', label: 'Share copies the direct link', desc: { en: 'Share on a post copies its direct link straight to the clipboard instead of opening the sharing menu.', pt: 'O Compartilhar do post copia o link direto para a área de transferência, em vez de abrir o menu de compartilhamento.' } },
            ] },
            { title: 'Images', items: [
                { key: 'autoFullImages', label: 'Image grid in posts', desc: { en: "Lays each post's images out in a masonry mosaic and loads them at medium quality to save data. Off, it keeps the original thumbnails, with no grid.", pt: 'Dispõe as imagens de cada post num mosaico (masonry) e as carrega em qualidade média, para poupar dados. Desligado, mantém as miniaturas originais, sem grade.' } },
                { key: 'replaceThumbsWithFull', label: 'Replace thumbnails with full images', desc: { en: 'Replaces post thumbnails with their full resolution images directly in the post (uses more data).', pt: 'Substitui as miniaturas dos posts pelas imagens finais em resolução completa diretamente no post (consome mais dados).' } },
            ] },
            { title: 'Videos', items: [
                { key: 'autoLoadRedgifs', label: 'RedGifs — load automatically', desc: { en: 'Opens RedGifs players on their own, without requiring a click on the load prompt.', pt: 'Abre os players do RedGifs sozinho, sem exigir o clique no aviso de carregamento.' } },
                { key: 'redgifsPlayer', label: 'RedGifs — built-in player', desc: { en: "Replaces the default RedGifs player with a native one — true aspect ratio, mute and scrubbing. Falls back to the original if the API doesn't respond.", pt: 'Troca o player padrão do RedGifs por um nativo, com proporção real, mudo e controle de tempo. Retorna ao original caso a API não responda.' } },
                { key: 'imagepondEmbeds', label: 'ImagePond — built-in player', desc: { en: 'Replaces the imagepond.net video iframe with the native player (own controls). Falls back to the original when it can\'t.', pt: 'Troca o iframe de vídeo do imagepond.net pelo player nativo (controles próprios). Recorre ao original quando não consegue.' } },
                { key: 'cyberdropEmbeds', label: 'Cyberdrop — built-in player', desc: { en: 'The cyberdrop embed loads blank inside the forum (the host sits behind DDoS-Guard), leaving the post empty. Resolves the video through the host API and plays it in the native player, with a link back to the file.', pt: 'O embed do cyberdrop carrega em branco dentro do fórum (o host fica atrás do DDoS-Guard) e o post fica vazio. Resolve o vídeo pela API do host e toca no player nativo, com link de volta pro arquivo.' } },
            ] },
            { title: 'Links & files', items: [
                { key: 'directMedia', label: 'Direct media from CDNs', desc: { en: 'Embeds standalone files (.mp4/.webm and images from CDNs like Shopee) in place of the raw link.', pt: 'Incorpora arquivos avulsos (.mp4/.webm e imagens de CDNs como o Shopee) no lugar do link cru.' } },
                { key: 'fileHostCards', label: 'File-host link cards', desc: { en: 'Turns file-host links (Pixeldrain, Bunkr, GoFile, MEGA, Cyberdrop…) into a clear card: thumbnail or host logo on the left, plus type and item count for galleries.', pt: 'Transforma links de hospedagem (Pixeldrain, Bunkr, GoFile, MEGA, Cyberdrop…) num card claro: miniatura ou logo do host à esquerda, com o tipo e a contagem de itens nas galerias.' } },
                { key: 'unwrapLinks', label: 'Skip external link warning', desc: { en: 'Skips the warning page for outbound forum links (goto/redirect); the click goes straight to the destination.', pt: 'Ignora a página de alerta dos links externos do fórum (goto/redirect); o clique segue direto ao destino.' } },
                { key: 'groupLinks', label: 'Gather download links', desc: { en: 'Gathers file-host links (GoFile, Bunkr, Pixeldrain…) into a shortcut bar at the end of the post, without touching the text.', pt: 'Agrupa os links de hospedagem (GoFile, Bunkr, Pixeldrain…) numa barra de atalhos ao fim do post, sem mexer no texto.' } },
            ] },
        ] },
        { section: 'Feed', groups: [
            { title: 'Followed posts', items: [
                { key: 'infiniteScrollTimeline', label: 'Infinite scroll in feed', desc: { en: 'Loads older posts automatically when scrolling the feed of followed posts.', pt: 'Carrega posts mais antigos automaticamente ao rolar o feed de posts seguidos.' } },
            ] },
            { title: 'Saved posts', items: [
                { key: 'bookmarksFeed', label: 'Bookmarks as a feed', desc: { en: 'Replaces the bookmarks page with a feed of your saved posts (media inline), just like the home feed.', pt: 'Substitui a página de salvos por um feed dos seus posts salvos (mídia inline), igual ao feed da home.' } },
            ] },
        ] },
        { section: 'Topics', groups: [
            { items: [
                { key: 'infiniteScrollWatched', label: 'Infinite scroll in watched & forums', desc: { en: 'Loads next pages automatically in watched lists and forum thread listings.', pt: 'Carrega as próximas páginas automaticamente em listas de seguidos e fóruns.' } },
                { key: 'thumbPlaceholders', label: 'Placeholder for missing thumbnails', desc: { en: 'Puts a branded badge in forum and followed-topic listings for thumbnails that are missing or failed to load.', pt: 'Coloca um selo com a identidade do site nas listas de fóruns e tópicos seguidos para miniaturas que faltam ou falharam ao carregar.' } },
            ] },
        ] },
        { section: 'Homepage', groups: [
            { items: [
                { key: 'homeRemake', label: 'Reworked homepage', desc: { en: 'Reorganizes the home into clickable cards, moves the sidebar to the top and merges the smaller sections.', pt: 'Reorganiza a home em cards clicáveis, leva a barra lateral para o topo e agrupa as seções menores.' } },
            ] },
        ] },
        { section: 'Navigation', groups: [
            { title: 'Dock', items: [
                { key: 'dockLabels', label: 'Show dock labels', desc: { en: 'Displays short captions below dock icons on desktop and mobile, in every position.', pt: 'Mostra rótulos curtos abaixo dos ícones da dock no desktop e no celular, em todas as posições.' } },
            ] },
            { title: 'Top bar', items: [
                { key: 'topBar', label: 'Redesigned top bar', desc: { en: "Replaces the original header with a lean bar that gathers search, discover, watched, alerts and account into icons.", pt: 'Substitui o cabeçalho original por uma barra enxuta, com busca, descobrir, seguindo, alertas e conta reunidos em ícones.' } },
                { key: 'headerNotices', label: 'Collapsible forum notices', desc: { en: 'Opens forum announcements from the redesigned top bar. With that bar disabled, they open above the page content.', pt: 'Abre avisos do fórum na barra superior redesenhada. Com a barra desativada, abre os avisos acima do conteúdo.' } },
                { key: 'customFavicon', label: 'Custom tab icon', desc: { en: "Swaps the icon shown on the browser tab for the site's identity (SocialMediaGirls only).", pt: 'Troca o ícone exibido na aba do navegador pela identidade do site (somente no SocialMediaGirls).' } },
            ] },
            { title: 'Alerts & notifications', items: [
                { key: 'hoverZoom', label: 'Zoom pictures on hover', desc: { en: 'Resting the mouse on the thread picture in the header or in notification lists and the alerts panel shows it enlarged. Mouse only.', pt: 'Ao parar o mouse sobre a foto do tópico no cabeçalho ou nas listas e no painel de notificações, ela aparece ampliada. Só com mouse.' } },
            ] },
        ] },
        { section: 'Shortcuts', groups: [
            { items: [
                { key: 'keyboardShortcuts', label: 'Keyboard shortcuts', desc: { en: 'j / k posts · [ ] pages · g go to page · v grid/list · f media (feed) · n notifications · / search. In media: v gallery/feed · Esc close.', pt: 'j / k posts · [ ] páginas · g ir para página · v grade/lista · f mídia (feed) · n notificações · / buscar. Na mídia: v galeria/feed · Esc fecha.' } },
            ] },
        ] },
    ];
