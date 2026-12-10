import * as Model from '../../models/Interacoes.js';
import { idValido, erro } from './validacao.js';
async function validarPost(req, res) {
    if (!idValido(req.params.id)) { erro(res, 400, 'ID de post inválido.'); return false; }
    if (!(await Model.post(req.params.id)).rowCount) { erro(res, 404, 'Post não encontrado.'); return false; } return true;
}
async function curtir(req, res) { if (!await validarPost(req, res)) return; const r = await Model.curtir(req.params.id, req.usuario.idPerfil); return res.status(r.rowCount ? 201 : 200).json({ status: 'sucesso' }); }
async function descurtir(req, res) { if (!await validarPost(req, res)) return; await Model.descurtir(req.params.id, req.usuario.idPerfil); return res.json({ status: 'sucesso' }); }
async function curtidas(req, res) { if (!await validarPost(req, res)) return; return res.json((await Model.curtidas(req.params.id)).rows[0]); }
async function minhaCurtida(req, res) { if (!await validarPost(req, res)) return; return res.json((await Model.minhaCurtida(req.params.id, req.usuario.idPerfil)).rows[0]); }
async function comentarios(req, res) { if (!await validarPost(req, res)) return; return res.json((await Model.comentarios(req.params.id, req.usuario?.idPerfil)).rows); }
async function comentar(req, res) { const conteudo = req.body?.conteudo; if (typeof conteudo !== 'string' || !conteudo.trim()) return erro(res, 400, 'Comentário obrigatório.'); if (!await validarPost(req, res)) return; return res.status(201).json({ status: 'sucesso', ...(await Model.comentar(req.params.id, req.usuario.idPerfil, conteudo.trim())).rows[0] }); }
export { curtir, descurtir, curtidas, minhaCurtida, comentarios, comentar };
export async function excluirComentario(req, res) {
    if (!idValido(req.params.id) || !idValido(req.params.idComentario)) return erro(res, 400, 'IDs inválidos.');
    const r = await Model.excluirComentario(req.params.id, req.params.idComentario, req.usuario.idPerfil);
    return r.rowCount ? res.json({ status: 'sucesso' }) : erro(res, 404, 'Comentário não encontrado ou sem permissão.');
}
