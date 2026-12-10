import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Categorias.js';

async function listar(req, res) {
    try {
        const resultado = await Model.listar();
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao buscar categorias:', erro);
        res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possivel buscar categorias.'
        });
    }
}


import { idValido, texto, erro, unico, alterado } from './validacao.js';
async function consultar(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return unico(res, await Model.consultar(req.params.id)); }
async function criar(req, res) { const nome = req.body?.nome ?? req.body?.nome_categoria; if (!texto(nome, 100)) return erro(res, 400, 'Nome inválido.'); return res.status(201).json({ status: 'sucesso', ...(await Model.criar(nome.trim())).rows[0] }); }
async function atualizar(req, res) { const nome = req.body?.nome ?? req.body?.nome_categoria; if (!idValido(req.params.id) || !texto(nome, 100)) return erro(res, 400, 'Dados inválidos.'); return alterado(res, await Model.atualizar(req.params.id, nome.trim())); }
async function excluir(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.excluir(req.params.id)); }
export { listar, consultar, criar, atualizar, excluir };
