import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { conectarIsolado, urlBanco } from './lib/isolamento.mjs';

const banco = process.env.AFASA_BANCO_TESTE;
if (!['afasa_fuso_utc', 'afasa_fuso_sp'].includes(banco)) throw Error('Informe uma cópia local de fuso autorizada.');
const db = await conectarIsolado(banco);
process.env.DATABASE_URL = urlBanco(banco); process.env.PG_TLS = 'false';
const { default: sequelize } = await import('../config/database.js');
const Sessao = await import('../models/Sessao.js');
const { Post } = await import('../models/entidades.js');
try {
    const fuso = (await db.query('SHOW TimeZone')).rows[0].TimeZone;
    const u = (await db.query('INSERT INTO usuario(cpf,nome,email,senha) VALUES($1,$2,$3,$4) RETURNING id_usuario', [String(randomInt(10000000000, 99999999999)), 'Fuso artificial', randomUUID() + '@example.invalid', 'hash-artificial'])).rows[0];
    const p = (await db.query('INSERT INTO perfil(id_usuario) VALUES($1) RETURNING id_perfil', [u.id_usuario])).rows[0];
    const jti = randomUUID(), exp = Math.floor(Date.now() / 1000) + 7200;
    await db.query('INSERT INTO sessao(jti,id_usuario,expira_em) VALUES($1,$2,to_timestamp($3))', [jti, u.id_usuario, exp]);
    assert.equal((await Sessao.validarSessao([jti, u.id_usuario, p.id_perfil])).rowCount, 1);
    await Post.create({ conteudo: 'Data artificial para comparação', id_perfil: p.id_perfil });
    const r = (await db.query('SELECT data::text AS data,current_date::text AS hoje FROM post WHERE id_perfil=$1', [p.id_perfil])).rows[0]; assert.equal(r.data, r.hoje);
    // A versão anterior precisa aceitar também uma sessão recém-gravada pelo ORM.
    const Auth = await import('../models/Auth.js'); const novoJti = randomUUID();
    await Auth.criarSessao([novoJti, u.id_usuario, exp]);
    const base = resolve(process.env.AFASA_BASE_DIR || '');
    if (!process.env.AFASA_BASE_DIR) throw Error('Informe AFASA_BASE_DIR da cópia anterior.');
    const requireAnterior = createRequire(pathToFileURL(resolve(base, 'package.json')));
    const modelAnterior = requireAnterior('./models/Sessao.js');
    assert.equal((await modelAnterior.validarSessao([novoJti, u.id_usuario, p.id_perfil])).rowCount, 1);
    await requireAnterior('./config/db.js').end();
    console.log('OK sessão pg -> Sequelize, Sequelize -> pg e CURRENT_DATE no fuso ' + fuso);
} finally { await sequelize.close(); await db.end(); }

