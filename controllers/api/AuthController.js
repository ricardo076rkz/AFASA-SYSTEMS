import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Auth.js';
import { destinos, papelDisponivel, papelPadrao, acessosDisponiveis } from '../../config/papeis.js';

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRA = '2h';
function cookieSessao(req, res, token) {
    res.cookie('afasa_sessao', token, {
        httpOnly: true, sameSite: 'lax', secure: req.secure,
        path: '/', maxAge: 2 * 60 * 60 * 1000
    });
}

async function cadastro(req, res) {
    const dados = req.body || {};

    const nome = typeof dados.nome === 'string'
        ? dados.nome.trim()
        : '';

    const email = typeof dados.email === 'string'
        ? dados.email.trim().toLowerCase()
        : '';

    const cpf = typeof dados.cpf === 'string'
        ? dados.cpf.trim()
        : '';

    // A senha não recebe trim: espaços podem fazer parte dela.
    const senha = typeof dados.senha === 'string'
        ? dados.senha
        : '';

    if (nome.length < 2 || nome.length > 100) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'O nome deve ter entre 2 e 100 caracteres.'
        });
    }

    if (
        email.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'Informe um e-mail válido.'
        });
    }

    // Valida o formato; não verifica os dígitos calculados do CPF.
    if (!/^\d{11}$/.test(cpf)) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'O CPF deve conter exatamente 11 números.'
        });
    }

    if (senha.trim().length < 6 || Buffer.byteLength(senha, 'utf8') > 72) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'A senha deve ter entre 6 e 72 caracteres.'
        });
    }

    let client;

    try {
        const senhaHash = await bcrypt.hash(senha, 10);
        client = await Model.conectar();

        await Model.iniciar(client);

        const resultadoUsuario = await Model.criarUsuario(client, [cpf, nome, email, senhaHash]);

        const idUsuario = resultadoUsuario.rows[0].id_usuario;

        const resultadoPerfil = await Model.criarPerfil(client, [idUsuario]);

        const idPerfil = resultadoPerfil.rows[0].id_perfil;

        await Model.criarConsumidor(client, [idPerfil]);

        await Model.confirmar(client);

        return res.status(201).json({
            status: 'sucesso',
            mensagem: 'Conta criada com sucesso!'
        });
    } catch (erro) {
        if (client) {
            try {
                await Model.desfazer(client);
            } catch (erroRollback) {
                registrarErro('Erro ao desfazer cadastro:', erroRollback);
            }
        }

        registrarErro('Erro ao cadastrar usuário:', erro);

        if ((erro.parent?.code || erro.original?.code || erro.code) === '23505') {
            return res.status(409).json({
                status: 'erro',
                mensagem: 'CPF ou e-mail já cadastrado.'
            });
        }

        return res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível criar a conta.'
        });
    }
}

async function login(req, res) {
    const dados = req.body || {};

    const email = typeof dados.email === 'string'
        ? dados.email.trim().toLowerCase()
        : '';

    const senha = typeof dados.senha === 'string'
        ? dados.senha
        : '';

    if (!email || !senha.trim()) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'E-mail e senha são obrigatórios.'
        });
    }

    try {
        const resultado = await Model.buscarPorEmail([email]);

        if (resultado.rows.length === 0) {
            return res.status(401).json({ status: 'erro', mensagem: 'E-mail ou senha inválidos.' });
        }

        const usuario = resultado.rows[0];

        // compare() refaz o hash da senha digitada e confere com o hash guardado no banco.
        const senhaCorreta = await bcrypt.compare(senha, usuario.senha);
        if (!senhaCorreta) {
            return res.status(401).json({ status: 'erro', mensagem: 'E-mail ou senha inválidos.' });
        }

        const papeis = { consumidor: !!usuario.id_consumidor, profissional: !!usuario.id_profissional, curador: !!usuario.id_curador };
        // Clientes anteriores podem omitir tipoConta e conservar a prioridade anterior.
        const role = dados.tipoConta === undefined ? papelPadrao(papeis) : dados.tipoConta;
        if (!papelDisponivel(papeis, role)) {
            return res.status(403).json({ status: 'erro', mensagem: 'Selecione o tipo de conta correto' });
        }

        // jti = identificador único deste token. É ele que guardamos na tabela "sessao".
        const jti = crypto.randomUUID();
        const token = jwt.sign(
            { idUsuario: usuario.id_usuario, idPerfil: usuario.id_perfil, role },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRA, jwtid: jti }
        );
        const { exp } = jwt.decode(token); // exp vem em segundos desde 1970

        await Model.criarSessao([jti, usuario.id_usuario, exp]);
        cookieSessao(req, res, token);

        res.status(200).json({
            status: 'sucesso',
            token,
            usuario: { id: usuario.id_usuario, nome: usuario.nome, email: usuario.email, idPerfil: usuario.id_perfil, idProfissional: usuario.id_profissional },
            role, papeis, acessos: acessosDisponiveis(papeis), tema: usuario.tema, destino: destinos[role]
        });

    } catch (erro) {
        registrarErro('Erro no login:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível processar o login.' });
    }
}

