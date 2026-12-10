import 'dotenv/config';
import pg from 'pg';
const valor = process.env.DATABASE_URL;
if (!valor) { console.error('DATABASE_URL não definida.'); process.exitCode = 1; }
else {
    let url;
    try { url = new URL(valor); } catch { console.error('DATABASE_URL inválida; o conteúdo foi omitido.'); process.exit(1); }
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) { console.error('Use uma URL PostgreSQL.'); process.exit(1); }
    const alvo = {
        host: url.hostname, porta: Number(url.port || 5432), banco: decodeURIComponent(url.pathname.slice(1)),
        tls: process.env.PG_TLS || 'automático', verificado: false
    };
    console.log(JSON.stringify(alvo, null, 2));
    if (process.argv.includes('--verificar-isolado')) {
        if (process.env.AFASA_TESTE_ISOLADO !== 'SIM' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
            Number(url.port) !== 55439 || !/^afasa_[a-z_]+$/.test(alvo.banco)) {
            throw Error('Verificação permitida somente na cópia local da porta 55439 com AFASA_TESTE_ISOLADO=SIM.');
        }
        const client = new pg.Client({ connectionString: valor, ssl: false });
        try {
            await client.connect();
            const r = await client.query("SELECT current_setting('afasa.validation_id',true) AS marcador,current_database() AS banco,inet_server_port() AS porta,current_setting('TimeZone') AS fuso");
            if (r.rows[0].marcador !== 'afasa-20261205-isolado') throw Error('Marcador de isolamento não confere.');
            console.log(JSON.stringify({ ...r.rows[0], verificado: true }, null, 2));
        } finally { await client.end(); }
    }
}

