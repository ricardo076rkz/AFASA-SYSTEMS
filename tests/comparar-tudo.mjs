import { spawnSync } from 'node:child_process';
import { conectarIsolado } from './lib/isolamento.mjs';
const c = await conectarIsolado('afasa_referencia'); await c.end();
for (const file of ['preparar-comparacao.mjs', 'comparar-isolado.mjs', 'preparar-comparacao.mjs', 'comparar-papeis.mjs']) {
    const r = spawnSync(process.execPath, ['tests/' + file], { env: process.env, stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status || 1);
}

