(() => {
    const $ = id => document.getElementById(id), msg = texto => { $('privacidade-mensagem').textContent = texto; };
    async function abrir() {
        $('privacidade-dialog').showModal(); msg('Carregando…'); $('form-notificacoes-preferencia').querySelector('button').disabled = true; $('form-alterar-senha').reset();
        try { const [p, pref] = await Promise.all([api.get('/perfil'), api.get('/perfil/privacidade')]); $('privacidade-conta').textContent = p.data.nome + ' — ' + p.data.email; $('notificacoes-ativas').checked = pref.data.notificacoes_ativas; msg(''); $('form-notificacoes-preferencia').querySelector('button').disabled = false; }
        catch (e) { msg(mensagemErroApi(e, 'Não foi possível carregar sua conta.')); }
    }
    document.addEventListener('DOMContentLoaded', () => {
        for (const id of ['abrir-privacidade', 'abrir-notificacoes-preferencia']) { const b = $(id); b.onclick = abrir; b.onkeydown = e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); abrir(); } }; }
        $('fechar-privacidade').onclick = () => $('privacidade-dialog').close();
        $('form-notificacoes-preferencia').onsubmit = async e => { e.preventDefault(); const b = e.currentTarget.querySelector('button'); b.disabled = true; try { await api.put('/perfil/privacidade', { notificacoes_ativas: $('notificacoes-ativas').checked }); msg('Preferência salva.'); } catch (e) { msg(mensagemErroApi(e, 'Não foi possível salvar.')); } finally { b.disabled = false; } };
        $('form-alterar-senha').onsubmit = async e => {
            e.preventDefault(); const novaSenha = $('nova-senha').value, confirmacaoSenha = $('confirmacao-senha').value;
            if (novaSenha !== confirmacaoSenha) { msg('A confirmação da nova senha não confere.'); return; }
            const b = e.currentTarget.querySelector('button'); b.disabled = true;
            try { const { data } = await api.put('/auth/senha', { senhaAtual: $('senha-atual').value, novaSenha, confirmacaoSenha }); window.encerrarSessaoLocal(); alert(data.mensagem); location.replace('/login.html'); }
            catch (e) { msg(mensagemErroApi(e, 'Não foi possível alterar a senha.')); b.disabled = false; }
        };
    });
})();
