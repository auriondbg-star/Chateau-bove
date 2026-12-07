-- Appli La Bôve, facultatif : à coller une fois dans Supabase › SQL Editor › New query, puis Run,
-- APRÈS avoir installé les fonctions « airbnb » et « notifier » (voir tools/supabase/INSTALLATION-APPLI.md).
-- 1. Synchronise Airbnb toutes les heures, même quand personne n'ouvre l'appli.
-- 2. Envoie chaque soir (vers 18 h en hiver, 19 h en été) les rappels du lendemain : arrivées, repérages, tâches.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('bove-airbnb', '17 * * * *', $$ select net.http_post(
  url := 'https://ytqmuoutvtpopzuymbhb.supabase.co/functions/v1/airbnb',
  headers := '{"Content-Type":"application/json"}'::jsonb,
  body := jsonb_build_object('action', 'importer', 'cle', (select valeur from public.reglages where cle = 'cle_script'))) $$);
select cron.schedule('bove-rappels', '0 17 * * *', $$ select net.http_post(
  url := 'https://ytqmuoutvtpopzuymbhb.supabase.co/functions/v1/notifier',
  headers := '{"Content-Type":"application/json"}'::jsonb,
  body := jsonb_build_object('action', 'rappels', 'cle', (select valeur from public.reglages where cle = 'cle_script'))) $$);
