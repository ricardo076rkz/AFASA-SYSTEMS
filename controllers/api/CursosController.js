import { possuiPapel } from '../../config/papeis.js';
import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Cursos.js';

async function listar(req, res) {
    try {
        const resultado = await Model.listar();
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao buscar cursos:', erro);
        res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possivel buscar cursos.'
        });
    }
}

async function criar(req, res) {
    // Só profissionais criam cursos. O papel vem do TOKEN, não do corpo.
    if (!possuiPapel(req.usuario, 'professional')) {
        return res.status(403).json({ status: 'erro', mensagem: 'Apenas profissionais podem criar cursos.' });
    }

    const { nome, descricao, tempo, id_categoria } = req.body || {};
    const id_perfil = req.usuario.idPerfil;

    if (!nome || !id_categoria) {
        return res.status(400).json({ status: 'erro', mensagem: 'Nome e categoria são obrigatórios.' });
    }

    if (nome.length > 40) {
        return res.status(400).json({ status: 'erro', mensagem: 'O nome deve ter no máximo 40 caracteres.' });
    }

    if (descricao && descricao.length > 300) {
        return res.status(400).json({ status: 'erro', mensagem: 'A descrição deve ter no máximo 300 caracteres.' });
    }

    try {
        const resultado = await Model.criar([nome, descricao || null, tempo || null, id_categoria, id_perfil]);
        res.status(201).json({ status: 'sucesso', id_curso: resultado.rows[0].id_curso });
    } catch (erro) {
        registrarErro('Erro ao criar curso:', erro);
        const codigo = erro.parent?.code || erro.original?.code || erro.code;
        if (codigo === '23503') {
            return res.status(400).json({ status: 'erro', mensagem: 'Categoria inexistente.' });
        }
        if (codigo === '22007' || codigo === '22P02') {
            return res.status(400).json({ status: 'erro', mensagem: 'Formato de tempo ou categoria inválido. Ex.: "10 hours".' });
        }
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível criar o curso.' });
    }
}

async function meusCursos(req, res) {
    try {
        const resultado = await Model.meusCursos([req.usuario.idPerfil]);
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao buscar meus cursos:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível buscar seus cursos.' });
    }
}


import { idValido, texto, erro, unico, alterado } from './validacao.js';
async function consultar(req, res) {
    if (!idValido(req.params.id)) return erro(res, 400, 'ID de curso inválido.');
    const r = await Model.consultar(req.params.id, req.usuario);
    if (r.rowCount && req.usuario?.revisaoConteudo) r.rows[0].pode_gerenciar = r.rows[0].id_perfil === req.usuario.idPerfil && possuiPapel(req.usuario, 'professional');
    return unico(res, r);
}
async function atualizar(req, res) {
    if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais podem editar cursos.');
    const { nome, descricao, tempo, id_categoria } = req.body || {};
    if (!idValido(req.params.id) || !texto(nome, 40) || !idValido(id_categoria) ||
        (descricao != null && (typeof descricao !== 'string' || descricao.length > 300)) ||
        (tempo != null && typeof tempo !== 'string')) return erro(res, 400, 'Dados do curso inválidos.');
    return alterado(res, await Model.atualizar(req.params.id, req.usuario.idPerfil, nome.trim(), descricao || null, tempo || null, id_categoria));
}
async function excluir(req, res) {
    if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais podem excluir cursos.');
    if (!idValido(req.params.id)) return erro(res, 400, 'ID de curso inválido.');
    return alterado(res, await Model.excluir(req.params.id, req.usuario.idPerfil));
}
export { listar, criar, meusCursos, consultar, atualizar, excluir };
