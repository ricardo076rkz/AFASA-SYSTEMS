import pg from 'pg';

export const portaBanco = Number(process.env.AFASA_TESTE_PORTA || 55439);
export const usuarioBanco = process.env.AFASA_TESTE_USUARIO || 'afasa_validacao';
export const marcador = 'afasa-20261205-isolado';

export function configuracao(database) {
    if (process.env.AFASA_TESTE_ISOLADO !== 'SIM' || !/^afasa_[a-z_]+$/.test(database) ||
        !Number.isInteger(portaBanco) || portaBanco < 1024 || portaBanco > 65535) {
        throw new Error('Teste exige AFASA_TESTE_ISOLADO=SIM e banco local de validação.');
    }
    return { host: '127.0.0.1', port: portaBanco, user: usuarioBanco, database, ssl: false };
}

export async function conectarIsolado(database) {
    const client = new pg.Client(configuracao(database));
    await client.connect();
    try {
        const r = await client.query("SELECT current_setting('afasa.validation_id',true) AS marcador");
        if (r.rows[0].marcador !== marcador) throw new Error('Servidor sem marcador de isolamento. Nenhuma escrita autorizada.');
        return client;
    } catch (erro) { await client.end(); throw erro; }
}

export function urlBanco(database) {
    configuracao(database);
    return `postgresql://${encodeURIComponent(usuarioBanco)}@127.0.0.1:${portaBanco}/${database}`;
}

