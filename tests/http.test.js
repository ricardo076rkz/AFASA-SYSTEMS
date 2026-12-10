import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'segredo-exclusivo-teste-local';
process.env.DATABASE_URL = 'postgresql://teste:teste@127.0.0.1:1/teste';
process.env.PG_TLS = 'false';
process.env.CATALOGO_PAPEIS_ESCRITA = '';
const { default: jwt } = await import('jsonwebtoken');
const { default: app } = await import('../server.js');
const { default: web } = await import('../routes/web.js');
const { default: api } = await import('../routes/api.js');
const entidades = await import('../models/entidades.js');
const { default: sequelize } = await import('../config/database.js');
sequelize.transaction = async (opcoes, executar) => executar({});
let role = 'consumer', server, base;
const token = jwt.sign({ idUsuario: 1, idPerfil: 2, role: 'curator' }, process.env.JWT_SECRET, { jwtid: 'test-session', expiresIn: '1h' });

// Acesso ao banco fica proibido: somente as funções usadas para autenticação são simuladas.
entidades.Sessao.findOne = async () => ({ id_usuario: 1 });
entidades.Perfil.findByPk = async () => ({ id_perfil: 2, id_usuario: 1 });
entidades.Consumidor.findOne = async () => ({});
entidades.Profissional.findByPk = async () => role === 'professional' ? {} : null;
entidades.Curador.findByPk = async () => role === 'curator' ? {} : null;
before(async () => { server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`; });
after(async () => { await new Promise(r => server.close(r)); await sequelize.close(); });
async function call(path, method = 'GET', body, auth = false) { const headers = {}; if (auth) headers.authorization = `Bearer ${token}`; if (body !== undefined) headers['content-type'] = 'application/json'; return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }

for (const layer of web.stack) { const path = layer.route.path; test(`EJS GET ${path}`, async () => { const r = await call(path); const privado = /^\/(profissional|curador)\//.test(path) || /^\/consumidor\/(profile|create-post|consumidor_conteudo|consumidor_curso)(\.html)?$/.test(path); assert.equal(r.status, privado ? 401 : 200); const html = await r.text(); assert.match(html, /<html/i); assert.ok(!html.includes('<%')); }); }
test('arquivos públicos e isolamento de configurações', async () => { for (const path of ['/css/principal.css', '/js/roteiro.js', '/js/curso-conteudo.js', '/manifest.webmanifest', '/service-worker.js']) assert.equal((await call(path)).status, 200, path); for (const path of ['/.env', '/.env.example', '/.git/config', '/server.js', '/api/inexistente']) assert.equal((await call(path)).status, 404, path); });
for (const layer of api.stack) { if (!layer.route.stack.some(h => h.handle.name === 'verificarToken')) continue; const method = Object.keys(layer.route.methods)[0].toUpperCase(); const path = '/api' + layer.route.path.replace(/:\w+/g, '1'); test(`401 ${method} ${path} sem token`, async () => assert.equal((await call(path, method)).status, 401)); }
test('token não concede papel por conta própria', async () => { role = 'consumer'; assert.equal((await call('/api/curadoria/pendentes', 'GET', undefined, true)).status, 403); assert.equal((await call('/api/cursos', 'POST', { nome: 'Teste', id_categoria: 1 }, true)).status, 403); });
test('catálogo fechado por padrão', async () => { role = 'professional'; assert.equal((await call('/api/categorias', 'POST', { nome: 'Teste' }, true)).status, 403); assert.equal((await call('/api/plantas', 'POST', { nome: 'Teste' }, true)).status, 403); });
test('data inválida é recusada', async () => { role = 'consumer'; assert.equal((await call('/api/plantios', 'POST', { data: '2026-02-30', id_planta: 1 }, true)).status, 400); });
test('recuperação sem serviço externo não simula sucesso', async () => { assert.equal((await call('/api/auth/forgot-password', 'POST', { email: 'teste@example.invalid' })).status, 503); assert.equal((await call('/api/auth/reset-password', 'POST', {})).status, 400); });
test('posts não têm moderação pela API', async () => { role = 'curator'; assert.equal((await call('/api/curadoria/posts/1/rejeitar', 'POST', {}, true)).status, 409); });
