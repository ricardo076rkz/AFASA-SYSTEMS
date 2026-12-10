// Integra as duas telas já existentes que referenciavam este arquivo ausente.
document.addEventListener('DOMContentLoaded', async () => {
    const tela = document.body.dataset.tela;
    if (!['conteudo', 'materiais'].includes(tela)) return;
    const id = new URLSearchParams(location.search).get('id');
    const el = id => document.getElementById(id);
    const msg = el('msg');
    function aviso(texto) { msg.textContent = texto; msg.style.display = texto ? 'block' : 'none'; }
    function mostrar(secao) { ['lista', 'form', 'detalhe'].forEach(s => { el('secao-' + s).hidden = s !== secao; }); }
    if (!id || !/^\d+$/.test(id)) { aviso('Selecione um curso na Home.'); return; }
    el('voltar-curso').href = `course.html?id=${encodeURIComponent(id)}`;
    const ehAula = tela === 'conteudo';
    const lista = el(ehAula ? 'aulas-container' : 'lista');
    let curso;
    let inscricao = false;
    let aulaAberta = null;
    let conclusoes = new Set();
    try {
        curso = (await api.get(`/cursos/${id}`)).data;
        el('nome-curso').textContent = curso.nome;
        el('btn-novo').hidden = true;
        if (ehAula && localStorage.getItem('token')) {
            try { const r = await api.get(`/cursos/${id}/progresso`); inscricao = true; conclusoes = new Set(r.data.aulas.filter(a => a.concluida).map(a => a.id_aula)); } catch (error) { if (error.response?.status !== 404) console.error(error); }
        }
    } catch (error) { aviso(mensagemErroApi(error, 'Não foi possível carregar o curso.')); return; }
    async function listar() {
        const dados = (await api.get(`/cursos/${id}/${ehAula ? 'aulas' : 'materiais'}`)).data;
        lista.replaceChildren();
        if (!dados.length) { lista.textContent = ehAula ? 'Nenhuma aula cadastrada.' : 'Nenhum material cadastrado.'; return; }
        dados.forEach(item => {
            if (!ehAula) { lista.appendChild(criarCardMaterial(item)); return; }
            const card = document.createElement('div'); card.className = 'course-card'; card.dataset.idAula = item.id_aula;
            const info = document.createElement('div'); info.className = 'course-info';
            const titulo = document.createElement('div'); titulo.className = 'course-title'; titulo.textContent = item.nome;
            const meta = document.createElement('div'); meta.className = 'course-meta'; meta.textContent = '⏱️ ' + formatarDuracao(item.duracao) + (conclusoes.has(item.id_aula) ? ' • Concluída' : '');
            info.append(titulo, meta); card.appendChild(info); lista.appendChild(card);
            card.addEventListener('click', async () => {
                try {
                    const { data: aula } = await api.get(`/aulas/${item.id_aula}`);
                    const corpo = el('detalhe-corpo'); corpo.replaceChildren(); const h = document.createElement('h2'); h.textContent = aula.nome; const p = document.createElement('p'); p.textContent = aula.descricao || 'Descrição não informada.'; corpo.append(h, p);
                    const mats = (await api.get(`/cursos/${id}/materiais`)).data.filter(m => m.id_aula === item.id_aula || m.id_aula == null); mats.forEach(m => corpo.appendChild(criarCardMaterial(m)));
                    mostrar('detalhe');
                    aulaAberta = item.id_aula;
                    await api.post(`/aulas/${item.id_aula}/visualizacoes`, { id_evento: crypto.randomUUID() });
                } catch (error) { aviso(mensagemErroApi(error, 'Não foi possível consultar a aula.')); }
            });
        });
    }
    document.querySelectorAll('[data-voltar-lista]').forEach(botao => botao.addEventListener('click', async () => {
        const aula = aulaAberta; aulaAberta = null; mostrar('lista'); aviso('');
        if (aula && inscricao && !conclusoes.has(aula) && confirm('Deseja registrar a aula que acabou de consultar como concluída?')) {
            try { await api.put(`/cursos/${id}/aulas/${aula}/conclusao`); conclusoes.add(aula); await listar(); aviso('Conclusão registrada.'); } catch (error) { aviso(mensagemErroApi(error, 'Não foi possível registrar a conclusão.')); }
        }
    }));
    function atualizarOrigem() { if (ehAula) return; const tipo = el('f-tipo').value; if (tipo === 'link') el('f-origem').value = 'url'; const arquivo = el('f-origem').value === 'arquivo'; el('grupo-arquivo').hidden = !arquivo; el('grupo-url').hidden = arquivo; el('f-arquivo').accept = tipo === 'pdf' ? 'application/pdf' : 'video/mp4,video/webm,video/ogg'; }
    if (!ehAula) { el('f-tipo').addEventListener('change', atualizarOrigem); el('f-origem').addEventListener('change', atualizarOrigem); }
    el('btn-novo').addEventListener('click', async () => {
        el('form').reset(); el('form-titulo').textContent = ehAula ? 'Adicionar aula' : 'Adicionar material'; el('btn-salvar').textContent = 'SALVAR';
        if (!ehAula) {
            try { const { data } = await api.get(`/cursos/${id}/aulas`); el('f-aula').replaceChildren(new Option('Curso todo', '')); data.forEach(a => el('f-aula').appendChild(new Option(a.nome, a.id_aula))); atualizarOrigem(); }
            catch (error) { aviso(mensagemErroApi(error, 'Não foi possível carregar as aulas.')); return; }
        }
        mostrar('form'); aviso('');
    });
    el('form').addEventListener('submit', async (event) => {
        event.preventDefault(); const salvar = el('btn-salvar'); salvar.disabled = true;
        try {
            if (ehAula) { await api.post(`/cursos/${id}/aulas`, { nome: el('f-nome').value, minutos: Number(el('f-minutos').value), descricao: el('f-descricao').value }); }
            else {
                const dados = new FormData(); dados.append('titulo', el('f-titulo').value); dados.append('descricao', el('f-descricao').value); dados.append('tipo', el('f-tipo').value); dados.append('id_aula', el('f-aula').value);
                if (el('f-origem').value === 'arquivo') { const arquivo = el('f-arquivo').files[0]; if (!arquivo || arquivo.size > 15 * 1024 * 1024) throw new Error('Selecione arquivo de até 15 MB.'); dados.append('arquivo', arquivo); } else { dados.append('url', el('f-url').value); }
                await api.post(`/cursos/${id}/materiais`, dados);
            }
            mostrar('lista'); aviso('Registro salvo.'); await listar();
        } catch (error) { aviso(mensagemErroApi(error, error.message || 'Não foi possível salvar.')); } finally { salvar.disabled = false; }
    });
    try { await listar(); const alvo = new URLSearchParams(location.search).get('aula'); if (alvo) { const card = document.querySelector('[data-id-aula="' + CSS.escape(alvo) + '"]'); if (card) card.click(); else aviso('A aula desta notificação foi excluída ou está indisponível.'); } } catch (error) { aviso(mensagemErroApi(error, 'Não foi possível listar os registros.')); }
});
