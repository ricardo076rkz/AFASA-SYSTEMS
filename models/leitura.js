import { Transaction } from 'sequelize';
import sequelize from '../config/database.js';

// Todas as consultas de uma leitura composta observam o mesmo estado do banco.
export function leituraConsistente(consultar) {
    return sequelize.transaction({
        isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ
    }, consultar);
}

