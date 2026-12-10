import { Plantio, Planta, resultado } from './entidades.js';
import pg from 'pg';
const dataOriginal = valor => typeof valor === 'string' ? pg.types.getTypeParser(1082)(valor) : valor;
Plantio.belongsTo(Planta, { as: 'plantaRelacionada', foreignKey: 'id_planta', constraints: false });
export async function listar(id_usuario) {
    const rows = await Plantio.findAll({
        where: { id_usuario },
        attributes: ['id_data', 'data', 'id_planta'],
        include: [{ model: Planta, as: 'plantaRelacionada', attributes: ['nome'], required: true }],
        order: [['data', 'ASC'], ['id_data', 'ASC']]
    });
    return resultado(rows.map(r => ({ id_data: r.id_data, data: dataOriginal(r.data), id_planta: r.id_planta, planta: r.plantaRelacionada.nome })));
}
export async function consultar(id_data, id_usuario) { const r = await Plantio.findOne({ where: { id_data, id_usuario }, attributes: ['id_data', 'data', 'id_planta'] }); return resultado(r ? { id_data: r.id_data, data: dataOriginal(r.data), id_planta: r.id_planta } : null); }
export async function criar(id_usuario, data, id_planta) { const r = await Plantio.create({ id_usuario, data, id_planta }); return resultado({ id_data: r.id_data, data: dataOriginal(r.data), id_planta: r.id_planta }); }
export async function atualizar(id_data, id_usuario, data, id_planta) { const [, rows] = await Plantio.update({ data, id_planta }, { where: { id_data, id_usuario }, returning: ['id_data', 'data', 'id_planta'] }); return resultado(rows.map(r => ({ id_data: r.id_data, data: dataOriginal(r.data), id_planta: r.id_planta }))); }
export async function excluir(id_data, id_usuario) { const n = await Plantio.destroy({ where: { id_data, id_usuario } }); return resultado(n ? { id_data: Number(id_data) } : null); }
