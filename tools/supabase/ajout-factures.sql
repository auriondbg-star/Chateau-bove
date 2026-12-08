-- Rangement privé des pièces jointes des factures (onglet Finances de l'appli).
-- À coller une fois dans Supabase › SQL Editor, puis « Run ».
-- Seule l'équipe (est_equipe) peut déposer, voir et supprimer ces fichiers.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('factures', 'factures', false, 10485760, array['image/jpeg','image/png','image/heic','image/heif','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists factures_lire on storage.objects;
create policy factures_lire on storage.objects for select to authenticated using (bucket_id = 'factures' and public.est_equipe());
drop policy if exists factures_deposer on storage.objects;
create policy factures_deposer on storage.objects for insert to authenticated with check (bucket_id = 'factures' and public.est_equipe());
drop policy if exists factures_supprimer on storage.objects;
create policy factures_supprimer on storage.objects for delete to authenticated using (bucket_id = 'factures' and public.est_equipe());
