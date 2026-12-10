// Automação CDP usando WebSocket nativo do Node 24; sem dependência de runtime.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as pausa } from 'node:timers/promises';

export async function chrome() {
    const perfil = await mkdtemp(path.join(tmpdir(), 'afasa-chrome-'));
    const executavel = process.env.AFASA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const processo = spawn(executavel, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + perfil, '--no-first-run', '--disable-default-apps', '--disable-background-networking', '--disable-gpu', ...(process.env.AFASA_CHROME_SEM_SANDBOX === 'SIM' ? ['--no-sandbox'] : []), '--window-size=1280,900', 'about:blank'], { stdio: 'ignore', windowsHide: true });
    let porta;
    for (let i = 0; i < 100; i++) {
        try { porta = Number((await readFile(path.join(perfil, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); if (porta) break; } catch { }
        if (processo.exitCode !== null) throw Error('Chrome encerrou antes de iniciar.');
        await pausa(100);
    }
    if (!porta) { processo.kill(); throw Error('Chrome não disponibilizou CDP.'); }
    const listar = async () => fetch(`http://127.0.0.1:${porta}/json/list`).then(r => r.json());
    const alvos = await listar();
    let pagina;
    try { pagina = await conectar(alvos.find(x => x.type === 'page').webSocketDebuggerUrl); }
    catch (e) { processo.kill(); throw e; }
    return { pagina, listar, processo, perfil };
}
export async function conectar(url) {
    const ws = new WebSocket(url), pendentes = new Map(), eventos = { erros: [], dialogos: [] }; let seq = 0;
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    function comando(method, params = {}) {
        const id = ++seq;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => { pendentes.delete(id); reject(Error('Timeout CDP: ' + method)); }, 20000);
            pendentes.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params }));
        });
    }
    ws.addEventListener('message', e => {
        const data = JSON.parse(e.data);
        if (data.id) { const p = pendentes.get(data.id); if (!p) return; clearTimeout(p.timer); pendentes.delete(data.id); data.error ? p.reject(Error(data.error.message)) : p.resolve(data.result); }
        if (data.method === 'Runtime.exceptionThrown') eventos.erros.push(data.params.exceptionDetails.text + ' ' + (data.params.exceptionDetails.exception?.description || ''));
        if (data.method === 'Page.javascriptDialogOpening') {
            eventos.dialogos.push(data.params.message);
            comando('Page.handleJavaScriptDialog', { accept: true }).catch(() => { });
        }
    });
    await comando('Runtime.enable'); await comando('Page.enable');
    async function avaliar(expression) { const r = await comando('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; }
    async function esperar(expression, limite = 15000) { const inicio = Date.now(); while (Date.now() - inicio < limite) { try { if (await avaliar(expression)) return; } catch (e) { if (!/context|navigat|closed|not defined/i.test(e.message)) throw e; } await pausa(100); } throw Error('Espera esgotada: ' + expression.slice(0, 140)); }
    return { comando, avaliar, esperar, eventos, fechar: () => ws.close() };
}
