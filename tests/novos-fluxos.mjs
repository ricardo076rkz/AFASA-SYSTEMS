// Integração real. Nunca execute contra o banco habitual: prepare uma cópia.
import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import * as E from '../models/entidades.js';
import app from '../server.js';

const destino = new URL(process.env.DATABASE_URL);
const banco = decodeURIComponent(destino.pathname.slice(1));
if (!['localhost', '127.0.0.1'].includes(destino.hostname) || !/^afasa_(escopo|teste)_/.test(banco) || process.env.AFASA_TESTE_BANCO !== banco) {
    throw Error('Informe AFASA_TESTE_BANCO com o nome exato de uma cópia local afasa_escopo_* ou afasa_teste_*.');
}
const run = crypto.randomBytes(6).toString('hex');
const senha = crypto.randomBytes(20).toString('base64url');
const contas = [], cursos = [], posts = [], verificacoes = [];
let requisicoes = 0;
const server = app.listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;
async function pedido(path, method = 'GET', body, conta, esperado) {
    requisicoes++;
    const headers = {};
    if (conta?.token) headers.Authorization = `Bearer ${conta.token}`;
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) });
    const data = r.headers.get('content-type')?.includes('application/json') ? await r.json() : await r.arrayBuffer();
    if (esperado !== undefined) assert.equal(r.status, esperado, method + ' ' + path + ' ' + (data.mensagem || ''));
    return { status: r.status, data, headers: r.headers };
}
function conferir(nome, condicao) { assert.ok(condicao, nome); verificacoes.push({ nome, resultado: 'aprovado' }); }
async function conta(indice, extra = {}) {
    const email = `ensaio.afasa.${run}.${indice}@example.invalid`;
    const cpf = String(BigInt('0x' + run) + BigInt(indice)).slice(-11).padStart(11, '0');
    await pedido('/api/cadastro', 'POST', { nome: 'ENSAIO AFASA ' + indice, email, cpf, senha, ...extra }, null, 201);
    const u = await E.Usuario.findOne({ where: { email } });
    const p = await E.Perfil.findOne({ where: { id_usuario: u.id_usuario } });
    const c = { id: u.id_usuario, idPerfil: p.id_perfil, email, nome: u.nome }; contas.push(c);
    await entrar(c, 'consumer'); return c;
}
async function entrar(c, tipoConta) {
    const r = await pedido('/api/login', 'POST', { email: c.email, senha, ...(tipoConta ? { tipoConta } : {}) }, null, 200);
    Object.assign(c, { token: r.data.token, role: r.data.role, cookie: r.headers.get('set-cookie').split(';')[0] }); return r.data;
}
async function snapshot() {
    const [tabelas] = await sequelize.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'curadoria_controle' ORDER BY tablename");
    const resultado = {};
    for (const { tablename: t } of tabelas) {
        const [rows] = await sequelize.query(`SELECT count(*)::int n,md5(coalesce(string_agg(row_to_json(t)::text,'' ORDER BY row_to_json(t)::text),'')) checksum FROM public."${t}" t`);
        resultado[t] = rows[0];
    }
    return resultado;
}
const antes = await snapshot();
let falha;
try {
    for (const p of ['/', '/consumidor/home.html', '/consumidor/course.html', '/consumidor/community.html', '/consumidor/about.html'])
        conferir('Visitante: ' + p, (await pedido(p)).status === 200);
    for (const p of ['/consumidor/profile.html', '/consumidor/create-post.html', '/consumidor/consumidor_conteudo.html', '/profissional/profissional-dashboard.html', '/curador/curador-dashboard.html']) {
        const r = await pedido(p); conferir('Página protegida com convite: ' + p, r.status === 401 && Buffer.from(r.data).toString().includes('Criar conta'));
    }
    const a = await conta(1, { role: 'curator', tipoConta: 'curator', curador: true });
    const b = await conta(2), c = await conta(3), curador = await conta(4);
    const papeis = (await pedido('/api/perfil/papeis', 'GET', undefined, a, 200)).data;
    conferir('Cadastro manipulado continua somente consumidor', papeis.consumidor && !papeis.curador && !papeis.profissional);
    const negado = await pedido('/api/login', 'POST', { email: a.email, senha, tipoConta: 'curator' }, null, 403);
    conferir('Login inválido usa mensagem solicitada', negado.data.mensagem === 'Selecione o tipo de conta correto');
    await pedido('/api/perfil/tema', 'PUT', { tema: 'escuro' }, a, 200);
    await pedido('/api/perfil/tema', 'PUT', { tema: 'claro', idPerfil: a.idPerfil }, b, 200);
    conferir('Tema A separado de B', (await pedido('/api/perfil/tema', 'GET', undefined, a, 200)).data.tema === 'escuro');
    conferir('Tema B salvo no próprio perfil', (await pedido('/api/perfil/tema', 'GET', undefined, b, 200)).data.tema === 'claro');
    conferir('Conta nova começa escura', (await pedido('/api/perfil/tema', 'GET', undefined, c, 200)).data.tema === 'escuro');
    await pedido('/api/perfil/tema', 'PUT', { tema: 'automatico' }, a, 400);
    const antigo = { token: b.token }; await pedido('/api/logout', 'POST', {}, b, 200);
    await pedido('/api/perfil', 'GET', undefined, antigo, 401);
    await entrar(b, 'consumer');
    conferir('Novo JWT conserva preferência B', b.token !== antigo.token && (await pedido('/api/perfil/tema', 'GET', undefined, b, 200)).data.tema === 'claro');
    await entrar(a, 'consumer');
    conferir('Novo login conserva preferência A', (await pedido('/api/perfil/tema', 'GET', undefined, a, 200)).data.tema === 'escuro');
    await pedido('/api/curadoria/curadores', 'POST', { email: c.email }, a, 403);
    const hab = await pedido('/api/perfil/profissional', 'POST', { role: 'curator' }, a, 201);
    conferir('Habilitação profissional não concede curadoria', hab.data.papeis.profissional && hab.data.papeis.consumidor && !hab.data.papeis.curador);
    await pedido('/api/perfil/profissional', 'POST', {}, a, 200);
    await Promise.all([pedido('/api/perfil/profissional', 'POST', {}, a, 200), pedido('/api/perfil/profissional', 'POST', {}, a, 200)]);
    conferir('Repetição e concorrência não duplicam vínculo', await E.Profissional.count({ where: { id_perfil: a.idPerfil } }) === 1);
    conferir('ID profissional corresponde ao vínculo real', hab.data.id_profissional === a.idPerfil && (await pedido('/api/perfil/papeis', 'GET', undefined, a, 200)).data.id_profissional === a.idPerfil);
    conferir('Mesmos usuário e perfil preservados', await E.Perfil.count({ where: { id_usuario: a.id } }) === 1 && await E.Consumidor.count({ where: { id_perfil: a.idPerfil } }) === 1);
    const loginProf = await entrar(a, 'professional'); conferir('Login profissional escolhe destino real', loginProf.destino === '/profissional/profissional-dashboard.html');
    const loginCons = await entrar(a, 'consumer'); conferir('ID profissional persiste no login Consumidor', loginCons.usuario.idProfissional === a.idPerfil); conferir('Mesma conta entra como consumidor', loginCons.role === 'consumer' && loginCons.destino === '/consumidor/home.html');
    const loginAntigo = await entrar(a); conferir('Login sem campo novo conserva compatibilidade', loginAntigo.role === 'professional');
    const tokenAntes = { token: a.token };
    const area = await pedido('/api/auth/area', 'POST', { tipoConta: 'consumer' }, a, 200); a.token = area.data.token;
    await pedido('/api/perfil', 'GET', undefined, tokenAntes, 401);
    conferir('Alternância renova sessão no servidor', area.data.role === 'consumer');
    await pedido('/api/auth/area', 'POST', { tipoConta: 'curator' }, a, 403);
    await pedido('/api/curadoria/curadores', 'POST', { email: b.email }, a, 403);

    // Primeiro curador de ENSAIO configurado pelo administrador, fora da API.
    await E.Curador.create({ id_perfil: curador.idPerfil });
    await E.Consumidor.destroy({ where: { id_perfil: curador.idPerfil } });
    const lc = await entrar(curador, 'curator'); conferir('Login curador escolhe destino real', lc.destino === '/curador/curador-dashboard.html');
    await pedido('/api/perfil/profissional', 'POST', {}, curador, 403);
    const permissoes = (await pedido('/api/perfil/papeis', 'GET', undefined, curador, 200)).data;
    conferir('Curador tem livre passe sem vínculos artificiais', permissoes.acessos.consumer && permissoes.acessos.professional && permissoes.curador && !permissoes.profissional && !permissoes.consumidor && permissoes.id_profissional === null);
    for (const tipo of ['consumer', 'professional', 'curator']) {
        const login = await entrar(curador, tipo);
        const html = await fetch(base + login.destino, { headers: { Cookie: curador.cookie } });
        conferir('Curador entra na área ' + tipo + ' sem habilitação profissional', html.status === 200);
    }
    conferir('Curador continua sem registro profissional', await E.Profissional.count({ where: { id_perfil: curador.idPerfil } }) === 0);
    await pedido('/api/curadoria/curadores', 'POST', { email: b.email }, curador, 201);
    await pedido('/api/curadoria/curadores', 'POST', { email: b.email }, curador, 200);
    conferir('Delegação idempotente', await E.Curador.count({ where: { id_perfil: b.idPerfil } }) === 1);
    await entrar(b, 'curator');
    await pedido('/api/curadoria/curadores', 'DELETE', { id_perfil: curador.idPerfil }, b, 404);
    await pedido('/api/perfil', 'PUT', { nome: b.nome, email: b.email, role: 'consumer', id_perfil: curador.idPerfil }, b, 200);
    conferir('Curador comum não rebaixa outro', !!await E.Curador.findByPk(curador.idPerfil));
    await pedido('/api/perfil', 'DELETE', { id_perfil: curador.idPerfil }, b, 403);
    conferir('Exclusão de conta não contorna revogação administrativa', !!await E.Usuario.findByPk(b.id) && !!await E.Curador.findByPk(b.idPerfil));

    const categoria = await E.Categoria.findOne(); assert.ok(categoria, 'Cópia precisa do catálogo real.');
    await pedido('/api/cursos', 'POST', { nome: 'Sem permissão', id_categoria: categoria.id_categoria }, c, 403);
    const novo = await pedido('/api/cursos', 'POST', { nome: 'ENSAIO ' + run, descricao: 'Conteúdo fictício identificável', tempo: '1 hour', id_categoria: categoria.id_categoria, role: 'curator' }, a, 201);
    const id = novo.data.id_curso; cursos.push(id);
    conferir('Curso novo pendente', (await E.Curso.findByPk(id)).status_publicacao === 'Pendente');
    await pedido('/api/cursos/' + id, 'GET', undefined, null, 404);
    await pedido('/api/cursos/' + id, 'GET', undefined, c, 404);
    await pedido('/api/cursos/' + id, 'GET', undefined, a, 404);
    await pedido('/api/revisao/cursos/' + id, 'GET', undefined, a, 200);
    await pedido('/api/cursos/' + id, 'GET', undefined, curador, 404);
    await pedido('/api/revisao/cursos/' + id, 'GET', undefined, curador, 200);
    await pedido('/api/cursos/' + id + '?revisaoConteudo=true', 'GET', undefined, a, 404);
    conferir('Catálogo não divulga curso pendente', !(await pedido('/api/cursos', 'GET', undefined, a, 200)).data.some(x => x.id_curso === id));
    const aula = (await pedido(`/api/cursos/${id}/aulas`, 'POST', { nome: 'Aula ENSAIO', minutos: 15, descricao: 'Descrição protegida' }, a, 201)).data.id_aula;
    const dados = new FormData(); dados.append('titulo', 'PDF ENSAIO'); dados.append('tipo', 'pdf'); dados.append('id_aula', aula);
    dados.append('arquivo', new Blob([Buffer.from('%PDF-1.4\n% ENSAIO AFASA\n%%EOF')], { type: 'application/pdf' }), 'ensaio.pdf');
    const material = (await pedido(`/api/cursos/${id}/materiais`, 'POST', dados, a, 201)).data.id_material;
    for (const p of [`/cursos/${id}/aulas`, `/cursos/${id}/materiais`, `/aulas/${aula}`, `/materiais/${material}`, `/materiais/${material}/arquivo`]) {
        await pedido('/api' + p, 'GET', undefined, null, 401);
        await pedido('/api' + p, 'GET', undefined, c, 404);
        await pedido('/api' + p, 'GET', undefined, a, 404);
        await pedido('/api' + p, 'GET', undefined, curador, 404);
        await pedido('/api/revisao' + p, 'GET', undefined, null, 401);
        await pedido('/api/revisao' + p, 'GET', undefined, c, 404);
        await pedido('/api/revisao' + p, 'GET', undefined, a, 200);
        await pedido('/api/revisao' + p, 'GET', undefined, curador, 200);
        conferir('Subrecurso protegido e prévia autorizada: ' + p, true);
    }
    await pedido(`/api/cursos/${id}/inscricao`, 'POST', {}, c, 404);
    await pedido(`/api/favoritos/aulas/${aula}`, 'POST', {}, c, 404);
    await pedido(`/api/cursos/${id}/plantas`, 'GET', undefined, null, 404);
    conferir('Pendências não vazam pelos vínculos e ações pessoais', true);
    const fila = (await pedido('/api/curadoria/pendentes', 'GET', undefined, curador, 200)).data;
    conferir('Fila reutiliza curadoria de cursos', fila.cursos.some(x => x.id_curso === id));
    await pedido(`/api/curadoria/cursos/${id}/aprovar`, 'POST', {}, curador, 201);
    conferir('Aprovação libera catálogo', (await pedido('/api/cursos', 'GET', undefined, null, 200)).data.some(x => x.id_curso === id));
    await pedido(`/api/aulas/${aula}`, 'GET', undefined, c, 200);
    await pedido(`/api/materiais/${material}/arquivo`, 'GET', undefined, null, 401);
    await pedido(`/api/cursos/${id}/inscricao`, 'POST', {}, c, 201);
    await pedido(`/api/cursos/${id}/aulas/${aula}/conclusao`, 'PUT', {}, c, 200);
    conferir('Inscrição e conclusão continuam funcionando', (await pedido(`/api/cursos/${id}/progresso`, 'GET', undefined, c, 200)).data.concluidas === 1);
    await pedido(`/api/favoritos/cursos/${id}`, 'POST', {}, c, 201);
    await pedido(`/api/favoritos/aulas/${aula}`, 'POST', {}, c, 201);
    conferir('Favoritos de curso e aula preservados', (await pedido('/api/favoritos', 'GET', undefined, c, 200)).data.aulas.some(x => x.id_aula === aula));
    await pedido(`/api/aulas/${aula}`, 'PUT', { nome: 'Aula editada', minutos: 20, descricao: 'Atualização aprovada' }, a, 200);
    await pedido(`/api/aulas/${aula}`, 'GET', undefined, c, 200);
    conferir('Editar aula aprovada conserva curso e aula publicados', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado' && (await E.Aula.findByPk(aula)).status_publicacao === 'Aprovado');
    await pedido(`/api/materiais/${material}`, 'PUT', { titulo: 'PDF editado', tipo: 'pdf', id_aula: aula }, a, 200);
    await pedido(`/api/materiais/${material}/arquivo`, 'GET', undefined, c, 200);
    conferir('Editar material aprovado não exige nova avaliação', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    const adicional = (await pedido(`/api/cursos/${id}/materiais`, 'POST', { titulo: 'Link imediato', tipo: 'link', url: 'https://example.invalid/ensaio', id_aula: aula }, a, 201)).data.id_material;
    await pedido(`/api/materiais/${adicional}`, 'GET', undefined, c, 200);
    const geral = (await pedido(`/api/cursos/${id}/materiais`, 'POST', { titulo: 'Material geral', tipo: 'link', url: 'https://example.invalid/geral' }, a, 201)).data.id_material;
    conferir('Material novo de aula ou curso aprovado fica disponível imediatamente', (await pedido(`/api/cursos/${id}/materiais`, 'GET', undefined, c, 200)).data.some(x => x.id_material === geral));
    await pedido(`/api/materiais/${adicional}`, 'DELETE', {}, a, 200);
    await pedido(`/api/materiais/${adicional}`, 'GET', undefined, c, 404);
    conferir('Excluir material conserva publicação aprovada', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    await pedido(`/api/curadoria/cursos/${id}/aprovar`, 'POST', {}, curador, 409);
    conferir('Manutenção não gera aprovação repetida', await E.AvaliacaoCurso.count({ where: { id_curso: id } }) === 1);

    const d = await conta(5); await pedido('/api/perfil/profissional', 'POST', {}, d, 201);
    for (const outro of [d, b, curador]) {
        await pedido(`/api/cursos/${id}/aulas`, 'POST', { nome: 'Sem autoria', minutos: 5 }, outro, 404);
        await pedido(`/api/aulas/${aula}`, 'PUT', { nome: 'Sem autoria', minutos: 5 }, outro, 404);
        await pedido(`/api/aulas/${aula}`, 'DELETE', {}, outro, 404);
        await pedido(`/api/cursos/${id}/materiais`, 'POST', { titulo: 'Sem autoria', tipo: 'link', url: 'https://example.invalid/tentativa' }, outro, 403);
        await pedido(`/api/materiais/${material}`, 'PUT', { titulo: 'Sem autoria', tipo: 'pdf' }, outro, 403);
        await pedido(`/api/materiais/${material}`, 'DELETE', {}, outro, 403);
        await pedido(`/api/cursos/${id}`, 'DELETE', {}, outro, 404);
        await pedido(`/profissional/materiais-curso.html?id=${id}`, 'GET', undefined, outro, 403);
        await pedido(`/profissional/materiais-curso?id=${id}`, 'GET', undefined, outro, 403);
    }
    conferir('Outro profissional e curadores não gerenciam publicação alheia', true);
    await pedido(`/profissional/materiais-curso.html?id=${id}`, 'GET', undefined, a, 200);
    conferir('Metadados privados habilitam controles apenas à autoria', (await pedido(`/api/revisao/cursos/${id}`, 'GET', undefined, a, 200)).data.pode_gerenciar === true && (await pedido(`/api/revisao/cursos/${id}`, 'GET', undefined, curador, 200)).data.pode_gerenciar === false);
    const nova = (await pedido(`/api/cursos/${id}/aulas`, 'POST', { nome: 'Aula nova em análise', minutos: 12, descricao: 'Não divulgar antes da aprovação', status_publicacao: 'Aprovado' }, a, 201)).data.id_aula;
    const fd = new FormData(); fd.append('titulo', 'PDF pendente'); fd.append('tipo', 'pdf'); fd.append('id_aula', nova); fd.append('arquivo', new Blob([Buffer.from('%PDF-1.4\n% PENDENTE\n%%EOF')], { type: 'application/pdf' }), 'pendente.pdf');
    const materialNovo = (await pedido(`/api/cursos/${id}/materiais`, 'POST', fd, a, 201)).data.id_material;
    conferir('Nova aula fica pendente sem ocultar o curso aprovado', (await E.Aula.findByPk(nova)).status_publicacao === 'Pendente' && (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    await pedido(`/api/cursos/${id}`, 'GET', undefined, null, 200);
    for (const quem of [a, c, b, curador]) {
        await pedido(`/api/aulas/${nova}`, 'GET', undefined, quem, 404);
        await pedido(`/api/materiais/${materialNovo}`, 'GET', undefined, quem, 404);
        await pedido(`/api/materiais/${materialNovo}/arquivo`, 'GET', undefined, quem, 404);
        const aulasPublicas = (await pedido(`/api/cursos/${id}/aulas`, 'GET', undefined, quem, 200)).data;
        assert.deepEqual(aulasPublicas.map(x => x.id_aula), [aula]);
        assert.ok(!(await pedido(`/api/cursos/${id}/materiais`, 'GET', undefined, quem, 200)).data.some(x => x.id_material === materialNovo));
    }
    conferir('Listas, detalhe e arquivo da aula pendente não vazam nem para autor na tela normal', true);
    await pedido(`/api/aulas/${nova}`, 'GET', undefined, null, 401);
    await pedido(`/api/revisao/aulas/${nova}`, 'GET', undefined, a, 200);
    await pedido(`/api/revisao/materiais/${materialNovo}/arquivo`, 'GET', undefined, a, 200);
    await pedido(`/api/revisao/aulas/${nova}`, 'GET', undefined, curador, 200);
    await pedido(`/api/revisao/aulas/${nova}`, 'GET', undefined, d, 404);
    await pedido(`/api/favoritos/aulas/${nova}`, 'POST', {}, c, 404);
    await pedido(`/api/cursos/${id}/aulas/${nova}/conclusao`, 'PUT', {}, c, 404);
    conferir('Progresso considera só aulas aprovadas', (await pedido(`/api/cursos/${id}/progresso`, 'GET', undefined, c, 200)).data.total === 1);
    const minhaFila = (await pedido('/api/curadoria/pendentes', 'GET', undefined, curador, 200)).data.cursos;
    conferir('Novas aulas voltam apenas ao curador responsável', minhaFila.some(x => x.id_curso === id && x.escopo === 'aulas') && !(await pedido('/api/curadoria/pendentes', 'GET', undefined, b, 200)).data.cursos.some(x => x.id_curso === id));
    await pedido(`/api/curadoria/cursos/${id}/aprovar`, 'POST', {}, b, 403);
    await pedido(`/api/curadoria/cursos/${id}/rejeitar`, 'POST', { motivo: 'ENSAIO faltam materiais na aula nova' }, curador, 201);
    conferir('Rejeitar aula nova mantém curso e aulas anteriores publicados', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado' && (await E.Aula.findByPk(aula)).status_publicacao === 'Aprovado' && (await E.Aula.findByPk(nova)).status_publicacao === 'Rejeitado');
    await pedido(`/api/revisao/aulas/${nova}`, 'GET', undefined, a, 200);
    await pedido(`/api/aulas/${nova}`, 'GET', undefined, c, 404);
    await pedido(`/api/materiais/${materialNovo}`, 'PUT', { titulo: 'PDF corrigido', tipo: 'pdf', id_aula: nova }, a, 200);
    conferir('Corrigir material reabre só a aula rejeitada', (await E.Aula.findByPk(nova)).status_publicacao === 'Pendente' && (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    await pedido(`/api/aulas/${nova}`, 'PUT', { nome: 'Nova aula corrigida', minutos: 15 }, a, 200);
    await pedido(`/api/curadoria/cursos/${id}/aprovar`, 'POST', {}, curador, 201);
    await pedido(`/api/materiais/${materialNovo}/arquivo`, 'GET', undefined, c, 200);
    conferir('Aprovação das novas aulas publica somente o conteúdo pendente', (await pedido(`/api/cursos/${id}/aulas`, 'GET', undefined, c, 200)).data.length === 2 && (await E.AvaliacaoCurso.findOne({ where: { id_curso: id }, order: [['id_avaliacao', 'DESC']] })).escopo === 'aulas');

    async function novoCurso(nome) { const r = await pedido('/api/cursos', 'POST', { nome: ('ENSAIO ' + run + ' ' + nome).slice(0, 40), id_categoria: categoria.id_categoria }, a, 201); cursos.push(r.data.id_curso); return r.data.id_curso; }
    const idB = await novoCurso('rejeitado B');
    const aulaB = (await pedido(`/api/cursos/${idB}/aulas`, 'POST', { nome: 'Aula B', minutos: 10 }, a, 201)).data.id_aula;
    const matB = (await pedido(`/api/cursos/${idB}/materiais`, 'POST', { titulo: 'Material B', tipo: 'link', url: 'https://example.invalid/b', id_aula: aulaB }, a, 201)).data.id_material;
    for (const quem of [b, curador]) assert.ok((await pedido('/api/curadoria/pendentes', 'GET', undefined, quem, 200)).data.cursos.some(x => x.id_curso === idB));
    conferir('Fila inicial sem responsável é compartilhada', true);
    await pedido(`/api/curadoria/cursos/${idB}/rejeitar`, 'POST', { motivo: 'ENSAIO corrigir material B' }, b, 201);
    const meus = (await pedido('/api/meus-cursos', 'GET', undefined, a, 200)).data;
    conferir('Meus cursos inclui aprovados e rejeitados com motivo', meus.some(x => x.id_curso === id && x.status_publicacao === 'Aprovado') && meus.some(x => x.id_curso === idB && x.status_publicacao === 'Rejeitado' && x.ultima_avaliacao.motivo === 'ENSAIO corrigir material B'));
    conferir('Meus cursos não inclui autoria alheia', !(await pedido('/api/meus-cursos', 'GET', undefined, d, 200)).data.some(x => cursos.includes(x.id_curso)));
    await pedido(`/api/revisao/materiais/${matB}`, 'GET', undefined, a, 200);
    await pedido(`/api/aulas/${aulaB}`, 'PUT', { nome: 'Aula B corrigida', minutos: 11 }, a, 200);
    await pedido(`/api/materiais/${matB}`, 'PUT', { titulo: 'Material B corrigido', tipo: 'link', url: 'https://example.invalid/b-corrigido', id_aula: aulaB }, a, 200);
    conferir('Retorno da correção fica com o avaliador original', (await pedido('/api/curadoria/pendentes', 'GET', undefined, b, 200)).data.cursos.some(x => x.id_curso === idB) && !(await pedido('/api/curadoria/pendentes', 'GET', undefined, curador, 200)).data.cursos.some(x => x.id_curso === idB));
    await pedido(`/api/curadoria/cursos/${idB}/aprovar`, 'POST', {}, curador, 403);
    await pedido(`/api/curadoria/cursos/${idB}/aprovar`, 'POST', {}, b, 201);
    conferir('Correções preservam vínculos e aprovam as aulas', !!await E.Material.findByPk(matB) && (await E.Aula.findByPk(aulaB)).status_publicacao === 'Aprovado');
    const descartar = await novoCurso('excluir rejeitado');
    await pedido(`/api/curadoria/cursos/${descartar}/rejeitar`, 'POST', { motivo: 'ENSAIO exclusão solicitada' }, b, 201);
    await pedido(`/api/cursos/${descartar}`, 'DELETE', {}, a, 200);
    conferir('Autoria exclui seu curso rejeitado', !await E.Curso.findByPk(descartar));
    const disputa = await novoCurso('concorrência curadoria');
    const simultaneas = await Promise.all([pedido(`/api/curadoria/cursos/${disputa}/aprovar`, 'POST', {}, b), pedido(`/api/curadoria/cursos/${disputa}/rejeitar`, 'POST', { motivo: 'ENSAIO concorrente' }, curador)]);
    conferir('Avaliação simultânea atribui somente um responsável', simultaneas.map(r => r.status).sort().join(',') === '201,403' && await E.AvaliacaoCurso.count({ where: { id_curso: disputa } }) === 1);
    const hB = (await pedido('/api/curadoria/historico', 'GET', undefined, b, 200)).data.cursos;
    const hC = (await pedido('/api/curadoria/historico', 'GET', undefined, curador, 200)).data.cursos;
    conferir('Históricos separados pelo perfil que tomou cada decisão', hB.length > 0 && hC.length > 0 && hB.every(x => x.id_perfil === b.idPerfil) && hC.every(x => x.id_perfil === curador.idPerfil) && !hB.some(x => x.id_curso === id) && !hC.some(x => x.id_curso === idB));

    const post = (await pedido('/api/posts', 'POST', { conteudo: 'POST ENSAIO ' + run, status_publicacao: 'Pendente' }, a, 201)).data.id_post; posts.push(post);
    await pedido('/api/posts/' + post, 'GET', undefined, null, 200);
    await pedido('/api/posts/' + post, 'GET', undefined, a, 200);
    conferir('Post publicado imediatamente sem aprovação', (await E.Post.findByPk(post)).status_publicacao === 'Publicado');
    await pedido(`/api/posts/${post}/comentarios`, 'GET', undefined, null, 200);
    await pedido(`/api/curadoria/posts/${post}/aprovar`, 'POST', {}, b, 409);
    await pedido(`/api/curadoria/posts/${post}/rejeitar`, 'POST', { motivo: 'ENSAIO não aplicável' }, b, 409);
    const comentario = (await pedido(`/api/posts/${post}/comentarios`, 'POST', { conteudo: 'Comentário ENSAIO' }, c, 201)).data.id_comentario;
    for (const quem of [a, c]) assert.ok((await pedido(`/api/posts/${post}/comentarios`, 'GET', undefined, quem, 200)).data.find(x => x.id_comentario === comentario).pode_excluir);
    for (const quem of [null, b, d]) assert.equal((await pedido(`/api/posts/${post}/comentarios`, 'GET', undefined, quem, 200)).data.find(x => x.id_comentario === comentario).pode_excluir, false);
    conferir('API informa exclusão apenas ao autor do comentário e dono do post', true);
    await pedido(`/api/posts/${post}/comentarios/${comentario}`, 'DELETE', {}, null, 401);
    for (const quem of [b, d]) await pedido(`/api/posts/${post}/comentarios/${comentario}`, 'DELETE', { id_perfil: c.idPerfil }, quem, 404);
    const outroPost = (await pedido('/api/posts', 'POST', { conteudo: 'POST ENSAIO vínculo comentário ' + run }, a, 201)).data.id_post; posts.push(outroPost);
    await pedido(`/api/posts/${outroPost}/comentarios/${comentario}`, 'DELETE', {}, c, 404);
    conferir('Manipular identidade ou ID de publicação não permite excluir comentário', !!await E.Comentario.findByPk(comentario));
    await pedido(`/api/posts/${post}/comentarios/${comentario}`, 'DELETE', {}, c, 200);
    await pedido(`/api/posts/${post}/comentarios/${comentario}`, 'DELETE', {}, c, 404);
    conferir('Autor exclui próprio comentário', !await E.Comentario.findByPk(comentario));
    const comentario2 = (await pedido(`/api/posts/${post}/comentarios`, 'POST', { conteudo: 'Comentário removido pelo dono' }, c, 201)).data.id_comentario;
    await pedido(`/api/posts/${post}/comentarios/${comentario2}`, 'DELETE', {}, a, 200);
    conferir('Dono da publicação exclui comentário alheio', !await E.Comentario.findByPk(comentario2));
    await pedido(`/api/posts/${post}/curtidas`, 'POST', {}, c, 201);
    conferir('Posts mantêm comentários e curtidas', (await pedido(`/api/posts/${post}/curtidas`, 'GET', undefined, null, 200)).data.total === 1);
    await pedido('/api/posts/' + post, 'PUT', { conteudo: 'POST ENSAIO editado' }, a, 200);
    await pedido('/api/posts/' + post, 'GET', undefined, c, 200);
    await pedido(`/api/posts/${post}/comentarios`, 'GET', undefined, null, 200);
    conferir('Editar post conserva publicação imediata', (await E.Post.findByPk(post)).status_publicacao === 'Publicado');
    conferir('Posts não aparecem na fila de curadoria', (await pedido('/api/curadoria/pendentes', 'GET', undefined, b, 200)).data.posts.length === 0);
    await pedido(`/api/posts/${post}`, 'PUT', { conteudo: 'Tentativa sem autoria' }, c, 404);
    // Histórico fictício anterior à regra nova: a revogação deve preservá-lo.
    await E.AvaliacaoPost.create({ id_post: post, id_curador: b.idPerfil, status: 'Aprovado', motivo: 'ENSAIO histórico legado' });
    const historicoCurso = await E.AvaliacaoCurso.count({ where: { id_perfil: b.idPerfil, id_curso: idB } });
    const historicoPost = await E.AvaliacaoPost.count({ where: { id_curador: b.idPerfil, id_post: post } });
    await pedido(`/api/cursos/${idB}/aulas`, 'POST', { nome: 'Aula após revogação', minutos: 5 }, a, 201);
    await sequelize.query('SELECT public.afasa_revogar_curador(:id)', { replacements: { id: b.idPerfil } });
    await pedido('/api/curadoria/pendentes', 'GET', undefined, b, 403);
    await pedido('/api/curadoria/curadores', 'POST', { email: c.email }, b, 403);
    await pedido('/api/perfil', 'GET', undefined, b, 200);
    conferir('Revogação preserva conta e consumidor', !!await E.Usuario.findByPk(b.id) && !!await E.Perfil.findByPk(b.idPerfil) && await E.Consumidor.count({ where: { id_perfil: b.idPerfil } }) === 1);
    conferir('Revogação preserva avaliações e autoria do histórico', await E.AvaliacaoCurso.count({ where: { id_perfil: b.idPerfil, id_curso: idB } }) === historicoCurso && await E.AvaliacaoPost.count({ where: { id_curador: b.idPerfil, id_post: post } }) === historicoPost && historicoCurso > 0 && historicoPost > 0);
    conferir('Revogar responsável devolve pendência à fila compartilhada', (await pedido('/api/curadoria/pendentes', 'GET', undefined, curador, 200)).data.cursos.some(x => x.id_curso === idB));
    conferir('Token antigo perde curadoria imediatamente', !(await pedido('/api/perfil/papeis', 'GET', undefined, b, 200)).data.curador);
    await pedido('/api/login', 'POST', { email: b.email, senha, tipoConta: 'curator' }, null, 403);
    const foto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=';
    await pedido('/api/perfil/foto', 'PUT', { foto }, a, 200);
    await pedido('/api/perfil/foto', 'GET', undefined, a, 200);
    await pedido('/api/perfil/foto', 'DELETE', {}, a, 200);
    conferir('Foto de perfil continua persistindo', true);
    const html = await fetch(base + '/profissional/profissional-dashboard.html', { headers: { Cookie: (await pedido('/api/login', 'POST', { email: a.email, senha, tipoConta: 'professional' }, null, 200)).headers.get('set-cookie').split(';')[0] } });
    conferir('Página profissional reconhece cookie assinado e sessão real', html.status === 200 && (await html.text()).includes('meu-conteudo-real'));
    await pedido('/api/cursos/2147483647', 'GET', undefined, null, 404);
    conferir('Curso inexistente devolve 404', true);
} catch (e) {
    falha = { tipo: e.name, mensagem: e.message }; console.error('Falha:', e.message); process.exitCode = 1;
} finally {
    // Somente os IDs criados por esta execução. Visualizações possuem FK SET NULL.
    await E.Curso.destroy({ where: { id_curso: { [Op.in]: cursos } } });
    await E.Post.destroy({ where: { id_post: { [Op.in]: posts } } });
    const perfis = contas.map(c => c.idPerfil);
    await E.CursoVisualizacao.destroy({ where: { id_perfil: { [Op.in]: perfis } } });
    await E.Usuario.destroy({ where: { id_usuario: { [Op.in]: contas.map(c => c.id) } } });
    try { assert.deepEqual(await snapshot(), antes); conferir('Todos os registros anteriores preservados após limpeza', true); } catch (e) { falha ??= { tipo: e.name, mensagem: 'Comparação dos registros anteriores falhou.' }; process.exitCode = 1; }
    await new Promise(r => server.close(r)); await sequelize.close();
    const resultado = { banco, tipo: 'PostgreSQL real', requisicoes, verificacoes: verificacoes.length, aprovadas: verificacoes.length, falha: falha || null, cenarios: verificacoes };
    await mkdir(new URL('../docs/evidencias/manutencao-conteudos/', import.meta.url), { recursive: true });
    await writeFile(new URL('../docs/evidencias/manutencao-conteudos/api.json', import.meta.url), JSON.stringify(resultado, null, 2) + '\n');
    console.log(JSON.stringify({ verificacoes: verificacoes.length, falha: falha || null, limpeza: true }));
}
