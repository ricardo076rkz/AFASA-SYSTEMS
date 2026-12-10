import * as Model from '../../models/Busca.js';
export async function pesquisar(req, res) {
    const { q = '', categoria = '' } = req.query;
    if (typeof q !== 'string' || typeof categoria !== 'string' || q.length > 200 || categoria.length > 100) return res.status(400).json({ mensagem: 'Busca inválida.' });
    return res.json(await Model.pesquisar(q.trim(), categoria.trim()));
}
export async function categorias(req, res) { return res.json(await Model.categorias()); }
export async function sugestoes(req, res) { return res.json(await Model.sugestoes()); }
