import { leituraConsistente } from './leitura.js';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { Usuario, Perfil, Consumidor, Profissional, Curador, Sessao, SenhaRecuperacao, resultado } from './entidades.js';
export async function conectar() { return { transaction: await sequelize.transaction(), release() { } }; }
export async function iniciar() { }
export async function criarUsuario(c, [cpf, nome, email, senha]) { const u = await Usuario.create({ cpf, nome, email, senha }, { transaction: c.transaction }); return resultado({ id_usuario: u.id_usuario }); }
export async function criarPerfil(c, [id_usuario]) { const p = await Perfil.create({ id_usuario }, { transaction: c.transaction }); return resultado({ id_perfil: p.id_perfil }); }
export async function criarConsumidor(c, [id_perfil]) { await Consumidor.create({ id_perfil, pago: false }, { transaction: c.transaction }); return { rows: [], rowCount: 1 }; }
export function confirmar(c) { return c.transaction.commit(); }
export function desfazer(c) { return c.transaction.finished ? Promise.resolve() : c.transaction.rollback(); }
export async function buscarPorEmail([email]) {
    const u = await Usuario.findOne({
        where: { email }, include: [{
            model: Perfil, as: 'perfil', required: true, include: [
                { model: Consumidor, as: 'consumidor' }, { model: Profissional, as: 'profissional' }, { model: Curador, as: 'curador' }
            ]
        }]
    });
    if (!u) return resultado(null);
    return resultado({
        id_usuario: u.id_usuario, nome: u.nome, email: u.email, senha: u.senha,
        id_perfil: u.perfil.id_perfil, tema: u.perfil.tema || 'escuro', id_consumidor: u.perfil.consumidor?.id_consumidor ?? null,
        id_profissional: u.perfil.profissional?.id_perfil ?? null, id_curador: u.perfil.curador?.id_perfil ?? null
    });
}
export async function criarSessao([jti, id_usuario, expira]) { await Sessao.create({ jti, id_usuario, expira_em: sequelize.fn('to_timestamp', expira) }); return { rows: [], rowCount: 1 }; }
export async function revogarSessao([jti]) { const [rowCount] = await Sessao.update({ revogado: true }, { where: { jti } }); return { rows: [], rowCount }; }
export async function habilitarProfissional(id_perfil) {
    return sequelize.transaction(async transaction => {
        const perfil = await Perfil.findByPk(id_perfil, { transaction, lock: transaction.LOCK.UPDATE });
        if (!perfil) return { erro: 404 };
        if (await Curador.findByPk(id_perfil, { transaction })) return { erro: 403 };
        const [, criado] = await Profissional.findOrCreate({ where: { id_perfil }, transaction });
        return { criado, id_profissional: perfil.id_perfil };
    });
}
export async function trocarSessao(jtiAnterior, jti, id_usuario, expira) {
    return sequelize.transaction(async transaction => {
        const anterior = await Sessao.findOne({
            where: {
                jti: jtiAnterior, id_usuario, revogado: false,
                expira_em: { [Op.gt]: sequelize.fn('NOW') }
            }, transaction, lock: transaction.LOCK.UPDATE
        });
        if (!anterior) return false;
        await Sessao.create({ jti, id_usuario, expira_em: sequelize.fn('to_timestamp', expira) }, { transaction });
        await anterior.update({ revogado: true }, { transaction });
        return true;
    });
}
export async function senhaAtual(id_usuario) { return resultado(await Usuario.findByPk(id_usuario, { attributes: ['senha'] })); }
export async function alterarSenha(id_usuario, antiga, senha) {
    return sequelize.transaction(async transaction => {
        const [count, rows] = await Usuario.update({ senha }, { where: { id_usuario, senha: antiga }, returning: ['id_usuario'], transaction });
        if (count) {
            await Sessao.update({ revogado: true }, { where: { id_usuario }, transaction });
            await SenhaRecuperacao.destroy({ where: { id_usuario }, transaction });
        }
        return resultado(rows);
    });
}
export async function papeis(id_perfil) {
    return leituraConsistente(async transaction => {
        const consumidor = await Consumidor.count({ transaction, where: { id_perfil } });
        const profissional = await Profissional.count({ transaction, where: { id_perfil } });
        const curador = await Curador.count({ transaction, where: { id_perfil } });
        return resultado({
            consumidor: !!consumidor, profissional: !!profissional, curador: !!curador,
            id_profissional: profissional ? Number(id_perfil) : null
        });

    });
}
export async function buscarContaRecuperacao(email) { return resultado(await Usuario.findOne({ where: { email }, attributes: ['id_usuario', 'email'] })); }
export async function registrarRecuperacao(id_usuario, token_hash, expira_em) {
    return sequelize.transaction(async transaction => {
        await Usuario.findByPk(id_usuario, { transaction, lock: transaction.LOCK.UPDATE });
        await SenhaRecuperacao.destroy({ where: { id_usuario }, transaction });
        await SenhaRecuperacao.create({ id_usuario, token_hash, expira_em }, { transaction });
    });
}
export async function cancelarRecuperacao(token_hash) { const rowCount = await SenhaRecuperacao.destroy({ where: { token_hash } }); return { rows: [], rowCount }; }
export async function redefinirSenha(token_hash, senha) {
    return sequelize.transaction(async transaction => {
        const where = { token_hash, expira_em: { [Op.gt]: sequelize.fn('NOW') } };
        const token = await SenhaRecuperacao.findOne({ where, transaction });
        if (!token) return false;
        const id_usuario = token.id_usuario;
        await Usuario.findByPk(id_usuario, { transaction, lock: transaction.LOCK.UPDATE });
        const consumido = await SenhaRecuperacao.destroy({ where: { ...where, id_usuario }, transaction });
        if (!consumido) return false;
        await Usuario.update({ senha }, { where: { id_usuario }, transaction });
        await SenhaRecuperacao.destroy({ where: { id_usuario }, transaction });
        await Sessao.update({ revogado: true }, { where: { id_usuario }, transaction });
        return true;
    });
}
