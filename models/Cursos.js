import { leituraConsistente } from './leitura.js';
import { Curso, Categoria, Perfil, Usuario, ConsumidorCurso, AvaliacaoCurso, resultado } from './entidades.js';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { criterioPublico, criterioVisivel, estadosPublicos } from './Publicacao.js';
const categoria = { model: Categoria, as: 'categoriaCurso', attributes: ['nome'], required: true };
const autor = { model: Perfil, as: 'autorPerfil', attributes: ['id_perfil'], include: [{ model: Usuario, as: 'usuario', attributes: ['nome'] }] };
export async function listar() { const cursos = await Curso.findAll({ where: criterioPublico(), attributes: ['id_curso', 'nome', 'descricao', 'tempo', 'status_publicacao'], include: [categoria], order: [['nome', 'ASC']] }); return resultado(cursos.map(c => ({ id_curso: c.id_curso, nome: c.nome, descricao: c.descricao, tempo: c.tempo, categoria: c.categoriaCurso.nome, status_publicacao: c.status_publicacao }))); }
export async function criar([nome, descricao, tempo, id_categoria, id_perfil]) { const c = await Curso.create({ nome, descricao, tempo, id_categoria, id_perfil }); return resultado({ id_curso: c.id_curso }); }
export async function meusCursos([id_perfil]) {
    return leituraConsistente(async transaction => {
        const cursos = await Curso.findAll({ transaction, where: { id_perfil }, attributes: ['id_curso', 'nome', 'status_publicacao'], order: [['nome', 'ASC']], raw: true });
        const decisoes = await AvaliacaoCurso.findAll({ transaction, where: { id_curso: { [Op.in]: cursos.map(c => c.id_curso) } }, order: [['id_avaliacao', 'DESC']], raw: true });
        return resultado(cursos.map(c => ({ ...c, ultima_avaliacao: decisoes.find(a => a.id_curso === c.id_curso) || null })));
    });
}
export async function consultar(id, usuario) {
    return leituraConsistente(async transaction => {
        const c = await Curso.findOne({ where: { id_curso: id, ...criterioVisivel(usuario) }, transaction, include: [categoria, autor] }); if (!c) return resultado(null); const total_inscritos = await ConsumidorCurso.count({ transaction, where: { id_curso: id } }); const ultima_avaliacao = usuario?.revisaoConteudo ? await AvaliacaoCurso.findOne({ transaction, where: { id_curso: id }, order: [['id_avaliacao', 'DESC']], raw: true }) : null; return resultado({ id_curso: c.id_curso, nome: c.nome, descricao: c.descricao, tempo: c.tempo, id_categoria: c.id_categoria, categoria: c.categoriaCurso.nome, id_perfil: c.id_perfil, autor: c.autorPerfil?.usuario?.nome ?? null, total_inscritos, status_publicacao: c.status_publicacao, ...(usuario?.revisaoConteudo ? { ultima_avaliacao } : {}) });
    });
}
export async function atualizar(id, perfil, nome, descricao, tempo, id_categoria) {
    return sequelize.transaction(async transaction => {
        const curso = await Curso.findOne({ where: { id_curso: id, id_perfil: perfil }, transaction, lock: transaction.LOCK.UPDATE });
        if (!curso) return resultado(null);
        await curso.update({ nome, descricao, tempo, id_categoria, status_publicacao: estadosPublicos.includes(curso.status_publicacao) ? curso.status_publicacao : 'Pendente' }, { transaction });
        return resultado({ id_curso: curso.id_curso });
    });
}
export async function autoria(id, id_perfil) { return Boolean(await Curso.findOne({ where: { id_curso: id, id_perfil }, attributes: ['id_curso'] })); }
export async function excluir(id, perfil) { return resultado(await Curso.destroy({ where: { id_curso: id, id_perfil: perfil } }) ? { id_curso: Number(id) } : null); }
