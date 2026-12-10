import { possuiPapel } from '../../config/papeis.js';
import * as Model from '../../models/Indicadores.js';
import { idValido, erro, unico } from './validacao.js';
async function impacto(req, res) { return unico(res, await Model.impacto(req.usuario.id, req.usuario.idPerfil)); }
async function registrarVisualizacao(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); const r = await Model.registrarVisualizacao(req.params.id, req.usuario.idPerfil); return r.rowCount ? res.status(201).json({ status: 'sucesso' }) : erro(res, 404, 'Curso não encontrado.'); }
async function visualizacoes(req, res) { if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais.'); return res.json((await Model.visualizacoes(req.usuario.idPerfil)).rows); }
export { impacto, registrarVisualizacao, visualizacoes };
