import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';

const banco = 'afasa_api';
const db = await conectarIsolado(banco);
process.env.DATABASE_URL = urlBanco(banco);
process.env.PG_TLS = 'false';
process.env.CATALOGO_PAPEIS_ESCRITA = '';
process.env.JWT_SECRET = 'chave-ficticia-exclusiva-da-validacao';
async function snapshot() {
    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
    const r = [];
    for (const { tablename } of tables) {
        const id = '"' + tablename.replaceAll('"', '""') + '"';
        r.push({ tabela: tablename, ...(await db.query(`SELECT count(*)::int AS total,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) AS checksum FROM public.${id} t`)).rows[0] });
    }
    return {
        registros: r, sequencias: (await db.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows,
        esquema: (await db.query("SELECT table_name,column_name,data_type,column_default,is_nullable FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position")).rows
    };
}
const antes = await snapshot();
const { default: app } = await import('../server.js');
const { default: sequelize } = await import('../config/database.js');
const { default: jwt } = await import('jsonwebtoken');
const Auth = await import('../models/Auth.js');
const E = await import('../models/entidades.js');
let server, base, consumer, professional, curator, curator2, curso, aula, planta, post;
const senha = 'Senha-ficticia-123';
const logs = [];
const originalError = console.error;
console.error = (...args) => logs.push(args);
async function call(path, method = 'GET', body, token) {
    const headers = {};
    if (token) headers.authorization = 'Bearer ' + token;
    const multipart = body instanceof FormData;
    if (body !== undefined && !multipart) headers['content-type'] = 'application/json';
    const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) });
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data, headers: r.headers };
}
async function account(role = 'consumer') {
    const email = `api-${randomUUID()}@example.invalid`, cpf = String(randomInt(10000000000, 99999999999));
    assert.equal((await call('/api/cadastro', 'POST', { nome: 'Conta artificial', email, cpf, senha })).status, 201);
    const info = (await db.query('SELECT u.id_usuario,p.id_perfil,c.id_consumidor FROM usuario u JOIN perfil p USING(id_usuario) JOIN consumidor c USING(id_perfil) WHERE email=$1', [email])).rows[0];
    if (role === 'professional') await db.query('INSERT INTO profissional(id_perfil) VALUES($1)', [info.id_perfil]);
    if (role === 'curator') await db.query('INSERT INTO curador(id_perfil) VALUES($1)', [info.id_perfil]);
    const login = await call('/api/login', 'POST', { email, senha });
    assert.equal(login.status, 200);
    return { ...info, email, cpf, token: login.data.token };
}
before(async () => {
    server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`;
    assert.equal((await call('/api/teste')).status, 200);
    assert.equal((await call('/login.html')).status, 200);
    assert.deepEqual(await snapshot(), antes, 'Inicialização e consultas não alteram esquema, registros ou sequências.');
    consumer = await account(); professional = await account('professional'); curator = await account('curator'); curator2 = await account('curator');
    const cat = (await db.query("INSERT INTO categoria_curso(nome) VALUES('Categoria API artificial') RETURNING id_categoria")).rows[0];
    planta = (await db.query("INSERT INTO planta(nome,categoria) VALUES('Planta artificial','Teste') RETURNING id_planta")).rows[0].id_planta;
    const c = await call('/api/cursos', 'POST', { nome: 'Curso API artificial', id_categoria: cat.id_categoria, tempo: '2 hours' }, professional.token); assert.equal(c.status, 201); curso = c.data.id_curso;
    const a = await call(`/api/cursos/${curso}/aulas`, 'POST', { nome: 'Aula artificial', minutos: 10 }, professional.token); assert.equal(a.status, 201); aula = a.data.id_aula;
    const p = await call('/api/posts', 'POST', { conteudo: 'Post artificial para testes' }, consumer.token); assert.equal(p.status, 201); post = p.data.id_post;
});
after(async () => { console.error = originalError; await new Promise(r => server.close(r)); await sequelize.close(); await db.end(); });

test('inicialização preserva as 28 tabelas, registros e sequências', () => assert.equal(antes.registros.length, 28));
test('cadastros simultâneos preservam unicidade e não registram dados pessoais no log', async () => {
    const email = `duplicado-${randomUUID()}@example.invalid`, cpf = String(randomInt(10000000000, 99999999999));
    const results = await Promise.all(Array.from({ length: 6 }, () => call('/api/cadastro', 'POST', { nome: 'Conta duplicada artificial', email, cpf, senha })));
    assert.equal(results.filter(r => r.status === 201).length, 1); assert.equal(results.filter(r => r.status === 409).length, 5);
    assert.equal((await db.query('SELECT count(*)::int AS total FROM usuario WHERE email=$1', [email])).rows[0].total, 1);
    const log = JSON.stringify(logs); assert.ok(!log.includes(email) && !log.includes(cpf) && !log.includes('$2b$'));
});
test('login inválido, JWT forjado e papel alegado não concedem acesso', async () => {
    assert.equal((await call('/api/login', 'POST', { email: consumer.email, senha: 'incorreta' })).status, 401);
    assert.equal((await call('/api/perfil', 'GET', undefined, 'invalido')).status, 401);
    const payload = jwt.decode(consumer.token);
    const forged = jwt.sign({ idUsuario: payload.idUsuario, idPerfil: payload.idPerfil, role: 'curator' }, process.env.JWT_SECRET, { jwtid: payload.jti, expiresIn: '1h' });
    assert.equal((await call('/api/curadoria/pendentes', 'GET', undefined, forged)).status, 403);
    assert.equal((await call('/api/cursos', 'POST', { nome: 'Sem permissão', id_categoria: 1 }, consumer.token)).status, 403);
});
test('consulta e atualização de curso/aula preservam tipos e autoria', async () => {
    const c = await call(`/api/cursos/${curso}`); assert.equal(c.status, 200); assert.equal(typeof c.data.id_curso, 'number'); assert.equal(typeof c.data.tempo, 'object');
    const a = await call(`/api/aulas/${aula}`); assert.equal(typeof a.data.duracao, 'object');
    assert.equal((await call(`/api/aulas/${aula}`, 'PUT', { nome: 'Editada', minutos: 20 }, consumer.token)).status, 403);
    assert.equal((await call(`/api/aulas/${aula}`, 'PUT', { nome: 'Editada', minutos: 20 }, professional.token)).status, 200);
});
test('post usa a data do PostgreSQL e impede edição por outro autor', async () => {
    const data = (await db.query('SELECT data::text AS data,current_date::text AS hoje FROM post WHERE id_post=$1', [post])).rows[0]; assert.equal(data.data, data.hoje);
    assert.equal((await call(`/api/posts/${post}`, 'PUT', { conteudo: 'Tentativa' }, professional.token)).status, 404);
    assert.equal((await call('/api/posts/999999999')).status, 404);
    assert.equal((await call('/api/posts/1%20OR%201=1')).status, 400);
});
test('oito curtidas simultâneas geram um único vínculo', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => call(`/api/posts/${post}/curtidas`, 'POST', undefined, professional.token)));
    assert.equal(results.filter(r => r.status === 201).length, 1); assert.ok(results.every(r => [200, 201].includes(r.status)));
    assert.equal((await call(`/api/posts/${post}/curtidas`)).data.total, 1);
});
test('comentário e notificação chegam somente ao destinatário', async () => {
    assert.equal((await call(`/api/posts/${post}/comentarios`, 'POST', { conteudo: 'Comentário artificial' }, professional.token)).status, 201);
    const comments = await call(`/api/posts/${post}/comentarios`); assert.equal(comments.data.length, 1); assert.equal(comments.data[0].autor, 'Conta artificial');
    const notifications = await call('/api/notificacoes', 'GET', undefined, consumer.token); assert.ok(notifications.data.length >= 1);
    const n = notifications.data[0].id_notificacao;
    assert.equal((await call(`/api/notificacoes/${n}/lida`, 'PUT', {}, professional.token)).status, 404);
    assert.equal((await call(`/api/notificacoes/${n}/lida`, 'PUT', {}, consumer.token)).status, 200);
});
test('favoritos concorrentes mantêm um registro e ordenação existente', async () => {
    const r = await Promise.all(Array.from({ length: 6 }, () => call(`/api/favoritos/cursos/${curso}`, 'POST', undefined, consumer.token))); assert.ok(r.every(x => x.status === 201));
    assert.equal((await call(`/api/favoritos/aulas/${aula}`, 'POST', undefined, consumer.token)).status, 201);
    const f = await call('/api/favoritos', 'GET', undefined, consumer.token); assert.equal(f.data.cursos.filter(c => c.id_curso === curso).length, 1); assert.equal(f.data.aulas.filter(a => a.id_aula === aula).length, 1);
});
test('plantio valida datas, chave estrangeira e proprietário', async () => {
    assert.equal((await call('/api/plantios', 'POST', { data: '2026-02-30', id_planta: planta }, consumer.token)).status, 400);
    assert.equal((await call('/api/plantios', 'POST', { data: '2026-12-01', id_planta: 999999999 }, consumer.token)).status, 409);
    const r = await call('/api/plantios', 'POST', { data: '2026-12-01', id_planta: planta }, consumer.token); assert.equal(r.status, 201);
    const id = r.data.id_data;
    assert.equal((await call(`/api/plantios/${id}`, 'GET', undefined, professional.token)).status, 404);
    assert.equal((await call(`/api/plantios/${id}`, 'DELETE', undefined, consumer.token)).status, 200);
});
test('inscrição, conclusões repetidas e cancelamento simultâneo não deixam órfãos', async () => {
    assert.equal((await call(`/api/cursos/${curso}/inscricao`, 'POST', undefined, consumer.token)).status, 201);
    assert.equal((await call(`/api/cursos/${curso}/inscricao`, 'POST', undefined, consumer.token)).status, 200);
    const concl = await Promise.all(Array.from({ length: 6 }, () => call(`/api/cursos/${curso}/aulas/${aula}/conclusao`, 'PUT', {}, consumer.token))); assert.ok(concl.every(r => r.status === 200));
    assert.equal((await call(`/api/cursos/${curso}/progresso`, 'GET', undefined, consumer.token)).data.concluidas, 1);
    const race = await Promise.all([call(`/api/cursos/${curso}/inscricao`, 'DELETE', undefined, consumer.token), ...Array.from({ length: 4 }, () => call(`/api/cursos/${curso}/aulas/${aula}/conclusao`, 'PUT', {}, consumer.token))]);
    assert.ok(race.every(r => [200, 404].includes(r.status)));
    assert.equal((await db.query('SELECT count(*)::int AS total FROM aula_concluida WHERE id_consumidor=$1 AND id_curso=$2', [consumer.id_consumidor, curso])).rows[0].total, 0);
});
test('associações de plantas respeitam autoria e são idempotentes', async () => {
    assert.equal((await call(`/api/posts/${post}/plantas/${planta}`, 'PUT', {}, consumer.token)).status, 200);
    assert.equal((await call(`/api/posts/${post}/plantas/${planta}`, 'PUT', {}, consumer.token)).status, 200);
    assert.equal((await call(`/api/posts/${post}/plantas`)).data.length, 1);
    assert.equal((await call(`/api/cursos/${curso}/plantas/${planta}`, 'PUT', {}, professional.token)).status, 200);
});
test('PDF mantém bytes, cabeçalhos e permissões; MIME incompatível é recusado', async () => {
    const bytes = '%PDF-1.4\n% arquivo artificial para transporte\n%%EOF';
    const form = () => { const f = new FormData(); f.set('titulo', 'PDF artificial'); f.set('tipo', 'pdf'); f.set('arquivo', new Blob([bytes], { type: 'application/pdf' }), 'teste.pdf'); return f; };
    const created = await call(`/api/cursos/${curso}/materiais`, 'POST', form(), professional.token); assert.equal(created.status, 201);
    const id = created.data.id_material;
    const file = await call(`/api/materiais/${id}/arquivo`); assert.equal(file.status, 200); assert.equal(file.data, bytes); assert.equal(file.headers.get('x-content-type-options'), 'nosniff'); assert.equal(file.headers.get('content-type'), 'application/pdf');
    assert.equal((await call(`/api/materiais/${id}`, 'DELETE', undefined, curator.token)).status, 403);
    const bad = new FormData(); bad.set('titulo', 'Formato incompatível'); bad.set('tipo', 'pdf'); bad.set('arquivo', new Blob(['texto'], { type: 'text/plain' }), 'arquivo.txt');
    assert.equal((await call(`/api/cursos/${curso}/materiais`, 'POST', bad, professional.token)).status, 400);
    assert.equal((await call(`/api/materiais/${id}`, 'DELETE', undefined, professional.token)).status, 200);
});
test('upload acima de 50 MB é recusado com 413', async () => {
    const form = new FormData(); form.set('titulo', 'Grande artificial'); form.set('tipo', 'pdf'); form.set('arquivo', new Blob([new Uint8Array(50 * 1024 * 1024 + 1)], { type: 'application/pdf' }), 'grande.pdf');
    assert.equal((await call(`/api/cursos/${curso}/materiais`, 'POST', form, professional.token)).status, 413);
});
test('foto valida assinatura, usa cache privado e permite remoção', async () => {
    assert.equal((await call('/api/perfil/foto', 'PUT', { foto: 'data:image/png;base64,dGV4dG8=' }, consumer.token)).status, 400);
    const png = await readFile(new URL('../public/imagens/icone-192.png', import.meta.url));
    assert.equal((await call('/api/perfil/foto', 'PUT', { foto: 'data:image/png;base64,' + png.toString('base64') }, consumer.token)).status, 200);
    const foto = await call('/api/perfil/foto', 'GET', undefined, consumer.token); assert.equal(foto.status, 200); assert.match(foto.headers.get('cache-control'), /no-store/);
    assert.equal((await call('/api/perfil/foto', 'DELETE', undefined, consumer.token)).status, 200);
});
test('dois curadores simultâneos não assumem o mesmo post', async () => {
    const results = await Promise.all([curator, curator2].map(c => call(`/api/curadoria/posts/${post}/aprovar`, 'POST', {}, c.token)));
    assert.equal(results.filter(r => r.status === 201).length, 1); assert.equal(results.filter(r => r.status === 403).length, 1);
    assert.equal((await db.query('SELECT count(*)::int AS total FROM avalia WHERE id_post=$1', [post])).rows[0].total, 1);
});
test('trocas simultâneas de senha têm um vencedor e revogam sessões', async () => {
    const a = await account();
    const results = await Promise.all(['Nova-senha-A123', 'Nova-senha-B123'].map(novaSenha => call('/api/auth/senha', 'PUT', { senhaAtual: senha, novaSenha }, a.token)));
    assert.equal(results.filter(r => r.status === 200).length, 1); assert.ok(results.every(r => [200, 401, 409].includes(r.status)));
    assert.equal((await call('/api/perfil', 'GET', undefined, a.token)).status, 401);
});
test('recuperação permanece indisponível sem envio e token é consumido uma vez', async () => {
    const a = await account(), token = randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
    assert.equal((await call('/api/auth/forgot-password', 'POST', { email: a.email })).status, 503);
    await Auth.registrarRecuperacao(a.id_usuario, createHash('sha256').update(token).digest('hex'), new Date(Date.now() + 600000));
    const results = await Promise.all(Array.from({ length: 2 }, () => call('/api/auth/reset-password', 'POST', { token, novaSenha: 'Senha-recuperada-123' })));
    assert.equal(results.filter(r => r.status === 200).length, 1); assert.equal(results.filter(r => r.status === 400).length, 1);
    assert.equal((await call('/api/perfil', 'GET', undefined, a.token)).status, 401);
});
test('falha de FK depois da criação de usuário desfaz a transação inteira', async () => {
    const email = `rollback-${randomUUID()}@example.invalid`;
    const tx = await Auth.conectar();
    try { await Auth.criarUsuario(tx, [String(randomInt(10000000000, 99999999999)), 'Rollback artificial', email, 'hash-artificial']); await assert.rejects(() => Auth.criarPerfil(tx, [2147483647])); }
    finally { await Auth.desfazer(tx); }
    assert.equal((await db.query('SELECT count(*)::int AS total FROM usuario WHERE email=$1', [email])).rows[0].total, 0);
});
test('excluir conta aplica cascatas e preserva curso com autor nulo', async () => {
    const a = await account('professional');
    const p = await call('/api/posts', 'POST', { conteudo: 'Descartável artificial' }, a.token);
    const c = (await db.query('INSERT INTO curso(nome,id_categoria,id_perfil) VALUES($1,1,$2) RETURNING id_curso', ['Curso de autor excluído', a.id_perfil])).rows[0];
    assert.equal((await call('/api/perfil', 'DELETE', undefined, a.token)).status, 200);
    assert.equal((await db.query('SELECT count(*)::int AS total FROM post WHERE id_post=$1', [p.data.id_post])).rows[0].total, 0);
    assert.equal((await db.query('SELECT id_perfil FROM curso WHERE id_curso=$1', [c.id_curso])).rows[0].id_perfil, null);
    assert.equal((await call('/api/perfil', 'GET', undefined, a.token)).status, 401);
});
test('API e páginas não usam cache; catálogo continua fechado por padrão', async () => {
    for (const path of ['/api/perfil', '/api/cursos', '/login.html']) {
        const r = await call(path, 'GET', undefined, consumer.token); assert.match(r.headers.get('cache-control'), /no-store/);
    }
    assert.equal((await call('/api/categorias', 'POST', { nome: 'Tentativa' }, curator.token)).status, 403);
    assert.equal((await call('/api/plantas', 'POST', { nome: 'Tentativa' }, professional.token)).status, 403);
    assert.equal((await call('/api/logout', 'POST', {}, consumer.token)).status, 200);
    assert.equal((await call('/api/perfil', 'GET', undefined, consumer.token)).status, 401);
});

