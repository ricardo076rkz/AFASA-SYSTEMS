(() => {
    const $ = id => document.getElementById(id); let sequencia = 0;
    function desenharCursos(cursos) {
        const container = $('cursos-container'); container.replaceChildren();
        for (const c of cursos) { const a = document.createElement('a'); a.className = 'course-card'; a.href = '/consumidor/course.html?id=' + c.id_curso; const info = document.createElement('div'); info.className = 'course-info'; const titulo = document.createElement('div'); titulo.className = 'course-title'; titulo.textContent = c.nome; const texto = document.createElement('p'); texto.textContent = c.descricao || ''; const cat = document.createElement('div'); cat.className = 'course-meta'; cat.textContent = c.categoria; info.append(titulo, texto, cat); a.append(info); container.append(a); }
        if (!cursos.length) container.textContent = 'Nenhum curso nesta seleção.';
    }
    async function buscar(rolar = true) {
        const atual = ++sequencia, q = $('course-search').value.trim(), categoria = $('busca-categoria').value;
        $('busca-mensagem').textContent = 'Buscando…'; $('executar-busca').disabled = true;
        try {
            const { data } = await api.get('/busca?' + new URLSearchParams({ q, categoria })); if (atual !== sequencia) return;
            desenharCursos(data.cursos); if (!q && !categoria) { const n = document.querySelector('.stats-grid .stat-card:nth-child(2) .stat-number'); if (n) n.textContent = data.cursos.length; } await carregarPosts(data.posts); if (atual !== sequencia) return;
            const total = data.cursos.length + data.posts.length;
            $('busca-mensagem').textContent = total ? (q || categoria ? total + ' resultado(s)' : '') : 'Busca não encontrada';
            $('titulo-cursos').textContent = q || categoria ? 'Cursos encontrados' : 'Cursos disponíveis';
            if (total && rolar) { const primeiro = $('cursos-container').querySelector('.course-card') || $('posts-container').querySelector('.post-card'); primeiro?.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (primeiro) { primeiro.tabIndex = -1; primeiro.focus({ preventScroll: true }); } }
        } catch (e) { if (atual === sequencia) $('busca-mensagem').textContent = mensagemErroApi(e, 'Não foi possível pesquisar.'); } finally { if (atual === sequencia) $('executar-busca').disabled = false; }
    }
    window.afasaBuscaAtualizar = () => buscar(false);
    document.addEventListener('DOMContentLoaded', async () => {
        buscar(false);
        $('abrir-busca').onclick = () => { const fechado = $('search-container').classList.toggle('hidden'); $('abrir-busca').setAttribute('aria-expanded', String(!fechado)); if (!fechado) $('course-search').focus(); };
        $('form-busca').onsubmit = e => { e.preventDefault(); buscar(); };
        $('busca-categoria').onchange = () => buscar();
        $('clear-search-btn').onclick = () => { $('course-search').value = ''; $('busca-categoria').value = ''; buscar(false); };
        try { const respostas = await Promise.all([api.get('/posts-categorias'), api.get('/busca/sugestoes')]); for (const c of respostas[0].data) $('busca-categoria').append(new Option(c, c)); for (const termo of respostas[1].data) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secundario'; b.textContent = termo; b.onclick = () => { $('course-search').value = termo; buscar(); }; $('search-suggestions').append(b); } } catch (e) { $('busca-mensagem').textContent = mensagemErroApi(e, 'Não foi possível carregar sugestões.'); }
    });
})();
