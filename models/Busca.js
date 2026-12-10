import { Op } from 'sequelize';
import { Curso, Categoria, Post, resultado } from './entidades.js';
import { criterioPublico } from './Publicacao.js';
import * as Posts from './Posts.js';
const literal = valor => valor.replace(/[\\%_]/g, '\\$&');
export async function pesquisar(texto, categoria) {
    const termo = '%' + literal(texto) + '%';
    // Uma categoria de postagem restringe os resultados a posts; não é categoria de curso.
    const cursos = categoria ? [] : await Curso.findAll({
        where: {
            ...criterioPublico(), ...(texto ? {
                [Op.or]: [
                    { nome: { [Op.iLike]: termo } }, { descricao: { [Op.iLike]: termo } }, { '$categoriaCurso.nome$': { [Op.iLike]: termo } }
                ]
            } : {})
        }, attributes: ['id_curso', 'nome', 'descricao', 'tempo'], include: [{ model: Categoria, as: 'categoriaCurso', attributes: ['nome'], required: true }], order: [['nome', 'ASC'], ['id_curso', 'ASC']]
    });
    const where = { ...(categoria ? { categoria: { [Op.iLike]: literal(categoria) } } : {}), ...(texto ? { [Op.or]: [{ conteudo: { [Op.iLike]: termo } }, { categoria: { [Op.iLike]: termo } }] } : {}) };
    return { cursos: cursos.map(c => ({ id_curso: c.id_curso, nome: c.nome, descricao: c.descricao, tempo: c.tempo, categoria: c.categoriaCurso.nome })), posts: (await Posts.listar(null, where)).rows };
}
export async function categorias() {
    const rows = await Post.findAll({ attributes: ['categoria'], where: { categoria: { [Op.ne]: null } }, group: ['categoria'], order: [['categoria', 'ASC']], raw: true });
    return rows.map(r => r.categoria).filter(Boolean);
}
export async function sugestoes() {
    const cats = await categorias();
    const cursos = await Curso.findAll({ where: criterioPublico(), attributes: ['nome'], order: [['nome', 'ASC']], limit: 5, raw: true });
    return [...new Set([...cats, ...cursos.map(c => c.nome)])].slice(0, 8);
}
