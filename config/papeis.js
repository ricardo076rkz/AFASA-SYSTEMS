// Área escolhida e vínculos são conceitos diferentes. Nunca confiar no navegador.
export const destinos = Object.freeze({
    consumer: '/consumidor/home.html',
    professional: '/profissional/profissional-dashboard.html',
    curator: '/curador/curador-dashboard.html'
});
export function papelDisponivel(papeis, desejado) {
    const campos = { consumer: 'consumidor', professional: 'profissional', curator: 'curador' };
    if (!Object.hasOwn(campos, desejado)) return false;
    return Boolean(papeis.curador || papeis[campos[desejado]]);
}
export function acessosDisponiveis(papeis) {
    return Object.fromEntries(Object.keys(destinos).map(papel => [papel, papelDisponivel(papeis, papel)]));
}
export function papelPadrao(papeis) {
    return papeis.curador ? 'curator' : papeis.profissional ? 'professional' : 'consumer';
}
export function possuiPapel(usuario, papel) {
    // role é sempre recalculado no servidor; papeis reúne os vínculos simultâneos.
    return usuario?.papeis ? papelDisponivel(usuario.papeis, papel) : usuario?.role === papel;
}
