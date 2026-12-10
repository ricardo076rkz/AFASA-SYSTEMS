/* Navegação pública e comandos de conta. A API verifica os vínculos novamente. */
(() => {
    const token = () => localStorage.getItem('token');
    const destinos = { consumer: '/consumidor/home.html', professional: '/profissional/profissional-dashboard.html', curator: '/curador/curador-dashboard.html' };
    const nomes = { consumer: 'Consumidor', professional: 'Profissional', curator: 'Curador' };
    let focoAnterior;
    function abrirLogin() {
        let modal = document.getElementById('login-necessario');
        if (!modal) {
            modal = document.createElement('dialog'); modal.id = 'login-necessario'; modal.className = 'acesso-dialog';
            modal.setAttribute('aria-labelledby', 'login-necessario-titulo');
            modal.innerHTML = '<button type="button" class="close-btn" aria-label="Fechar">×</button><h2 id="login-necessario-titulo">Entre para continuar</h2><p>Use sua conta para assistir às aulas e acessar os recursos pessoais.</p><a class="btn btn-primary" href="/login.html">Entrar</a><a class="btn" href="/signup.html">Criar conta</a>';
            document.body.append(modal);
            modal.querySelector('button').onclick = () => modal.close();
            modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
            modal.addEventListener('close', () => focoAnterior?.focus());
        }
        focoAnterior = document.activeElement;
        if (!modal.open) modal.showModal();
    }
    window.exigirLogin = () => { if (token()) return true; abrirLogin(); return false; };
    window.encerrarSessaoLocal = () => {
        for (const key of ['token', 'isLoggedIn', 'userProfile', 'userNome', 'userIdPerfil']) localStorage.removeItem(key);
        window.afasaTema?.sair();
    };
    window.trocarArea = async area => {
        if (!window.exigirLogin()) return;
        try {
            const { data } = await api.post('/auth/area', { tipoConta: area });
            localStorage.setItem('token', data.token); localStorage.setItem('userProfile', data.role);
            location.href = data.destino;
        } catch (e) { alert(mensagemErroApi(e, 'Não foi possível alternar a área.')); }
    };
    function protegido(url) {
        return /^\/(profissional|curador)\//.test(url.pathname) || /^\/consumidor\/(profile|create-post|consumidor_conteudo|consumidor_curso)(\.html)?$/.test(url.pathname);
    }
    document.addEventListener('click', e => {
        const link = e.target.closest('a[href]');
        if (!link || token()) return;
        const url = new URL(link.href, location.href);
        if (url.origin === location.origin && protegido(url)) { e.preventDefault(); e.stopImmediatePropagation(); abrirLogin(); }
    }, true);
    document.addEventListener('DOMContentLoaded', async () => {
        if (!token()) {
            const header = document.querySelector('.header-content');
            if (header) { const a = document.createElement('a'); a.href = '/login.html'; a.className = 'link-btn'; a.textContent = 'Entrar'; header.append(a); }
            return;
        }
        try {
            const { data: papeis } = await api.get('/perfil/papeis');
            function desenharAreas(p) {
                const atual = location.pathname.startsWith('/profissional/') ? 'professional' : location.pathname.startsWith('/curador/') ? 'curator' : 'consumer';
                const nav = document.createElement('nav'); nav.className = 'areas-conta'; nav.setAttribute('aria-label', 'Áreas da conta');
                for (const [area, destino] of Object.entries(destinos)) {
                    if (area === atual || !p.acessos[area]) continue;
                    const a = document.createElement('a'); a.href = destino; a.textContent = 'Ir para área ' + nomes[area]; a.dataset.area = area;
                    a.onclick = e => { e.preventDefault(); window.trocarArea(area); }; nav.append(a);
                }
                const alvo = document.getElementById('areas-conta') || document.querySelector('.dashboard-header-content');
                if (alvo) { alvo.querySelector('.areas-conta')?.remove(); alvo.append(nav); }
            }
            desenharAreas(papeis);
            const habilitar = document.getElementById('tornar-profissional');
            if (habilitar) {
                habilitar.hidden = papeis.profissional || papeis.curador;
                habilitar.onclick = async () => {
                    if (habilitar.hidden) return;
                    if (!confirm('Habilitar a área Profissional nesta mesma conta? Seus cursos e aulas dependerão da aprovação da curadoria.')) return;
                    habilitar.disabled = true;
                    try {
                        await api.post('/perfil/profissional');
                        habilitar.hidden = true;
                        desenharAreas((await api.get('/perfil/papeis')).data);
                        await window.trocarArea('professional');
                    }
                    catch (e) { alert(mensagemErroApi(e, 'Não foi possível habilitar a área.')); habilitar.disabled = false; }
                };
            }
            async function carregarMeusConteudos() {
                const conteudos = document.getElementById('meu-conteudo-real'); if (!conteudos) return;
                try {
                    const { data } = await api.get('/meus-cursos'); conteudos.replaceChildren();
                    const secao = document.getElementById('conteudos-perfil'); if (secao) secao.hidden = !data.length && !papeis.acessos.professional;
                    if (!data.length) conteudos.textContent = 'Você ainda não criou cursos.';
                    data.forEach(c => {
                        const card = document.createElement('article'); card.className = 'course-card'; card.dataset.idCurso = c.id_curso;
                        card.append(document.createElement('h3')); card.firstChild.textContent = c.nome;
                        const status = document.createElement('p'); status.textContent = 'Publicação: ' + c.status_publicacao; card.append(status);
                        if (c.ultima_avaliacao?.motivo) { const motivo = document.createElement('p'); motivo.textContent = 'Última avaliação: ' + c.ultima_avaliacao.motivo; card.append(motivo); }
                        const gerenciar = document.createElement('button'); gerenciar.type = 'button'; gerenciar.className = 'btn btn-primary'; gerenciar.dataset.acao = 'gerenciar-curso'; gerenciar.textContent = 'Gerenciar meu curso'; gerenciar.onclick = () => window.abrirRevisaoCurso(c.id_curso); card.append(gerenciar);
                        card.addEventListener('click', e => { if (!e.target.closest('a,button')) window.abrirRevisaoCurso(c.id_curso); });
                        if (['Legado', 'Aprovado'].includes(c.status_publicacao)) {
                            const a = document.createElement('a'); a.className = 'btn'; a.textContent = 'Ver publicação'; a.href = '/consumidor/course.html?id=' + c.id_curso; card.append(a);
                        }
                        conteudos.append(card);
                    });
                } catch (e) { conteudos.textContent = mensagemErroApi(e, 'Não foi possível carregar os cursos.'); }
            }
            await carregarMeusConteudos();
            document.addEventListener('afasa-conteudo-alterado', carregarMeusConteudos);
            const delegar = document.getElementById('form-delegar-curador');
            if (delegar && papeis.curador) delegar.addEventListener('submit', async e => {
                e.preventDefault(); const email = document.getElementById('curador-email').value;
                if (!confirm('Conceder o papel de curador a esta conta existente?')) return;
                const btn = delegar.querySelector('button'); btn.disabled = true;
                try { const { data } = await api.post('/curadoria/curadores', { email }); document.getElementById('delegacao-resultado').textContent = data.criado ? 'Papel de curador concedido.' : 'Esta conta já é curadora.'; }
                catch (e) { document.getElementById('delegacao-resultado').textContent = mensagemErroApi(e, 'Não foi possível delegar.'); }
                finally { btn.disabled = false; }
            });
        } catch (e) {
            if (e.response?.status === 401) { window.encerrarSessaoLocal(); }
        }
    });
    window.addEventListener('pageshow', async e => {
        if (!e.persisted || !token()) return;
        try {
            const p = (await api.get('/perfil/papeis')).data;
            const b = document.getElementById('tornar-profissional'); if (b) b.hidden = p.profissional || p.curador;
            location.reload();
        } catch { }
    });
})();
