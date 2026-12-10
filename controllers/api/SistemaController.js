import * as Model from '../../models/Sistema.js';

async function teste(req, res) {
    try {
        const resultado = await Model.agora();
        res.json({ status: 'conectado', hora: resultado.rows[0].agora });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ status: 'erro', mensagem: erro.message });

    }
}

export { teste };
