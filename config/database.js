import 'dotenv/config';
import { Sequelize } from 'sequelize';

const url = process.env.DATABASE_URL;
const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url || '');
const tls = process.env.PG_TLS;
const ssl = tls === 'false' || process.env.PGSSLMODE === 'disable'
    ? false
    : tls === 'true'
        ? { rejectUnauthorized: true }
        : local || !url
            ? false
            : { rejectUnauthorized: false };

const sequelize = new Sequelize(url || 'postgres://invalido:invalido@127.0.0.1:1/afasa', {
    dialect: 'postgres',
    // Preserva o fuso da conexão pg anterior e das sessões sem informação de fuso.
    keepDefaultTimezone: true,
    dialectOptions: { ssl },
    logging: false
});

export default sequelize;
