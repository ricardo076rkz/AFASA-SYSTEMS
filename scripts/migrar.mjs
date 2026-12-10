import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import sequelize from '../config/database.js';

const url = new URL(process.env.DATABASE_URL);
const banco = decodeURIComponent(url.pathname.slice(1));
const versao = process.argv.find(a => a.startsWith('--versao='))?.slice(9) || '006';
if (!['002', '003', '004', '005', '006'].includes(versao)) throw Error('Versão de migração inválida.');
const arquivo = { '002': '002_contas_publicacao.sql', '003': '003_posts_livres.sql', '004': '004_revisao_aulas.sql', '005': '005_home_privacidade_fotos.sql', '006': '006_posts_titulo.sql' }[versao];
console.log(JSON.stringify({ host: url.hostname, porta: Number(url.port || 5432), banco, arquivo }));
if (!process.argv.includes('--aplicar')) {
    console.log('Somente conferência. Para aplicar: npm run db:migrate -- --aplicar --banco=NOME_CONFIRMADO');
} else {
    if (!process.argv.includes('--banco=' + banco)) throw Error('Confirme o banco de destino com --banco=NOME_EXATO.');
    try {
        const [rows] = await sequelize.query('SELECT current_database() AS banco');
        if (rows[0].banco !== banco) throw Error('Conexão diferente do destino confirmado.');
        const sql = (await readFile(new URL('../BancoDeDados/migrations/' + arquivo, import.meta.url), 'utf8')).replace(/^BEGIN;$/m, '').replace(/^COMMIT;$/m, '');
        await sequelize.transaction(transaction => sequelize.query(sql, { transaction }));
        console.log('Migração incremental ' + versao + ' aplicada.');
    } catch (e) {
        console.error('Falha na migração:', e.original?.code || e.code || e.name);
        process.exitCode = 1;
    } finally { await sequelize.close(); }
}
