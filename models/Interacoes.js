import sequelize from '../config/database.js';
import { Post, PostCurtida, Comentario, Notificacao, Perfil, Usuario, resultado } from './entidades.js';
import { criar as notificar } from './Notificacoes.js';
Comentario.belongsTo(Perfil, { as: 'autorPerfil', foreignKey: 'id_perfil', constraints: false });
export async function post(id) { return resultado(await Post.findByPk(id, { attributes: ['id_post'] }) ? { '?column?': 1 } : null); }
export async function curtir(id_post, id_perfil) {
    return sequelize.transaction(async transaction => {
        const p = await Post.findByPk(id_post, { transaction, lock: transaction.LOCK.UPDATE }); if (!p) return resultado(null);
        const [, criado] = await PostCurtida.findOrCreate({ where: { id_post, id_perfil }, transaction });
        if (criado && p.id_perfil !== Number(id_perfil)) await notificar({ id_perfil: p.id_perfil, mensagem: 'Nova curtida no seu post', id_post }, transaction);
        return resultado(criado ? { id_post: Number(id_post) } : null);
    });
}
export async function descurtir(id_post, id_perfil) { return { rows: [], rowCount: await PostCurtida.destroy({ where: { id_post, id_perfil } }) }; }
export async function curtidas(id_post) { return resultado({ total: await PostCurtida.count({ where: { id_post } }) }); }
export async function minhaCurtida(id_post, id_perfil) { return resultado({ curtido: !!await PostCurtida.count({ where: { id_post, id_perfil } }) }); }
export async function comentarios(id_post, id_perfil) {
    const post = await Post.findByPk(id_post, { attributes: ['id_perfil'] });
    const rows = await Comentario.findAll({
        where: { id_post },
        attributes: ['id_comentario', 'id_perfil', 'conteudo', 'criado_em'],
        include: [{
            model: Perfil, as: 'autorPerfil', attributes: ['id_perfil'], required: true,
            include: [{ model: Usuario, as: 'usuario', attributes: ['nome'], required: true }]
        }],
        order: [['criado_em', 'ASC'], ['id_comentario', 'ASC']]
    });
    return resultado(rows.map(r => ({ id_comentario: r.id_comentario, id_perfil: r.id_perfil, conteudo: r.conteudo, criado_em: r.criado_em, autor: r.autorPerfil.usuario.nome, pode_excluir: Boolean(id_perfil && (r.id_perfil === id_perfil || post?.id_perfil === id_perfil)) })));
}
export async function excluirComentario(id_post, id_comentario, id_perfil) {
    return sequelize.transaction(async transaction => {
        const post = await Post.findByPk(id_post, { transaction, lock: transaction.LOCK.UPDATE });
        if (!post) return { rowCount: 0 };
        const where = { id_post, id_comentario, ...(post.id_perfil === id_perfil ? {} : { id_perfil }) };
        return { rowCount: await Comentario.destroy({ where, transaction }) };
    });
}
export async function comentar(id_post, id_perfil, conteudo) { return sequelize.transaction(async transaction => { const c = await Comentario.create({ id_post, id_perfil, conteudo }, { transaction }); const p = await Post.findByPk(id_post, { attributes: ['id_perfil'], transaction }); if (p && p.id_perfil !== Number(id_perfil)) await notificar({ id_perfil: p.id_perfil, mensagem: 'Novo comentário no seu post', id_post, id_comentario: c.id_comentario }, transaction); return resultado({ id_comentario: c.id_comentario, criado_em: c.criado_em }); }); }
