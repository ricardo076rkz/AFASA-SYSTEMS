// Executa o roteiro HTTP e seus scripts básicos sem depender do aplicativo Postman.
// Não substitui a verificação manual de importação/Runner no Postman.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';
const db = await conectarIsolado('afasa_postman'); await db.end();
process.env.DATABASE_URL = urlBanco('afasa_postman');
process.env.PG_TLS = 'false'; process.env.JWT_SECRET = 'chave-ficticia-do-runner-local'; process.env.CATALOGO_PAPEIS_ESCRITA = '';
const { default: app } = await import('../server.js');
const { default: sequelize } = await import('../config/database.js');
const collection = JSON.parse(await readFile(new URL('../postman/AFASA-validacao.postman_collection.json', import.meta.url), 'utf8'));
const vars = new Map(collection.variable.map(v => [v.key, v.value]));
const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
vars.set('baseUrl', `http://127.0.0.1:${server.address().port}`); vars.set('autorizarAmbienteIsolado', 'SIM');
const replace = s => String(s).replace(/\{\{([^}]+)\}\}/g, (_, k) => vars.has(k) ? String(vars.get(k)) : '{{' + k + '}}');
const assertions = [];
const scope = { get: k => vars.get(k), set: (k, v) => vars.set(k, v) };
let skipped = false;
const pm = {
    variables: { ...scope, replaceIn: replace }, collectionVariables: scope, environment: scope, execution: { skipRequest: () => { skipped = true; } },
    expect: value => ({ to: { eql: expected => assert.deepEqual(value, expected) } }),
    test: (name, fn) => { fn(); assertions.push(name); }
};
function execute(events, type) { for (const e of events || []) if (e.listen === type) vm.runInNewContext(e.script.exec.join('\n'), { pm }, { timeout: 1000 }); }
try {
    const guard = collection.event;
    const saved = vars.get('baseUrl'); vars.set('baseUrl', 'https://example.invalid');
    assert.throws(() => execute(guard, 'prerequest')); assert.equal(skipped, true);
    vars.set('baseUrl', saved); skipped = false;
    const folder = collection.item.find(f => f.name.startsWith('01'));
    const result = [];
    for (const item of folder.item) {
        execute(collection.event, 'prerequest'); execute(item.event, 'prerequest'); assert.equal(skipped, false);
        const headers = Object.fromEntries((item.request.header || []).map(h => [h.key, replace(h.value)]));
        const response = await fetch(replace(item.request.url.raw), { method: item.request.method, headers, body: item.request.body ? replace(item.request.body.raw) : undefined });
        const text = await response.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
        pm.response = { code: response.status, json: () => data, text: () => text };
        try { execute(item.event, 'test'); } catch (e) { throw Error(item.name + ': HTTP ' + response.status + '; ' + e.message); }
        result.push({ nome: item.name, metodo: item.request.method, status: response.status }); console.log('OK ' + item.name);
    }
    await mkdir('docs/evidencias', { recursive: true });
    await writeFile('docs/evidencias/postman-runner-local.json', JSON.stringify({ tipo: 'Runner HTTP próprio em Node, não é o aplicativo Postman', requisicoes: result.length, assertivas: assertions.length, bloqueioRemoto: true, resultados: result }, null, 2) + '\n');
    console.log('ROTEIRO_HTTP_APROVADO ' + result.length + ' requisições; ' + assertions.length + ' assertivas.');
} finally { await new Promise(r => server.close(r)); await sequelize.close(); }

