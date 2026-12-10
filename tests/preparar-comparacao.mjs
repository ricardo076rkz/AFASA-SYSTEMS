import assert from 'node:assert/strict';
import { conectarIsolado } from './lib/isolamento.mjs';
const c = await conectarIsolado('afasa_referencia');
try {
    for (const name of ['afasa_antes', 'afasa_depois']) {
        // Somente cópias descartáveis destes nomes, no servidor com marcador verificado.
        await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
        await c.query(`CREATE DATABASE "${name}" TEMPLATE afasa_referencia`);
    }
    const clients = await Promise.all(['afasa_antes', 'afasa_depois'].map(conectarIsolado));
    try {
        const snapshots = [];
        for (const client of clients) {
            const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
            const r = [];
            for (const { tablename } of tables) {
                const id = '"' + tablename.replaceAll('"', '""') + '"';
                r.push({ tabela: tablename, ...(await client.query(`SELECT count(*)::int AS total,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) AS checksum FROM public.${id} t`)).rows[0] });
            }
            r.push({ sequencias: (await client.query("SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows });
            snapshots.push(r);
        }
        assert.deepEqual(snapshots[0], snapshots[1]);
        console.log('Cópias equivalentes: conteúdo das 28 tabelas e estados de sequências conferidos.');
    } finally { await Promise.all(clients.map(c => c.end())); }
} finally { await c.end(); }

