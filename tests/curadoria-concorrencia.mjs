// Cria e remove SOMENTE um banco vazio desta execução, com contas fictícias.
import 'dotenv/config';
import pg from 'pg';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const url = new URL(process.env.DATABASE_URL);
const origem = decodeURIComponent(url.pathname.slice(1));
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !/^afasa_(escopo|teste)_/.test(origem) || process.env.AFASA_TESTE_BANCO !== origem)
    throw Error('Exige cópia local confirmada por AFASA_TESTE_BANCO; conexão precisa de CREATEDB.');
const nome = 'afasa_teste_curadoria_' + crypto.randomBytes(6).toString('hex');
const admin = new pg.Client({ connectionString: url.href, ssl: false }); await admin.connect();
const cenarios = []; let criado = false, cliente, c1, c2;
function conferir(nome, ok) { assert.ok(ok, nome); cenarios.push({ nome, resultado: 'aprovado' }); }
try {
    await admin.query('CREATE DATABASE ' + nome); criado = true;
    url.pathname = '/' + nome;
    cliente = new pg.Client({ connectionString: url.href, ssl: false }); await cliente.connect();
    const schema = (await readFile(new URL('../docs/esquema-backup-referencia.sql', import.meta.url), 'utf8')).replace(/^\\.*$/gm, '');
    await cliente.query(schema);
    await cliente.query(await readFile(new URL('../BancoDeDados/migrations/002_contas_publicacao.sql', import.meta.url), 'utf8'));
    await cliente.query('SET search_path=public');
    const ids = [];
    for (let i = 1; i <= 2; i++) {
        const u = (await cliente.query('INSERT INTO usuario(cpf,nome,email,senha) VALUES($1,$2,$3,$4) RETURNING id_usuario', [String(i).padStart(11, '0'), 'ENSAIO CONCORRENCIA ' + i, `concorrencia${i}@example.invalid`, crypto.randomBytes(48).toString('hex')])).rows[0];
        ids.push((await cliente.query('INSERT INTO perfil(id_usuario) VALUES($1) RETURNING id_perfil', [u.id_usuario])).rows[0].id_perfil);
        await cliente.query('INSERT INTO curador(id_perfil) VALUES($1)', [ids.at(-1)]);
    }
    c1 = new pg.Client({ connectionString: url.href, ssl: false }); c2 = new pg.Client({ connectionString: url.href, ssl: false }); await c1.connect(); await c2.connect();
    for (const isolamento of ['READ COMMITTED', 'REPEATABLE READ']) {
        await cliente.query('INSERT INTO curador(id_perfil) SELECT id_perfil FROM perfil WHERE id_perfil=ANY($1) ON CONFLICT DO NOTHING', [ids]);
        await c1.query('BEGIN ISOLATION LEVEL ' + isolamento); await c2.query('BEGIN ISOLATION LEVEL ' + isolamento);
        await c1.query('SELECT count(*) FROM curador'); await c2.query('SELECT count(*) FROM curador');
        async function remover(c, id) {
            try { await c.query('SELECT public.afasa_revogar_curador($1)', [id]); await c.query('SELECT pg_sleep(0.08)'); await c.query('COMMIT'); return { ok: true }; }
            catch (e) { await c.query('ROLLBACK'); return { ok: false, codigo: e.code }; }
        }
        const r = await Promise.all([remover(c1, ids[0]), remover(c2, ids[1])]);
        conferir(isolamento + ': apenas uma revogação confirmada', r.filter(x => x.ok).length === 1);
        conferir(isolamento + ': concorrente bloqueado pelo banco', r.some(x => !x.ok && ['23514', '40001'].includes(x.codigo)));
        conferir(isolamento + ': um curador e contador coerentes', Number((await cliente.query('SELECT count(*) total FROM curador')).rows[0].total) === 1 && (await cliente.query('SELECT ativos FROM curadoria_controle')).rows[0].ativos === 1);
        conferir(isolamento + ': contas e perfis mantidos', Number((await cliente.query('SELECT count(*) total FROM usuario')).rows[0].total) === 2 && Number((await cliente.query('SELECT count(*) total FROM perfil')).rows[0].total) === 2);
    }
    let bloqueado = false; try { await cliente.query('DELETE FROM curador'); } catch (e) { bloqueado = e.code === '23514'; }
    conferir('DELETE direto também protege o último curador', bloqueado);
    bloqueado = false; try { await cliente.query('TRUNCATE curador CASCADE'); } catch (e) { bloqueado = e.code === '23514'; }
    conferir('TRUNCATE não contorna a proteção', bloqueado);
    console.log(JSON.stringify({ aprovadas: cenarios.length, isolamentos: ['READ COMMITTED', 'REPEATABLE READ'] }));
} finally {
    await Promise.all([c1?.end(), c2?.end(), cliente?.end()]);
    // O nome foi gerado acima; jamais é recebido do usuário ou reaproveitado.
    if (criado && /^afasa_teste_curadoria_[a-f0-9]{12}$/.test(nome)) await admin.query('DROP DATABASE ' + nome);
    await admin.end();
    await mkdir(new URL('../docs/evidencias/manutencao-conteudos/', import.meta.url), { recursive: true });
    await writeFile(new URL('../docs/evidencias/manutencao-conteudos/concorrencia.json', import.meta.url), JSON.stringify({ verificacoes: cenarios.length, cenarios, bancoFicticioRemovido: criado }, null, 2) + '\n');
}
