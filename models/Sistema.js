import sequelize from '../config/database.js';
import { QueryTypes } from 'sequelize';
import { resultado } from './entidades.js';
// Exceção: consulta escalar sem tabela para preservar o relógio do PostgreSQL.
export async function agora() { return resultado(await sequelize.query('SELECT NOW() AS agora', { type: QueryTypes.SELECT })); }
