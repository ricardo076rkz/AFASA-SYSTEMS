# AFASA SYSTEMS — atualização A–E

Versão baseada integralmente na pasta atual fornecida pelo responsável. Mantém monolito MVC, Node/Express/EJS, Sequelize/PostgreSQL, CORS, URLs `.html`, temas e CSS por página/componente.

Leia [GUIA_ATUALIZACAO_A_E.md](GUIA_ATUALIZACAO_A_E.md) para instalar, aplicar somente a migração incremental necessária, verificar os fluxos e repetir os testes.

```powershell
npm ci
# Configure seu .env privado antes dos comandos seguintes.
npm run db:info
npm run db:migrate -- --aplicar --banco=NOME_EXATO_DO_BANCO --versao=006
npm test
npm start
```

A 006 pressupõe as alterações 000–005 presentes e acrescenta apenas `post.titulo` opcional (até 30 caracteres). Valide primeiro em uma cópia. Não recrie tabelas nem reaplique seeds/scripts históricos. O servidor não migra automaticamente.

Esta versão implementa seletor compacto de login, busca real e categorias de postagem, notificações por conta e preferência persistente, fotos em posts e Privacidade com alteração de senha. Cada abertura de aula conta, inclusive repetida, com um aviso ao ultrapassar 10.

Relatório: [docs/ATUALIZACAO-A-E.md](docs/ATUALIZACAO-A-E.md). Arquivos: [docs/ARQUIVOS-A-E.md](docs/ARQUIVOS-A-E.md). Resultados desta execução: `docs/evidencias/escopo-a-e/`. Documentação anterior permanece como histórico.
