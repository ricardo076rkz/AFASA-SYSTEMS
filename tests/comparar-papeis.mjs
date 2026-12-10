import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';
// Executar somente em cópias locais descartáveis equivalentes; cria dados artificiais.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';

const { AFASA_BASE_DIR: base, AFASA_NOVO_DIR: novo, AFASA_TESTE_ISOLADO: isolado } = process.env;
if (!base || !novo || isolado !== 'SIM') throw new Error('Informe AFASA_BASE_DIR, AFASA_NOVO_DIR e AFASA_TESTE_ISOLADO=SIM.');
const secret = 'segredo-local-de-teste-nao-usar-em-producao';
const bancos = ['afasa_antes', 'afasa_depois'];
const portas = [32121, 32122];
const clients = await Promise.all(bancos.map(conectarIsolado));
const servidores = bancos.map((database, i) => spawn(process.execPath, ['--input-type=module', '-e', "const {default:app}=await import('./server.js');app.listen(Number(process.env.PORT),'127.0.0.1');"], {
    cwd: [base, novo][i],
    env: { ...process.env, PORT: String(portas[i]), DATABASE_URL: `${urlBanco(database)}`, PG_TLS: 'false', JWT_SECRET: secret },
    stdio: 'ignore'
}));

async function pedido(i, path, method = 'GET', body, token) {
    const headers = {};
    if (body !== undefined && !(body instanceof FormData)) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`http://127.0.0.1:${portas[i]}${path}`, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
    const texto = await res.text();
    try { return { status: res.status, data: JSON.parse(texto) }; } catch { return { status: res.status, data: texto }; }
}
async function pronto(i) { for (let j = 0; j < 60; j++) { try { await pedido(i, '/'); return; } catch { await delay(250); } } throw Error('Servidor isolado não iniciou.'); }
function diferenca(a, b, path = 'resposta') {
    if (Object.is(a, b)) return null;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return `${path} (${typeof a}/${typeof b})`;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!(key in a) || !(key in b)) return `${path}.${key} (campo ausente)`;
        const erro = diferenca(a[key], b[key], `${path}.${key}`);
        if (erro) return erro;
    }
    return null;
}
async function comparar(nome, path, method = 'GET', body, tokens, esperado, normalizar = x => x) {
    const a = await pedido(0, path, method, body, tokens?.[0]);
    const b = await pedido(1, path, method, body, tokens?.[1]);
    if (esperado !== undefined && a.status !== esperado) throw Error(`${nome}: HTTP anterior ${a.status}; esperado ${esperado}`);
    try { assert.deepEqual(normalizar(b), normalizar(a)); }
    catch { throw Error(`${nome}: HTTP ${a.status}/${b.status}; diferença em ${diferenca(normalizar(a), normalizar(b))}`); }
    console.log(`OK ${nome}`);
    return [a, b];
}
const normalizarToken = r => ({ ...r, data: { ...r.data, token: '<token>' } });
try {
    await Promise.all([...portas.map((_, i) => pronto(i))]);
    const sufixo = String(randomInt(100000000, 999999999));
    const contas = ['profissional', 'curador', 'outro'].map((papel, i) => ({ nome: `Conta ${papel} isolada`, email: `${papel}-${sufixo}@example.invalid`, cpf: `${i + 1}${sufixo}0`, senha: 'Senha-isolada-123' }));
    const tokens = [];
    const perfis = [];
    for (const conta of contas) {
        await comparar('cadastro artificial', '/api/cadastro', 'POST', conta, null, 201);
        const login = await comparar('login artificial', '/api/login', 'POST', { email: conta.email, senha: conta.senha }, null, 200, normalizarToken);
        tokens.push(login.map(r => r.data.token));
        perfis.push(login.map(r => r.data.usuario.idPerfil));
    }
    for (let i = 0; i < 2; i++) {
        await clients[i].query('INSERT INTO profissional (id_perfil) VALUES ($1), ($2)', [perfis[0][i], perfis[2][i]]);
        await clients[i].query('INSERT INTO curador (id_perfil) VALUES ($1)', [perfis[1][i]]);
    }
    for (let j = 0; j < contas.length; j++) {
        const login = await comparar(`login com papel ${j + 1}`, '/api/login', 'POST', { email: contas[j].email, senha: contas[j].senha }, null, 200, normalizarToken);
        tokens[j] = login.map(r => r.data.token);
        await comparar(`papéis ${j + 1}`, '/api/perfil/papeis', 'GET', undefined, tokens[j], 200);
    }
    const categorias = [];
    for (const client of clients) categorias.push((await client.query('INSERT INTO categoria_curso (nome) VALUES ($1) RETURNING id_categoria', [`Categoria isolada ${sufixo}`])).rows[0].id_categoria);
    assert.equal(categorias[0], categorias[1], 'Bases não possuem sequências equivalentes.');
    const dadosCurso = { nome: 'Curso isolado', descricao: 'Somente teste', tempo: '2 hours', id_categoria: categorias[0] };
    await comparar('curador não cria curso', '/api/cursos', 'POST', dadosCurso, tokens[1], 403);
    const curso = await comparar('criar curso', '/api/cursos', 'POST', dadosCurso, tokens[0], 201);
    const idCurso = curso[0].data.id_curso;
    await comparar('curso detalhado', `/api/cursos/${idCurso}`);
    await comparar('cursos próprios', '/api/meus-cursos', 'GET', undefined, tokens[0], 200);
    await comparar('outro não altera curso', `/api/cursos/${idCurso}`, 'PUT', dadosCurso, tokens[2], 404);
    const dadosAula = { nome: 'Aula isolada', minutos: 25, descricao: 'Somente teste' };
    const aula = await comparar('criar aula', `/api/cursos/${idCurso}/aulas`, 'POST', dadosAula, tokens[0], 201);
    const idAula = aula[0].data.id_aula;
    await comparar('listar aulas', `/api/cursos/${idCurso}/aulas`, 'GET', undefined, undefined, 200);
    await comparar('consultar aula', `/api/aulas/${idAula}`, 'GET', undefined, undefined, 200);
    await comparar('outro não altera aula', `/api/aulas/${idAula}`, 'PUT', dadosAula, tokens[2], 404);
    await comparar('atualizar aula', `/api/aulas/${idAula}`, 'PUT', { ...dadosAula, minutos: 30 }, tokens[0], 200);
    const dadosMaterial = { titulo: 'Material isolado', tipo: 'link', url: 'https://example.invalid/recurso', id_aula: idAula, descricao: 'Somente teste' };
    const material = await comparar('criar material', `/api/cursos/${idCurso}/materiais`, 'POST', dadosMaterial, tokens[0], 201);
    const idMaterial = material[0].data.id_material;
    await comparar('consultar material', `/api/materiais/${idMaterial}`, 'GET', undefined, undefined, 200);
    await comparar('listar materiais', `/api/cursos/${idCurso}/materiais`, 'GET', undefined, undefined, 200);
    await comparar('outro não altera material', `/api/materiais/${idMaterial}`, 'PUT', dadosMaterial, tokens[2], 403);
    await comparar('atualizar material', `/api/materiais/${idMaterial}`, 'PUT', { ...dadosMaterial, titulo: 'Material editado' }, tokens[0], 200);
    const form = () => { const data = new FormData(); data.set('titulo', 'PDF isolado'); data.set('tipo', 'pdf'); data.set('arquivo', new Blob(['%PDF-teste-isolado'], { type: 'application/pdf' }), 'teste.pdf'); return data; };
    const pdfA = await pedido(0, `/api/cursos/${idCurso}/materiais`, 'POST', form(), tokens[0][0]);
    const pdfB = await pedido(1, `/api/cursos/${idCurso}/materiais`, 'POST', form(), tokens[0][1]);
    assert.deepEqual(pdfB, pdfA); assert.equal(pdfA.status, 201); console.log('OK criar PDF');
    await comparar('baixar PDF', `/api/materiais/${pdfA.data.id_material}/arquivo`, 'GET', undefined, undefined, 200);
    await comparar('excluir PDF', `/api/materiais/${pdfA.data.id_material}`, 'DELETE', undefined, tokens[0], 200);
    await comparar('profissional não acessa curadoria', '/api/curadoria/pendentes', 'GET', undefined, tokens[0], 403);
    const post = await comparar('criar post para avaliação', '/api/posts', 'POST', { conteudo: 'Post isolado para avaliação' }, tokens[0], 201);
    const idPost = post[0].data.id_post;
    await comparar('pendentes de curadoria', '/api/curadoria/pendentes', 'GET', undefined, tokens[1], 200);
    await comparar('rejeitar post sem motivo', `/api/curadoria/posts/${idPost}/rejeitar`, 'POST', {}, tokens[1], 400);
    await comparar('aprovar post', `/api/curadoria/posts/${idPost}/aprovar`, 'POST', {}, tokens[1], 201);
    await comparar('impedir nova aprovação', `/api/curadoria/posts/${idPost}/aprovar`, 'POST', {}, tokens[1], 409);
    await comparar('rejeitar curso sem motivo', `/api/curadoria/cursos/${idCurso}/rejeitar`, 'POST', {}, tokens[1], 400);
    await comparar('aprovar curso', `/api/curadoria/cursos/${idCurso}/aprovar`, 'POST', {}, tokens[1], 201);
    await comparar('curadores do curso', `/api/curadoria/cursos/${idCurso}/curadores`, 'GET', undefined, tokens[1], 200);
    await comparar('histórico de curadoria', '/api/curadoria/historico', 'GET', undefined, tokens[1], 200);
    await comparar('excluir post avaliado', `/api/posts/${idPost}`, 'DELETE', undefined, tokens[0], 200);
    await comparar('excluir material', `/api/materiais/${idMaterial}`, 'DELETE', undefined, tokens[0], 200);
    await comparar('excluir aula', `/api/aulas/${idAula}`, 'DELETE', undefined, tokens[0], 200);
    await comparar('excluir curso', `/api/cursos/${idCurso}`, 'DELETE', undefined, tokens[0], 200);
} finally {
    for (const servidor of servidores) servidor.kill();
    await Promise.all(clients.map(client => client.end().catch(() => { })));
}
