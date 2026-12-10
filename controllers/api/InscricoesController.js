import * as Model from '../../models/Inscricoes.js';
import { idValido, erro } from './validacao.js';
async function inscrever(req, res) {
    const id = req.params.id, perfil = req.usuario.idPerfil;
    if (!idValido(id)) return erro(res, 400, 'ID de curso inválido.');
    if (!(await Model.consumidor(perfil)).rowCount) return erro(res, 403, 'Perfil sem vínculo de consumidor.');
    if (!(await Model.curso(id)).rowCount) return erro(res, 404, 'Curso não encontrado.');
    const r = await Model.inscrever(perfil, id);
    return res.status(r.rowCount ? 201 : 200).json({ status: 'sucesso', id_curso: Number(id) });
}
async function listar(req, res) { return res.json((await Model.listar(req.usuario.idPerfil)).rows); }
async function cancelar(req, res) {
    if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.');
    const r = await Model.cancelar(req.usuario.idPerfil, req.params.id);
    return r.rowCount ? res.json({ status: 'sucesso' }) : erro(res, 404, 'Inscrição não encontrada.');
}
async function concluir(req, res) {
    const { id, idAula } = req.params;
    if (!idValido(id) || !idValido(idAula)) return erro(res, 400, 'IDs inválidos.');
    const r = await Model.concluir(req.usuario.idPerfil, id, idAula);
    return r.rowCount ? res.json({ status: 'sucesso', ...r.rows[0] }) : erro(res, 404, 'Aula ou inscrição não encontrada.');
}
async function progresso(req, res) {
    const id = req.params.id;
    if (!idValido(id)) return erro(res, 400, 'ID inválido.');
    if (!(await Model.inscricao(req.usuario.idPerfil, id)).rowCount) return erro(res, 404, 'Inscrição não encontrada.');
    const aulas = (await Model.progresso(req.usuario.idPerfil, id)).rows;
    return res.json({ id_curso: Number(id), total: aulas.length, concluidas: aulas.filter(a => a.concluida).length, aulas });
}
export { inscrever, listar, cancelar, concluir, progresso };
