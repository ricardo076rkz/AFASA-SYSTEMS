// Registra a categoria da falha sem imprimir SQL, parâmetros, senhas ou tokens.
export function registrarErro(contexto, erro) {
    console.error(contexto, {
        tipo: erro?.name || 'Erro',
        codigo: erro?.parent?.code || erro?.original?.code || erro?.code || 'SEM_CODIGO'
    });
}

