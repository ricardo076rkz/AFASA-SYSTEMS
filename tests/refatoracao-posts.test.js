import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ler = arquivo => readFile(new URL(arquivo, import.meta.url), 'utf8');

test('formulários distinguem post comum e receita', async () => {
    const [post, receita] = await Promise.all([
        ler('../views/consumidor/create-post.ejs'),
        ler('../views/profissional/criar-receita.ejs')
    ]);
    assert.match(post, /id="post-titulo"[^>]*maxlength="30"/);
    assert.doesNotMatch(post, /id="post-categoria"/);
    assert.match(receita, /id="receita-categoria"/);
    assert.match(receita, /id="receita-titulo"[^>]*maxlength="30"/);
    assert.match(receita, /id="post-fotos"/);
});

test('notificações e curtidas usam o estado persistente da API', async () => {
    const [community, course, roteiro, migration] = await Promise.all([
        ler('../views/consumidor/community.ejs'),
        ler('../views/consumidor/course.ejs'),
        ler('../public/js/roteiro.js'),
        ler('../BancoDeDados/migrations/006_posts_titulo.sql')
    ]);
    for (const html of [community, course]) {
        assert.match(html, /notifications-modal/);
        assert.match(html, /notificacoes\.js\?v=006/);
    }
    assert.match(roteiro, /posts\/\$\{id\}\/minha-curtida/);
    assert.match(roteiro, /posts\/\$\{id\}\/curtidas/);
    assert.match(migration, /ADD COLUMN IF NOT EXISTS titulo varchar\(30\)/);
});
