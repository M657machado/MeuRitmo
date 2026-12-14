# Plano de validação do MeuRitmo

Este roteiro acompanha a integração das etapas do produto. Marque cada item somente depois de executar o teste no ambiente indicado. Build aprovado não substitui testes de comportamento no navegador nem validação do Supabase.

## 1. Build e integridade do código

- [ ] GitHub Actions conclui `npm run build` sem erros na branch integrada.
- [ ] Aplicativo abre sem erros no console do navegador.
- [ ] Layout utilizável em desktop e celular.
- [ ] Atualizar a página não apaga tarefas nem check-ins locais.

## 2. Organização de tarefas

- [ ] Criar uma tarefa manual com título, categoria, prioridade e data.
- [ ] Criar várias tarefas ditando ou colando uma frase com ações separadas; conferir se a divisão não altera o sentido.
- [ ] Editar uma tarefa e confirmar que nenhuma outra é alterada.
- [ ] Concluir e reabrir uma tarefa; confirmar que somente a selecionada muda.
- [ ] Excluir uma tarefa e cancelar a confirmação; conferir que ela permanece.
- [ ] Testar filtros Hoje, Próximas, Todas, Concluídas e Modo Começar.
- [ ] Confirmar a ordem sugerida para tarefas vencidas, prioridades e datas.
- [ ] Testar ditado em português no Chrome, negar permissão do microfone e testar navegador sem suporte.

## 3. Acolhimento e IA

Pré-requisitos: aplicar as migrations na ordem documentada, configurar URL e chave pública do Supabase no ambiente, definir `GEMINI_API_KEY` como segredo do Supabase e publicar a Edge Function `organize`.

- [ ] Sem login, a organização inteligente informa claramente que é necessário entrar na conta.
- [ ] Com login válido, enviar um relato curto e receber uma resposta em português.
- [ ] Conferir que o plano contém no máximo cinco microtarefas, com títulos claros e estimativas entre 2 e 15 minutos.
- [ ] Revisar e desmarcar etapas; somente as selecionadas devem virar tarefas.
- [ ] Confirmar que o relato original não aparece no histórico nem é salvo como tarefa automaticamente.
- [ ] Testar relato predominantemente emocional: a IA deve acolher sem forçar produtividade ou inventar tarefas.
- [ ] Testar energia baixa: o primeiro passo deve ser simples e curto.
- [ ] Testar texto vazio, texto acima do limite, falha de rede, timeout e indisponibilidade do provedor.
- [ ] Confirmar que a chave Gemini não aparece no código entregue ao navegador, nos arquivos versionados ou no console.
- [ ] Confirmar que a 11ª solicitação da mesma conta no dia é bloqueada pelo limite inicial, sem bloquear tarefas manuais.

Não use relatos reais sensíveis durante a validação inicial. Prefira exemplos fictícios e não inclua senhas, documentos, informações financeiras ou dados de terceiros.

## 4. Conta, nuvem e isolamento

- [ ] Criar conta e confirmar e-mail, se essa opção estiver habilitada.
- [ ] Entrar, sair e recuperar senha.
- [ ] Com dados locais e nuvem vazia, confirmar explicitamente o envio antes da primeira sincronização.
- [ ] Com dados locais e remotos diferentes, testar as duas escolhas e verificar o conjunto preservado.
- [ ] Entrar com uma segunda conta no mesmo navegador; confirmar que dados da primeira conta não são enviados automaticamente.
- [ ] Testar duas contas distintas e confirmar que cada uma só lê e altera seu próprio espaço de trabalho (RLS).
- [ ] Alterar dados em dois dispositivos; confirmar que conflito de versão é informado e não sobrescreve silenciosamente a alteração remota.
- [ ] Simular falha de rede durante leitura e gravação; confirmar que os dados locais permanecem disponíveis.

## 5. Backup e recuperação

- [ ] Exportar backup JSON e conferir que o arquivo é baixado.
- [ ] Restaurar o backup em um perfil de teste do navegador.
- [ ] Tentar restaurar arquivo inválido e arquivo acima do limite; confirmar que os dados atuais não são substituídos.
- [ ] Cancelar a confirmação de restauração e confirmar que nada muda.

## 6. Privacidade, segurança e lançamento

- [ ] Revisar políticas RLS de todas as tabelas e funções SQL expostas.
- [ ] Confirmar que segredos ficam somente no ambiente servidor/Supabase.
- [ ] Definir política de privacidade, termos de uso, canal de suporte e processo de exclusão de conta e dados.
- [ ] Definir domínio, ambiente de produção, monitoramento, limites de uso e procedimento de resposta a incidentes.
- [ ] Validar custos reais e limites do provedor de IA antes de oferecer planos pagos.
- [ ] Fazer teste de aceitação com pessoas voluntárias, com consentimento, sem tratar o aplicativo como serviço clínico.

## Critério para liberar um teste externo

Liberar somente depois que build, tarefas, backup, autenticação, RLS e sincronização estiverem aprovados. A IA só deve ser apresentada como funcional depois de publicada e testada no projeto Supabase correto. Cobrança e lançamento público exigem também revisão jurídica, privacidade, suporte, monitoramento e validação de custos.
