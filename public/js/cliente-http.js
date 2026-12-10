// Cliente local com fetch nativo. Mantém {data,status} e error.response das telas.
function criarClienteHttp(baseURL) {
    async function solicitar(method, url, body, config = {}) {
        const headers = new Headers(config.headers || {});
        const token = localStorage.getItem('token');
        if (token) headers.set('Authorization', `Bearer ${token}`);
        const formulario = body instanceof FormData;
        if (body !== undefined && !formulario) headers.set('Content-Type', 'application/json');
        if (formulario) headers.delete('Content-Type'); // O navegador inclui o boundary.
        const resposta = await fetch(baseURL + url, {
            method, headers, cache: 'no-store', credentials: 'same-origin',
            body: body === undefined ? undefined : formulario ? body : JSON.stringify(body)
        });
        const tipo = resposta.headers.get('Content-Type') || '';
        const data = config.responseType === 'blob' && resposta.ok ? await resposta.blob()
            : tipo.includes('application/json') ? await resposta.json() : await resposta.text();
        const resultado = { data, status: resposta.status, headers: resposta.headers };
        if (!resposta.ok) {
            const erro = new Error(data?.mensagem || 'Não foi possível concluir a solicitação.');
            erro.response = resultado;
            throw erro;
        }
        return resultado;
    }
    return {
        get: (url, config) => solicitar('GET', url, undefined, config),
        post: (url, body, config) => solicitar('POST', url, body, config),
        put: (url, body, config) => solicitar('PUT', url, body, config),
        delete: (url, config) => solicitar('DELETE', url, config?.data, config)
    };
}
