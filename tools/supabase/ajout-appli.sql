-- Appli La Bôve : à coller UNE fois dans Supabase › SQL Editor › New query, puis Run.
-- Ajoute : tournages, tâches, notifications, prénoms de l'équipe, adresse e-mail du château, clés de l'appli.
-- Ne supprime rien. Peut être relancé sans risque.

-- Réglages privés (existe déjà si la partie « Avis » est installée).
create table if not exists public.reglages (cle text primary key, valeur text not null);
alter table public.reglages enable row level security;

-- Prénom affiché pour chaque personne de l'équipe (chacun ne peut changer que ce prénom, rien d'autre).
alter table public.equipe add column if not exists nom text check (char_length(nom) <= 40);
revoke update on public.equipe from authenticated;
grant update (nom) on public.equipe to authenticated;
drop policy if exists equipe_nommer on public.equipe;
create policy equipe_nommer on public.equipe for update to authenticated
  using (public.est_equipe() and (email = lower(auth.jwt() ->> 'email') or public.est_proprietaire()))
  with check (public.est_equipe());

-- Tournages et tâches : une ligne par fiche, réservée à l'équipe.
create table if not exists public.tournages (id text primary key, data jsonb not null, maj timestamptz not null default now());
create table if not exists public.taches    (id text primary key, data jsonb not null, maj timestamptz not null default now());
alter table public.tournages enable row level security;
alter table public.taches    enable row level security;
drop policy if exists tournages_equipe on public.tournages;
create policy tournages_equipe on public.tournages for all to authenticated using (public.est_equipe()) with check (public.est_equipe() and pg_column_size(data) < 60000);
drop policy if exists taches_equipe on public.taches;
create policy taches_equipe on public.taches for all to authenticated using (public.est_equipe()) with check (public.est_equipe() and pg_column_size(data) < 20000);
revoke all on public.tournages, public.taches from anon;
grant select, insert, update, delete on public.tournages, public.taches to authenticated;

-- Notifications : un abonnement par appareil. Chacun ne voit et ne modifie que les siens.
create table if not exists public.abonnements (
  endpoint text primary key check (endpoint ~ '^https://'),
  email    text not null,
  abo      jsonb not null,
  prefs    jsonb not null default '{}',
  appareil text,
  cree     timestamptz not null default now()
);
alter table public.abonnements enable row level security;
drop policy if exists abonnements_miens on public.abonnements;
create policy abonnements_miens on public.abonnements for all to authenticated
  using (public.est_equipe() and email = lower(auth.jwt() ->> 'email'))
  with check (public.est_equipe() and email = lower(auth.jwt() ->> 'email'));
revoke all on public.abonnements from anon;
grant select, insert, update, delete on public.abonnements to authenticated;

-- Notifications déjà envoyées (pour ne jamais envoyer deux fois la même). Réservé au serveur.
create table if not exists public.notifs_envoyees (cle text primary key, le timestamptz not null default now());
alter table public.notifs_envoyees enable row level security;
revoke all on public.notifs_envoyees from anon, authenticated;

-- Adresse e-mail du château (clé « public ») : lisible par les visiteurs, comme l'occupation sans nom.
drop policy if exists etat_lire_public on public.etat;
create policy etat_lire_public on public.etat for select to anon, authenticated using (cle in ('occupation', 'public') or public.est_equipe());

-- Clés de l'appli (jamais visibles des visiteurs) :
--   cle_script : déjà utilisée par le script Google (avis) ; sert aussi à la messagerie et aux rappels.
--   cle_ical   : lien du calendrier à coller dans Airbnb.
insert into public.reglages (cle, valeur) values ('cle_script', replace(gen_random_uuid()::text, '-', '')) on conflict do nothing;
insert into public.reglages (cle, valeur) values ('cle_ical',   replace(gen_random_uuid()::text, '-', '')) on conflict do nothing;
create or replace function public.cle_equipe() returns text
language sql stable security definer set search_path = public as $$
  select case when public.est_equipe() then (select valeur from public.reglages where cle = 'cle_script') end;
$$;
create or replace function public.cle_ical() returns text
language sql stable security definer set search_path = public as $$
  select case when public.est_equipe() then (select valeur from public.reglages where cle = 'cle_ical') end;
$$;
revoke all on function public.cle_equipe(), public.cle_ical() from public;
grant execute on function public.cle_equipe(), public.cle_ical() to authenticated;

-- Facultatif, après l'installation des fonctions « airbnb » et « notifier » : tools/supabase/ajout-automatique.sql
