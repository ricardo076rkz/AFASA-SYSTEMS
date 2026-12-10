import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import api from './routes/api.js';
import web from './routes/web.js';
import { registrarErro } from './config/erros.js';

const arquivo = fileURLToPath(import.meta.url);
const __dirname = path.dirname(arquivo);

if (!process.env.JWT_SECRET) {
    console.error('Defina JWT_SECRET no arquivo .env antes de iniciar o servidor.');
    process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', api);
app.use(web);
app.use('/api', (req, res) => res.status(404).json({ status: 'erro', mensagem: 'Endpoint não encontrado.' }));
app.use((erro, req, res, next) => {
    if (res.headersSent) return next(erro);
    const codigo = erro.parent?.code || erro.original?.code || erro.code;
    if (codigo === 'LIMIT_FILE_SIZE') return res.status(413).json({ status: 'erro', mensagem: 'Arquivo acima do limite permitido.' });
    if (erro.name === 'MulterError' || erro.status === 400 || ['22P02', '22007', '22015', '22001', '23514', '23502'].includes(codigo)) return res.status(400).json({ status: 'erro', mensagem: 'Dados inválidos.' });
    if (['23503', '23505'].includes(codigo)) return res.status(409).json({ status: 'erro', mensagem: 'Conflito com registros vinculados ou existentes.' });
    registrarErro('Erro na requisição:', erro);
    res.status(500).json({ status: 'erro', mensagem: 'Erro interno do servidor.' });
});

const PORTA = process.env.PORT || 3000;
if (process.argv[1] && path.resolve(process.argv[1]) === arquivo) app.listen(PORTA, process.env.HOST, () => console.log('Servidor rodando em http://localhost:' + PORTA));
export default app;
