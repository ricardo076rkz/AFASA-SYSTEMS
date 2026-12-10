import { createRequire } from 'node:module';
import { conectarIsolado } from './lib/isolamento.mjs';
import { randomInt } from 'node:crypto';
const require = createRequire(import.meta.url), bcrypt = require('bcryptjs');
const banco = process.env.AFASA_BANCO_TESTE || 'afasa_visual';
if (!['afasa_visual', 'afasa_postman'].includes(banco)) throw Error('Use afasa_visual ou afasa_postman.');
const db = await conectarIsolado(banco);
try {
    for (const [i, papel] of ['consumidor', 'profissional', 'curador'].entries()) {
        const email = papel + '-validacao@example.invalid';
        await db.query('BEGIN');
        try {
            let u = (await db.query('SELECT id_usuario FROM usuario WHERE email=$1', [email])).rows[0];
            if (!u) {
                u = (await db.query('INSERT INTO usuario(cpf,nome,email,senha) VALUES($1,$2,$3,$4) RETURNING id_usuario', [String(randomInt(10000000000, 99999999999)), papel + ' artificial', email, await bcrypt.hash('Senha-ficticia-123', 10)])).rows[0];
                const p = (await db.query('INSERT INTO perfil(id_usuario) VALUES($1) RETURNING id_perfil', [u.id_usuario])).rows[0];
                await db.query('INSERT INTO consumidor(id_perfil) VALUES($1)', [p.id_perfil]);
                if (papel === 'profissional') await db.query('INSERT INTO profissional(id_perfil) VALUES($1)', [p.id_perfil]);
                if (papel === 'curador') await db.query('INSERT INTO curador(id_perfil) VALUES($1)', [p.id_perfil]);
            }
            await db.query('COMMIT'); console.log('Conta fictícia preparada: ' + email);
        } catch (e) { await db.query('ROLLBACK'); throw e; }
    }
} finally { await db.end(); }

