import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
const root = new URL('../', import.meta.url), resultado = { javascript: 0, ejs: 0 };
async function visitar(dir) { for (const e of await readdir(dir, { withFileTypes: true })) { if (['node_modules', '.git'].includes(e.name)) continue; const url = new URL(e.name + (e.isDirectory() ? '/' : ''), dir); if (e.isDirectory()) await visitar(url); else if (/\.(mjs|js)$/.test(e.name)) { const p = spawnSync(process.execPath, ['--check', fileURLToPath(url)], { encoding: 'utf8', windowsHide: true }); if (p.status) throw Error(p.stderr); resultado.javascript++; } else if (e.name.endsWith('.ejs')) { ejs.compile(await readFile(url, 'utf8'), { filename: fileURLToPath(url) }); resultado.ejs++; } } }
await visitar(root); await mkdir(new URL('docs/evidencias/escopo-a-e/', root), { recursive: true }); await writeFile(new URL('docs/evidencias/escopo-a-e/sintaxe.json', root), JSON.stringify(resultado, null, 2)); console.log(JSON.stringify(resultado));
