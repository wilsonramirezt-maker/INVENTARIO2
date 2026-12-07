-- Ejecuta este script en el SQL Editor de tu proyecto Supabase
-- para crear la tabla de almacenamiento y sincronización en la nube.

create table if not exists public.app_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Habilitar acceso desde la aplicación web (puedes restringirlo luego con políticas RLS)
alter table public.app_state enable row level security;

create policy "Acceso total app_state"
  on public.app_state
  for all
  using (true)
  with check (true);
