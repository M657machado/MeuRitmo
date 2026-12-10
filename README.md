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

## Executar localmente

```bash
npm install
npm run dev
```

## Dados e backups

Nesta versão, tarefas e check-ins ficam no armazenamento local do navegador e neste dispositivo. Limpar os dados do navegador ou trocar de dispositivo pode apagar ou tornar os registros indisponíveis. Use **Exportar backup** regularmente e guarde o arquivo em local seguro.

A restauração substitui os dados atuais do dispositivo pelos dados do arquivo selecionado. O aplicativo valida o formato do backup e pede confirmação antes de substituir.

O projeto ainda não oferece login nem sincronização efetiva com Supabase. Não trate esta versão como armazenamento em nuvem nem use dados de terceiros em testes.

## Próximas etapas antes da comercialização

1. Implementar autenticação e sincronização Supabase com isolamento por usuário.
2. Migrar os dados locais com confirmação, backup e tratamento de conflitos.
3. Implementar recorrência, lembretes e notificações com permissões explícitas.
4. Criar testes automatizados para regras de tarefas, backup e sincronização.
5. Publicar política de privacidade, termos, exportação e exclusão de conta.
6. Integrar cobrança recorrente somente depois dos testes de segurança e operação.
