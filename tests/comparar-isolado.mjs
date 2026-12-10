import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';
// Apenas para bancos locais descartáveis restaurados a partir da mesma origem.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const baseDir = process.env.AFASA_BASE_DIR;
const novoDir = process.env.AFASA_NOVO_DIR;
if (!baseDir || !novoDir || process.env.AFASA_TESTE_ISOLADO !== 'SIM') throw Error('Informe AFASA_BASE_DIR, AFASA_NOVO_DIR e AFASA_TESTE_ISOLADO=SIM.');
const secret = 'segredo-local-de-teste-nao-usar-em-producao';
const app = (cwd, port, database) => spawn(process.execPath, ['--input-type=module', '-e', "const {default:app}=await import('./server.js');app.listen(Number(process.env.PORT),'127.0.0.1');"], { cwd, env: { ...process.env, PORT: String(port), DATABASE_URL: `${urlBanco(database)}`, PG_TLS: 'false', JWT_SECRET: secret }, stdio: 'ignore' });
for (const banco of ['afasa_antes', 'afasa_depois']) { const conexao = await conectarIsolado(banco); await conexao.end(); }
const oldProcess = app(baseDir, 32111, 'afasa_antes');
const newProcess = app(novoDir, 32112, 'afasa_depois');
const statusEsperado = new Map(Object.entries({
    'cadastro': 201, 'cadastro duplicado': 409, 'login': 200,
    'criar post': 201, 'consultar post': 200, 'curtir post': 201, 'curtida repetida': 200,
    'total de curtidas': 200, 'minha curtida': 200, 'comentar post': 201, 'listar comentários': 200,
    'remover curtida': 200, 'editar post': 200, 'excluir post': 200, 'post excluído': 404,
    'plantio inválido': 400, 'criar plantio': 201, 'listar plantios': 200, 'consultar plantio': 200,
    'atualizar plantio': 200, 'excluir plantio': 200, 'plantio excluído': 404,
    'inscrever': 201, 'inscrição repetida': 200, 'listar inscrições': 200, 'progresso': 200,
    'cancelar inscrição': 200, 'cancelar inscrição inexistente': 404, 'acesso sem token': 401,
    'logout': 200, 'sessão encerrada': 401
}));
async function request(port, path, method = 'GET', body, token) {
    const headers = {}; if (body !== undefined) headers['content-type'] = 'application/json'; if (token) headers.authorization = `Bearer ${token}`;
    const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data };
}
async function ready(port) { for (let i = 0; i < 60; i++) { try { await request(port, '/'); return; } catch { await delay(250); } } throw Error(`Servidor de teste na porta ${port} não iniciou.`); }
function primeiraDiferenca(a, b, path = 'resposta') {
    if (Object.is(a, b)) return null;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return `${path} (tipos ${a === null ? 'null' : typeof a}/${b === null ? 'null' : typeof b})`;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!(key in a) || !(key in b)) return `${path}.${key} (campo ausente)`;
        const diferenca = primeiraDiferenca(a[key], b[key], `${path}.${key}`);
        if (diferenca) return diferenca;
    }
    return null;
}
async function compare(name, path, method, body, tokens, normalize = x => x) {
    const a = await request(32111, path, method, body, tokens?.[0]); const b = await request(32112, path, method, body, tokens?.[1]);
    try { assert.deepEqual(normalize(b), normalize(a)); if (statusEsperado.has(name)) assert.equal(a.status, statusEsperado.get(name)); console.log(`OK ${name}`); }
    catch { console.error(`DIVERGÊNCIA ${name}: HTTP anterior ${a.status}, nova ${b.status}; ${primeiraDiferenca(normalize(a), normalize(b)) || 'status esperado diferente'}`); throw Error(`Contrato diferente em ${name}`); }
    return [a, b];
}
try {
    await Promise.all([ready(32111), ready(32112)]);
    const dadosIniciais = {};
    for (const path of ['/api/categorias', '/api/plantas', '/api/cursos', '/api/posts', '/api/aulas/999999999', '/api/cursos/999999999']) dadosIniciais[path] = await compare(path, path);
    const suffix = String(randomInt(100000000, 999999999));
    const account = { nome: 'Conta Isolada', email: `teste-${suffix}@example.invalid`, cpf: `99${suffix}`, senha: 'Teste-local-123' };
    await compare('cadastro', '/api/cadastro', 'POST', account);
    await compare('cadastro duplicado', '/api/cadastro', 'POST', account);
    const logins = await compare('login', '/api/login', 'POST', { email: account.email, senha: account.senha }, null, r => ({ ...r, data: { ...r.data, token: '<token>' } }));
    assert.equal(logins[0].status, 200); const tokens = logins.map(r => r.data.token);
    for (const path of ['/api/perfil', '/api/perfil/papeis', '/api/inscricoes', '/api/plantios', '/api/favoritos', '/api/notificacoes', '/api/perfil/impacto']) await compare(path, path, 'GET', undefined, tokens);
    const posts = await compare('criar post', '/api/posts', 'POST', { conteudo: 'Conteúdo isolado' }, tokens);
    assert.equal(posts[0].status, 201);
    const idPost = posts[0].data.id_post;
    assert.ok(Number.isInteger(idPost));
    await compare('consultar post', `/api/posts/${idPost}`);
    await compare('curtir post', `/api/posts/${idPost}/curtidas`, 'POST', undefined, tokens);
    await compare('curtida repetida', `/api/posts/${idPost}/curtidas`, 'POST', undefined, tokens);
    await compare('total de curtidas', `/api/posts/${idPost}/curtidas`);
    await compare('minha curtida', `/api/posts/${idPost}/minha-curtida`, 'GET', undefined, tokens);
    const semData = r => ({ ...r, data: { ...r.data, criado_em: '<data>' } });
    const comentariosCriados = await compare('comentar post', `/api/posts/${idPost}/comentarios`, 'POST', { conteudo: 'Comentário isolado' }, tokens, semData);
    for (const comentario of comentariosCriados) assert.ok(!Number.isNaN(Date.parse(comentario.data.criado_em)), 'Data do comentário inválida.');
    await compare('listar comentários', `/api/posts/${idPost}/comentarios`, 'GET', undefined, tokens,
        r => ({ ...r, data: Array.isArray(r.data) ? r.data.map(item => ({ ...item, criado_em: '<data>' })) : r.data }));
    await compare('remover curtida', `/api/posts/${idPost}/curtidas`, 'DELETE', undefined, tokens);
    await compare('editar post', `/api/posts/${idPost}`, 'PUT', { conteudo: 'Conteúdo isolado atualizado' }, tokens);
    await compare('excluir post', `/api/posts/${idPost}`, 'DELETE', undefined, tokens);
    await compare('post excluído', `/api/posts/${idPost}`);
    await compare('plantio inválido', '/api/plantios', 'POST', { data: '2026-02-30', id_planta: 1 }, tokens);
    const planta = dadosIniciais['/api/plantas'][0].data?.[0];
    if (planta?.id_planta) {
        const plantios = await compare('criar plantio', '/api/plantios', 'POST', { data: '2026-02-28', id_planta: planta.id_planta }, tokens);
        assert.equal(plantios[0].status, 201);
        const idPlantio = plantios[0].data.id_data;
        assert.ok(Number.isInteger(idPlantio));
        await compare('listar plantios', '/api/plantios', 'GET', undefined, tokens);
        await compare('consultar plantio', `/api/plantios/${idPlantio}`, 'GET', undefined, tokens);
        await compare('atualizar plantio', `/api/plantios/${idPlantio}`, 'PUT', { data: '2026-03-01', id_planta: planta.id_planta }, tokens);
        await compare('excluir plantio', `/api/plantios/${idPlantio}`, 'DELETE', undefined, tokens);
        await compare('plantio excluído', `/api/plantios/${idPlantio}`, 'GET', undefined, tokens);
    } else console.log('PENDENTE plantio válido: não há planta na cópia de teste.');
    const curso = dadosIniciais['/api/cursos'][0].data?.[0];
    if (curso?.id_curso) {
        const caminho = `/api/cursos/${curso.id_curso}/inscricao`;
        await compare('inscrever', caminho, 'POST', undefined, tokens);
        await compare('inscrição repetida', caminho, 'POST', undefined, tokens);
        await compare('listar inscrições', '/api/inscricoes', 'GET', undefined, tokens);
        await compare('progresso', `/api/cursos/${curso.id_curso}/progresso`, 'GET', undefined, tokens);
        await compare('cancelar inscrição', caminho, 'DELETE', undefined, tokens);
        await compare('cancelar inscrição inexistente', caminho, 'DELETE', undefined, tokens);
    } else console.log('PENDENTE inscrição: não há curso na cópia de teste.');
    await compare('acesso sem token', '/api/plantios', 'GET');
    await compare('logout', '/api/logout', 'POST', undefined, tokens);
    await compare('sessão encerrada', '/api/perfil', 'GET', undefined, tokens);
} finally { oldProcess.kill(); newProcess.kill(); }
