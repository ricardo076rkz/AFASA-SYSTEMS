import * as Model from '../../models/VisualizacoesAulas.js';
import { idValido } from './validacao.js';
export async function registrar(req, res) {
    if (!idValido(req.params.id) || typeof req.body?.id_evento !== 'string' || ! /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(req.body.id_evento)) return res.status(400).json({ mensagem: 'Informe um identificador válido para esta abertura da aula.' });
    const r = await Model.registrar(req.params.id, req.usuario.idPerfil, req.body.id_evento);
    return r ? res.json(r) : res.status(404).json({ mensagem: 'Aula indisponível ou evento incompatível.' });
}
