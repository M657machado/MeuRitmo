# MeuRitmo

Um organizador de rotina gentil e prático: capture tarefas por texto ou voz, organize prioridades e datas e avance uma coisa de cada vez.

## Funcionalidades atuais

- Cadastro, edição, conclusão e exclusão de tarefas.
- Categorias, prioridades e datas.
- Separação de várias ações capturadas no mesmo texto.
- Ditado em português nos navegadores compatíveis, sempre com revisão antes de salvar.
- Visões Hoje (inclui tarefas atrasadas), Próximas, Todas, Concluídas e Modo Começar.
- Identificação visual de tarefas atrasadas para que não fiquem escondidas fora da lista do dia.
- Check-in diário de humor e energia.
- Exportação e restauração de backup JSON para proteger os dados locais.
- Cadastro, login por e-mail e senha e recuperação de senha via Supabase (nesta branch).
- Escolha explícita entre dados locais e dados já existentes na nuvem.
- Sincronização do espaço de trabalho com controle de versão para bloquear sobrescritas silenciosas.

## Executar localmente

```bash
npm install
npm run dev
```

## Dados e backups

Sem configurar e conectar uma conta, tarefas e check-ins ficam somente no armazenamento local do navegador. Depois do login e da escolha explícita de sincronização, o espaço de trabalho também é gravado no Supabase. A cópia local continua sendo mantida; limpar os dados do navegador pode remover essa cópia. Use **Exportar backup** regularmente e guarde o arquivo em local seguro.

A restauração substitui os dados atuais do dispositivo pelos dados do arquivo selecionado. O aplicativo valida o formato do backup e pede confirmação antes de substituir.

A implementação de conta e sincronização está em revisão numa pull request e exige as migrations e variáveis do Supabase descritas em [docs/CONFIGURACAO_SUPABASE.md](docs/CONFIGURACAO_SUPABASE.md). Até que a revisão e os testes sejam concluídos, mantenha backups JSON e não use dados importantes como se a sincronização estivesse validada em produção.

## Próximas etapas antes da comercialização

1. Concluir revisão e testes da autenticação, RLS e sincronização em vários dispositivos.
2. Implementar recorrência, lembretes e notificações com permissões explícitas.
3. Criar testes automatizados para tarefas, backup, autenticação e sincronização.
4. Publicar política de privacidade, termos, exportação e exclusão de conta.
5. Integrar cobrança recorrente somente depois dos testes de segurança e operação.
