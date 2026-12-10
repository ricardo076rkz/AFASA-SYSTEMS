import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Favoritos.js';
import { registroVisivel, cursoDoRecurso } from '../../models/Publicacao.js';

const TABELAS_FAVORITOS = {
    cursos: { tabela: 'curso_favorito', coluna: 'id_curso', origem: 'curso' },
    aulas: { tabela: 'aula_favorita', coluna: 'id_aula', origem: 'aula' }
};

async function listar(req, res) {
    try {
        const [cursos, aulas] = await Promise.all([
            Model.listarCursos([req.usuario.idPerfil], req.usuario),
            Model.listarAulas([req.usuario.idPerfil], req.usuario)
        ]);
        res.json({ cursos: cursos.rows, aulas: aulas.rows });
    } catch (erro) { registrarErro('Listar favoritos:', erro); res.status(500).json({ mensagem: 'Erro ao listar favoritos.' }); }
}

async function adicionar(req, res) {
    const config = (Object.hasOwn(TABELAS_FAVORITOS, req.params.tipo) ? TABELAS_FAVORITOS[req.params.tipo] : null), id = Number(req.params.id);
    if (!config || !Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensagem: 'Favorito inválido.' });
    try {
        const existe = await Model.verificarRecurso(config, [id]);
        if (!existe.rowCount) return res.status(404).json({ mensagem: 'Curso ou aula não encontrado.' });
        const curso = await cursoDoRecurso(config.origem === 'curso' ? 'curso' : 'aula', id);
        if (!curso || !await registroVisivel('curso', curso, req.usuario)) return res.status(404).json({ mensagem: 'Curso ou aula não encontrado.' });
        await Model.adicionar(config, [req.usuario.idPerfil, id]);
        res.status(201).json({ status: 'sucesso' });
    } catch (erro) { registrarErro('Adicionar favorito:', erro); res.status(500).json({ mensagem: 'Erro ao favoritar.' }); }
}

async function remover(req, res) {
    const config = (Object.hasOwn(TABELAS_FAVORITOS, req.params.tipo) ? TABELAS_FAVORITOS[req.params.tipo] : null), id = Number(req.params.id);
    if (!config || !Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensagem: 'Favorito inválido.' });
    try {
        await Model.remover(config, [req.usuario.idPerfil, id]);
        res.json({ status: 'sucesso' });
    } catch (erro) { registrarErro('Remover favorito:', erro); res.status(500).json({ mensagem: 'Erro ao remover favorito.' }); }
}

export { listar, adicionar, remover };
