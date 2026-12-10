import { possuiPapel } from '../../config/papeis.js';
import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Aulas.js';

async function listarPorCurso(req, res) {
    const { id } = req.params;
    try {
        const resultado = await Model.listarPorCurso([id], req.usuario);
        if (resultado.negado) return res.status(404).json({ mensagem: 'Curso indisponível.' });
        res.status(200).json(resultado.rows);
    } catch (erro) {
        registrarErro('Erro ao buscar aulas:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível buscar as aulas.' });
    }
}

export { listarPorCurso };

import { idValido, texto, erro, unico, alterado } from './validacao.js';
function dadosAula(body = {}) {
    const { nome, duracao, descricao, minutos } = body;
    const tempo = minutos !== undefined ? (Number.isInteger(Number(minutos)) && Number(minutos) >= 1 && Number(minutos) <= 600 ? `${Number(minutos)} minutes` : '') : duracao;
    if (!texto(nome, 150) || !texto(tempo, 100) || (descricao != null && (typeof descricao !== 'string' || descricao.length > 2000))) return null;
    return [nome.trim(), tempo, descricao || null];
}
async function consultar(req, res) {
    if (!idValido(req.params.id)) return erro(res, 400, 'ID de aula inválido.');
    return unico(res, await Model.consultar(req.params.id, req.usuario));
}
async function criar(req, res) {
    if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais podem criar aulas.');
    const dados = dadosAula(req.body);
    if (!idValido(req.params.id) || !dados) return erro(res, 400, 'Dados da aula inválidos.');
    const r = await Model.criar(req.params.id, req.usuario.idPerfil, ...dados);
    return r.rowCount ? res.status(201).json({ status: 'sucesso', ...r.rows[0] }) : erro(res, 404, 'Curso não encontrado ou sem permissão.');
}
async function atualizar(req, res) {
    if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais podem editar aulas.');
    const dados = dadosAula(req.body);
    if (!idValido(req.params.id) || !dados) return erro(res, 400, 'Dados da aula inválidos.');
    return alterado(res, await Model.atualizar(req.params.id, req.usuario.idPerfil, ...dados));
}
async function excluir(req, res) {
    if (!possuiPapel(req.usuario, 'professional')) return erro(res, 403, 'Apenas profissionais podem excluir aulas.');
    if (!idValido(req.params.id)) return erro(res, 400, 'ID de aula inválido.');
    return alterado(res, await Model.excluir(req.params.id, req.usuario.idPerfil));
}
export { consultar, criar, atualizar, excluir };
