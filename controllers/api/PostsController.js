import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Posts.js';
import { dadosPost } from './fotosPost.js';

function idPostValido(id) {
    const numero = Number(id);
    return !/\D/.test(id) && Number.isInteger(numero)
        && numero > 0 && numero <= 2147483647;
}

async function listar(req, res) {
    try {
        const resultado = await Model.listar(req.usuario);
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao listar posts:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível listar os posts.' });
    }
}

async function consultar(req, res) {
    const { id } = req.params;
    if (!idPostValido(id)) {
        return res.status(400).json({ status: 'erro', mensagem: 'ID de post inválido.' });
    }

    try {
        const resultado = await Model.consultar([id], req.usuario);
        if (resultado.rowCount === 0) {
            return res.status(404).json({ status: 'erro', mensagem: 'Post não encontrado.' });
        }
        res.status(200).json(resultado.rows[0]);
    } catch (erro) {
        registrarErro('Erro ao consultar post:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível consultar o post.' });
    }
}

async function criar(req, res) {
    const conteudo = typeof req.body?.conteudo === 'string'
        ? req.body.conteudo.trim()
        : '';

    if (!conteudo) {
        return res.status(400).json({ status: 'erro', mensagem: 'O conteúdo é obrigatório.' });
    }

    try {
        const resultado = await Model.criar([conteudo, req.usuario.idPerfil], dadosPost(req));
        res.status(201).json({ status: 'sucesso', id_post: resultado.rows[0].id_post });
    } catch (erro) {
        if (erro.status === 400) return res.status(400).json({ mensagem: erro.message });
        registrarErro('Erro ao criar post:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível criar o post.' });
    }
}

async function atualizar(req, res) {
    const { id } = req.params;
    if (!idPostValido(id)) {
        return res.status(400).json({ status: 'erro', mensagem: 'ID de post inválido.' });
    }

    const conteudo = typeof req.body?.conteudo === 'string'
        ? req.body.conteudo.trim()
        : '';
    if (!conteudo) {
        return res.status(400).json({ status: 'erro', mensagem: 'O conteúdo é obrigatório.' });
    }

    try {
        const resultado = await Model.atualizar([conteudo, id, req.usuario.idPerfil], dadosPost(req));
        if (resultado.rowCount === 0) {
            return res.status(404).json({
                status: 'erro',
                mensagem: 'Post não encontrado ou sem permissão.'
            });
        }
        res.status(200).json({ status: 'sucesso', post: resultado.rows[0] });
    } catch (erro) {
        if (erro.status === 400) return res.status(400).json({ mensagem: erro.message });
        registrarErro('Erro ao editar post:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível editar o post.' });
    }
}

async function excluir(req, res) {
    const { id } = req.params;
    if (!idPostValido(id)) {
        return res.status(400).json({ status: 'erro', mensagem: 'ID de post inválido.' });
    }

    try {
        const resultado = await Model.excluir([id, req.usuario.idPerfil]);
        if (resultado.rowCount === 0) {
            return res.status(404).json({
                status: 'erro',
                mensagem: 'Post não encontrado ou sem permissão.'
            });
        }
        res.status(200).json({ status: 'sucesso', mensagem: 'Post excluído com sucesso.' });
    } catch (erro) {
        registrarErro('Erro ao excluir post:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível excluir o post.' });
    }
}

export { listar, consultar, criar, atualizar, excluir };
export async function foto(req, res) {
    if (!idPostValido(req.params.id) || !idPostValido(req.params.idFoto)) return res.status(400).json({ mensagem: 'ID inválido.' });
    const f = await Model.foto(req.params.id, req.params.idFoto); if (!f) return res.sendStatus(404);
    return res.set({ 'Content-Type': f.tipo, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }).send(f.arquivo);
}
