# AFASA SYSTEMS — correções de manutenção de conteúdos

Esta versão parte de **AFASA-SYSTEMS-ajustes-regras-1-a-6.zip**, a última entrega, e corrige os sete pontos relatados. Use a pasta completa desta versão.

## 1. Atualizar e executar

1. Faça um backup do banco em uso pelo pgAdmin. Extraia este ZIP em outra pasta e abra **AFASA-SYSTEMS** no VS Code.
2. Na pasta que contém `package.json`, execute `npm ci`.
3. Copie o seu `.env` privado do projeto anterior para esta pasta, ou configure-o a partir de `.env.example`. Mantenha PostgreSQL e o banco correto em `DATABASE_URL`. Para o banco local sem TLS, use `PG_TLS=false`. Preserve seu `JWT_SECRET` privado. O ZIP não contém credenciais nem `node_modules`.
4. Execute `npm run db:info` e confira host, porta e nome do banco antes de qualquer migração.
5. Valide a migração numa cópia do banco. Se o banco já recebeu **000, 001, 002 e 003**, aplique **somente 004**:

```bash
npm run db:migrate -- --aplicar --banco=NOME_EXATO_DO_BANCO --versao=004
```

Substitua `NOME_EXATO_DO_BANCO` pelo nome mostrado em `db:info`. A migração altera o banco existente; **não é outro banco para adicionar**. Se estiver usando um banco que recebeu apenas 000, 001 e 002, aplique primeiro a 003 com `--versao=003` e depois a 004. Não reaplique 000, 001 ou 002 indiscriminadamente.

Se preferir executar pelo pgAdmin, abra o Query Tool do banco correto e execute o arquivo inteiro `BancoDeDados/migrations/004_revisao_aulas.sql`. Escolha terminal ou pgAdmin; não precisa executar pelos dois. O servidor não aplica migrações automaticamente.

6. Depois de validar na cópia, aplique a mesma migração no banco que será usado pela aplicação, conferindo novamente o destino.
7. Execute:

```bash
npm test
npm start
```

8. Abra o endereço exibido pelo servidor, normalmente `http://localhost:3000` se `PORT=3000`. Faça novo login e recarregue com `Ctrl+Shift+R` para carregar os scripts atualizados.

Não é necessário criar contas novas para conservar seus dados e vínculos. Nenhuma dependência foi atualizada.

## 2. Como ficaram as sete correções

| Solicitação | Comportamento desta versão |
| --- | --- |
| Material em publicação aprovada | Adicionar, editar ou excluir material mantém o curso e a aula já aprovados disponíveis. Material de curso/aula aprovados fica disponível imediatamente a usuários autenticados. |
| Editar aulas e materiais | No seu Perfil ou painel Profissional, clique no seu curso e use **Editar aula**, **Editar material** ou **Adicionar/editar meus materiais**. Não precisa recriar o curso. |
| Controles somente para o dono | A API compara a autoria com o perfil da sessão. Outro profissional ou curador não recebe os controles e não consegue escrever nem abrir o editor de outro autor por URL. |
| Meu conteúdo no painel | O painel profissional mostra todos os seus cursos: aprovados, legados, pendentes e rejeitados. Mostra o motivo da última avaliação quando houver. O curso rejeitado pode ser corrigido ou excluído pelo autor. |
| Fila de curadoria por perfil | Fila inicial de cursos nunca avaliados é compartilhada. Após a primeira decisão, histórico e retornos ficam com o curador que avaliou. Outro curador não pode decidir pelo responsável. |
| Excluir comentário | Na comunidade, clique em **Ver comentários**. **Excluir comentário** aparece para quem escreveu o comentário e para o dono da publicação. A confirmação também é validada no servidor. |
| Posição dos botões | Nos painéis Profissional e Curador, **Sair** fica à direita e a alternância de áreas fica centralizada. Em celular, Sair permanece à direita e os links ficam centralizados na linha seguinte. |

**Uma aula nova ainda exige aprovação.** Criá-la dentro de um curso aprovado não oculta o curso nem as aulas anteriores. Só a aula nova e seus materiais aguardam o curador. Eles ficam acessíveis na prévia privada da autoria e da curadoria; não aparecem nas telas normais, nos favoritos ou no progresso antes da aprovação.

Editar uma aula já aprovada conserva a aprovação. Material ligado a aula pendente ou rejeitada permanece privado. Corrigir a aula rejeitada ou seus materiais a devolve para análise, sem retirar do ar o restante já aprovado.

A curadoria continua no mesmo fluxo existente de cursos: quando o curso já é público, a decisão desse fluxo se aplica apenas às suas aulas pendentes. O histórico identifica **curso** ou **novas aulas**. Não foi criada uma fila independente para cada tipo de material.

Se o responsável por uma avaliação tiver o papel de curador revogado pelo administrador no pgAdmin, as pendências deixam de ficar presas à conta revogada e voltam à fila compartilhada. O histórico permanece. A proteção para manter pelo menos um curador ativo continua no banco, inclusive sob concorrência.

## 3. O que a migração 004 altera

- Acrescenta `aula.status_publicacao`, porque o estado do curso sozinho não permitia manter aulas aprovadas e ocultar apenas uma nova aula.
- Inicializa aulas existentes com o estado atual de seu curso. Conteúdo **Legado** continua Legado; não inventa aprovação nem curador.
- Aulas novas começam como **Pendente**.
- Acrescenta `avaliacao_curso.escopo` para diferenciar revisão do curso e revisão de novas aulas no mesmo histórico.
- Não cria tabelas, não recria registros, não limpa dados e não reinicia sequências.

