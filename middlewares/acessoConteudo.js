import { registroVisivel, cursoDoRecurso } from '../models/Publicacao.js';
import { idValido, erro } from '../controllers/api/validacao.js';

export function contextoRevisao(req, res, next) {
    // Só é usado depois de verificarToken nas rotas explícitas de prévia.
    req.usuario = { ...req.usuario, revisaoConteudo: true };
    next();
}

// Executado também nos subrecursos: adivinhar o ID não contorna a publicação.
export function acessoCurso(tipo = 'curso') {
    return async (req, res, next) => {
        if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.');
        const id = await cursoDoRecurso(tipo, req.params.id);
        if (!id || !await registroVisivel('curso', id, req.usuario)) return erro(res, 404, 'Curso não encontrado ou indisponível.');
        next();
    };
}
export async function acessoPost(req, res, next) {
    if (!idValido(req.params.id)) return erro(res, 400, 'ID de post inválido.');
    if (!await registroVisivel('post', req.params.id, req.usuario)) return erro(res, 404, 'Post não encontrado.');
    next();
}
