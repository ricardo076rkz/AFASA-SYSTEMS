import pg from 'pg';
import sequelize from '../config/database.js';
import { Op } from 'sequelize';
import { Post, PostFoto, Perfil, Usuario, resultado } from './entidades.js';
const lerData = pg.types.getTypeParser(1082);
const incluir = [{ model: Perfil, as: 'autorPerfil', required: true, attributes: ['id_usuario'], include: [{ model: Usuario, as: 'usuario', required: true, attributes: ['id_usuario', 'nome', 'email'] }] }, { model: PostFoto, as: 'fotos', attributes: ['id_foto'], separate: true, order: [['id_foto', 'ASC']] }];
function plano(p) { const u = p.autorPerfil.usuario; const data = typeof p.data === 'string' ? lerData(p.data) : p.data; return { id_post: p.id_post, titulo: p.titulo, conteudo: p.conteudo, data, informacao: p.informacao, categoria: p.categoria, fotos: (p.fotos || []).map(f => ({ id_foto: f.id_foto, url: `/api/posts/${p.id_post}/fotos/${f.id_foto}` })), id_perfil: p.id_perfil, id_usuario: u.id_usuario, autor: u.nome, email: u.email, status_publicacao: p.status_publicacao }; }
export async function listar(usuario, where = {}) { return resultado((await Post.findAll({ where, include: incluir, order: [['data', 'DESC'], ['id_post', 'DESC']] })).map(plano)); }
export async function consultar([id]) { const p = await Post.findOne({ where: { id_post: id }, include: incluir }); return resultado(p ? plano(p) : null); }
export async function criar([conteudo, id_perfil], dados = {}) {
    return sequelize.transaction(async transaction => {
        const p = await Post.create({ conteudo, id_perfil, titulo: dados.titulo || null, categoria: dados.categoria || null, status_publicacao: 'Publicado' }, { transaction });
        if (dados.fotos?.length) await PostFoto.bulkCreate(dados.fotos.map(f => ({ id_post: p.id_post, tipo: f.mimetype, arquivo: f.buffer })), { transaction });
        return resultado({ id_post: p.id_post });
    });
}
export async function atualizar([conteudo, id_post, id_perfil], dados = {}) {
    return sequelize.transaction(async transaction => {
        const p = await Post.findOne({ where: { id_post, id_perfil }, transaction, lock: transaction.LOCK.UPDATE }); if (!p) return resultado(null);
        const fotos = await PostFoto.findAll({ where: { id_post }, attributes: ['id_foto'], transaction });
        const removidas = dados.remover || [];
        if (removidas.some(id => !fotos.some(f => f.id_foto === id))) { const e = Error('Foto não pertence a esta publicação.'); e.status = 400; throw e; }
        if (fotos.length - removidas.length + (dados.fotos?.length || 0) > 4) { const e = Error('Cada publicação permite até 4 fotos.'); e.status = 400; throw e; }
        if (removidas.length) await PostFoto.destroy({ where: { id_post, id_foto: { [Op.in]: removidas } }, transaction });
        if (dados.fotos?.length) await PostFoto.bulkCreate(dados.fotos.map(f => ({ id_post: p.id_post, tipo: f.mimetype, arquivo: f.buffer })), { transaction });
        await p.update({ conteudo, status_publicacao: 'Publicado', ...(dados.titulo !== undefined ? { titulo: dados.titulo || null } : {}), ...(dados.categoria !== undefined ? { categoria: dados.categoria || null } : {}) }, { transaction });
        return resultado({ id_post: p.id_post, conteudo: p.conteudo, id_perfil: p.id_perfil });
    });
}
export async function excluir([id_post, id_perfil]) { return resultado(await Post.destroy({ where: { id_post, id_perfil } }) ? { id_post: Number(id_post) } : null); }
export async function foto(id_post, id_foto) { return PostFoto.findOne({ where: { id_post, id_foto } }); }
