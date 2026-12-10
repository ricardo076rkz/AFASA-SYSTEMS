import { possuiPapel } from '../../config/papeis.js';
import * as Model from '../../models/Vinculos.js';
import { idValido, erro, alterado } from './validacao.js';
function listar(tipo) { return async (req, res) => { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); if (!(await Model.existe(tipo, req.params.id)).rowCount) return erro(res, 404, 'Registro não encontrado.'); return res.json((await Model.listar(tipo, req.params.id)).rows); }; }
function adicionar(tipo) { return async (req, res) => { if (tipo === 'curso' && !possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais.'); const { id, idPlanta } = req.params; if (!idValido(id) || !idValido(idPlanta)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.adicionar(tipo, id, req.usuario.idPerfil, idPlanta)); }; }
function remover(tipo) { return async (req, res) => { if (tipo === 'curso' && !possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais.'); const { id, idPlanta } = req.params; if (!idValido(id) || !idValido(idPlanta)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.remover(tipo, id, req.usuario.idPerfil, idPlanta)); }; }
export { listar, adicionar, remover };
