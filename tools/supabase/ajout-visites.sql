-- Visites du site : un simple compteur par jour, sans cookie, sans adresse IP, sans rien qui identifie un visiteur.
-- À coller une fois dans Supabase › SQL Editor › New query, puis Run.
create table if not exists public.visites (
  jour   date not null,
  langue text not null check (langue in ('fr','en','es')),
  source text not null check (source in ('google','airbnb','reseaux','direct','autre')),
  n      int  not null default 0,
  primary key (jour, langue, source)
);
alter table public.visites enable row level security;
revoke all on public.visites from anon, authenticated;
grant select on public.visites to authenticated;
drop policy if exists visites_lire on public.visites;
create policy visites_lire on public.visites for select to authenticated using (public.est_equipe());

-- Appelée par le site à la première page vue d'une visite (une fois par onglet ouvert).
create or replace function public.visite_compter(p_langue text, p_source text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_langue not in ('fr','en','es') then p_langue := 'fr'; end if;
  if p_source not in ('google','airbnb','reseaux','direct','autre') then p_source := 'autre'; end if;
  insert into public.visites (jour, langue, source, n)
  values ((now() at time zone 'Europe/Paris')::date, p_langue, p_source, 1)
  on conflict (jour, langue, source) do update set n = public.visites.n + 1;
end $$;
revoke all on function public.visite_compter(text, text) from public;
grant execute on function public.visite_compter(text, text) to anon, authenticated;
