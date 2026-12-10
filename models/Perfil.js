import { Perfil, Usuario, Curador, resultado } from './entidades.js';
import sequelize from '../config/database.js';
export async function consultar([id_perfil]) { const perfil = await Perfil.findByPk(id_perfil, { include: [{ model: Usuario, as: 'usuario', attributes: ['nome', 'email'] }] }); return resultado(perfil ? { nome: perfil.usuario.nome, email: perfil.usuario.email, tem_foto: Boolean(perfil.foto_perfil) } : null); }
export async function atualizar([nome, email, id_usuario]) { const [, rows] = await Usuario.update({ nome, email }, { where: { id_usuario }, returning: true }); return resultado(rows.map(r => ({ nome: r.nome, email: r.email }))); }
export async function excluir([id_usuario]) {
    return sequelize.transaction(async transaction => {
        const perfil = await Perfil.findOne({ where: { id_usuario }, transaction, lock: transaction.LOCK.UPDATE });
        if (perfil && await Curador.findByPk(perfil.id_perfil, { transaction })) {
            const e = new Error('A revogação do papel de curador depende do responsável no pgAdmin.');
            e.status = 403; throw e;
        }
        return resultado(await Usuario.destroy({ where: { id_usuario }, transaction }) ? { id_usuario } : null);
    });
}
export async function tema(id_perfil) {
    const p = await Perfil.findByPk(id_perfil, { attributes: ['id_perfil', 'tema'] });
    return p ? { idPerfil: p.id_perfil, tema: p.tema || 'escuro' } : null;
}
export async function salvarTema(id_perfil, tema) {
    await Perfil.update({ tema }, { where: { id_perfil } });
    return { idPerfil: id_perfil, tema };
}
export async function buscarFoto([id_perfil]) { return resultado(await Perfil.findByPk(id_perfil, { attributes: ['foto_perfil', 'foto_tipo'] })); }
export async function salvarFoto([foto_perfil, foto_tipo, id_perfil]) { const [rowCount] = await Perfil.update({ foto_perfil, foto_tipo }, { where: { id_perfil } }); return { rows: [], rowCount }; }
export async function excluirFoto([id_perfil]) { const [rowCount] = await Perfil.update({ foto_perfil: null, foto_tipo: null }, { where: { id_perfil } }); return { rows: [], rowCount }; }
export async function privacidade(id_perfil) { const p = await Perfil.findByPk(id_perfil, { attributes: ['notificacoes_ativas'] }); return p ? { notificacoes_ativas: p.notificacoes_ativas } : null; }
export async function salvarPrivacidade(id_perfil, notificacoes_ativas) { await Perfil.update({ notificacoes_ativas }, { where: { id_perfil } }); return { notificacoes_ativas }; }
