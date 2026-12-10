import * as Model from '../../models/Notificacoes.js';
import { idValido, erro, alterado } from './validacao.js';
async function listar(req, res) { return res.json((await Model.listar(req.usuario.idPerfil)).rows); }
async function marcar(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return alterado(res, await Model.marcar(req.usuario.idPerfil, req.params.id)); }
async function marcarTodas(req, res) { const r = await Model.marcarTodas(req.usuario.idPerfil); return res.json({ status: 'sucesso', atualizadas: r.rowCount }); }
export { listar, marcar, marcarTodas };
export async function destino(req, res) {
    if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.');
    const d = await Model.destino(req.usuario.idPerfil, req.params.id);
    if (!d) return erro(res, 404, 'Notificação não encontrada.');
    if (d.indisponivel) return erro(res, 410, 'O conteúdo desta notificação foi excluído ou está indisponível.');
    return res.json(d);
}
