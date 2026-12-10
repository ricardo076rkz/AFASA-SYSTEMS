import { leituraConsistente } from './leitura.js';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { Perfil, Plantio, Post, PostCurtida, Consumidor, AulaConcluida, Curso, CursoVisualizacao, resultado } from './entidades.js';
export async function impacto(id_usuario, id_perfil) {
    return leituraConsistente(async transaction => {
        const p = await Perfil.findOne({ transaction, where: { id_usuario, id_perfil }, attributes: ['xp'] }); if (!p) return resultado(null); const posts = await Post.findAll({ transaction, where: { id_perfil }, attributes: ['id_post'], raw: true }); const consumidores = await Consumidor.findAll({ transaction, where: { id_perfil }, attributes: ['id_consumidor'], raw: true }); const plantios = await Plantio.count({ transaction, where: { id_usuario } });
        const curtidas_recebidas = await PostCurtida.count({ transaction, where: { id_post: { [Op.in]: posts.map(p => p.id_post) } } });
        const aulas_concluidas = await AulaConcluida.count({ transaction, where: { id_consumidor: { [Op.in]: consumidores.map(c => c.id_consumidor) } } }); return resultado({ xp: p.xp, plantios, posts: posts.length, curtidas_recebidas, aulas_concluidas });
    });
}
export async function registrarVisualizacao(id_curso, id_perfil) { return sequelize.transaction(async transaction => { if (!await Curso.findByPk(id_curso, { transaction, lock: transaction.LOCK.UPDATE })) return resultado(null); const v = await CursoVisualizacao.create({ id_curso, id_perfil }, { transaction }); return resultado({ id_visualizacao: v.id_visualizacao }); }); }
export async function visualizacoes(id_perfil) {
    return leituraConsistente(async transaction => {
        const cursos = await Curso.findAll({ transaction, where: { id_perfil }, attributes: ['id_curso', 'nome'], order: [['nome', 'ASC']], raw: true }); const contagens = []; for (const c of cursos) contagens.push(await CursoVisualizacao.count({ transaction, where: { id_curso: c.id_curso } })); return resultado(cursos.map((c, i) => ({ ...c, visualizacoes: contagens[i] })));
    });
}
