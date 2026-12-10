import sequelize from '../config/database.js';
import { Aula, Curso, resultado } from './entidades.js';
import { pendenteCurso, registroVisivel, criterioPublico, estadosPublicos } from './Publicacao.js';
import { leituraConsistente } from './leitura.js';
export async function listarPorCurso([id_curso], usuario) {
    return leituraConsistente(async transaction => {
        if (!await registroVisivel('curso', id_curso, usuario, transaction)) return { ...resultado([]), negado: true };
        return resultado(await Aula.findAll({ transaction, where: { id_curso, ...(usuario?.revisaoConteudo ? {} : criterioPublico()) }, attributes: ['id_aula', 'nome', 'duracao', 'descricao', 'status_publicacao'], order: [['id_aula', 'ASC']] }));
    });
}
export async function consultar(id, usuario) {
    return leituraConsistente(async transaction => {
        const aula = await Aula.findOne({ where: { id_aula: id, ...(usuario?.revisaoConteudo ? {} : criterioPublico()) }, transaction, attributes: ['id_aula', 'nome', 'duracao', 'id_curso', 'descricao', 'status_publicacao'] });
        return resultado(aula && await registroVisivel('curso', aula.id_curso, usuario, transaction) ? aula : null);
    });
}
export function criar(id_curso, id_perfil, nome, duracao, descricao) {
    return sequelize.transaction(async transaction => {
        const curso = await Curso.findOne({ where: { id_curso, id_perfil }, transaction, lock: transaction.LOCK.UPDATE });
        if (!curso) return resultado(null);
        const aula = await Aula.create({ id_curso, nome, duracao, descricao }, { transaction });
        await pendenteCurso(id_curso, transaction);
        return resultado({ id_aula: aula.id_aula });
    });
}
async function bloquearAula(id_aula, id_perfil, transaction) {
    const referencia = await Aula.findByPk(id_aula, { attributes: ['id_aula', 'id_curso'], transaction });
    if (!referencia) return null;
    // Exclusão de curso também bloqueia o pai antes de atingir as aulas por cascata.
    const curso = await Curso.findOne({
        where: { id_curso: referencia.id_curso, id_perfil }, transaction, lock: transaction.LOCK.UPDATE
    });
    if (!curso) return null;
    return Aula.findOne({
        where: { id_aula, id_curso: curso.id_curso }, transaction, lock: transaction.LOCK.UPDATE
    });
}
export function atualizar(id_aula, id_perfil, nome, duracao, descricao) {
    return sequelize.transaction(async transaction => {
        const aula = await bloquearAula(id_aula, id_perfil, transaction);
        if (!aula) return resultado(null);
        await aula.update({ nome, duracao, descricao, status_publicacao: estadosPublicos.includes(aula.status_publicacao) ? aula.status_publicacao : 'Pendente' }, { transaction });
        await pendenteCurso(aula.id_curso, transaction);
        return resultado({ id_aula: aula.id_aula });
    });
}
export function excluir(id_aula, id_perfil) {
    return sequelize.transaction(async transaction => {
        const aula = await bloquearAula(id_aula, id_perfil, transaction);
        if (!aula) return resultado(null);
        await aula.destroy({ transaction });
        await pendenteCurso(aula.id_curso, transaction);
        return resultado({ id_aula: aula.id_aula });
    });
}
