const PREFIXO = 'afasa-estaticos-';
const CACHE = `${PREFIXO}v7`;
const ESTATICOS = new Set([
    '/manifest.webmanifest',
    '/css/principal.css', '/css/base/reset.css', '/css/base/tipografia.css', '/css/base/variaveis.css',
    '/css/componentes/revisao.css', '/css/componentes/acesso.css', '/css/paginas/course.css',
    '/css/componentes/componentes.css', '/css/layout/grade.css',
    '/css/paginas/consumidor.css', '/css/paginas/curador.css', '/css/paginas/profissional.css',
    '/imagens/logo.png', '/imagens/icone-192.png', '/imagens/icone-512.png',
    '/css/paginas/login.css', '/css/paginas/home.css', '/css/paginas/privacidade.css', '/css/componentes/posts.css',
    '/js/posts-fotos.js', '/js/home-busca.js', '/js/notificacoes.js', '/js/privacidade.js',
    '/js/curso-conteudo.js', '/js/meu-espaco.js', '/js/pwa.js', '/js/roteiro.js', '/js/tema.js', '/js/acesso.js', '/js/cliente-http.js', '/js/revisao-conteudos.js'
]);

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...ESTATICOS].map(url => new Request(url, { credentials: 'omit' })))));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(chaves => Promise.all(chaves.filter(chave => chave.startsWith(PREFIXO) && chave !== CACHE).map(chave => caches.delete(chave)))));
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || request.mode === 'navigate' || request.headers.has('authorization') ||
        url.origin !== self.location.origin || url.search || !ESTATICOS.has(url.pathname)) return;
    event.respondWith(caches.open(CACHE).then(async cache => {
        const cached = await cache.match(url.pathname);
        return cached || fetch(request);
    }));
});
