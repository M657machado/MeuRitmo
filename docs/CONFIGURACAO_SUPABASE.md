# Base comercial — configuração Supabase

A branch de autenticação adiciona cadastro, login, recuperação de senha e sincronização do espaço de trabalho. O fluxo só funciona depois de aplicar as migrations e configurar as variáveis públicas do Supabase. Sem essas configurações, o aplicativo continua funcionando localmente.

## 1. Criar o projeto

1. Crie um projeto no Supabase e guarde a senha do banco em um gerenciador seguro.
2. No painel do projeto, abra **SQL Editor** e execute, nesta ordem, os arquivos `supabase/migrations/20261125000100_create_daily_entries.sql`, `supabase/migrations/20261210000100_create_user_workspaces.sql` e `supabase/migrations/20261211000100_create_ai_organize_quota.sql`.
3. Em **Project Settings → API**, copie a Project URL e a chave pública/anon (ou publishable key compatível com o SDK).

## 2. Configurar o ambiente local

1. Copie `.env.example` para `.env.local`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Reinicie o servidor Vite.

A chave anon/publishable é destinada ao cliente. A segurança dos dados depende das políticas RLS da migração. **Nunca** coloque a chave `service_role`, senha do banco ou outro segredo em variáveis `VITE_*`, no navegador ou no Git.

## 3. Configurar autenticação

Configure no Supabase:
- **Authentication → URL Configuration**: Site URL e Redirect URLs. Para desenvolvimento local, inclua `http://localhost:5173`; depois adicione o domínio definitivo de produção.
- **Authentication → Providers → Email**: habilite o provedor e defina se a confirmação de e-mail será obrigatória.
- Revise os modelos de confirmação e recuperação de senha.
- Defina limites contra abuso e política de senha adequada.

Não habilite produção usando URLs provisórias. Se a confirmação de e-mail estiver ativa, a pessoa precisa confirmar o endereço antes do primeiro login.

## Modelo de dados

`public.daily_entries` é a estrutura inicial da versão anterior. A nova tabela `public.user_workspaces` guarda um documento JSON por conta, com tarefas e check-ins. A chave primária `user_id` garante um espaço por usuário. Row Level Security (RLS) exige autenticação e restringe leitura, inclusão, alteração e exclusão a `auth.uid() = user_id`. O código de acesso a essa tabela está em `src/lib/workspaceSync.ts`.

## Fluxo de conta e sincronização

Na branch de implementação:
1. A pessoa cria uma conta ou entra com e-mail e senha; também pode solicitar recuperação de senha.
2. Após o login, o app consulta o espaço de trabalho remoto.
3. Se já houver dados na nuvem, a pessoa escolhe explicitamente entre carregar a cópia remota ou enviar a cópia deste dispositivo.
4. Se ainda não houver espaço remoto, a pessoa confirma o envio dos dados locais.
5. Depois da escolha, alterações são sincronizadas automaticamente após uma pequena pausa.

O app registra qual conta é proprietária dos dados locais neste navegador. Se outra conta entrar no mesmo dispositivo, os dados locais não serão enviados para ela automaticamente. A sincronização usa controle otimista de versão: se outro dispositivo alterar o espaço desde a última leitura, a gravação é interrompida para evitar sobrescrita silenciosa e a pessoa precisa atualizar a leitura.

**Importante:** esta implementação ainda está em revisão numa pull request. Não considere a sincronização validada em produção. Antes de usar dados importantes, mantenha um backup JSON e teste login, confirmação de e-mail, recuperação, troca de conta, dois dispositivos e falhas de rede.


## Organização inteligente com IA

A tela de acolhimento envia o relato para a Edge Function autenticada `organize`. A chave do Gemini fica exclusivamente nos segredos do Supabase; ela nunca deve ser colocada em `VITE_*`, no navegador ou no Git.

1. Instale e autentique o [Supabase CLI](https://supabase.com/docs/guides/cli) no computador.
2. Vincule a pasta do projeto ao projeto Supabase correto: `supabase link --project-ref SEU_PROJECT_REF`.
3. Cadastre a chave do provedor como segredo: `supabase secrets set GEMINI_API_KEY=sua_chave`.
4. Opcionalmente, escolha o modelo habilitado na sua conta: `supabase secrets set GEMINI_MODEL=gemini-2.5-flash`. O padrão pode ser alterado sem expor a chave no cliente.
5. Publique a função: `supabase functions deploy organize`.

A função exige sessão autenticada, valida o usuário no Supabase e limita a entrada a 4.000 caracteres. A migration cria um limite inicial de 10 organizações por conta/dia. A pessoa revisa e seleciona as etapas antes de adicioná-las à lista; o relato não é salvo automaticamente como tarefa.

Se a função retornar erro de configuração, confira **Edge Functions → Secrets** no painel e confirme que a migration de limite diário foi aplicada. Nunca publique a chave Gemini no repositório ou no arquivo `.env.local` do frontend.

## Antes de cobrar

Ainda serão necessários: testes automatizados e manuais, revisão de segurança e RLS, política de privacidade e termos, processo de exclusão de conta e dados, monitoramento, domínio e ambiente de produção. Também será necessário validar conflitos simultâneos em vários dispositivos. Pagamentos só devem entrar depois desses requisitos.
