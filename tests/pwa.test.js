import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { registrarErro } from '../config/erros.js';

const fonte = await readFile(new URL('../public/service-worker.js', import.meta.url), 'utf8');
function ambiente() {
    const handlers = {}, installed = [], deleted = [], fetched = [];
    const cache = { addAll: async list => { installed.push(...list); }, match: async () => undefined };
    const caches = { open: async () => cache, keys: async () => ['afasa-estaticos-v2', 'afasa-estaticos-v3', 'outro-aplicativo'], delete: async key => { deleted.push(key); return true; } };
    const context = {
        self: { location: { origin: 'http://localhost:33129' }, addEventListener: (name, fn) => { handlers[name] = fn; } }, caches,
        Request: class extends Request { constructor(url, options) { super(new URL(url, 'http://localhost:33129'), options); } },
        URL, fetch: async req => { fetched.push(req); return new Response('rede'); }
    };
    vm.runInNewContext(fonte, context);
    return { handlers, installed, deleted, fetched, cache };
}
test('worker simulado pré-carrega apenas arquivos estáticos públicos e sem credenciais', async () => {
    const a = ambiente(); let wait; a.handlers.install({ waitUntil: p => { wait = p; } }); await wait;
    assert.ok(a.installed.length > 10);
    for (const req of a.installed) { assert.equal(req.credentials, 'omit'); assert.match(new URL(req.url).pathname, /^\/(css\/|js\/|imagens\/|manifest.webmanifest$)/); assert.ok(!/\.html|\/api\//.test(req.url)); }
});
test('worker simulado ignora API, páginas, escrita, autorização, query string e outra origem', () => {
    const a = ambiente();
    const requests = [
        { url: 'http://localhost:33129/api/perfil' }, { url: 'http://localhost:33129/consumidor/profile.html', mode: 'navigate' },
        { url: 'http://localhost:33129/css/principal.css', method: 'POST' },
        { url: 'http://localhost:33129/css/principal.css', authorization: true },
        { url: 'http://localhost:33129/css/principal.css?v=2' },
        { url: 'https://example.invalid/css/principal.css' }
    ];
    for (const r of requests) {
        let intercepted = false;
        a.handlers.fetch({ request: { method: r.method || 'GET', mode: r.mode || 'cors', url: r.url, headers: new Headers(r.authorization ? { authorization: 'Bearer ficticio' } : {}) }, respondWith: () => { intercepted = true; } });
        assert.equal(intercepted, false, r.url);
    }
});
test('worker simulado entrega um estático presente no cache', async () => {
    const a = ambiente(); a.cache.match = async () => new Response('cache');
    let response; a.handlers.fetch({ request: new Request('http://localhost:33129/css/principal.css'), respondWith: p => { response = p; } });
    assert.equal(await (await response).text(), 'cache'); assert.equal(a.fetched.length, 0);
});
test('worker simulado busca na rede quando o estático está ausente', async () => {
    const a = ambiente(); let response; a.handlers.fetch({ request: new Request('http://localhost:33129/css/principal.css'), respondWith: p => { response = p; } });
    assert.equal(await (await response).text(), 'rede'); assert.equal(a.fetched.length, 1);
});
test('atualização simulada remove somente versões antigas do cache AFASA', async () => {
    const a = ambiente(); let wait; a.handlers.activate({ waitUntil: p => { wait = p; } }); await wait;
    assert.deepEqual(a.deleted, ['afasa-estaticos-v2', 'afasa-estaticos-v3']);
});
test('manifesto possui escopo e ícones PNG nas dimensões declaradas', async () => {
    const m = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
    assert.equal(m.start_url, '/'); assert.equal(m.scope, '/'); assert.equal(m.display, 'standalone');
    for (const icon of m.icons) {
        const b = await readFile(new URL('../public' + icon.src, import.meta.url));
        assert.equal(b.subarray(1, 4).toString(), 'PNG'); assert.equal(icon.sizes, b.readUInt32BE(16) + 'x' + b.readUInt32BE(20));
    }
});
test('registro simulado solicita o worker da mesma origem após load', async () => {
    let load, registered;
    const code = await readFile(new URL('../public/js/pwa.js', import.meta.url), 'utf8');
    vm.runInNewContext(code, { navigator: { serviceWorker: { register: url => { registered = url; return Promise.resolve({ update: async () => { } }); } } }, window: { addEventListener: (event, fn) => { assert.equal(event, 'load'); load = fn; } } });
    load(); assert.equal(registered, '/service-worker.js');
});
test('registro de falha não imprime SQL, dados de entrada ou tokens', () => {
    const original = console.error; let captured;
    console.error = (...args) => { captured = args; };
    try { registrarErro('Teste artificial', { name: 'SequelizeUniqueConstraintError', parent: { code: '23505' }, sql: 'SQL privado', parameters: ['dado-privado'], token: 'token-privado' }); }
    finally { console.error = original; }
    assert.deepEqual(captured, ['Teste artificial', { tipo: 'SequelizeUniqueConstraintError', codigo: '23505' }]);
});

