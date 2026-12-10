import sequelize from '../config/database.js';
import { Aula, Curso, AulaVisualizacao } from './entidades.js';
import { criterioPublico } from './Publicacao.js';
import { criar as notificar } from './Notificacoes.js';
export async function registrar(id_aula, id_perfil, id_evento) {
    return sequelize.transaction(async transaction => {
        const ref = await Aula.findByPk(id_aula, { attributes: ['id_curso'], transaction }); if (!ref) return null;
        const curso = await Curso.findOne({ where: { id_curso: ref.id_curso, ...criterioPublico() }, transaction, lock: transaction.LOCK.UPDATE }); if (!curso) return null;
        const aula = await Aula.findOne({ where: { id_aula, ...criterioPublico() }, transaction, lock: transaction.LOCK.UPDATE }); if (!aula) return null;
        const existente = await AulaVisualizacao.findByPk(id_evento, { transaction });
        if (existente) return existente.id_aula === Number(id_aula) && existente.id_perfil === id_perfil ? { registrada: false } : null;
        const [evento, criada] = await AulaVisualizacao.findOrCreate({ where: { id_evento }, defaults: { id_aula, id_perfil }, transaction });
        if (!criada) return evento.id_aula === Number(id_aula) && evento.id_perfil === id_perfil ? { registrada: false } : null;
        const total = await AulaVisualizacao.count({ where: { id_aula }, transaction });
        if (total > 10 && !aula.marco_visualizacoes_10) {
            await aula.update({ marco_visualizacoes_10: true }, { transaction });
            if (curso.id_perfil) await notificar({ id_perfil: curso.id_perfil, id_curso: curso.id_curso, id_aula, mensagem: `Sua aula “${aula.nome}” ultrapassou 10 visualizações` }, transaction);
        }
        return { registrada: true, visualizacoes: total };
    });
}
