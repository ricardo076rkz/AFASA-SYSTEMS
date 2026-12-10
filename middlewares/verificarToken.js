import jwt from 'jsonwebtoken';
import * as Model from '../models/Sessao.js';
import { papelDisponivel, possuiPapel } from '../config/papeis.js';
import { autoria } from '../models/Cursos.js';
import { idValido } from '../controllers/api/validacao.js';

async function identificar(req, cookieToken) {
    const [tipo, token] = cookieToken ? ['Bearer', cookieToken] : (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) return null;
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const sessao = await Model.validarSessao([payload.jti, payload.idUsuario, payload.idPerfil]);
    if (!sessao.rowCount) return null;
    const atual = sessao.rows[0];
    return {
        id: payload.idUsuario, idPerfil: payload.idPerfil, jti: payload.jti,
        role: papelDisponivel(atual.papeis, payload.role) ? payload.role : atual.role,
        papeis: atual.papeis
    };
}
export default async function verificarToken(req, res, next) {
    try {
        req.usuario = await identificar(req);
        if (req.usuario) return next();
    } catch { /* Não expor detalhes do JWT ou da sessão. */ }
    return res.status(401).json({ status: 'erro', mensagem: 'Sessão ausente, encerrada ou expirada.' });
}
export async function verificarTokenOpcional(req, res, next) {
    try { req.usuario = await identificar(req); } catch { req.usuario = null; }
    next();
}

export function acessoPagina(papel) {
    return async (req, res, next) => {
        const valor = (req.headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith('afasa_sessao='));
        let usuario;
        try { usuario = await identificar(req, valor ? decodeURIComponent(valor.slice('afasa_sessao='.length)) : null); } catch { usuario = null; }
        if (usuario && (!papel || possuiPapel(usuario, papel))) { req.usuario = usuario; return next(); }
        return res.status(usuario ? 403 : 401).render('acesso-restrito', { autenticado: !!usuario });
    };
}
export async function somenteAutorCurso(req, res, next) {
    if (req.query.id === undefined) return next();
    if (!idValido(req.query.id) || !await autoria(req.query.id, req.usuario.idPerfil)) return res.status(403).render('acesso-restrito', { autenticado: true });
    next();
}
