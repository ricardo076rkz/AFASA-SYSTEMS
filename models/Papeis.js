import sequelize from '../config/database.js';
import { Usuario, Perfil, Curador } from './entidades.js';

export async function delegar(idCurador, email) {
    return sequelize.transaction(async transaction => {
        // Confere o vínculo real dentro da transação, inclusive se houver revogação.
        if (!await Curador.findByPk(idCurador, { transaction, lock: transaction.LOCK.UPDATE })) return { erro: 403 };
        const conta = await Usuario.findOne({ where: { email }, attributes: ['id_usuario', 'nome'], transaction });
        if (!conta) return { erro: 404 };
        const perfil = await Perfil.findOne({ where: { id_usuario: conta.id_usuario }, transaction, lock: transaction.LOCK.UPDATE });
        if (!perfil) return { erro: 404 };
        const [, criado] = await Curador.findOrCreate({ where: { id_perfil: perfil.id_perfil }, transaction });
        return { criado, id_perfil: perfil.id_perfil, nome: conta.nome };
    });
}