async function logout(req, res) {
    try {
        await Model.revogarSessao([req.usuario.jti]);
        res.clearCookie('afasa_sessao', { path: '/', httpOnly: true, sameSite: 'lax' });
        res.status(200).json({ status: 'sucesso', mensagem: 'Sessão encerrada.' });
    } catch (erro) {
        registrarErro('Erro no logout:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível encerrar a sessão.' });
    }
}

export { cadastro, login, logout };

import { erro } from './validacao.js';
async function alterarSenha(req, res) {
    const { senhaAtual, novaSenha, confirmacaoSenha } = req.body || {};
    // Clientes antigos podem omitir a confirmação; o novo formulário sempre a envia.
    if (confirmacaoSenha !== undefined && confirmacaoSenha !== novaSenha) return erro(res, 400, 'A confirmação da nova senha não confere.');
    if (typeof senhaAtual !== 'string' || typeof novaSenha !== 'string' || novaSenha.trim().length < 6 || Buffer.byteLength(novaSenha, 'utf8') > 72) return erro(res, 400, 'Informe a senha atual e uma nova senha válida.');
    const r = await Model.senhaAtual(req.usuario.id);
    if (!r.rowCount || !await bcrypt.compare(senhaAtual, r.rows[0].senha)) return erro(res, 401, 'Senha atual inválida.');
    const hash = await bcrypt.hash(novaSenha, 10);
    const resultado = await Model.alterarSenha(req.usuario.id, r.rows[0].senha, hash);
    if (!resultado.rowCount) return erro(res, 409, 'Senha modificada por outra requisição.');
    res.clearCookie('afasa_sessao', { path: '/', httpOnly: true, sameSite: 'lax' });
    return res.json({ status: 'sucesso', mensagem: 'Senha alterada. Entre novamente.' });
}
function recuperacaoIndisponivel(req, res) { return erro(res, 503, 'Recuperação de senha indisponível: serviço de envio seguro ainda não configurado.'); }
async function papeis(req, res) { const p = (await Model.papeis(req.usuario.idPerfil)).rows[0]; return res.json({ ...p, acessos: acessosDisponiveis(p) }); }
export { alterarSenha, recuperacaoIndisponivel, papeis };

export async function habilitarProfissional(req, res) {
    const r = await Model.habilitarProfissional(req.usuario.idPerfil);
    if (r.erro) return erro(res, r.erro, r.erro === 403 ? 'Curadores já têm acesso às áreas Consumidor e Profissional.' : 'Perfil não encontrado.');
    return res.status(r.criado ? 201 : 200).json({
        status: 'sucesso', ...r,
        papeis: (await Model.papeis(req.usuario.idPerfil)).rows[0]
    });
}
export async function trocarArea(req, res) {
    const papeis = (await Model.papeis(req.usuario.idPerfil)).rows[0];
    const role = req.body?.tipoConta;
    if (!papelDisponivel(papeis, role)) return erro(res, 403, 'Selecione o tipo de conta correto');
    const jti = crypto.randomUUID();
    const token = jwt.sign({ idUsuario: req.usuario.id, idPerfil: req.usuario.idPerfil, role }, JWT_SECRET,
        { expiresIn: JWT_EXPIRA, jwtid: jti });
    const { exp } = jwt.decode(token);
    if (!await Model.trocarSessao(req.usuario.jti, jti, req.usuario.id, exp)) return erro(res, 401, 'Sessão encerrada. Entre novamente.');
    cookieSessao(req, res, token);
    return res.json({ status: 'sucesso', token, role, papeis, acessos: acessosDisponiveis(papeis), destino: destinos[role] });
}

import recuperacao from '../../config/recuperacao.js';
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
async function solicitarRecuperacao(req, res) {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 150 || !/^\S+@\S+\.\S+$/.test(email)) return erro(res, 400, 'Informe um e-mail válido.');
    if (typeof recuperacao.enviar !== 'function') return recuperacaoIndisponivel(req, res);
    const r = await Model.buscarContaRecuperacao(email);
    if (r.rowCount) {
        const token = crypto.randomBytes(32).toString('hex'), hash = hashToken(token), expiraEm = new Date(Date.now() + 30 * 60 * 1000);
        await Model.registrarRecuperacao(r.rows[0].id_usuario, hash, expiraEm);
        try { await recuperacao.enviar({ email: r.rows[0].email, token, expiraEm }); }
        catch (e) { await Model.cancelarRecuperacao(hash); console.error('Falha no serviço de recuperação de senha.'); return erro(res, 503, 'Serviço de recuperação temporariamente indisponível.'); }
    }
    return res.status(202).json({ status: 'sucesso', mensagem: 'Se a conta estiver cadastrada, as instruções serão enviadas.' });
}
async function redefinirSenha(req, res) {
    const { token, novaSenha } = req.body || {};
    if (typeof token !== 'string' || ! /^[a-f0-9]{64}$/.test(token) || typeof novaSenha !== 'string' || novaSenha.trim().length < 6 || Buffer.byteLength(novaSenha, 'utf8') > 72) return erro(res, 400, 'Token ou senha inválidos.');
    const ok = await Model.redefinirSenha(hashToken(token), await bcrypt.hash(novaSenha, 10));
    return ok ? res.json({ status: 'sucesso', mensagem: 'Senha redefinida. Entre novamente.' }) : erro(res, 400, 'Token inválido ou expirado.');
}
export { solicitarRecuperacao, redefinirSenha };
