import { writeFile, mkdir } from 'node:fs/promises';
import { conectarIsolado } from './lib/isolamento.mjs';

const banco = process.env.AFASA_BANCO_TESTE || 'afasa_referencia';
const client = await conectarIsolado(banco);
try {
    const catalogo = {};
    const consultas = {
        ambiente: "SELECT current_database() AS banco,current_setting('TimeZone') AS fuso,inet_server_addr()::text AS host,inet_server_port() AS porta,current_setting('afasa.validation_id') AS marcador",
        colunas: "SELECT table_name,column_name,ordinal_position,data_type,udt_name,character_maximum_length,numeric_precision,numeric_scale,is_nullable,column_default,is_identity,identity_generation FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position",
        restricoes: "SELECT c.relname AS tabela,con.conname AS nome,con.contype AS tipo,pg_get_constraintdef(con.oid) AS definicao FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname,con.conname",
        indices: "SELECT tablename AS tabela,indexname AS nome,indexdef AS definicao FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname",
        sequencias: "SELECT sequencename,sequenceowner,data_type::text,start_value,min_value,max_value,increment_by,cycle,cache_size,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename"
    };
    for (const [nome, sql] of Object.entries(consultas)) catalogo[nome] = (await client.query(sql)).rows;
    const tabelas = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
    catalogo.registros = [];
    for (const { tablename } of tabelas) {
        const id = '"' + tablename.replaceAll('"', '""') + '"';
        const r = (await client.query(`SELECT count(*)::int AS total,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) AS checksum FROM public.${id} t`)).rows[0];
        catalogo.registros.push({ tabela: tablename, ...r });
    }
    await mkdir('docs/evidencias', { recursive: true });
    const destino = process.env.AFASA_SNAPSHOT || 'docs/evidencias/banco-backup.json';
    await writeFile(destino, JSON.stringify(catalogo, null, 2) + '\n');
    console.log(JSON.stringify({ banco, tabelas: tabelas.length, registros: catalogo.registros.map(({ tabela, total }) => ({ tabela, total })), snapshot: destino }));
} finally { await client.end(); }