A cópia do banco analisada tinha 12 cursos: 11 Legado e 1 Aprovado. Suas 13 aulas ficaram 11 Legado e 2 Aprovado. Não foi encontrado curso Pendente cuja última avaliação fosse Aprovado. A migração não aprova conteúdos pendentes antigos de forma automática: sem um estado histórico por aula, não seria possível distinguir uma aula nova nunca avaliada de uma aula anteriormente aprovada.

## 4. Como conferir na interface

1. Entre como profissional, abra seu painel e clique em um curso aprovado. Edite uma aula e adicione um material. Confira que o curso e as aulas já aprovadas continuam nas telas normais e que o material está disponível.
2. No mesmo curso, crie uma aula nova. Confira na prévia privada que ela está Pendente. Em outra conta, confira que o curso e as aulas antigas aparecem, mas a aula nova não.
3. Entre com o curador responsável e confira a pendência **Novas aulas**. Examine e aprove. A nova aula deve aparecer na tela normal, sem precisar aprovar novamente o curso.
4. Confira um curso rejeitado no painel do autor: motivo da avaliação, edição de aulas/materiais e exclusão do curso.
5. Com outro profissional ou curador que não seja o autor, confira que não há controles de edição na prévia e que `/profissional/materiais-curso.html?id=ID_DO_CURSO` é bloqueada.
6. Com dois curadores, confira que o curso novo sem decisão aparece para ambos; depois da primeira decisão, o histórico e os retornos ficam somente com quem decidiu.
7. Na comunidade, crie um comentário em uma publicação de outra conta. Confira a exclusão pelo autor do comentário e pelo dono da publicação. Uma terceira conta não recebe essa opção.
8. Confira Sair à direita e alternância centralizada nos dois painéis, inclusive na largura de celular.

## 5. Verificações executadas

| Verificação | Resultado da última execução |
| --- | --- |
| `npm test` | 132 testes com simulações aprovados |
| API com PostgreSQL real | 85 cenários aprovados, 272 requisições executadas |
| Chrome com perfil temporário | 64 cenários aprovados, sem exceções JavaScript nas páginas verificadas |
| Último curador e revogações concorrentes | 10 cenários aprovados, READ COMMITTED e REPEATABLE READ |
| Integridade dos registros anteriores | 470 registros de 29 tabelas preservados; comparação por contagem e MD5 |
| Migração 004 | Aplicada e reaplicada na cópia local; dados anteriores preservados |

A última execução de cada bateria acima terminou sem falhas. Os testes usaram contas identificáveis de ensaio e removeram somente os IDs que criaram. O banco de uso habitual foi consultado para cópia e comparação; a migração e as escritas da aplicação ocorreram na cópia **afasa_escopo_manutencao_20261206**. As sequências da cópia avançaram normalmente.

Relatório técnico: `docs/MANUTENCAO-CONTEUDOS.md`. Arquivos alterados: `docs/ARQUIVOS-MANUTENCAO.md`. Resultados: `docs/evidencias/manutencao-conteudos/`. O relatório também registra a verificação de extração e execução do ZIP.

### Repetir os testes reais

Aponte o `.env` para uma **cópia local** cujo nome comece com `afasa_escopo_` ou `afasa_teste_`, aplique as migrações necessárias e execute uma bateria por vez:

```powershell
$env:AFASA_TESTE_BANCO='NOME_EXATO_DA_COPIA'
npm run test:novos
npm run test:browser
npm run test:concorrencia
```

O teste do navegador usa Chrome instalado; `AFASA_CHROME_PATH` pode indicar seu executável. O teste de concorrência exige CREATEDB e cria/remove somente um banco vazio de nome aleatório próprio. Esses requisitos pertencem aos testes isolados e não são necessários para executar a aplicação. No ambiente gerenciado desta validação, foi usado `AFASA_CHROME_SEM_SANDBOX=SIM` somente para o Chrome de ensaio.

## 6. Limites e retorno

A instalação e a atualização real da PWA continuam pendentes de comprovação; os testes simulados do service worker passaram. Permanecem fora deste escopo o envio de recuperação de senha por e-mail, a definição de ganhos/monetização e outras partes demonstrativas documentadas anteriormente. Os alertas de dependências da entrega anterior não foram corrigidos nem reavaliados por um novo audit nesta rodada.

Não há decisão de negócio pendente para os sete itens: foram implementadas a fila inicial compartilhada com retornos por avaliador e a exclusão de comentários pelo autor ou dono da publicação, conforme suas respostas. A aplicação da migração no banco habitual e sua conferência local ficam sob responsabilidade de quem administra esse banco.

Para retornar ao código anterior, pare o servidor e utilize a pasta anterior com seu `.env` privado. As duas colunas adicionais são compatíveis com o código antigo e não precisam ser apagadas. Enquanto a versão anterior estiver em execução, ela voltará ao comportamento antigo de revisão. Para desfazer também dados produzidos após a atualização, analise/restaure primeiro o backup em outra cópia, sem sobrescrever indiscriminadamente o banco habitual.

Não houve push, merge, publicação no GitHub nem alteração no Render/produção. Não há declaração de conclusão de funcionalidades fora deste escopo.
