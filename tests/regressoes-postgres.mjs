import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';

const banco = 'afasa_regressoes';
const db = await conectarIsolado(banco);
process.env.DATABASE_URL = urlBanco(banco);
process.env.PG_TLS = 'false';
process.env.JWT_SECRET = 'chave-ficticia-exclusiva-da-validacao';
const { default: sequelize } = await import('../config/database.js');
const E = await import('../models/entidades.js');
const SessaoModel = await import('../models/Sessao.js');
const CursosModel = await import('../models/Cursos.js');
const AulasModel = await import('../models/Aulas.js');
let fixture;
before(async () => {
    const email = `regressao-${randomUUID()}@example.invalid`;
    const usuario = (await db.query('INSERT INTO usuario(cpf,nome,email,senha) VALUES($1,$2,$3,$4) RETURNING id_usuario', [String(randomInt(10000000000, 99999999999)), 'Conta artificial', email, 'hash-artificial-sem-acesso'])).rows[0];
    const perfil = (await db.query('INSERT INTO perfil(id_usuario) VALUES($1) RETURNING id_perfil', [usuario.id_usuario])).rows[0];
    const consumidor = (await db.query('INSERT INTO consumidor(id_perfil) VALUES($1) RETURNING id_consumidor', [perfil.id_perfil])).rows[0];
    const categoria = (await db.query('INSERT INTO categoria_curso(nome) VALUES($1) RETURNING id_categoria', ['Categoria artificial'])).rows[0];
    fixture = { ...usuario, ...perfil, ...consumidor, ...categoria };
});
after(async () => { await sequelize.close(); await db.end(); });

test('sessão gravada pelo pg conserva validade ao passar para Sequelize', async () => {
    const jti = randomUUID(), exp = Math.floor(Date.now() / 1000) + 7200;
    await db.query('INSERT INTO sessao(jti,id_usuario,expira_em) VALUES($1,$2,to_timestamp($3))', [jti, fixture.id_usuario, exp]);
    const r = await SessaoModel.validarSessao([jti, fixture.id_usuario, fixture.id_perfil]);
    assert.equal(r.rowCount, 1, 'Sessão de duas horas não pode expirar ao trocar o cliente de banco.');
});

test('curso e total de inscritos vêm do mesmo estado do banco', async () => {
    const curso = (await db.query('INSERT INTO curso(nome,id_categoria,id_perfil) VALUES($1,$2,$3) RETURNING id_curso', ['Estado inicial', fixture.id_categoria, fixture.id_perfil])).rows[0];
    await db.query('INSERT INTO consumidor_curso(id_consumidor,id_curso) VALUES($1,$2)', [fixture.id_consumidor, curso.id_curso]);
    let executou = false;
    E.Curso.addHook('afterFind', 'barreira-curso', async r => {
        if (executou || !r || Array.isArray(r) || r.id_curso !== curso.id_curso) return;
        executou = true;
        await db.query('BEGIN');
        try {
            await db.query('UPDATE curso SET nome=$1 WHERE id_curso=$2', ['Estado posterior', curso.id_curso]);
            await db.query('DELETE FROM consumidor_curso WHERE id_consumidor=$1 AND id_curso=$2', [fixture.id_consumidor, curso.id_curso]);
            await db.query('COMMIT');
        } catch (e) { await db.query('ROLLBACK'); throw e; }
    });
    try {
        const r = await CursosModel.consultar(curso.id_curso);
        assert.equal(r.rows[0].nome, 'Estado inicial');
        assert.equal(r.rows[0].total_inscritos, 1, 'Não misturar nome anterior e contagem posterior à alteração concorrente.');
    } finally { E.Curso.removeHook('afterFind', 'barreira-curso'); }
});

test('sessão e papel não misturam estados separados por revogação', async () => {
    const jti = randomUUID(), exp = Math.floor(Date.now() / 1000) + 7200;
    // NOW() na conexão do próprio ORM evita que este cenário dependa do teste de fuso.
    await E.Sessao.create({ jti, id_usuario: fixture.id_usuario, expira_em: sequelize.fn('to_timestamp', exp) });
    let executou = false;
    E.Sessao.addHook('afterFind', 'barreira-sessao', async r => {
        if (executou || !r || r.jti !== jti) return;
        executou = true;
        await db.query('BEGIN');
        try {
            await db.query('UPDATE sessao SET revogado=true WHERE jti=$1', [jti]);
            await db.query('INSERT INTO profissional(id_perfil) VALUES($1) ON CONFLICT DO NOTHING', [fixture.id_perfil]);
            await db.query('COMMIT');
        } catch (e) { await db.query('ROLLBACK'); throw e; }
    });
    try {
        const r = await SessaoModel.validarSessao([jti, fixture.id_usuario, fixture.id_perfil]);
        assert.equal(r.rows[0]?.role, 'consumer', 'Permissão deve corresponder ao estado em que a sessão foi validada.');
    } finally { E.Sessao.removeHook('afterFind', 'barreira-sessao'); }
});

test('alterar aula enquanto o curso é excluído não cria deadlock', async () => {
    const curso = (await db.query('INSERT INTO curso(nome,id_categoria,id_perfil) VALUES($1,$2,$3) RETURNING id_curso', ['Curso para concorrência', fixture.id_categoria, fixture.id_perfil])).rows[0];
    const aula = (await db.query("INSERT INTO aula(nome,duracao,id_curso) VALUES($1,interval '10 minutes',$2) RETURNING id_aula", ['Aula artificial', curso.id_curso])).rows[0];
    const writer = await conectarIsolado(banco);
    let deletion, done = false, executou = false;
    E.Aula.addHook('afterFind', 'barreira-aula', async r => {
        if (executou || !r || Array.isArray(r) || r.id_aula !== aula.id_aula) return;
        executou = true;
        deletion = writer.query('DELETE FROM curso WHERE id_curso=$1', [curso.id_curso]).then(r => ({ ok: true, r }), e => ({ ok: false, e })).finally(() => { done = true; });
        for (let i = 0; i < 100 && !done; i++) {
            const activity = (await db.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1', [writer.processID])).rows[0];
            if (activity?.wait_event_type === 'Lock') break;
            await delay(10);
        }
    });
    try {
        let error;
        try { await AulasModel.atualizar(aula.id_aula, fixture.id_perfil, 'Nova aula', '20 minutes', null); } catch (e) { error = e; }
        const other = await deletion;
        assert.ok(!error && other?.ok, `Operações concorrentes falharam: ${error?.parent?.code || other?.e?.code || ''}`);
    } finally { E.Aula.removeHook('afterFind', 'barreira-aula'); await writer.end(); }
});

