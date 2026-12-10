import * as Model from '../../models/Plantios.js';
import { idValido, erro, unico, alterado } from './validacao.js';
function dataValida(data) {
    if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data.startsWith('0000')) return false;
    const d = new Date(data + 'T00:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}
async function listar(req, res) { return res.json((await Model.listar(req.usuario.id)).rows); }
async function consultar(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return unico(res, await Model.consultar(req.params.id, req.usuario.id)); }
async function criar(req, res) { const { data, id_planta } = req.body || {}; if (!dataValida(data) || !idValido(id_planta)) return erro(res, 400, 'Data ou planta inválida.'); return res.status(201).json((await Model.criar(req.usuario.id, data, id_planta)).rows[0]); }
async function atualizar(req, res) { const { data, id_planta } = req.body || {}; if (!idValido(req.params.id) || !dataValida(data) || !idValido(id_planta)) return erro(res, 400, 'Dados inválidos.'); return alterado(res, await Model.atualizar(req.params.id, req.usuario.id, data, id_planta)); }
async function excluir(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.excluir(req.params.id, req.usuario.id)); }
export { listar, consultar, criar, atualizar, excluir };
