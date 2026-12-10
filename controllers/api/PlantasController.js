import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Plantas.js';

async function listar(req, res) {
    try {
        const resultado = await Model.listar();
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao buscar plantas:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível buscar as plantas.' });
    }
}


import { idValido, texto, erro, unico, alterado } from './validacao.js';
function dadosPlanta(body = {}) { const { nome, descricao, categoria } = body; if (!texto(nome, 100) || (descricao != null && typeof descricao !== 'string') || (categoria != null && (typeof categoria !== 'string' || categoria.length > 50))) return null; return [nome.trim(), descricao || null, categoria || null]; }
async function consultar(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return unico(res, await Model.consultar(req.params.id)); }
async function criar(req, res) { const dados = dadosPlanta(req.body); if (!dados) return erro(res, 400, 'Dados inválidos.'); return res.status(201).json({ status: 'sucesso', ...(await Model.criar(...dados)).rows[0] }); }
async function atualizar(req, res) { const dados = dadosPlanta(req.body); if (!idValido(req.params.id) || !dados) return erro(res, 400, 'Dados inválidos.'); return alterado(res, await Model.atualizar(req.params.id, ...dados)); }
async function excluir(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.excluir(req.params.id)); }
export { listar, consultar, criar, atualizar, excluir };
