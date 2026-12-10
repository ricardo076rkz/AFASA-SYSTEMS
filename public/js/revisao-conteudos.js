// Prévia privada, utilizada somente pelo perfil da autoria e pela curadoria.
(() => {
    let dialogo, idAtual, tokenAtual, aulaEmEdicao = null;
    const el = (tag, texto, classe) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; return e; };
    function instalar() {
        if (dialogo) return;
        dialogo = el('dialog', null, 'revisao-dialog'); dialogo.id = 'revisao-curso';
        dialogo.innerHTML = '<button type="button" id="fechar-revisao" class="close-btn" aria-label="Fechar prévia">×</button><h2 id="revisao-titulo">Meu conteúdo</h2><p id="revisao-mensagem" role="status"></p><div id="revisao-resumo"></div><h3>Aulas</h3><div id="revisao-aulas"></div><h3>Materiais</h3><div id="revisao-materiais"></div><form id="revisao-form-aula" hidden><h3>Adicionar aula ao meu curso</h3><label>Nome<input id="revisao-aula-nome" required maxlength="150"></label><label>Duração em minutos<input id="revisao-aula-minutos" type="number" min="1" max="600" required></label><label>Descrição<textarea id="revisao-aula-descricao" maxlength="2000"></textarea></label><button type="submit" class="btn btn-primary">Adicionar aula</button></form>';
        document.body.append(dialogo);
        const formAula = document.getElementById('revisao-form-aula');
        const cancelar = el('button', 'Cancelar edição da aula', 'btn'); cancelar.type = 'button'; cancelar.id = 'revisao-cancelar-aula'; cancelar.hidden = true; formAula.append(cancelar);
        cancelar.onclick = () => { aulaEmEdicao = null; formAula.reset(); formAula.querySelector('h3').textContent = 'Adicionar aula ao meu curso'; formAula.querySelector('[type=submit]').textContent = 'Adicionar aula'; cancelar.hidden = true; };
        document.getElementById('fechar-revisao').onclick = () => dialogo.close();
        dialogo.querySelector('form').onsubmit = async e => {
            e.preventDefault(); const b = e.currentTarget.querySelector('button'); b.disabled = true;
            try {
                const dados = { nome: document.getElementById('revisao-aula-nome').value, minutos: Number(document.getElementById('revisao-aula-minutos').value), descricao: document.getElementById('revisao-aula-descricao').value };
                if (aulaEmEdicao) await api.put(`/aulas/${aulaEmEdicao}`, dados); else await api.post(`/cursos/${idAtual}/aulas`, dados);
                await abrir(idAtual); document.dispatchEvent(new Event('afasa-conteudo-alterado'));
            } catch (e) { document.getElementById('revisao-mensagem').textContent = mensagemErroApi(e, 'Não foi possível salvar a aula.'); }
            finally { b.disabled = false; }
        };
        window.addEventListener('storage', e => { if (e.key === 'token') { dialogo.close(); dialogo.querySelector('#revisao-resumo').replaceChildren(); } });
    }
    async function abrir(id) {
        instalar(); idAtual = id; tokenAtual = localStorage.getItem('token'); const token = tokenAtual;
        const mensagem = document.getElementById('revisao-mensagem'); mensagem.textContent = 'Carregando prévia privada…';
        document.getElementById('revisao-titulo').textContent = 'Meu conteúdo'; aulaEmEdicao = null;
        for (const nome of ['resumo', 'aulas', 'materiais']) document.getElementById('revisao-' + nome).replaceChildren();
        const form = document.getElementById('revisao-form-aula'); form.hidden = true; form.reset(); form.querySelector('h3').textContent = 'Adicionar aula ao meu curso'; form.querySelector('[type=submit]').textContent = 'Adicionar aula'; document.getElementById('revisao-cancelar-aula').hidden = true;
        if (!dialogo.open) dialogo.showModal();
        try {
            const [{ data: curso }, { data: aulas }, { data: materiais }] = await Promise.all([
                api.get(`/revisao/cursos/${id}`), api.get(`/revisao/cursos/${id}/aulas`), api.get(`/revisao/cursos/${id}/materiais`)]);
            if (localStorage.getItem('token') !== token || String(idAtual) !== String(id)) return;
            document.getElementById('revisao-titulo').textContent = curso.nome;
            mensagem.textContent = 'Publicação: ' + curso.status_publicacao + '. Esta prévia é restrita à autoria e à curadoria.';
            const resumo = document.getElementById('revisao-resumo'); resumo.append(el('p', curso.descricao || 'Descrição não informada.'));
            form.hidden = !curso.pode_gerenciar;
            if (curso.ultima_avaliacao) { const a = curso.ultima_avaliacao; resumo.append(el('p', `Última avaliação (${a.escopo === 'aulas' ? 'novas aulas' : 'curso'}): ${a.status}${a.motivo ? ' — ' + a.motivo : ''}`)); }
            if (curso.pode_gerenciar) {
                const a = el('a', 'Adicionar/editar meus materiais', 'btn'); a.href = `/profissional/materiais-curso.html?id=${id}`; a.id = 'revisao-gerenciar-materiais'; resumo.append(a);
                const excluir = el('button', 'Excluir curso', 'btn'); excluir.type = 'button'; excluir.id = 'revisao-excluir-curso';
                excluir.onclick = async () => { if (!confirm('Excluir este curso, suas aulas e materiais? Esta ação é permanente.')) return; excluir.disabled = true; try { await api.delete(`/cursos/${id}`); dialogo.close(); document.dispatchEvent(new Event('afasa-conteudo-alterado')); } catch (e) { mensagem.textContent = mensagemErroApi(e, 'Não foi possível excluir o curso.'); excluir.disabled = false; } }; resumo.append(excluir);
            }
            const lista = document.getElementById('revisao-aulas');
            if (!aulas.length) lista.textContent = 'Nenhuma aula cadastrada.';
            aulas.forEach(aula => {
                const card = el('article', null, 'revisao-aula'); card.dataset.idAula = aula.id_aula;
                card.append(el('h4', aula.nome), el('p', formatarDuracao(aula.duracao)), el('p', 'Situação da aula: ' + aula.status_publicacao));
                const b = el('button', 'Examinar aula', 'btn'); b.type = 'button';
                b.onclick = async () => {
                    try { const { data } = await api.get(`/revisao/aulas/${aula.id_aula}`); let detalhe = card.querySelector('.revisao-descricao'); if (!detalhe) { detalhe = el('p', null, 'revisao-descricao'); card.append(detalhe); } detalhe.textContent = data.descricao || 'Descrição não informada.'; }
                    catch (e) { mensagem.textContent = mensagemErroApi(e, 'Aula indisponível.'); }
                }; card.append(b);
                if (curso.pode_gerenciar) {
                    const editar = el('button', 'Editar aula', 'btn'); editar.type = 'button'; editar.dataset.acao = 'editar-aula';
                    editar.onclick = () => { aulaEmEdicao = aula.id_aula; form.querySelector('h3').textContent = 'Editar aula'; form.querySelector('[type=submit]').textContent = 'Salvar aula'; document.getElementById('revisao-aula-nome').value = aula.nome; const d = aula.duracao; document.getElementById('revisao-aula-minutos').value = typeof d === 'object' ? ((d.days || 0) * 1440 + (d.hours || 0) * 60 + (d.minutes || 0)) : parseInt(d, 10) || 1; document.getElementById('revisao-aula-descricao').value = aula.descricao || ''; document.getElementById('revisao-cancelar-aula').hidden = false; form.scrollIntoView({ behavior: 'smooth' }); }; card.append(editar);
                    const excluir = el('button', 'Excluir aula', 'btn'); excluir.type = 'button'; excluir.dataset.acao = 'excluir-aula'; excluir.onclick = async () => { if (!confirm('Excluir esta aula e os materiais ligados a ela?')) return; try { await api.delete(`/aulas/${aula.id_aula}`); await abrir(id); document.dispatchEvent(new Event('afasa-conteudo-alterado')); } catch (e) { mensagem.textContent = mensagemErroApi(e, 'Não foi possível excluir a aula.'); } }; card.append(excluir);
                }
                lista.append(card);
            });
            const mats = document.getElementById('revisao-materiais');
            if (!materiais.length) mats.textContent = 'Nenhum material cadastrado.';
            materiais.forEach(m => { const card = criarCardMaterial(m); if (curso.pode_gerenciar) { const a = el('a', 'Editar material', 'btn'); a.dataset.acao = 'editar-material'; a.href = `/profissional/materiais-curso.html?id=${id}&material=${m.id_material}`; card.append(a); } mats.append(card); });
        } catch (e) { mensagem.textContent = mensagemErroApi(e, 'Conteúdo não encontrado ou sem permissão.'); }
    }
    window.abrirRevisaoCurso = abrir;
    document.addEventListener('DOMContentLoaded', () => {
        if (!document.getElementById('conteudos-perfil')) return;
        const id = new URLSearchParams(location.search).get('conteudo'); if (id && /^\d+$/.test(id)) abrir(id);
    });
})();
