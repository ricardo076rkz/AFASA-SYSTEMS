export default function gerenciarCatalogo(req, res, next) {
    const papeis = (process.env.CATALOGO_PAPEIS_ESCRITA || '').split(',').map(p => p.trim()).filter(p => ['consumer', 'professional', 'curator'].includes(p));
    if (!papeis.includes(req.usuario.role)) return res.status(403).json({ status: 'erro', mensagem: 'Permissão de escrita do catálogo não concedida.' });
    next();
};
