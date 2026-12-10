import { Categoria, resultado } from './entidades.js';
export async function listar() { return resultado(await Categoria.findAll({ attributes: ['id_categoria', ['nome', 'nome_categoria']], order: [['nome', 'ASC']] })); }
export async function consultar(id) { return resultado(await Categoria.findOne({ where: { id_categoria: id }, attributes: ['id_categoria', ['nome', 'nome_categoria']] })); }
export async function criar(nome) { const c = await Categoria.create({ nome }); return resultado({ id_categoria: c.id_categoria, nome_categoria: c.nome }); }
export async function atualizar(id, nome) { const [, rows] = await Categoria.update({ nome }, { where: { id_categoria: id }, returning: true }); return resultado(rows.map(c => ({ id_categoria: c.id_categoria, nome_categoria: c.nome }))); }
export async function excluir(id) { return resultado(await Categoria.destroy({ where: { id_categoria: id } }) ? { id_categoria: Number(id) } : null); }
