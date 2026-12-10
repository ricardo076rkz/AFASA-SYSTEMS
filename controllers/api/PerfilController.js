import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Perfil.js';

async function consultar(req, res) {
    try {
        const r = await Model.consultar([req.usuario.idPerfil]);
        if (!r.rowCount) return res.status(404).json({ mensagem: 'Perfil não encontrado.' });
        res.json(r.rows[0]);
    } catch (erro) { registrarErro('Consultar perfil:', erro); res.status(500).json({ mensagem: 'Erro ao consultar perfil.' }); }
}

async function atualizar(req, res) {
    const dados = req.body || {};
    const nome = typeof dados.nome === 'string' ? dados.nome.trim() : '';
    const email = typeof dados.email === 'string' ? dados.email.trim().toLowerCase() : '';
    if (nome.length < 2 || nome.length > 100 || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return res.status(400).json({ mensagem: 'Informe nome e e-mail válidos.' });
    try {
        const r = await Model.atualizar([nome, email, req.usuario.id]);
        if (!r.rowCount) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
        res.json({ status: 'sucesso', ...r.rows[0] });
    } catch (erro) {
        if ((erro.parent?.code || erro.original?.code || erro.code) === '23505') return res.status(409).json({ mensagem: 'Este e-mail já está cadastrado.' });
        registrarErro('Editar perfil:', erro); res.status(500).json({ mensagem: 'Erro ao atualizar perfil.' });
    }
}

async function excluir(req, res) {
    try {
        // O usuário vem do token, não do JSON enviado pelo cliente.
        const resultado = await Model.excluir([req.usuario.id]);

        if (resultado.rowCount === 0) {
            return res.status(404).json({
                status: 'erro',
                mensagem: 'Usuário não encontrado.'
            });
        }

        return res.status(200).json({
            status: 'sucesso',
            mensagem: 'Conta excluída com sucesso.'
        });
    } catch (erro) {
        if (erro.status === 403) return res.status(403).json({ status: 'erro', mensagem: erro.message });
        registrarErro('Erro ao excluir conta:', erro);

        return res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível excluir a conta.'
        });
    }
}

async function foto(req, res) {
    try {
        const r = await Model.buscarFoto([req.usuario.idPerfil]);
        if (!r.rowCount || !r.rows[0].foto_perfil) return res.sendStatus(404);
        res.set('Content-Type', r.rows[0].foto_tipo || 'image/jpeg');
        res.set('Cache-Control', 'private, no-store');
        res.send(r.rows[0].foto_perfil);
    } catch (erro) { registrarErro('Foto de perfil:', erro); res.status(500).json({ mensagem: 'Erro ao buscar foto.' }); }
}

async function salvarFoto(req, res) {
    const match = typeof req.body?.foto === 'string' && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(req.body.foto);
    if (!match) return res.status(400).json({ mensagem: 'Envie uma imagem JPG, PNG ou WebP válida.' });
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length || buffer.length > 2 * 1024 * 1024) return res.status(400).json({ mensagem: 'A imagem deve ter até 2 MB.' });
    const tipo = match[1];
    const assinaturaValida = (tipo === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
        || (tipo === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
        || (tipo === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP');
    if (!assinaturaValida) return res.status(400).json({ mensagem: 'O conteúdo não corresponde ao tipo da imagem.' });
    try {
        await Model.salvarFoto([buffer, tipo, req.usuario.idPerfil]);
        res.json({ status: 'sucesso', mensagem: 'Foto atualizada.' });
    } catch (erro) { registrarErro('Salvar foto:', erro); res.status(500).json({ mensagem: 'Erro ao salvar foto.' }); }
}

async function excluirFoto(req, res) {
    try {
        await Model.excluirFoto([req.usuario.idPerfil]);
        res.json({ status: 'sucesso', mensagem: 'Foto padrão restaurada.' });
    } catch (erro) { registrarErro('Restaurar foto:', erro); res.status(500).json({ mensagem: 'Erro ao restaurar foto.' }); }
}

export { consultar, atualizar, excluir, foto, salvarFoto, excluirFoto };

export async function tema(req, res) {
    const preferencia = await Model.tema(req.usuario.idPerfil);
    return preferencia ? res.json(preferencia) : res.status(404).json({ mensagem: 'Perfil não encontrado.' });
}
export async function salvarTema(req, res) {
    if (!['claro', 'escuro'].includes(req.body?.tema)) return res.status(400).json({ mensagem: 'Tema inválido.' });
    return res.json(await Model.salvarTema(req.usuario.idPerfil, req.body.tema));
}
export async function privacidade(req, res) { const p = await Model.privacidade(req.usuario.idPerfil); return p ? res.json(p) : res.status(404).json({ mensagem: 'Perfil não encontrado.' }); }
export async function salvarPrivacidade(req, res) {
    if (typeof req.body?.notificacoes_ativas !== 'boolean') return res.status(400).json({ mensagem: 'Preferência inválida.' });
    return res.json(await Model.salvarPrivacidade(req.usuario.idPerfil, req.body.notificacoes_ativas));
}
