import { possuiPapel } from '../../config/papeis.js';
import { registrarErro } from '../../config/erros.js';
import * as Model from '../../models/Materiais.js';

const TIPOS_MATERIAL = ['video', 'pdf', 'link'];

const HOSTS_VIDEO = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com', 'player.vimeo.com'];

function validarMaterial(corpo = {}, arquivo = null) {
    const descricao = corpo.descricao;
    if (descricao != null && (typeof descricao !== "string" || descricao.length > 1000)) return { erro: "Descrição inválida." };
    const titulo = typeof corpo.titulo === 'string' ? corpo.titulo.trim() : '';
    const tipo = corpo.tipo;
    const url = typeof corpo.url === 'string' ? corpo.url.trim() : '';

    if (!titulo || titulo.length > 100) {
        return { erro: 'Informe um título de até 100 caracteres.' };
    }

    if (!TIPOS_MATERIAL.includes(tipo)) {
        return { erro: 'Tipo inválido. Use: video, pdf ou link.' };
    }

    if (tipo === 'link' && arquivo) {
        return { erro: 'Materiais do tipo link devem utilizar somente uma URL.' };
    }

    if (arquivo && url) {
        return { erro: 'Envie um arquivo ou informe uma URL, não os dois.' };
    }

    if (!arquivo && (!url || url.length > 500)) {
        return { erro: 'Informe uma URL de até 500 caracteres ou envie um arquivo.' };
    }

    if (arquivo) {
        const tiposPermitidos = {
            pdf: ['application/pdf'],
            video: ['video/mp4', 'video/webm', 'video/ogg']
        };

        if (!tiposPermitidos[tipo]?.includes(arquivo.mimetype)) {
            return { erro: 'Formato de arquivo incompatível com o tipo de material.' };
        }

        return {
            titulo,
            tipo,
            url: null,
            arquivo
        };
    }

    let endereco;

    try {
        endereco = new URL(url);
    } catch {
        return { erro: 'URL inválida.' };
    }

    if (!['http:', 'https:'].includes(endereco.protocol)) {
        return { erro: 'A URL deve começar com http:// ou https://.' };
    }

    if (tipo === 'pdf' && !endereco.pathname.toLowerCase().endsWith('.pdf')) {
        return { erro: 'Para PDF, a URL deve apontar para um arquivo .pdf.' };
    }

    if (
        tipo === 'video' &&
        !HOSTS_VIDEO.includes(endereco.hostname.toLowerCase()) &&
        !/\.(mp4|webm|ogg)$/i.test(endereco.pathname)
    ) {
        return {
            erro: 'Para vídeo, use um link do YouTube/Vimeo ou um arquivo .mp4, .webm ou .ogg.'
        };
    }

    return {
        titulo,
        tipo,
        url,
        arquivo: null
    };
}

async function conferirDonoDoCurso(req, idCurso) {
    if (!possuiPapel(req.usuario, 'professional')) {
        return { status: 403, mensagem: 'Apenas profissionais podem gerenciar materiais.' };
    }
    const curso = await Model.buscarDonoCurso([idCurso]);
    if (curso.rowCount === 0) return { status: 404, mensagem: 'Curso não encontrado.' };
    if (curso.rows[0].id_perfil !== req.usuario.idPerfil) {
        return { status: 403, mensagem: 'Você só pode gerenciar materiais dos seus próprios cursos.' };
    }
    return null;
}

async function aulaPertenceAoCurso(idAula, idCurso) {
    if (!/^\d+$/.test(String(idAula))) return false;
    const aula = await Model.verificarAula([idAula, idCurso]);
    return aula.rowCount > 0;
}

async function arquivo(req, res) {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'Id de material inválido.'
        });
    }

    try {
        const resultado = await Model.buscarArquivo([id], req.usuario);

        if (resultado.rows.length === 0 || !resultado.rows[0].arquivo) {
            return res.status(404).json({
                status: 'erro',
                mensagem: 'Arquivo não encontrado.'
            });
        }

        const material = resultado.rows[0];

        const tiposPermitidos = [
            'application/pdf',
            'video/mp4',
            'video/webm',
            'video/ogg'
        ];

        if (!tiposPermitidos.includes(material.arquivo_tipo)) {
            return res.status(415).json({
                status: 'erro',
                mensagem: 'Formato de arquivo não permitido.'
            });
        }

        const nomeArquivo = (material.arquivo_nome || 'material')
            .replace(/[\\/]/g, '_')
            .replace(/[\r\n"]/g, '_');

        res.setHeader('Content-Type', material.arquivo_tipo);

        res.setHeader(
            'Content-Disposition',
            `inline; filename*=UTF-8''${encodeURIComponent(nomeArquivo)}`
        );

        res.setHeader('X-Content-Type-Options', 'nosniff');

        return res.send(material.arquivo);

    } catch (erro) {
        registrarErro('Erro ao buscar arquivo:', erro);

        return res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível abrir o arquivo.'
        });
    }
}

async function listarPorCurso(req, res) {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'Id de curso inválido.'
        });
    }

    try {
        const resultado = await Model.listarPorCurso([id], req.usuario);
        if (resultado.negado) return res.status(404).json({ mensagem: 'Curso indisponível.' });

        return res.status(200).json(resultado.rows);

    } catch (erro) {
        registrarErro('Erro ao buscar materiais:', erro);

        return res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível buscar os materiais.'
        });
    }
}

