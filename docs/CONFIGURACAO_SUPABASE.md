# Base comercial — configuração Supabase

Esta etapa prepara a infraestrutura para contas e sincronização. A aplicação continua funcionando localmente enquanto as variáveis Supabase não forem configuradas; nenhum dado do diário é enviado para a nuvem nesta etapa.

## 1. Criar o projeto

1. Crie um projeto no Supabase e guarde a senha do banco em um gerenciador seguro.
2. No painel do projeto, abra **SQL Editor** e execute, nesta ordem, os arquivos `supabase/migrations/20261125000100_create_daily_entries.sql` e `supabase/migrations/20261210000100_create_user_workspaces.sql`.
3. Em **Project Settings → API**, copie a Project URL e a chave pública/anon (ou publishable key compatível com o SDK).

## 2. Configurar o ambiente local

1. Copie `.env.example` para `.env.local`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Reinicie o servidor Vite.

A chave anon/publishable é destinada ao cliente. A segurança dos dados depende das políticas RLS da migração. **Nunca** coloque a chave `service_role`, senha do banco ou outro segredo em variáveis `VITE_*`, no navegador ou no Git.

## 3. Configurar autenticação

Antes de liberar cadastro público, configure no Supabase:
- Site URL e Redirect URLs para os domínios reais de desenvolvimento e produção.
- Confirmação de e-mail e modelos de e-mail.
- Provedor de e-mail transacional adequado para produção.
- Política de senha e proteção contra abuso.

Não habilite produção usando URLs provisórias.

## Modelo de dados

`public.daily_entries` é a estrutura inicial da versão anterior. A nova tabela `public.user_workspaces` guarda um documento JSON por conta, com tarefas e check-ins. A chave primária `user_id` garante um espaço por usuário. Row Level Security (RLS) exige autenticação e restringe leitura, inclusão, alteração e exclusão a `auth.uid() = user_id`. O código de acesso a essa tabela está em `src/lib/workspaceSync.ts`.

## Migração dos dados locais

A sincronização automática e a migração do LocalStorage para a nuvem **ainda não estão ativadas na interface**. A migration e as funções de acesso ao espaço de trabalho estão preparadas, mas não conecte o app a uma conta real nem apague os dados locais até concluirmos o fluxo de autenticação, a escolha entre dados locais e da nuvem e os testes. Não conecte o app a uma conta real nem apague os dados locais até implementarmos e testarmos a importação, a resolução de conflitos e o backup de segurança.

## Antes de cobrar

Ainda serão necessários: fluxo completo de autenticação e recuperação de conta, sincronização com tratamento de falhas, testes automatizados e manuais, política de privacidade e termos revisados, processo de exclusão/exportação de dados, monitoramento, domínio e ambiente de produção. Pagamentos só devem entrar depois desses requisitos.
