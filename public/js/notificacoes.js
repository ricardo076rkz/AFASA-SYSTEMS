(() => {
    let requisicao = 0;
    function contador(total) { for (const b of document.querySelectorAll('button[onclick*="notifications-modal"]')) { const span = b.querySelector('span'); if (span) { span.textContent = total || ''; span.hidden = !total; span.className = 'notificacoes-contador'; span.removeAttribute('style'); } b.setAttribute('aria-label', `Notificações: ${total} não lidas`); } }
    async function carregar() {
        const lista = document.getElementById('notificacoes-lista'); if (!lista) return;
        const seq = ++requisicao, token = localStorage.getItem('token'); if (!token) { lista.textContent = 'Entre na sua conta para ver notificações.'; contador(0); return; }
        try {
            const { data } = await api.get('/notificacoes'); if (seq !== requisicao || token !== localStorage.getItem('token')) return;
            lista.replaceChildren(); const naoLidas = data.filter(n => !n.lida); contador(naoLidas.length);
            if (!naoLidas.length) { lista.textContent = 'Nenhuma notificação não lida.'; return; }
            for (const n of naoLidas) {
                const card = document.createElement('article'); card.className = 'notificacao-card'; card.dataset.idNotificacao = n.id_notificacao;
                const abrir = document.createElement('button'); abrir.type = 'button'; abrir.className = 'notificacao-abrir'; abrir.textContent = n.mensagem; abrir.onclick = async () => { abrir.disabled = true; try { const { data: destino } = await api.get(`/notificacoes/${n.id_notificacao}/destino`); await api.put(`/notificacoes/${n.id_notificacao}/lida`); await carregar(); location.href = destino.url; } catch (e) { alert(mensagemErroApi(e, 'Conteúdo indisponível.')); abrir.disabled = false; } };
                const data = document.createElement('p'); data.textContent = formatarData(n.criada_em);
                const ler = document.createElement('button'); ler.type = 'button'; ler.className = 'action-btn'; ler.textContent = 'Marcar como lida'; ler.onclick = async () => { ler.disabled = true; try { await api.put(`/notificacoes/${n.id_notificacao}/lida`); await carregar(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível marcar a notificação.')); ler.disabled = false; } };
                card.append(abrir, data, ler); lista.append(card);
            }
        } catch (e) { if (seq === requisicao) { contador(0); lista.textContent = mensagemErroApi(e, 'Não foi possível consultar notificações.'); } }
    }
    async function marcarTodas() { try { await api.put('/notificacoes/lidas'); await carregar(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível marcar as notificações.')); } }
    window.afasaNotificacoes = { carregar, marcarTodas };
    document.addEventListener('DOMContentLoaded', carregar);
})();
