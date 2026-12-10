(() => {
    function validar(arquivos, total = 0) {
        if (arquivos.length + total > 4) throw Error('Cada publicação permite até 4 fotos.');
        for (const f of arquivos) if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 2097152) throw Error('Selecione JPG, PNG ou WebP com até 2 MB cada.');
    }
    function fotoElemento(foto) { const img = document.createElement('img'); img.src = foto.url; img.alt = 'Foto da publicação'; img.loading = 'lazy'; return img; }
    function desenharFotos(card, post) {
        const descricao = card.querySelector('.post-description');
        if (post.titulo) { const titulo = document.createElement('h1'); titulo.className = 'post-titulo'; titulo.textContent = post.titulo; descricao.before(titulo); }
        if (post.categoria) { const cat = document.createElement('p'); cat.className = 'post-categoria'; cat.textContent = post.categoria; descricao.after(cat); }
        if (!post.fotos?.length) return;
        const galeria = document.createElement('div'); galeria.className = 'post-fotos'; post.fotos.forEach(f => galeria.append(fotoElemento(f))); card.querySelector('.post-description').after(galeria);
    }
    function prepararEdicao(editor, post) {
        editor.querySelector('.post-opcoes-fotos')?.remove();
        const opcoes = document.createElement('div'); opcoes.className = 'post-opcoes-fotos';
        const label = document.createElement('label'); label.textContent = 'Categoria da postagem (opcional)';
        const cat = document.createElement('input'); cat.maxLength = 100; cat.value = post.categoria || ''; cat.dataset.categoria = ''; label.append(cat); opcoes.append(label);
        const existentes = document.createElement('div'); existentes.className = 'post-fotos';
        (post.fotos || []).forEach(f => {
            const rotulo = document.createElement('label'); const check = document.createElement('input'); check.type = 'checkbox'; check.value = f.id_foto; check.dataset.removerFoto = ''; rotulo.append(fotoElemento(f), check, document.createTextNode(' Remover esta foto')); existentes.append(rotulo);
        });
        const adicionar = document.createElement('label'); adicionar.textContent = 'Adicionar fotos ou substituir as selecionadas para remoção';
        const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.multiple = true; input.dataset.fotos = ''; adicionar.append(input);
        const ajuda = document.createElement('p'); ajuda.textContent = 'Até 4 fotos de 2 MB cada. Para substituir, marque a antiga e selecione a nova.';
        opcoes.append(existentes, adicionar, ajuda); editor.querySelector('.post-actions').before(opcoes);
    }
    function dadosEdicao(editor, conteudo) {
        const fotos = [...editor.querySelector('[data-fotos]').files];
        const removidas = [...editor.querySelectorAll('[data-remover-foto]:checked')].map(c => Number(c.value));
        validar(fotos, editor.querySelectorAll('[data-remover-foto]').length - removidas.length);
        const dados = new FormData(); dados.append('conteudo', conteudo); dados.append('categoria', editor.querySelector('[data-categoria]').value); dados.append('removerFotos', JSON.stringify(removidas)); fotos.forEach(f => dados.append('fotos', f)); return dados;
    }
    function dadosCriacao(conteudo, { titulo, categoria } = {}) {
        const fotos = [...document.getElementById('post-fotos').files]; validar(fotos); const dados = new FormData(); dados.append('conteudo', conteudo); if (titulo !== undefined) dados.append('titulo', titulo); if (categoria !== undefined) dados.append('categoria', categoria); fotos.forEach(f => dados.append('fotos', f)); return dados;
    }
    async function posicionarDestino() {
        const params = new URLSearchParams(location.search), id = params.get('post'); if (!id) return;
        const card = document.getElementById('post-' + id);
        if (!card) { const msg = document.createElement('p'); msg.role = 'status'; msg.textContent = 'A publicação desta notificação foi excluída ou está indisponível.'; document.getElementById('posts-container')?.prepend(msg); return; }
        let alvo = card; const comentario = params.get('comentario');
        if (comentario) { const ver = [...card.querySelectorAll('button')].find(b => b.textContent === 'Ver comentários'); if (ver) { ver.click(); for (let i = 0; i < 60; i++) { const c = document.getElementById('comentario-' + comentario); if (c) { alvo = c; break; } await new Promise(r => setTimeout(r, 50)); } if (alvo === card) { const p = document.createElement('p'); p.textContent = 'O comentário foi excluído ou está indisponível.'; card.append(p); } } }
        alvo.tabIndex = -1; alvo.focus({ preventScroll: true }); alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    document.addEventListener('DOMContentLoaded', async () => {
        const input = document.getElementById('post-fotos'), previa = document.getElementById('fotos-previa'); let urls = [];
        const limpar = () => { urls.forEach(URL.revokeObjectURL); urls = []; }; window.addEventListener('pagehide', limpar);
        input?.addEventListener('change', () => { limpar(); previa.replaceChildren(); document.getElementById('fotos-erro').textContent = ''; try { validar([...input.files]); for (const f of input.files) { const u = URL.createObjectURL(f); urls.push(u); previa.append(fotoElemento({ url: u })); } } catch (e) { input.value = ''; document.getElementById('fotos-erro').textContent = e.message; } });
    });
    window.afasaPosts = { desenharFotos, prepararEdicao, dadosEdicao, dadosCriacao, posicionarDestino };
})();
