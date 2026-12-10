import { inflateSync } from 'node:zlib';
function invalida() { const e = Error('Envie fotos JPG, PNG ou WebP válidas, com até 2 MB cada.'); e.status = 400; throw e; }
function dimensoes(w, h) { if (!w || !h || w * h > 16000000 || w > 16384 || h > 16384) invalida(); }
function validar(f) {
    const b = f.buffer; if (!b?.length || b.length > 2097152) invalida();
    if (f.mimetype === 'image/png') {
        if (b.length < 45 || !b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) invalida();
        let offset = 8, header = false, fim = false, partes = [];
        while (offset + 12 <= b.length) {
            const n = b.readUInt32BE(offset), t = b.toString('ascii', offset + 4, offset + 8); if (n > b.length - offset - 12) invalida();
            if (!header) { if (t !== 'IHDR' || n !== 13) invalida(); dimensoes(b.readUInt32BE(offset + 8), b.readUInt32BE(offset + 12)); header = true; }
            if (t === 'IDAT') partes.push(b.subarray(offset + 8, offset + 8 + n)); offset += 12 + n;
            if (t === 'IEND') { if (n || offset !== b.length) invalida(); fim = true; break; }
        }
        if (!fim || !partes.length) invalida(); try { if (!inflateSync(Buffer.concat(partes), { maxOutputLength: 128 * 1024 * 1024 }).length) invalida(); } catch { invalida(); }
    } else if (f.mimetype === 'image/jpeg') {
        if (b.length < 20 || b[0] !== 255 || b[1] !== 216 || b[b.length - 2] !== 255 || b[b.length - 1] !== 217) invalida();
        let i = 2, frame = false, scan = false; while (i + 4 < b.length) { if (b[i++] !== 255) invalida(); while (b[i] === 255) i++; const marker = b[i++]; if (marker === 218) { scan = true; break; } const n = b.readUInt16BE(i); if (n < 2 || i + n > b.length) invalida(); if ([192, 193, 194].includes(marker)) { if (n < 8) invalida(); dimensoes(b.readUInt16BE(i + 5), b.readUInt16BE(i + 3)); frame = true; } i += n; } if (!frame || !scan || i + 8 >= b.length) invalida();
    } else if (f.mimetype === 'image/webp') {
        if (b.length < 25 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP' || b.readUInt32LE(4) + 8 !== b.length) invalida();
        let i = 12, imagem = false; while (i + 8 <= b.length) { const n = b.readUInt32LE(i + 4), t = b.toString('ascii', i, i + 4); if (n > b.length - i - 8) invalida(); if (t === 'VP8 ') { if (n < 10 || b[i + 11] !== 157 || b[i + 12] !== 1 || b[i + 13] !== 42) invalida(); dimensoes(b.readUInt16LE(i + 14) & 16383, b.readUInt16LE(i + 16) & 16383); imagem = true; } if (t === 'VP8L') { if (n < 5 || b[i + 8] !== 47) invalida(); const v = b.readUInt32LE(i + 9); dimensoes((v & 16383) + 1, ((v >>> 14) & 16383) + 1); imagem = true; } i += 8 + n + (n % 2); } if (!imagem || i !== b.length) invalida();
    } else invalida();
}
export function dadosPost(req) {
    const fotos = req.files || []; if (fotos.length > 4) invalida(); fotos.forEach(f => { try { validar(f); } catch { invalida(); } });
    const titulo = req.body?.titulo; if (titulo !== undefined && (typeof titulo !== 'string' || titulo.trim().length > 30)) throw Object.assign(Error('Título deve ter até 30 caracteres.'), { status: 400 });
    const categoria = req.body?.categoria; if (categoria !== undefined && (typeof categoria !== 'string' || categoria.trim().length > 100)) throw Object.assign(Error('Categoria deve ter até 100 caracteres.'), { status: 400 });
    let remover = req.body?.removerFotos ?? []; if (typeof remover === 'string') { try { remover = JSON.parse(remover); } catch { remover = null; } }
    if (!Array.isArray(remover) || remover.length > 4 || remover.some(id => !Number.isInteger(id) || id <= 0)) throw Object.assign(Error('Seleção de fotos inválida.'), { status: 400 });
    return { fotos, titulo: titulo?.trim(), categoria: categoria?.trim(), remover: [...new Set(remover)] };
}
