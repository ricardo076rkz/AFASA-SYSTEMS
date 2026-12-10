# Refatoração de posts, receitas, notificações e curtidas

## Migração necessária

Em bancos que já receberam a migração 005, aplique somente a 006:

```powershell
npm run db:migrate -- --aplicar --banco=NOME_EXATO_DO_BANCO --versao=006
```

A migração é incremental e idempotente: adiciona `post.titulo varchar(30)` sem alterar posts, fotos, curtidas ou notificações existentes. Não execute `BancoUnico.sql`, seeds ou migrações antigas em um banco já utilizado.

## Fluxos incluídos

- Post comum: título opcional de até 30 caracteres, descrição obrigatória e fotos opcionais; não há campo de categoria na criação.
- Receita: categoria obrigatória escolhida na lista, título opcional de até 30 caracteres, descrição obrigatória e fotos opcionais.
- Comunidade e curso: o sino usa a mesma API, modal, contador e ações de leitura da home.
- Curtidas: o feed consulta `minha-curtida` e `curtidas` para a conta autenticada sempre que monta cada card. A relação `post_curtida` já é persistida em PostgreSQL por `id_post` e `id_perfil`, portanto continua após navegar ou sair e entrar novamente enquanto o post existir.
