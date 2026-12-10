import 'dotenv/config';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as pausa } from 'node:timers/promises';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import * as E from '../models/entidades.js';
import { chrome } from './lib/chrome.mjs';

const url = new URL(process.env.DATABASE_URL), banco = decodeURIComponent(url.pathname.slice(1));
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !/^afasa_(escopo|teste)_/.test(banco) || process.env.AFASA_TESTE_BANCO !== banco) throw Error('Exige cópia local AFASA_TESTE_BANCO confirmada.');
const root = fileURLToPath(new URL('..', import.meta.url));
const livre = net.createServer(); livre.listen(0, '127.0.0.1'); await once(livre, 'listening'); const porta = livre.address().port; await new Promise(r => livre.close(r));
const base = `http://127.0.0.1:${porta}`, run = crypto.randomBytes(6).toString('hex'), senha = crypto.randomBytes(18).toString('base64url');
const contas = [], cursos = [], posts = [], cenarios = []; let servidor, navegador, falha;
const capturas = path.resolve(root, '../capturas-browser'); await mkdir(capturas, { recursive: true });
async function iniciar() { servidor = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(porta), HOST: '127.0.0.1' }, stdio: 'ignore', windowsHide: true }); for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/api/teste')).ok) return; } catch { } if (servidor.exitCode !== null) throw Error('Servidor não iniciou.'); await pausa(100); } throw Error('Servidor não respondeu.'); }
async function parar() { if (servidor && servidor.exitCode === null) { const terminou = once(servidor, 'exit'); servidor.kill(); await terminou; } }
async function api(p, method = 'GET', body, conta) { const headers = {}; if (conta) headers.Authorization = 'Bearer ' + conta.token; if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'; const r = await fetch(base + '/api' + p, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }); const data = await r.json(); assert.ok(r.ok, method + ' ' + p + ': ' + data.mensagem); return data; }
async function criar(i) { const email = `ensaio.chrome.${run}.${i}@example.invalid`, cpf = String(BigInt('0x' + run) + BigInt(i)).slice(-11).padStart(11, '0'); await api('/cadastro', 'POST', { nome: 'ENSAIO CHROME ' + i, email, cpf, senha }); const login = await api('/login', 'POST', { email, senha, tipoConta: 'consumer' }); const c = { email, token: login.token, id: login.usuario.id, idPerfil: login.usuario.idPerfil }; contas.push(c); return c; }
function conferir(nome, ok = true) { assert.ok(ok, nome); cenarios.push({ nome, resultado: 'aprovado' }); console.log('Aprovado: ' + nome); }
function pdf() { let s = '%PDF-1.4\n'; const off = [0]; const textos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']; const stream = 'BT /F1 16 Tf 30 100 Td (ENSAIO AFASA - PDF) Tj ET'; textos.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'); textos.forEach((t, i) => { off.push(Buffer.byteLength(s)); s += (i + 1) + ' 0 obj\n' + t + '\nendobj\n'; }); const x = Buffer.byteLength(s); s += 'xref\n0 6\n0000000000 65535 f \n' + off.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return Buffer.from(s); }
try {
    await iniciar(); const a = await criar(1), b = await criar(2), c = await criar(3); await E.Consumidor.destroy({ where: { id_perfil: c.idPerfil } }); await E.Curador.create({ id_perfil: c.idPerfil }); c.token = (await api('/login', 'POST', { email: c.email, senha, tipoConta: 'curator' })).token;
    navegador = await chrome(); const p = navegador.pagina;
    async function ir(caminho) { await p.comando('Page.navigate', { url: base + caminho }); await p.esperar(`location.pathname===${JSON.stringify(new URL(caminho, base).pathname)}&&document.readyState==='complete'`); await p.esperar("typeof api!=='undefined'"); }
    async function clicar(seletor) { await p.avaliar(`document.querySelector(${JSON.stringify(seletor)}).click()`); }
    async function login(conta, tipo = 'consumer') { await ir('/login.html'); await p.avaliar(`selectProfile(${JSON.stringify(tipo)});document.getElementById('login-email').value=${JSON.stringify(conta.email)};document.getElementById('login-password').value=${JSON.stringify(senha)};document.getElementById('login-form').requestSubmit()`); const destino = tipo === 'professional' ? '/profissional/profissional-dashboard.html' : tipo === 'curator' ? '/curador/curador-dashboard.html' : '/consumidor/home.html'; await p.esperar(`location.pathname===${JSON.stringify(destino)}&&document.readyState==='complete'`); }
    async function conferirCabecalho(area) {
        await p.esperar("document.querySelector('.dashboard-header-content .areas-conta a')");
        const medir = "(()=>{const h=document.querySelector('.dashboard-header-content').getBoundingClientRect(),n=document.querySelector('.dashboard-header-content .areas-conta').getBoundingClientRect(),s=document.querySelector('.dashboard-header-content .acao-sair').getBoundingClientRect();return {centro:Math.abs((n.left+n.right-h.left-h.right)/2),direita:Math.abs(h.right-s.right),separados:s.left>=n.right,largura:document.documentElement.scrollWidth<=innerWidth};})()";
        const desktop = await p.avaliar(medir); conferir(area + ': alternância centralizada e Sair à direita', desktop.centro < 3 && desktop.direita < 3 && desktop.separados && desktop.largura);
        await p.comando('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
        const mobile = await p.avaliar(medir); conferir(area + ': cabeçalho móvel mantém Sair à direita sem transbordar', mobile.direita < 3 && mobile.largura);
        await p.comando('Emulation.clearDeviceMetricsOverride'); await p.avaliar('scrollTo(0,0)'); const captura = await p.comando('Page.captureScreenshot', { format: 'png' }); await writeFile(path.join(capturas, area.toLowerCase() + '-cabecalho.png'), Buffer.from(captura.data, 'base64'));
    }
    async function sair() { await p.avaliar('void handleLogout()'); await p.esperar("location.pathname==='/consumidor/home.html'&&!localStorage.getItem('token')&&document.readyState==='complete'"); }
    await ir('/consumidor/home.html'); await p.esperar("document.querySelector('#cursos-container a.course-card')");
    const home = await p.avaliar("[...document.querySelectorAll('#cursos-container a.course-card')].map(a=>new URL(a.href).searchParams.get('id')).sort()");
    conferir('Visitante navega na Home com cursos reais', home.length > 0);
    await ir('/consumidor/course.html'); await p.esperar("document.querySelector('#catalogo-lista a.course-card')");
    const catalogo = await p.avaliar("[...document.querySelectorAll('#catalogo-lista a.course-card')].map(a=>new URL(a.href).searchParams.get('id')).sort()");
    conferir('Home e catálogo mostram os mesmos IDs', JSON.stringify(home) === JSON.stringify(catalogo));
    conferir('Visitante usa tema escuro', await p.avaliar("document.documentElement.dataset.tema==='escuro'"));
    await clicar('a[href="profile.html"]'); await p.esperar("document.getElementById('login-necessario')?.open");
    conferir('Perfil abre modal Entrar/Criar conta', await p.avaliar("document.getElementById('login-necessario').textContent.includes('Criar conta')&&location.pathname==='/consumidor/course.html'"));
    await clicar('#login-necessario button');
    await ir('/consumidor/course.html?id=2147483647'); await p.esperar("document.getElementById('detalhe-nome').textContent==='Curso não encontrado'"); conferir('Curso inexistente mostra mensagem na tela', await p.avaliar("document.getElementById('iniciar-curso').disabled&&document.getElementById('curso-materiais').disabled"));
    await login(a); await ir('/consumidor/profile.html'); await clicar('#aba-configuracoes');
    await clicar('#alternar-tema'); await p.esperar("document.documentElement.dataset.tema==='claro'");
    await clicar('#alternar-tema'); await p.esperar("document.documentElement.dataset.tema==='escuro'"); conferir('Conta A escolhe modo escuro com gravação real');
    await clicar('#tornar-profissional'); await p.esperar("location.pathname==='/profissional/profissional-dashboard.html'&&document.readyState==='complete'");
    await conferirCabecalho('Profissional');
    conferir('Habilitação na tela abre área Profissional', await p.avaliar("localStorage.getItem('userProfile')==='professional'"));
    await p.esperar("document.querySelector('.areas-conta a')"); conferir('Painel profissional tem um único botão para Consumidor', await p.avaliar("[...document.querySelectorAll('a[href]')].filter(a=>new URL(a.href).pathname==='/consumidor/home.html').length===1")); await clicar('.areas-conta a[href="/consumidor/home.html"]'); await p.esperar("location.pathname==='/consumidor/home.html'&&document.readyState==='complete'"); conferir('Mesma conta alterna para Consumidor pela navegação');
    await ir('/consumidor/profile.html'); await p.esperar("document.querySelector('#painel-perfil [data-area=professional]')");
    conferir('Alternância fica na primeira aba do perfil, em um único local', await p.avaliar("!document.getElementById('painel-perfil').hidden&&document.querySelectorAll('[data-area=professional]').length===1&&!document.querySelector('#painel-configuracoes .areas-conta')&&!document.getElementById('atalho-painel')"));
    conferir('Profissional não recebe novamente botão de habilitação', await p.avaliar("document.getElementById('tornar-profissional').hidden"));
    await sair(); await login(a, 'consumer'); await ir('/consumidor/profile.html'); await p.esperar("document.querySelector('#painel-perfil [data-area=professional]')");
    conferir('Login Consumidor conserva o botão profissional e oculta habilitação', await p.avaliar("document.getElementById('tornar-profissional').hidden&&document.querySelector('#painel-perfil [data-area=professional]').getClientRects().length>0"));
    await clicar('#painel-perfil [data-area=professional]'); await p.esperar("location.pathname==='/profissional/profissional-dashboard.html'&&document.readyState==='complete'");
    conferir('Profissional pode retornar à sua área após logout e login Consumidor');
    await sair(); await login(b); await ir('/consumidor/profile.html'); await clicar('#aba-configuracoes'); await clicar('#alternar-tema'); await p.esperar("document.documentElement.dataset.tema==='claro'");
    await ir('/consumidor/profile.html'); await p.esperar("document.documentElement.dataset.tema==='claro'"); conferir('Conta B mantém modo claro após recarga');
    await sair(); await p.esperar("document.documentElement.dataset.tema==='escuro'"); conferir('Logout restaura tema escuro do visitante');
    await login(a, 'professional'); await p.esperar("document.documentElement.dataset.tema==='escuro'"); conferir('Novo login A recupera tema próprio e área escolhida');
    await sair(); await login(b); await p.esperar("document.documentElement.dataset.tema==='claro'"); conferir('Novo login B recupera claro após A sair');
    await sair(); await ir('/login.html');
    await p.avaliar(`selectProfile('curator');document.getElementById('login-email').value=${JSON.stringify(b.email)};document.getElementById('login-password').value=${JSON.stringify(senha)};document.getElementById('login-form').requestSubmit()`);
    for (let i = 0; i < 100 && !p.eventos.dialogos.includes('Selecione o tipo de conta correto'); i++)await pausa(100);
    conferir('Seleção inválida mostra mensagem exata sem entrar', p.eventos.dialogos.includes('Selecione o tipo de conta correto') && await p.avaliar("location.pathname==='/login.html'&&!localStorage.getItem('token')"));
    await login(c, 'consumer'); await ir('/consumidor/profile.html'); await p.esperar("document.querySelector('#areas-conta [data-area=professional]')");
    conferir('Curador vê livre passe e nunca vê Tornar-se profissional', await p.avaliar("document.getElementById('tornar-profissional').hidden&&document.querySelectorAll('#areas-conta [data-area=professional]').length===1&&document.querySelector('#areas-conta [data-area=curator]')!==null"));
    await clicar('#areas-conta [data-area=professional]'); await p.esperar("location.pathname==='/profissional/profissional-dashboard.html'&&document.readyState==='complete'");
    conferir('Curador entra em Profissional sem vínculo profissional', await E.Profissional.count({ where: { id_perfil: c.idPerfil } }) === 0);
    await login(c, 'curator'); await conferirCabecalho('Curador'); await p.esperar("document.getElementById('form-delegar-curador')");
    await p.avaliar(`document.getElementById('curador-email').value=${JSON.stringify(b.email)};document.getElementById('form-delegar-curador').requestSubmit()`);
    await p.esperar("document.getElementById('delegacao-resultado').textContent==='Papel de curador concedido.'"); conferir('Curador delega pela interface a conta existente');
    await sair(); await login(b, 'curator'); conferir('Conta delegada entra na área Curador');
    await sair();
    const categoria = await E.Categoria.findOne(); const curso = await api('/cursos', 'POST', { nome: 'CURSO CHROME ' + run, id_categoria: categoria.id_categoria, descricao: 'Ensaio visual' }, a); const id = curso.id_curso; cursos.push(id);
    const aula = await api(`/cursos/${id}/aulas`, 'POST', { nome: 'AULA CHROME', minutos: 10, descricao: 'Conteúdo protegido de ensaio' }, a);
    const outro = await api('/cursos', 'POST', { nome: 'REJEITADO CHROME ' + run, id_categoria: categoria.id_categoria, descricao: 'Ensaio rejeitado' }, a); cursos.push(outro.id_curso); await api(`/curadoria/cursos/${outro.id_curso}/rejeitar`, 'POST', { motivo: 'ENSAIO faltam materiais do curso' }, b);
    const f = new FormData(); f.append('titulo', 'PDF Chrome'); f.append('tipo', 'pdf'); f.append('id_aula', aula.id_aula); f.append('arquivo', new Blob([pdf()], { type: 'application/pdf' }), 'ensaio-chrome.pdf'); const material = await api(`/cursos/${id}/materiais`, 'POST', f, a);
    await login(a, 'consumer'); await ir('/consumidor/profile.html?conteudo=' + id);
    await p.esperar("document.getElementById('revisao-curso')?.open&&document.querySelector('#revisao-aulas .revisao-aula')");
    conferir('Autoria vê aula pendente somente na prévia do perfil', await p.avaliar("document.getElementById('revisao-mensagem').textContent.includes('Pendente')"));
    await clicar('#revisao-materiais button');
    let pdfPrivado = false; for (let i = 0; i < 100; i++) { pdfPrivado = (await navegador.listar()).some(x => x.type === 'page' && x.url.includes('blob:')); if (pdfPrivado) break; await pausa(100); }
    conferir('PDF pendente abre apenas pela prévia autenticada', pdfPrivado);
    await p.avaliar("document.getElementById('revisao-aula-nome').value='AULA CRIADA NO PERFIL';document.getElementById('revisao-aula-minutos').value=15;document.getElementById('revisao-aula-descricao').value='Conteúdo em análise';document.getElementById('revisao-form-aula').requestSubmit()");
    await p.esperar("document.getElementById('revisao-aulas').textContent.includes('AULA CRIADA NO PERFIL')"); conferir('Nova aula salva no perfil e continua em análise');
    await p.avaliar(`document.querySelector('[data-id-aula="${aula.id_aula}"] [data-acao="editar-aula"]').click();document.getElementById('revisao-aula-nome').value='AULA PENDENTE EDITADA';document.getElementById('revisao-form-aula').requestSubmit()`);
    await p.esperar("document.getElementById('revisao-aulas').textContent.includes('AULA PENDENTE EDITADA')"); conferir('Autoria edita aula pendente separadamente pelo perfil');
    await ir('/profissional/profissional-dashboard.html'); await p.esperar(`document.querySelector('[data-id-curso="${id}"]')&&document.querySelector('[data-id-curso="${outro.id_curso}"]')`);
    conferir('Painel profissional lista pendente e rejeitado com motivo', await p.avaliar(`document.querySelector('[data-id-curso="${outro.id_curso}"]').textContent.includes('ENSAIO faltam materiais do curso')`));
    await clicar(`[data-id-curso="${id}"] h3`); await p.esperar("document.getElementById('revisao-curso').open&&!document.getElementById('revisao-form-aula').hidden");
    await clicar('#revisao-materiais [data-acao="editar-material"]');
    await p.esperar(`location.pathname==='/profissional/materiais-curso.html'&&document.getElementById('mat-titulo')?.value==='PDF Chrome'`);
    await p.avaliar("document.getElementById('mat-titulo').value='PDF PENDENTE EDITADO';document.getElementById('form-material').requestSubmit()");
    await p.esperar("document.getElementById('mat-lista').textContent.includes('PDF PENDENTE EDITADO')");
    conferir('Material pendente é editado individualmente sem duplicação', await E.Material.count({ where: { id_curso: id } }) === 1 && (await E.Material.findByPk(material.id_material)).titulo === 'PDF PENDENTE EDITADO');
    await ir('/consumidor/consumidor_conteudo.html?id=' + id); await p.esperar("document.getElementById('msg').textContent.includes('encontrado')");
    conferir('Nem o autor vê aula pendente na tela normal', await p.avaliar("document.querySelectorAll('#aulas-container .course-card').length===0"));
    await sair(); await login(c, 'curator');
    await p.esperar(`!![...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}'))`);
    await p.avaliar(`[...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}')).querySelector('button.link-btn').click()`);
    await p.esperar("document.getElementById('revisao-curso')?.open&&document.querySelectorAll('#revisao-aulas .revisao-aula').length===2"); conferir('Curador examina aulas pendentes dentro da curadoria');
    await clicar('#fechar-revisao');
    await p.avaliar(`[...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}')).querySelector('.btn-approve').click()`);
    await p.esperar(`![...document.querySelectorAll('.content-card')].some(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}'))`);
    conferir('Curador aprova curso e suas aulas pelo painel', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    const historicoC = await api('/curadoria/historico', 'GET', undefined, c); conferir('Histórico do curador mostra só suas decisões', historicoC.cursos.some(x => x.id_curso === id) && !historicoC.cursos.some(x => x.id_curso === outro.id_curso));
    await sair();

    await ir('/consumidor/course.html?id=' + id); await p.esperar("document.getElementById('detalhe-nome').textContent.startsWith('CURSO CHROME')");
    await clicar('#iniciar-curso'); await p.esperar("document.getElementById('login-necessario')?.open"); conferir('Visitante conhece curso e recebe modal ao assistir'); await clicar('#login-necessario button');
    await p.comando('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const mobile = await p.comando('Page.captureScreenshot', { format: 'png' }); await writeFile(path.join(capturas, 'curso-mobile.png'), Buffer.from(mobile.data, 'base64'));
    conferir('Detalhe em viewport móvel sem transbordamento', await p.avaliar('document.documentElement.scrollWidth<=window.innerWidth'));
    await p.comando('Emulation.clearDeviceMetricsOverride'); await login(a); await ir('/consumidor/course.html?id=' + id); await p.esperar("!document.getElementById('iniciar-curso').disabled"); await clicar('#iniciar-curso');
    await p.esperar("location.pathname==='/consumidor/consumidor_conteudo.html'&&document.querySelector('#aulas-container .course-card')");
    await clicar('#aulas-container .course-card'); await p.esperar("!document.getElementById('secao-detalhe').hidden&&document.querySelector('#detalhe-corpo button')");
    conferir('Usuário autenticado abre aula e material');
    const alvosAntesPdf = new Set((await navegador.listar()).map(x => x.id));
    await clicar('#detalhe-corpo button');
    let arquivoAberto = false; for (let i = 0; i < 100; i++) { arquivoAberto = (await navegador.listar()).some(x => !alvosAntesPdf.has(x.id) && x.type === 'page' && x.url.includes('blob:')); if (arquivoAberto) break; await pausa(100); }
    if (!arquivoAberto) console.log(JSON.stringify({ alvos: (await navegador.listar()).map(x => ({ tipo: x.type, url: x.url })), dialogos: p.eventos.dialogos }));
    conferir('PDF enviado abre no Chrome por fetch autenticado', arquivoAberto);
    await ir('/profissional/materiais-curso.html?id=' + id);
    await p.esperar(`document.getElementById('mat-curso').value==='${id}'&&document.getElementById('mat-aula').options.length>1`);
    const arquivoUI = path.join(capturas, 'ensaio-ui.pdf'); await writeFile(arquivoUI, pdf());
    await p.avaliar("document.getElementById('mat-tipo').value='pdf';atualizarCamposMaterial();document.getElementById('mat-titulo').value='PDF UI';document.getElementById('mat-url').value=''");
    const dom = await p.comando('DOM.getDocument'); const input = await p.comando('DOM.querySelector', { nodeId: dom.root.nodeId, selector: '#mat-arquivo' });
    await p.comando('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [arquivoUI] });
    await p.avaliar("document.getElementById('form-material').requestSubmit()");
    await p.esperar("document.getElementById('mat-lista').textContent.includes('PDF UI')");
    conferir('Upload de material em curso aprovado publica direto e conserva aprovação', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado' && (await api(`/cursos/${id}/materiais`, 'GET', undefined, b)).some(x => x.titulo === 'PDF UI'));
    await ir('/profissional/profissional-dashboard.html'); await p.esperar(`document.querySelector('[data-id-curso="${id}"]')`); await clicar(`[data-id-curso="${id}"] [data-acao="gerenciar-curso"]`);
    await p.esperar("document.getElementById('revisao-curso').open&&document.querySelector('[data-acao=editar-aula]')");
    await clicar(`[data-id-aula="${aula.id_aula}"] [data-acao="editar-aula"]`);
    await p.avaliar("document.getElementById('revisao-aula-nome').value='AULA APROVADA EDITADA';document.getElementById('revisao-form-aula').requestSubmit()");
    await p.esperar("document.getElementById('revisao-aulas').textContent.includes('AULA APROVADA EDITADA')");
    conferir('Aula aprovada é editada sem ocultar publicação', (await E.Aula.findByPk(aula.id_aula)).status_publicacao === 'Aprovado' && (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    await p.avaliar("document.getElementById('revisao-aula-nome').value='AULA NOVA APÓS APROVAÇÃO';document.getElementById('revisao-aula-minutos').value=8;document.getElementById('revisao-aula-descricao').value='Aguarda curadoria';document.getElementById('revisao-form-aula').requestSubmit()");
    await p.esperar("document.getElementById('revisao-aulas').textContent.includes('AULA NOVA APÓS APROVAÇÃO')");
    await ir('/consumidor/consumidor_conteudo.html?id=' + id); await p.esperar("document.querySelectorAll('#aulas-container .course-card').length===2");
    conferir('Aula nova não oculta aulas aprovadas nem aparece na tela normal', await p.avaliar("!document.getElementById('aulas-container').textContent.includes('AULA NOVA APÓS APROVAÇÃO')"));
    await sair(); await login(b, 'curator'); await p.esperar("document.querySelector('[data-tab-content=reviewed] .compact-content-card')");
    conferir('Outro curador não recebe retorno e vê somente seu histórico', await p.avaliar(`!document.querySelector('[data-tab-content=pending]').textContent.includes('CURSO CHROME ${run}')&&document.querySelector('[data-tab-content=reviewed]').textContent.includes('REJEITADO CHROME ${run}')&&!document.querySelector('[data-tab-content=reviewed]').textContent.includes('CURSO CHROME ${run}')`));
    await sair(); await login(c, 'curator'); await p.esperar(`!![...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}'))`);
    conferir('Responsável recebe novas aulas sem reapresentar curso para aprovação', await p.avaliar("document.querySelector('[data-tab-content=pending]').textContent.includes('Novas aulas')"));
    await p.avaliar(`localStorage.setItem('userIdPerfil','${a.idPerfil}');[...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}')).querySelector('button.link-btn').click()`);
    await p.esperar("document.getElementById('revisao-curso').open&&document.querySelectorAll('#revisao-aulas .revisao-aula').length===3");
    conferir('Curador sem autoria não recebe opções de adicionar, editar ou excluir', await p.avaliar("document.getElementById('revisao-form-aula').hidden&&!document.getElementById('revisao-gerenciar-materiais')&&!document.getElementById('revisao-excluir-curso')&&!document.querySelector('[data-acao=editar-aula]')&&!document.querySelector('[data-acao=editar-material]')"));
    conferir('Acesso direto ao editor de outro autor é bloqueado no navegador', await p.avaliar(`fetch('/profissional/materiais-curso.html?id=${id}').then(r=>r.status===403)`));
    await clicar('#fechar-revisao'); await p.avaliar(`[...document.querySelectorAll('.content-card')].find(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}')).querySelector('.btn-approve').click()`);
    await p.esperar(`![...document.querySelectorAll('.content-card')].some(x=>x.querySelector('.content-title')?.textContent.includes('CURSO CHROME ${run}'))`);
    conferir('Aprovação de novas aulas mantém o curso aprovado', (await E.Curso.findByPk(id)).status_publicacao === 'Aprovado');
    await sair(); await login(a, 'professional'); await p.esperar(`document.querySelector('[data-id-curso="${outro.id_curso}"]')`); await clicar(`[data-id-curso="${outro.id_curso}"] h3`); await p.esperar("document.getElementById('revisao-curso').open&&document.getElementById('revisao-excluir-curso')");
    conferir('Curso rejeitado abre motivo e controles de autoria', await p.avaliar("document.getElementById('revisao-resumo').textContent.includes('ENSAIO faltam materiais do curso')&&!document.getElementById('revisao-form-aula').hidden"));
    await clicar('#revisao-excluir-curso'); await p.esperar(`!document.getElementById('revisao-curso').open&&!document.querySelector('[data-id-curso="${outro.id_curso}"]')`);
    conferir('Exclusão de curso rejeitado atualiza o painel', !await E.Curso.findByPk(outro.id_curso));
    for (const rota of ['/consumidor/about.html', '/consumidor/calculator.html', '/consumidor/mission.html', '/consumidor/plant-guide.html', '/consumidor/create-post.html', '/profissional/criar-curso.html', '/profissional/criar-receita.html']) {
        await ir(rota); conferir('Página autenticada renderizada no Chrome: ' + rota, await p.avaliar('!!document.body'));
    }
    await ir('/consumidor/community.html'); await p.esperar("typeof createPost==='function'");
    const post = await api('/posts', 'POST', { conteudo: 'POST CHROME ' + run }, a); posts.push(post.id_post);
    conferir('Post da comunidade fica público imediatamente', (await E.Post.findByPk(post.id_post)).status_publicacao === 'Publicado');
    const comentario = await api(`/posts/${post.id_post}/comentarios`, 'POST', { conteudo: 'COMENTÁRIO CHROME AUTOR' }, b);
    await sair(); await login(c, 'consumer'); await ir('/consumidor/community.html'); await p.esperar(`document.querySelector('[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]')`); await clicar(`[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]`);
    await p.esperar(`document.querySelector('[data-id-comentario="${comentario.id_comentario}"]')`); conferir('Terceiro curador pode ler mas não excluir comentário alheio', await p.avaliar(`!document.querySelector('[data-id-comentario="${comentario.id_comentario}"] [data-acao=excluir-comentario]')`));
    await sair(); await login(b, 'consumer'); await ir('/consumidor/community.html'); await p.esperar(`document.querySelector('[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]')`); await clicar(`[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]`);
    await p.esperar(`document.querySelector('[data-id-comentario="${comentario.id_comentario}"] [data-acao=excluir-comentario]')`); await clicar(`[data-id-comentario="${comentario.id_comentario}"] [data-acao=excluir-comentario]`); await p.esperar(`!document.querySelector('[data-id-comentario="${comentario.id_comentario}"]')`); conferir('Autor exclui comentário pela comunidade', !await E.Comentario.findByPk(comentario.id_comentario));
    const comentario2 = await api(`/posts/${post.id_post}/comentarios`, 'POST', { conteudo: 'COMENTÁRIO CHROME DONO DO POST' }, b);
    await sair(); await login(a, 'consumer'); await ir('/consumidor/community.html'); await p.esperar(`document.querySelector('[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]')`); await clicar(`[data-id-post="${post.id_post}"] [data-acao=ver-comentarios]`);
    await p.esperar(`document.querySelector('[data-id-comentario="${comentario2.id_comentario}"] [data-acao=excluir-comentario]')`); await clicar(`[data-id-comentario="${comentario2.id_comentario}"] [data-acao=excluir-comentario]`); await p.esperar(`!document.querySelector('[data-id-comentario="${comentario2.id_comentario}"]')`); conferir('Dono do post exclui comentário de outra pessoa pela interface', !await E.Comentario.findByPk(comentario2.id_comentario));
    await sair(); await ir('/consumidor/community.html'); await p.esperar(`document.querySelector('[data-id-post="${post.id_post}"] .post-actions button')`);
    await clicar(`[data-id-post="${post.id_post}"] [data-acao="comentar"]`); await p.esperar("document.getElementById('login-necessario')?.open"); conferir('Visitante recebe modal ao comentar em post real');
    await clicar('#login-necessario button');
    // Reinício REAL do processo do servidor. Limpa o cache local para ler do banco.
    await parar(); await iniciar(); await p.avaliar('localStorage.clear()'); await login(b, 'consumer'); await p.esperar("document.documentElement.dataset.tema==='claro'");
    conferir('Tema persiste no banco após reinício real e cache vazio');
    conferir('Sem exceções JavaScript nas páginas verificadas', p.eventos.erros.length === 0);
} catch (e) { falha = { tipo: e.name, mensagem: e.message }; console.error(e.message); console.log(JSON.stringify({ errosJavaScript: navegador?.pagina.eventos.erros })); process.exitCode = 1; }
finally {
    navegador?.pagina.fechar(); navegador?.processo.kill();
    await E.Curso.destroy({ where: { id_curso: { [Op.in]: cursos } } }); await E.Post.destroy({ where: { id_post: { [Op.in]: posts } } });
    await E.CursoVisualizacao.destroy({ where: { id_perfil: { [Op.in]: contas.map(c => c.idPerfil) } } });
    await E.Usuario.destroy({ where: { id_usuario: { [Op.in]: contas.map(c => c.id) } } }); await sequelize.close(); await parar();
    await mkdir(new URL('../docs/evidencias/manutencao-conteudos/', import.meta.url), { recursive: true });
    await writeFile(new URL('../docs/evidencias/manutencao-conteudos/navegador.json', import.meta.url), JSON.stringify({ navegador: 'Chrome headless, perfil temporário', verificacoes: cenarios.length, cenarios, falha: falha || null, limpeza: true }, null, 2) + '\n');
    console.log(JSON.stringify({ verificacoes: cenarios.length, falha: falha || null }));
}
