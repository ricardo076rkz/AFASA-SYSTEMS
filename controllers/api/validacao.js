function idValido(v) {
    return /^\d+$/.test(String(v)) && Number(v) > 0 && Number(v) <= 2147483647;
}
function texto(v, max) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max; }
function erro(res, status, mensagem) { return res.status(status).json({ status: 'erro', mensagem }); }
function unico(res, r) { return r.rowCount ? res.json(r.rows[0]) : erro(res, 404, 'Registro não encontrado.'); }
function alterado(res, r) { return r.rowCount ? res.json({ status: 'sucesso', ...r.rows[0] }) : erro(res, 404, 'Registro não encontrado ou sem permissão.'); }
export { idValido, texto, erro, unico, alterado };
