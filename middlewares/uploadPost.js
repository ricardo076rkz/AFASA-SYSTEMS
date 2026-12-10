import multer from 'multer';
// Memória limitada a 4 x 2 MB. A gravação das fotos ocorre na transação do post.
export default multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 4, fields: 8, fieldSize: 100 * 1024 } }).array('fotos', 4);