async function criar(req, res) {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'Id de curso inválido.'
        });
    }

    try {
        const negado = await conferirDonoDoCurso(req, id);

        if (negado) {
            return res.status(negado.status).json({
                status: 'erro',
                mensagem: negado.mensagem
            });
        }

        const arquivo = req.file || null;

        const dados = validarMaterial(req.body, arquivo);

        if (dados.erro) {
            return res.status(400).json({
                status: 'erro',
                mensagem: dados.erro
            });
        }

        const idAula = req.body?.id_aula || null;

        if (idAula && !(await aulaPertenceAoCurso(idAula, id))) {
            return res.status(400).json({
                status: 'erro',
                mensagem: 'A aula informada não pertence a este curso.'
            });
        }

        const arquivoBuffer = arquivo ? arquivo.buffer : null;

        const arquivoNome = arquivo
            ? arquivo.originalname.replace(/[\\/]/g, '_').slice(0, 255)
            : null;

        const arquivoTipo = arquivo ? arquivo.mimetype : null;

        const resultado = await Model.criar([
            dados.titulo,
            dados.tipo,
            dados.url,
            id,
            idAula,
            arquivoBuffer,
            arquivoNome,
            arquivoTipo,
            req.body?.descricao || null
        ]);

        res.status(201).json({
            status: 'sucesso',
            id_material: resultado.rows[0].id_material
        });

    } catch (erro) {
        registrarErro('Erro ao criar material:', erro);

        res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível salvar o material.'
        });
    }
}

async function atualizar(req, res) {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
        return res.status(400).json({
            status: 'erro',
            mensagem: 'Id de material inválido.'
        });
    }

    try {
        const resultado = await Model.buscarCompleto([id]);

        if (resultado.rowCount === 0) {
            return res.status(404).json({
                status: 'erro',
                mensagem: 'Material não encontrado.'
            });
        }

        const materialAtual = resultado.rows[0];
        const idCurso = materialAtual.id_curso;

        // Verifica se o profissional é dono do curso
        const negado = await conferirDonoDoCurso(req, idCurso);

        if (negado) {
            return res.status(negado.status).json({
                status: 'erro',
                mensagem: negado.mensagem
            });
        }

        const idAula = req.body?.id_aula || null;

        if (
            idAula &&
            !(await aulaPertenceAoCurso(idAula, idCurso))
        ) {
            return res.status(400).json({
                status: 'erro',
                mensagem: 'A aula informada não pertence a este curso.'
            });
        }

        const arquivoNovo = req.file || null;
        const urlEnviada =
            typeof req.body?.url === 'string' &&
            req.body.url.trim() !== '';

        // Se não enviar um novo conteúdo, mantém o conteúdo atual
        const arquivoParaValidar = arquivoNovo || (
            !urlEnviada && materialAtual.arquivo
                ? { mimetype: materialAtual.arquivo_tipo }
                : null
        );

        const urlParaValidar = arquivoNovo
            ? ''
            : urlEnviada
                ? req.body.url.trim()
                : materialAtual.url || '';

        const dados = validarMaterial(
            {
                ...req.body,
                url: urlParaValidar
            },
            arquivoParaValidar
        );

        if (dados.erro) {
            return res.status(400).json({
                status: 'erro',
                mensagem: dados.erro
            });
        }

        // Caso seja enviado um novo arquivo
        if (arquivoNovo) {
            const arquivoNome = arquivoNovo.originalname
                .replace(/[\\/]/g, '_')
                .slice(0, 255);

            await Model.atualizarArquivo([
                dados.titulo,
                dados.tipo,
                idAula,
                arquivoNovo.buffer,
                arquivoNome,
                arquivoNovo.mimetype,
                id, req.body?.descricao ?? materialAtual.descricao
            ]);
        }

        // Caso seja enviada uma nova URL
        else if (urlEnviada) {
            await Model.atualizarUrl([
                dados.titulo,
                dados.tipo,
                dados.url,
                idAula,
                id, req.body?.descricao ?? materialAtual.descricao
            ]);
        }

        // Caso queira apenas editar os dados e manter o conteúdo atual
        else {
            await Model.atualizarMetadados([
                dados.titulo,
                dados.tipo,
                idAula,
                id, req.body?.descricao ?? materialAtual.descricao
            ]);
        }

        return res.status(200).json({
            status: 'sucesso',
            mensagem: 'Material atualizado com sucesso.'
        });

    } catch (erro) {
        registrarErro('Erro ao atualizar material:', erro);

        return res.status(500).json({
            status: 'erro',
            mensagem: 'Não foi possível atualizar o material.'
        });
    }
}

async function excluir(req, res) {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
        return res.status(400).json({ status: 'erro', mensagem: 'Id de material inválido.' });
    }
    try {
        const material = await Model.buscarCurso([id]);
        if (material.rowCount === 0) {
            return res.status(404).json({ status: 'erro', mensagem: 'Material não encontrado.' });
        }

        const negado = await conferirDonoDoCurso(req, material.rows[0].id_curso);
        if (negado) return res.status(negado.status).json({ status: 'erro', mensagem: negado.mensagem });

        await Model.excluir([id]);
        res.status(200).json({ status: 'sucesso' });
    } catch (erro) {
        registrarErro('Erro ao excluir material:', erro);
        res.status(500).json({ status: 'erro', mensagem: 'Não foi possível excluir o material.' });
    }
}

export { arquivo, listarPorCurso, criar, atualizar, excluir };

import { idValido, erro, unico } from './validacao.js';
async function consultar(req, res) { if (!idValido(req.params.id)) return erro(res, 400, 'ID inválido.'); return unico(res, await Model.consultar(req.params.id, req.usuario)); }
export { consultar };
