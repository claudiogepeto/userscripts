    // core/03-i18n.js
    // Owns: UI translation (English keys, I18N_PT table chosen by <html lang>) and login/register links.
    // Exposes: i18n, i18nDom, IS_PT, navHref, isLoggedIn, loginHref, registerHref, wireAuthClick.
    // Depends on: nothing.
    // =========================================================
    // i18n: traduz a UI QUE A GENTE INJETA conforme o idioma do site (<html lang>).
    // Default = inglês (as próprias chaves). PT-BR quando o XF está em pt-*.
    // i18n(str)      → traduz uma string (usada nos helpers de botão + textos dinâmicos)
    // i18nDom(root)  → varre os text nodes + placeholder/title/aria-label/data-label de um
    //                  widget NOSSO e troca pelo PT. Só casa chaves exatas em inglês, então
    //                  conteúdo nativo do site (já em PT) e nomes próprios passam intactos.
    // =========================================================
    const IS_PT = /^pt/i.test((document.documentElement.getAttribute('lang') || navigator.language || '').trim());
    const I18N_PT = {
        'GIF controls': 'Controles do GIF', 'GIF frame': 'Quadro do GIF', 'Previous frame': 'Quadro anterior', 'Next frame': 'Próximo quadro', 'Play': 'Reproduzir', 'Pause': 'Pausar',
        // settings — seções (painel + sheet mobile do dock)
        'Media': 'Mídia', 'Images': 'Imagens', 'General': 'Geral', 'Post': 'Post', 'Navigation': 'Navegação', 'Page': 'Página',
        'Appearance': 'Aparência', 'Videos': 'Vídeos', 'Links & files': 'Links e arquivos', 'Infinite scroll': 'Rolagem infinita', 'Thread & reading': 'Thread e leitura',
        // settings — labels dos toggles (a descrição é inline no SETTINGS_META)
        'Redesigned top bar': 'Barra superior redesenhada', 'Reworked homepage': 'Página inicial reformulada',
        'Notices tucked into an icon': 'Avisos recolhidos num ícone', 'Custom tab icon': 'Ícone da aba personalizado', 'Zoom pictures on hover': 'Zoom nas fotos ao passar o mouse',
        'Image grid in posts': 'Grade de imagens nos posts',
        'Replace thumbnails with full images': 'Substituir miniaturas pelas imagens finais', 'Placeholder for missing thumbnails': 'Marcador para miniatura ausente',
        'RedGifs — load automatically': 'RedGifs — carregar automaticamente', 'RedGifs — built-in player': 'RedGifs — player próprio',
        'ImagePond — built-in player': 'ImagePond — player próprio', 'Cyberdrop — built-in player': 'Cyberdrop — player próprio',
        'File-host link cards': 'Cards para links de hospedagem', 'Bookmarks as a feed': 'Salvos em formato de feed',
        'Share copies the direct link': 'Compartilhar copia o link direto',
        'Direct media from CDNs': 'Mídia direta de CDNs',
        'Skip external link warning': 'Pular aviso de link externo', 'Gather download links': 'Reunir links de download',
        'Infinite scroll in threads': 'Rolagem infinita nos tópicos', 'Infinite scroll in feed': 'Rolagem infinita no feed',
        'Infinite scroll in watched & forums': 'Rolagem infinita em seguidos e fóruns',
        'Infinite scroll in thread': 'Rolagem infinita no tópico',
        'Reveal locked posts on reacting': 'Revelar posts bloqueados ao reagir', 'Auto-expand spoilers': 'Abrir spoilers automaticamente',
        'Keyboard shortcuts': 'Atalhos de teclado', 'Gallery': 'Galeria', 'Expand': 'Maximizar',
        // cyberdrop
        'Open on cyberdrop': 'Abrir no cyberdrop',
        // estados da mídia morta (buildDeadBox) — o código HTTP vem da sonda; estes são o "porquê" em texto
        'file deleted': 'arquivo apagado', 'unavailable': 'indisponível', 'Error': 'Erro',
        'Couldn’t load': 'Não carregou', 'Checking what happened…': 'Verificando o que houve…',
        'The host didn’t deliver this file': 'O host não entregou este arquivo',
        'File deleted': 'Arquivo apagado', 'The host removed this file': 'O host removeu este arquivo',
        'Blocked by the host': 'Bloqueado pelo host', 'It only opens on the host’s own page': 'Só abre na página do próprio host',
        'Too many requests': 'Muitas requisições', 'Wait a moment and try again': 'Espere um pouco e tente de novo',
        'Host is down': 'Host fora do ar', 'Try again in a while': 'Tente de novo daqui a pouco',
        'Didn’t load here': 'Não carregou aqui', 'The file is online; it may have been a hiccup': 'O arquivo está no ar; pode ter sido instabilidade',
        'Unavailable': 'Indisponível', 'The host refused this file': 'O host recusou este arquivo',
        'No response': 'Sem resposta', 'The host didn’t answer': 'O host não respondeu',
        'Try again': 'Tentar de novo',
        // cards de mídia e galeria
        'item': 'item', 'items': 'itens', 'File': 'Arquivo', 'Video': 'Vídeo', 'Image': 'Imagem', 'Copy link': 'Copiar link', 'Open': 'Abrir',
        'Done': 'Pronto',
        'Copied!': 'Copiado!', 'Link copied': 'Link copiado', 'Decrease': 'Diminuir', 'Increase': 'Aumentar', 'Go': 'Ir', 'Remove': 'Remover',
        'author': 'autor', 'titles only': 'só títulos', 'Nothing here yet.': 'Nada aqui ainda.', 'Couldn’t load.': 'Não foi possível carregar.',
        // dock — thread
        'Search': 'Buscar',
        'Copy link to this post': 'Copiar link deste post', 'Bookmark this post': 'Salvar post nos favoritos',
        'Filter threads': 'Filtrar tópicos (tags, autor, status)',
        // post card (reddit) — action bar
        'Share': 'Compartilhar', 'Save': 'Salvar', 'Reply': 'Responder', 'Comment': 'Comentar', 'Comments': 'Comentários',
        'Watch thread': 'Acompanhar tópico', 'Unwatch thread': 'Deixar de acompanhar',
        'Date': 'Data', 'Reactions': 'Reações',   // labels curtos do botão de sort (pílula)
        'First page': 'Primeira página', 'Last page': 'Última página',
        'Prev page': 'Página anterior', 'Next page': 'Próxima página', 'Go to page': 'Ir para página',
        'Scroll to top': 'Rolar para o topo', 'Scroll to bottom': 'Rolar para o fim',
        'Filter': 'Filtrar', 'Filter by author': 'Filtrar por autor',
        // dock — navegação + geral
        'Home': 'Início', 'Alerts': 'Alertas', 'Watched': 'Seguindo', 'Discover': 'Descobrir', 'Explore': 'Explorar',
        'Account': 'Conta', 'View mode': 'Modo de visualização',
        'Mark all as read': 'Marcar tudo como lido',
        'Page navigation': 'Navegação de página',
        'Search settings': 'Buscar configurações', 'Settings categories': 'Categorias de configuração',
        'About': 'Sobre', 'Version': 'Versão', 'Apply': 'Aplicar', 'Reload to apply settings': 'Recarregar para aplicar os ajustes',
        'Follow': 'Seguir', 'Sort': 'Ordenar', 'View': 'Vista', 'Top': 'Topo', 'First': 'Primeira', 'Last': 'Última',
        'Reading': 'Leitura', 'Topics': 'Listas de tópicos', 'Homepage': 'Página inicial', 'Shortcuts': 'Atalhos',
        'Dock': 'Dock', 'Top bar': 'Barra superior', 'Alerts & notifications': 'Alertas e notificações',
        'Collapsible forum notices': 'Avisos recolhíveis', 'Show dock labels': 'Mostrar rótulos na dock',
        'Followed posts': 'Posts seguidos', 'Saved posts': 'Posts salvos', 'Local data': 'Dados locais',
        'Sets how long followed posts stay in the local feed.': 'Define por quanto tempo os posts seguidos ficam no feed local.',
        'Moves the floating dock on desktop and mobile.': 'Move a dock flutuante no desktop e no celular.',
        'Video player': 'Player de vídeo', 'Play video': 'Reproduzir vídeo',
        'Audio controls are in the video player': 'Os controles de áudio ficam no player de vídeo',
        'Show previews': 'Mostrar previews', 'Hide previews': 'Recolher previews',
        'Previous previews': 'Previews anteriores', 'Next previews': 'Próximos previews',
        'Open image': 'Abrir imagem', 'Open video': 'Abrir vídeo',
        'Dock size': 'Tamanho da dock', 'Changes the size of the floating dock.': 'Ajusta o tamanho da dock flutuante.',
        'Compact': 'Compacta', 'Standard': 'Padrão', 'Large': 'Grande', 'More thread actions': 'Mais ações do tópico',
        'Created on': 'Criado em',
        'Dock position': 'Posição da dock', 'Bottom': 'Embaixo', 'Left': 'Esquerda', 'Right': 'Direita',
        'Settings': 'Configurações', 'Options': 'Opções',
        'Hide dock': 'Ocultar dock', 'Show dock': 'Exibir dock',
        'Search setting…': 'Buscar ajuste…', 'No settings found': 'Nenhum ajuste encontrado', 'Restore defaults': 'Restaurar padrões', 'Reload': 'Recarregar', 'Restore default settings?': 'Restaurar as configurações padrão?',
        'Keep posts for (days)': 'Guardar posts por (dias)',
        // busca
        'Search the forum…': 'Buscar no fórum…', 'Search in': 'Buscar em', 'Everywhere': 'Em tudo',
        'Search the forum': 'Buscar no fórum', 'Type at least 3 characters to see results': 'Digite ao menos 3 caracteres para ver resultados',
        // feed (river de posts na /watched/threads)
        'Feed': 'Feed', 'Open feed': 'Abrir feed', 'List': 'Lista', 'Open in thread': 'Abrir no tópico', 'Load more': 'Carregar mais', 'post by': 'postado por',
        'No recent posts': 'Nenhum post recente',
        'Saved': 'Salvos', 'Saved state': 'Salvo', 'Nothing saved yet': 'Nada salvo ainda', 'Loading saved posts…': 'Carregando os posts salvos…',
        'Setting up your feed': 'Configurando seu feed', 'Reading the threads you follow…': 'Lendo as threads que você segue…',
        'threads': 'tópicos', 'posts': 'posts', 'Remove from saved': 'Remover dos salvos', 'Saved item': 'Item salvo',
        'new post': 'post novo', 'new posts': 'novos posts', 'Home': 'Início',
        'Threads': 'Tópicos', 'This forum': 'Este fórum', 'This thread': 'Este tópico',
        'Filters': 'Filtros', 'Titles only': 'Só títulos', 'Author (optional)': 'Autor (opcional)',
        'Recent searches': 'Buscas recentes', 'Show all': 'Ver todas',
        'Clear': 'Limpar', 'Advanced': 'Avançado', 'Enter to search': 'Enter para buscar',
        'Close': 'Fechar', 'Back': 'Voltar', 'Press Esc to close': 'Pressione Esc para fechar',
        'Search thread titles only (ignores post text)': 'Busca só nos títulos dos tópicos (ignora o texto dos posts)',
        'Clear all recent searches?': 'Limpar todas as buscas recentes?',
        // filtro por autor + filtro da listagem
        'Username': 'Usuário',
        'Started by': 'Iniciado por', 'Last updated': 'Última atualização', 'Sort by': 'Ordenar por',
        // estados
        'Loading…': 'Carregando…',
        'Loading all followed pages…': 'Carregando todas as páginas seguidas…',
        'All followed pages are loaded.': 'Todas as páginas seguidas foram carregadas.',
        'Partial list: some followed pages may not be loaded.': 'Lista parcial: algumas páginas seguidas podem não ter sido carregadas.',
        'Sync failed; the last complete saved list is shown.': 'A sincronização falhou; a última lista completa salva continua exibida.',
        'Sync paused; cached results are shown.': 'Sincronização pausada; os resultados em cache continuam exibidos.',
        'Updating saved followed threads…': 'Atualizando os tópicos seguidos salvos…',
        'Retry sync': 'Tentar sincronizar de novo', 'Cancel sync': 'Cancelar sincronização',
        'Syncing followed threads': 'Sincronizando tópicos seguidos', 'Followed threads sync': 'Sincronização de tópicos seguidos',
        'Continue in background': 'Continuar em segundo plano', 'Sync now': 'Sincronizar agora', 'Syncing…': 'Sincronizando…',
        'Sync incomplete; retry to resume.': 'Sincronização incompleta; tente novamente para retomar.',
        'Complete saved list': 'Lista completa salva', 'Last complete sync': 'Última sincronização completa',
        'No complete sync is saved yet.': 'Ainda não há uma sincronização completa salva.',
        'Sync status unavailable.': 'Status da sincronização indisponível.', 'Not synced yet': 'Ainda não sincronizado',
        'Followed list': 'Tópicos seguidos', 'Show saved sync status and update the complete followed list.': 'Veja o status salvo e atualize a lista completa de tópicos seguidos.',
        'Sync has not run yet.': 'A sincronização ainda não foi executada.',
        'Search all followed threads': 'Buscar em todos os tópicos seguidos',
        // topbar — Explore
        'Threads': 'Tópicos', 'Community': 'Comunidade',
        'Trending': 'Em alta', 'Threads with the most reactions right now': 'Tópicos com mais reações neste momento',
        "What's new": 'Novidades', 'Latest posts across the forum': 'Posts mais recentes de todo o fórum',
        'Featured': 'Em destaque', 'Threads selected by the staff': 'Tópicos selecionados pela equipe',
        'Find threads': 'Encontrar tópicos', 'Find threads you started and filter results': 'Encontre tópicos que você iniciou e filtre os resultados',
        'Unanswered': 'Sem resposta', 'Threads without replies yet': 'Tópicos que ainda não receberam respostas',
        'Members': 'Membros', 'Browse the member list': 'Explore a lista de membros',
        'Online now': 'Online agora', 'Who is on the forum right now': 'Quem está no fórum neste momento',
        'Activity': 'Atividade', 'Everything happening across the forum': 'Tudo o que está acontecendo no fórum',
        // topbar — conta
        'Profile': 'Perfil', 'View profile': 'Ver perfil', 'Your account': 'Sua conta', 'Post thread': 'Criar tópico',
        'Messages': 'Mensagens', 'Your threads': 'Seus tópicos', 'Contributed': 'Participações',
        'Your tickets': 'Seus tickets', 'Bookmarks': 'Salvos', 'Watched forums': 'Fóruns seguidos',
        'Preferences': 'Preferências', 'History': 'Histórico', 'Log out': 'Sair',
        // topbar — misc
        'See all': 'Ver tudo', 'Mark read': 'Marcar como lido', 'Notices': 'Avisos',
        'Updates': 'Avisos', 'Dismiss': 'Dispensar', 'Dismiss all': 'Dispensar tudo',
        // painel lateral docked (rail à direita: alertas)
        'Docked side panel': 'Painel lateral fixo',
        'Close panel': 'Fechar painel',
        // visitante (deslogado)
        'Log in': 'Entrar', 'Register': 'Cadastrar',
        'Refresh': 'Atualizar', 'All': 'Todas', 'Unread': 'Não lidas', 'Drag to resize': 'Arraste para redimensionar',
        'No notifications yet': 'Nenhuma notificação ainda',
        'End of the list': 'Fim da lista',
        // home feed
        'Latest posts': 'Últimos posts', 'Following': 'Seguindo', 'Categories': 'Categorias', 'Sites': 'Sites', 'Site Navigation': 'Navegação do site', 'Discussions': 'Discussões', 'Requests': 'Requests', 'More categories': 'Outras categorias', 'More sites': 'Outros sites', 'forums': 'fóruns', 'forum': 'fórum',
        // barras (smgBarBtn)
        'Previous': 'Anterior', 'Next': 'Próximo', 'Go to new': 'Ir para os novos',
        'Watch': 'Seguir', 'Unwatch': 'Deixar de seguir', 'Translate': 'Traduzir', 'More': 'Mais',
        'Order by': 'Ordenar por',
        'Relevance': 'Relevância', 'by date': 'por data',
        // feed de mídia
        'No media on this page': 'Sem mídia nesta página', 'Filter media': 'Filtrar mídia',
        'Thumbnails': 'Miniaturas', 'Sound': 'Som', 'Mute': 'Mudo', 'Unmute': 'Ativar som',
        'Play/Pause': 'Tocar/Pausar', 'Fullscreen': 'Tela cheia', 'Volume': 'Volume',
        'Open in new tab': 'Abrir em nova guia', 'Open in viewer': 'Abrir no visualizador',
        'Back 5s': 'Voltar 5s', 'Forward 5s': 'Avançar 5s', 'Loop': 'Repetir', 'Picture-in-picture': 'Picture-in-picture',
        'Download / open original': 'Baixar / abrir original', 'Gallery mode': 'Modo galeria', 'More': 'Mais', 'Speed': 'Velocidade', 'Normal': 'Normal',
        'Edit in search bar': 'Editar na barra de busca', 'Search on': 'Buscar no',
        'No results': 'Sem resultados', 'See all results': 'Ver todos os resultados', 'Search failed': 'Busca falhou',
        'Search commands': 'Comandos de busca', 'search post text': 'buscar no texto do post', 'Thread': 'Tópico', 'Forum': 'Fórum', 'Search in this thread': 'Buscar neste tópico',
        'of {total}': 'de {total}',
        'Enter a whole page number from 1 to {total}.': 'Digite um número de página inteiro de 1 a {total}.',
        'Page {current} of {total}': 'Página {current} de {total}',
        'Search titles only': 'Buscar somente nos títulos',
        'Search titles only by default': 'Buscar somente nos títulos por padrão',
        'Match every search term in the title': 'Exigir todos os termos da busca no título',
        'No results with selected filters': 'Nenhum resultado com os filtros selecionados',
        'Retry': 'Tentar novamente',
        'Search defaults': 'Padrões da busca', 'Titles only by default': 'Só títulos por padrão', 'Newest first by default': 'Mais recentes primeiro', 'Match partial words': 'Buscar por parte da palavra',
        // aviso único da galeria/feed (navegação própria)
        'Gallery and Feed': 'Galeria e Feed', 'Got it': 'Entendi',
        'Gallery and Feed browse the whole thread with their own pagination — they start at page 1 and page through all the media, independently of where you are reading. Use their own pager and sort.':
            'A Galeria e o Feed percorrem a thread inteira com paginação própria — começam na página 1 e passam por toda a mídia, independente de onde você está lendo. Use o paginador e a ordenação próprios deles.',
        'Filter: all': 'Filtro: tudo', 'Filter: images': 'Filtro: imagens', 'Filter: videos': 'Filtro: vídeos',
        // turbo + misc
    };
    function i18n(s) {
        if (!IS_PT || s == null) return s;
        return Object.prototype.hasOwnProperty.call(I18N_PT, s) ? I18N_PT[s] : s;
    }
    function i18nDom(root) {
        if (!IS_PT || !root) return;
        const ATTRS = ['placeholder', 'title', 'aria-label', 'data-label'];
        root.querySelectorAll('[placeholder],[title],[aria-label],[data-label]').forEach(el => {
            ATTRS.forEach(a => {
                const v = el.getAttribute(a);
                if (v == null) return;
                const core = v.trim();
                const t = i18n(core);
                if (t !== core) el.setAttribute(a, v.replace(core, t));
            });
        });
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        const nodes = [];
        while (w.nextNode()) nodes.push(w.currentNode);
        nodes.forEach(n => {
            const raw = n.nodeValue;
            if (!raw) return;
            const core = raw.trim();
            if (!core) return;
            const t = i18n(core);
            if (t === core) return;
            const lead = (raw.match(/^\s*/) || [''])[0], tail = (raw.match(/\s*$/) || [''])[0];
            n.nodeValue = lead + t + tail;
        });
    }

    // lê o href REAL de um item da nav nativa (data-nav-id) → funciona no simpcity e no smg.
    // usado pela topbar e pelo feed da home (1ª id válida ganha; ignora '#'/javascript:).
    function navHref(...ids) {
        for (const id of ids) {
            const a = document.querySelector('a[data-nav-id="' + id + '"]');
            const h = a && a.getAttribute('href');
            if (h && h !== '#' && !/^javascript/i.test(h)) return h;
        }
        return null;
    }

    // VISITANTE vs MEMBRO. O XF marca <html data-logged-in="true|false">; tema que não marca cai no DOM
    // (grupo de membro × link de login). Indeterminado → assume membro: some com menos coisa do que
    // esconder a conta de quem está logado por engano.
    function isLoggedIn() {
        const a = document.documentElement.getAttribute('data-logged-in');
        if (a === 'true' || a === 'false') return a === 'true';
        if (document.querySelector('.p-navgroup-link--user, .p-navgroup--member')) return true;
        if (document.querySelector('.p-navgroup-link--logIn, .p-navgroup--guest')) return false;
        return true;
    }
    // o <a> de login NATIVO — clicar nele (em vez de navegar na mão) mantém o overlay do XF (data-xf-click).
    // ESCOPADO no header/nav do fórum de propósito: o nosso próprio botão de Entrar também é um
    // a[href="/login/"] e, montado no topo do body, vinha ANTES na ordem do documento — um seletor
    // solto casava com ele mesmo e o clique nunca chegava no overlay.
    function nativeLoginLink() {
        return document.querySelector('.p-navgroup-link--logIn')
            || document.querySelector('.p-nav a[data-xf-click="overlay"][href*="/login"], .p-header a[data-xf-click="overlay"][href*="/login"]')
            || document.querySelector('.p-nav a[href$="/login/"], .p-header a[href$="/login/"]');
    }
    function loginHref() {
        const a = nativeLoginLink();
        const h = a && a.getAttribute('href');
        return (h && h !== '#' && !/^javascript/i.test(h)) ? h : '/login/';
    }
    function registerHref() {   // escopado pelo mesmo motivo do login (não casar com o nosso próprio link)
        const a = document.querySelector('.p-navgroup-link--register')
            || document.querySelector('.p-nav a[href*="/register"], .p-header a[href*="/register"]');
        const h = a && a.getAttribute('href');
        return (h && h !== '#' && !/^javascript/i.test(h)) ? h : null;
    }
    // clique nos NOSSOS botões de entrar/cadastrar: repassa pro link nativo (abre o overlay do XF quando
    // existe) e só navega na mão se não houver link nativo.
    function wireAuthClick(el, kind) {
        el.addEventListener('click', e => {
            const native = kind === 'register'
                ? document.querySelector('.p-navgroup-link--register')
                : nativeLoginLink();
            if (!native || !native.getAttribute('data-xf-click')) return;   // sem overlay → deixa navegar normal
            e.preventDefault();
            native.click();
        });
    }
