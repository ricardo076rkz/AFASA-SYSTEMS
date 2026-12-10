import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { Sessao, Perfil, Consumidor, Profissional, Curador, resultado } from './entidades.js';
import { papelPadrao } from '../config/papeis.js';
import { leituraConsistente } from './leitura.js';

export function validarSessao([jti, id_usuario, id_perfil]) {
    return leituraConsistente(async transaction => {
        const sessao = await Sessao.findOne({
            where: { jti, id_usuario, revogado: false, expira_em: { [Op.gt]: sequelize.fn('NOW') } },
            transaction
        });
        if (!sessao) return resultado(null);
        const perfil = await Perfil.findByPk(id_perfil, { transaction });
        if (!perfil || perfil.id_usuario !== Number(id_usuario)) return resultado(null);
        const curador = await Curador.findByPk(id_perfil, { transaction });
        const profissional = await Profissional.findByPk(id_perfil, { transaction });
        const consumidor = await Consumidor.findOne({ where: { id_perfil }, transaction });
        const papeis = { consumidor: !!consumidor, profissional: !!profissional, curador: !!curador };
        return resultado({
            id_usuario: sessao.id_usuario,
            id_perfil: perfil.id_perfil,
            role: papelPadrao(papeis), papeis
        });
    });
}
