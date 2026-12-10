// O projeto original não fornece serviço de e-mail. O responsável deve configurar
// uma função assíncrona enviar({ email, token, expiraEm }) que entregue o token
// por um canal seguro. Não exibir, registrar em log ou retornar o token na API.
// Enquanto não existir essa integração real, a solicitação retorna HTTP 503.
export default { enviar: null };
