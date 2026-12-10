/* Preferência no perfil do banco. O cache usa o ID estável, nunca o JWT. */
(() => {
    const raiz = document.documentElement;
    const ler = chave => { try { return localStorage.getItem(chave); } catch { return null; } };
    const gravar = (chave, valor) => { try { localStorage.setItem(chave, valor); } catch { /* Cache opcional. */ } };
    const chave = id => `afasa-tema:perfil:${id}`;
    const contexto = () => ({ token: ler('token'), id: ler('userIdPerfil') });
    let carregando = Promise.resolve();
    function atualizarBotao() {
        const botao = document.getElementById('alternar-tema');
        if (!botao) return;
        const escuro = raiz.dataset.tema === 'escuro';
        botao.setAttribute('aria-pressed', String(escuro));
        botao.textContent = escuro ? 'Modo escuro: ativado' : 'Modo escuro: desativado';
        botao.title = escuro ? 'Ativar modo claro' : 'Ativar modo escuro';
    }
    function aplicarTema(tema) {
        raiz.dataset.tema = tema === 'claro' ? 'claro' : 'escuro';
        atualizarBotao();
    }
    function cacheAtual() {
        const c = contexto();
        aplicarTema(c.token && c.id ? ler(chave(c.id)) : 'escuro');
    }
    async function carregar() {
        const c = contexto();
        cacheAtual();
        if (!c.token) return;
        try {
            const r = await fetch('/api/perfil/tema', { headers: { Authorization: `Bearer ${c.token}` }, cache: 'no-store' });
            if (contexto().token !== c.token) return;
            if (r.status === 401) { aplicarTema('escuro'); return; }
            if (!r.ok) return;
            const dados = await r.json();
            if (contexto().token !== c.token) return;
            gravar('userIdPerfil', String(dados.idPerfil));
            gravar(chave(dados.idPerfil), dados.tema);
            aplicarTema(dados.tema);
        } catch { /* Mantém apenas o cache desta conta se a rede estiver indisponível. */ }
    }
    cacheAtual();
    carregando = carregar();
    function iniciarBotao() {
        const botao = document.getElementById('alternar-tema');
        if (!botao) return;
        atualizarBotao();
        botao.addEventListener('click', async () => {
            botao.disabled = true;
            await carregando;
            const c = contexto();
            const anterior = raiz.dataset.tema;
            const tema = raiz.dataset.tema === 'escuro' ? 'claro' : 'escuro';
            try {
                if (!c.token) { window.exigirLogin?.(); return; }
                const r = await fetch('/api/perfil/tema', {
                    method: 'PUT', cache: 'no-store',
                    headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ tema })
                });
                if (!r.ok) throw new Error('Não foi possível salvar o tema. Tente novamente.');
                const dados = await r.json();
                if (contexto().token !== c.token) return;
                gravar(chave(dados.idPerfil), dados.tema);
                aplicarTema(dados.tema);
            } catch (erro) { aplicarTema(anterior); alert(erro.message); }
            finally { botao.disabled = false; }
        });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarBotao, { once: true });
    } else iniciarBotao();
    window.afasaTema = {
        carregar: () => (carregando = carregar()),
        login(id, tema) { gravar(chave(id), tema || 'escuro'); aplicarTema(tema); },
        sair() { aplicarTema('escuro'); }
    };
    window.addEventListener('storage', evento => {
        if (evento.key === 'token' || evento.key === 'userIdPerfil' || evento.key === null) carregando = carregar();
        else if (evento.key === chave(contexto().id)) cacheAtual();
    });
})();
