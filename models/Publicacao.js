import { Op } from 'sequelize';
import { Curso, Post, Aula, Material } from './entidades.js';
import { possuiPapel } from '../config/papeis.js';

export const estadosPublicos = ['Legado', 'Aprovado'];
export function criterioPublico() { return { status_publicacao: { [Op.in]: estadosPublicos } }; }
export function criterioVisivel(usuario) {
    if (!usuario?.revisaoConteudo) return criterioPublico();
    return possuiPapel(usuario, 'curator') ? {} : { id_perfil: usuario.idPerfil };
}
export async function registroVisivel(tipo, id, usuario, transaction) {
    const Modelo = tipo === 'curso' ? Curso : Post;
    const criterio = tipo === 'post' ? {} : criterioVisivel(usuario);
    return Modelo.findOne({ where: { [Modelo.primaryKeyAttribute]: id, ...criterio }, transaction });
}
export async function cursoDoRecurso(tipo, id, transaction) {
    if (tipo === 'curso') return Number(id);
    const Modelo = tipo === 'aula' ? Aula : Material;
    const item = await Modelo.findByPk(id, { attributes: ['id_curso'], transaction });
    return item?.id_curso;
}
export async function pendenteCurso(id_curso, transaction) {
    await Curso.update({ status_publicacao: 'Pendente' }, { where: { id_curso, status_publicacao: { [Op.notIn]: estadosPublicos } }, transaction });
}
export async function revisarAulaNaoPublicada(id_aula, transaction) {
    if (id_aula) await Aula.update({ status_publicacao: 'Pendente' }, { where: { id_aula, status_publicacao: { [Op.notIn]: estadosPublicos } }, transaction });
}
export async function aulaVisivel(id_aula, usuario, transaction) {
    return Aula.findOne({ where: { id_aula, ...(usuario?.revisaoConteudo ? {} : criterioPublico()) }, transaction });
}
