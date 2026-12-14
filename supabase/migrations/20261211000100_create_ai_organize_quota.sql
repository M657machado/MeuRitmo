-- Limite diário por conta para proteger custos da organização com IA.
create table if not exists public.ai_organize_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (timezone('utc', now())::date),
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table public.ai_organize_usage enable row level security;

create or replace function public.consume_ai_organize_quota(p_daily_limit integer default 10)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_count integer;
begin
  if auth.uid() is null then
    return false;
  end if;

  insert into public.ai_organize_usage (user_id, usage_date, request_count)
  values (auth.uid(), timezone('utc', now())::date, 1)
  on conflict (user_id, usage_date)
  do update set request_count = public.ai_organize_usage.request_count + 1
    where public.ai_organize_usage.request_count < greatest(1, least(p_daily_limit, 50))
  returning request_count into updated_count;

  return updated_count is not null;
end;
$$;

revoke all on function public.consume_ai_organize_quota(integer) from public;
grant execute on function public.consume_ai_organize_quota(integer) to authenticated;
