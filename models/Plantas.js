import { Planta, resultado } from './entidades.js';
const campos = ['id_planta', 'nome', 'descricao', 'categoria'];
export async function listar() { return resultado(await Planta.findAll({ attributes: campos, order: [['nome', 'ASC']] })); }
export async function consultar(id) { return resultado(await Planta.findByPk(id, { attributes: campos })); }
export async function criar(nome, descricao, categoria) { return resultado(await Planta.create({ nome, descricao, categoria }, { returning: true })); }
export async function atualizar(id, nome, descricao, categoria) { const [, rows] = await Planta.update({ nome, descricao, categoria }, { where: { id_planta: id }, returning: true }); return resultado(rows); }
export async function excluir(id) { return resultado(await Planta.destroy({ where: { id_planta: id } }) ? { id_planta: Number(id) } : null); }
