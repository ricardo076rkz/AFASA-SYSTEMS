import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { Consumidor, Curso, Aula, ConsumidorCurso, AulaConcluida, resultado } from './entidades.js';
import { leituraConsistente } from './leitura.js';
import { criterioPublico } from './Publicacao.js';
export async function consumidor(id_perfil) { return resultado(await Consumidor.findOne({ where: { id_perfil }, attributes: ['id_consumidor'] })); }
export async function curso(id) { return resultado(await Curso.findByPk(id, { attributes: ['id_curso'] }) ? { '?column?': 1 } : null); }
export function inscrever(id_perfil, id_curso) {
    return sequelize.transaction(async transaction => {
        const co = await Consumidor.findOne({ where: { id_perfil }, transaction, lock: transaction.LOCK.UPDATE });
        if (!co || !await Curso.findByPk(id_curso, { transaction, lock: transaction.LOCK.UPDATE })) return resultado(null);
        const [, criado] = await ConsumidorCurso.findOrCreate({ where: { id_consumidor: co.id_consumidor, id_curso }, transaction });
        return resultado(criado ? { id_curso: Number(id_curso) } : null);
    });
}
export function listar(id_perfil) {
    return leituraConsistente(async transaction => {
        const co = await Consumidor.findOne({ where: { id_perfil }, transaction });
        if (!co) return resultado([]);
        const ins = await ConsumidorCurso.findAll({ where: { id_consumidor: co.id_consumidor }, raw: true, transaction });
        return resultado(await Curso.findAll({ where: { id_curso: { [Op.in]: ins.map(x => x.id_curso) }, ...criterioPublico() }, attributes: ['id_curso', 'nome', 'descricao'], order: [['nome', 'ASC']], transaction }));
    });
}
export function cancelar(id_perfil, id_curso) {
    return sequelize.transaction(async transaction => {
        const co = await Consumidor.findOne({ where: { id_perfil }, transaction, lock: transaction.LOCK.UPDATE });
        if (!co) return resultado(null);
        return resultado(await ConsumidorCurso.destroy({ where: { id_consumidor: co.id_consumidor, id_curso }, transaction }) ? { id_curso: Number(id_curso) } : null);
    });
}
async function buscarInscricao(id_perfil, id_curso, transaction) {
    const co = await Consumidor.findOne({ where: { id_perfil }, attributes: ['id_consumidor'], transaction });
    if (!co) return resultado(null);
    return resultado(await ConsumidorCurso.findOne({ where: { id_consumidor: co.id_consumidor, id_curso }, attributes: ['id_consumidor'], transaction }));
}
export function inscricao(id_perfil, id_curso) { return leituraConsistente(t => buscarInscricao(id_perfil, id_curso, t)); }
export function concluir(id_perfil, id_curso, id_aula) {
    return sequelize.transaction(async transaction => {
        const co = await Consumidor.findOne({ where: { id_perfil }, transaction, lock: transaction.LOCK.UPDATE });
        if (!co) return resultado(null);
        const ins = await ConsumidorCurso.findOne({ where: { id_consumidor: co.id_consumidor, id_curso }, transaction, lock: transaction.LOCK.UPDATE });
        if (!ins || !await Aula.findOne({ where: { id_aula, id_curso, ...criterioPublico() }, transaction, lock: transaction.LOCK.UPDATE })) return resultado(null);
        const [a] = await AulaConcluida.findOrCreate({ where: { id_consumidor: co.id_consumidor, id_aula }, defaults: { id_curso }, transaction });
        return resultado({ id_aula: a.id_aula, concluida_em: a.concluida_em });
    });
}
export function progresso(id_perfil, id_curso) {
    return leituraConsistente(async transaction => {
        const ins = await buscarInscricao(id_perfil, id_curso, transaction);
        if (!ins.rowCount) return resultado([]);
        const aulas = await Aula.findAll({ where: { id_curso, ...criterioPublico() }, attributes: ['id_aula', 'nome'], order: [['id_aula', 'ASC']], raw: true, transaction });
        const feitos = await AulaConcluida.findAll({ where: { id_consumidor: ins.rows[0].id_consumidor, id_aula: { [Op.in]: aulas.map(a => a.id_aula) } }, raw: true, transaction });
        const mapa = new Map(feitos.map(f => [f.id_aula, f.concluida_em]));
        return resultado(aulas.map(a => ({ ...a, concluida: mapa.has(a.id_aula), concluida_em: mapa.get(a.id_aula) ?? null })));
    });
}
