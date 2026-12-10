import { Op } from 'sequelize';
import pg from 'pg';
import sequelize from '../config/database.js';
import { Curso, Aula, Perfil, Usuario, Curador, AvaliacaoPost, Post, AvaliacaoCurso, CuradorCurso, Notificacao, resultado } from './entidades.js';
import { leituraConsistente } from './leitura.js';
import { criar as notificar } from './Notificacoes.js';
import { estadosPublicos } from './Publicacao.js';
const dataOriginal = valor => typeof valor === 'string' ? pg.types.getTypeParser(1082)(valor) : valor;
const autor = { model: Perfil, as: 'autorPerfil', attributes: ['id_perfil'], include: [{ model: Usuario, as: 'usuario', attributes: ['nome'] }] };
async function responsavel(id_curso, transaction) {
    const ultima = await AvaliacaoCurso.findOne({ where: { id_curso }, order: [['id_avaliacao', 'DESC']], transaction });
    return ultima && await Curador.findByPk(ultima.id_perfil, { transaction }) ? ultima.id_perfil : null;
}
export async function pendentesCursos(perfil) {
    return leituraConsistente(async transaction => {
        const cursos = await Curso.findAll({ transaction, include: [autor], order: [['nome', 'ASC'], ['id_curso', 'ASC']] });
        const lista = [];
        for (const c of cursos) {
            const aulas = await Aula.count({ where: { id_curso: c.id_curso, status_publicacao: 'Pendente' }, transaction });
            const publicado = estadosPublicos.includes(c.status_publicacao);
            if (c.status_publicacao !== 'Pendente' && !(publicado && aulas)) continue;
            const idResponsavel = await responsavel(c.id_curso, transaction);
            if (idResponsavel && idResponsavel !== Number(perfil)) continue;
            lista.push({ id_curso: c.id_curso, nome: c.nome, descricao: c.descricao, tempo: c.tempo, autor: c.autorPerfil?.usuario?.nome || null, status: c.status_publicacao, escopo: publicado ? 'aulas' : 'curso', aulas_pendentes: aulas, id_responsavel: idResponsavel });
        }
        return resultado(lista);
    });
}
export async function historicoCursos(perfil) {
    return leituraConsistente(async transaction => {
        const avaliacoes = await AvaliacaoCurso.findAll({ where: { id_perfil: perfil }, order: [['id_avaliacao', 'DESC']], transaction, raw: true });
        const cursos = await Curso.findAll({ where: { id_curso: { [Op.in]: avaliacoes.map(a => a.id_curso) } }, include: [autor], transaction });
        const mapa = new Map(cursos.map(c => [c.id_curso, c]));
        return resultado(avaliacoes.flatMap(a => { const c = mapa.get(a.id_curso); return c ? [{ ...a, id_curador: a.id_perfil, data: dataOriginal(a.data), nome: c.nome, descricao: c.descricao, autor: c.autorPerfil?.usuario?.nome || null }] : []; }));
    });
}
export async function historicoPosts(perfil) {
    return leituraConsistente(async transaction => {
        const registros = await AvaliacaoPost.findAll({ where: { id_curador: perfil }, transaction, order: [['id_avalia', 'DESC']], raw: true });
        const posts = await Post.findAll({ where: { id_post: { [Op.in]: registros.map(a => a.id_post) } }, include: [autor], transaction });
        const mapa = new Map(posts.map(p => [p.id_post, p]));
        return resultado(registros.flatMap(a => { const p = mapa.get(a.id_post); return p ? [{ ...a, data: dataOriginal(a.data), conteudo: p.conteudo, autor: p.autorPerfil?.usuario?.nome || null }] : []; }));
    });
}
export async function avaliarCurso(id, perfil, status, motivo) {
    return sequelize.transaction(async transaction => {
        if (!await Curador.findByPk(perfil, { transaction, lock: transaction.LOCK.UPDATE })) return { erro: 403 };
        const curso = await Curso.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE }); if (!curso) return { erro: 404 };
        const idResponsavel = await responsavel(id, transaction);
        if (idResponsavel && idResponsavel !== Number(perfil)) return { erro: 403 };
        const publicado = estadosPublicos.includes(curso.status_publicacao);
        const pendentes = await Aula.count({ where: { id_curso: id, status_publicacao: 'Pendente' }, transaction });
        if (curso.status_publicacao !== 'Pendente' && !(publicado && pendentes)) return { erro: 409 };
        const escopo = publicado ? 'aulas' : 'curso';
        await CuradorCurso.bulkCreate([{ id_perfil: perfil, id_curso: id }], { ignoreDuplicates: true, transaction });
        const avaliacao = await AvaliacaoCurso.create({ id_perfil: perfil, id_curso: id, status, motivo, escopo }, { transaction });
        if (!publicado) await curso.update({ status_publicacao: status }, { transaction });
        const criterio = publicado ? { status_publicacao: 'Pendente' } : { status_publicacao: { [Op.notIn]: estadosPublicos } };
        const aulasAvaliadas = await Aula.findAll({ where: { id_curso: id, ...criterio }, attributes: ['id_aula'], transaction });
        await Aula.update({ status_publicacao: status }, { where: { id_curso: id, ...criterio }, transaction });
        if (curso.id_perfil) {
            if (escopo === 'curso' || status !== 'Aprovado') await notificar({ id_perfil: curso.id_perfil, id_curso: id, mensagem: `Avaliação ${escopo === 'aulas' ? 'das novas aulas' : 'do curso'} #${id}: ${status}${motivo ? ' — ' + motivo : ''}` }, transaction);
            if (status === 'Aprovado') for (const a of aulasAvaliadas) await notificar({ id_perfil: curso.id_perfil, id_curso: id, id_aula: a.id_aula, mensagem: `Aula #${a.id_aula} aprovada pelo curador` }, transaction);
        }
        return { registro: { ...avaliacao.get({ plain: true }), data: dataOriginal(avaliacao.data) } };
    });
}
export async function curadoresCurso(id_curso) {
    return leituraConsistente(async transaction => {
        const vinculos = await CuradorCurso.findAll({ where: { id_curso }, transaction, raw: true });
        const perfis = await Perfil.findAll({ where: { id_perfil: { [Op.in]: vinculos.map(v => v.id_perfil) } }, include: [{ model: Usuario, as: 'usuario', attributes: ['nome'] }], transaction });
        return resultado(perfis.map(p => ({ id_perfil: p.id_perfil, nome: p.usuario?.nome })).sort((a, b) => a.nome.localeCompare(b.nome)));
    });
}
