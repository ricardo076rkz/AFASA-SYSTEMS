import * as Model from '../../models/Curadoria.js';
import { idValido, erro } from './validacao.js';
import { possuiPapel } from '../../config/papeis.js';
import * as Papeis from '../../models/Papeis.js';

function curador(req, res, next) {
    if (!possuiPapel(req.usuario, 'curator'))
        return erro(res, 403, 'Apenas curadores podem avaliar conteúdo.');
    next();
}
async function pendentes(req, res) { const cursos = await Model.pendentesCursos(req.usuario.idPerfil); return res.json({ posts: [], cursos: cursos.rows }); }
async function historico(req, res) { const [posts, cursos] = await Promise.all([Model.historicoPosts(req.usuario.idPerfil), Model.historicoCursos(req.usuario.idPerfil)]); return res.json({ posts: posts.rows, cursos: cursos.rows }); }
function avaliar(tipo, status) {
    return async (req, res) => {
        if (tipo === 'post') return erro(res, 409, 'Posts da comunidade não exigem aprovação.');
        const id = req.params.id, motivo = req.body?.motivo;
        if (!idValido(id) || (motivo != null && typeof motivo !== 'string') || (status === 'Rejeitado' && !motivo?.trim())) return erro(res, 400, 'ID ou motivo inválido. A rejeição exige motivo.');
        const r = await Model.avaliarCurso(id, req.usuario.idPerfil, status, motivo?.trim() || null);
        if (r.erro) return erro(res, r.erro, r.erro === 403 ? 'Avaliação sem permissão ou atribuída a outro curador.' : r.erro === 409 ? 'Não há conteúdo pendente para avaliar.' : 'Conteúdo não encontrado.');
        return res.status(201).json({ status: 'sucesso', avaliacao: r.registro });
    };
}
async function curadoresCurso(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return res.json((await Model.curadoresCurso(req.params.id)).rows); }
export { curador, pendentes, historico, avaliar, curadoresCurso };

export async function delegar(req, res) {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro(res, 400, 'Informe o e-mail de uma conta existente.');
    const r = await Papeis.delegar(req.usuario.idPerfil, email);
    if (r.erro) return erro(res, r.erro, r.erro === 403 ? 'Apenas curadores podem delegar.' : 'Conta não encontrada.');
    return res.status(r.criado ? 201 : 200).json({ status: 'sucesso', ...r });
}
