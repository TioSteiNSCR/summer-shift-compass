-- =====================================================================
-- Controle de Extras · CBMPB Operação Verão
-- Configuração do banco para o LOGIN PROTEGIDO.
--
-- Como usar: no painel do Supabase, abra "SQL Editor", cole este arquivo
-- inteiro e clique em "Run". Pode rodar mais de uma vez sem problema.
-- Ele não apaga nenhuma linha das suas tabelas.
--
-- O que ele faz:
--   1. Liga cada militar à conta de login dele (coluna "id" em users).
--   2. Cada militar só cria, altera e apaga os PRÓPRIOS dados.
--   3. Militares logados enxergam a escala dos colegas (nome, ala, início
--      do ciclo, extras e permutas) para o "Escalados do Dia" e as
--      permutas. A meta financeira NÃO fica visível para os colegas.
--   4. Quem não está logado não enxerga nada.
-- =====================================================================

-- ---------- 1. Colunas novas ----------------------------------------
alter table public.users   add column if not exists id uuid references auth.users (id) on delete cascade;
alter table public.users   add column if not exists ciclo text not null default '4';
-- O PIN passa a ser guardado pelo login do Supabase; esta coluna deixa de ser usada.
alter table public.users   alter column senha_hash drop not null;
alter table public.extras  add column if not exists user_id uuid default auth.uid();

create unique index if not exists users_id_key            on public.users (id);
create unique index if not exists users_matricula_key     on public.users (matricula);
create index        if not exists extras_user_id_idx      on public.extras (user_id);
create index        if not exists extras_matricula_idx    on public.extras (matricula);
create index        if not exists extras_data_idx         on public.extras (data);
create index        if not exists permutas_solicitante_idx on public.permutas (matricula_solicitante);
create index        if not exists permutas_destino_idx     on public.permutas (matricula_destino);

-- ---------- 2. Função: matrícula de quem está logado -----------------
create or replace function public.minha_matricula()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select matricula::text from public.users where id = auth.uid()
$$;

revoke all on function public.minha_matricula() from public, anon;
grant execute on function public.minha_matricula() to authenticated;

-- A meta financeira só é lida pelo próprio militar.
create or replace function public.minha_meta()
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select meta_financeira::numeric from public.users where id = auth.uid()
$$;

revoke all on function public.minha_meta() from public, anon;
grant execute on function public.minha_meta() to authenticated;

-- ---------- 3. Permissões de acesso ----------------------------------
revoke all on public.users, public.extras, public.permutas from anon, authenticated;

-- users: colegas veem só os dados de escala; a meta financeira fica de fora.
grant select (id, matricula, nome_guerra, ala, data_inicio_ciclo, ciclo) on public.users to authenticated;
grant insert (id, matricula, nome_guerra, ala, data_inicio_ciclo, ciclo, meta_financeira) on public.users to authenticated;
grant update (nome_guerra, ala, data_inicio_ciclo, ciclo, meta_financeira) on public.users to authenticated;

grant select, insert, update, delete on public.extras to authenticated;

grant select, insert, delete on public.permutas to authenticated;
grant update (status) on public.permutas to authenticated;

grant all on public.users, public.extras, public.permutas to service_role;

alter table public.users    enable row level security;
alter table public.extras   enable row level security;
alter table public.permutas enable row level security;

-- ---------- 4. Regras: users -----------------------------------------
drop policy if exists "militares logados veem a escala dos colegas" on public.users;
create policy "militares logados veem a escala dos colegas" on public.users
  for select to authenticated using (true);

drop policy if exists "militar cria o proprio cadastro" on public.users;
create policy "militar cria o proprio cadastro" on public.users
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "militar altera o proprio cadastro" on public.users;
create policy "militar altera o proprio cadastro" on public.users
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- 5. Regras: extras ----------------------------------------
drop policy if exists "militares logados veem os extras" on public.extras;
create policy "militares logados veem os extras" on public.extras
  for select to authenticated using (true);

drop policy if exists "militar cria os proprios extras" on public.extras;
create policy "militar cria os proprios extras" on public.extras
  for insert to authenticated
  with check (user_id = auth.uid() and matricula::text = public.minha_matricula());

drop policy if exists "militar altera os proprios extras" on public.extras;
create policy "militar altera os proprios extras" on public.extras
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and matricula::text = public.minha_matricula());

drop policy if exists "militar apaga os proprios extras" on public.extras;
create policy "militar apaga os proprios extras" on public.extras
  for delete to authenticated using (user_id = auth.uid());

-- ---------- 6. Regras: permutas --------------------------------------
drop policy if exists "militares logados veem as permutas" on public.permutas;
create policy "militares logados veem as permutas" on public.permutas
  for select to authenticated using (true);

-- Só quem pede cria a permuta, sempre como pendente e nunca consigo mesmo.
drop policy if exists "solicitante cria a permuta" on public.permutas;
create policy "solicitante cria a permuta" on public.permutas
  for insert to authenticated
  with check (
    matricula_solicitante::text = public.minha_matricula()
    and matricula_destino::text <> public.minha_matricula()
    and status = 'pendente'
  );

-- Só o militar de destino responde, e só enquanto estiver pendente.
drop policy if exists "destino aceita ou recusa" on public.permutas;
create policy "destino aceita ou recusa" on public.permutas
  for update to authenticated
  using (matricula_destino::text = public.minha_matricula() and status = 'pendente')
  with check (matricula_destino::text = public.minha_matricula() and status in ('aceita', 'recusada'));

-- Quem pediu pode cancelar enquanto ninguém respondeu.
drop policy if exists "solicitante cancela permuta pendente" on public.permutas;
create policy "solicitante cancela permuta pendente" on public.permutas
  for delete to authenticated
  using (matricula_solicitante::text = public.minha_matricula() and status = 'pendente');

-- Atualiza o que o aplicativo enxerga do banco.
notify pgrst, 'reload schema';
