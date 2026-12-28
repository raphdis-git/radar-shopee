-- Primeiro configure os dois nomes no Vault. Não inclua o App Secret aqui.
do $$
begin
 if not exists (select 1 from vault.decrypted_secrets where name='radar_project_url' and decrypted_secret ~ '^https://[a-z0-9-]+\.supabase\.co$')
 or not exists (select 1 from vault.decrypted_secrets where name='radar_cron_token' and length(decrypted_secret)>=32)
 then raise exception 'Verifique radar_project_url e radar_cron_token no Vault'; end if;
end $$;
select cron.schedule('radar-ofertas-shopee','45 9 * * *',$job$
 select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='radar_project_url') || '/functions/v1/shopee-ofertas',
  headers := jsonb_build_object('Content-Type','application/json','x-radar-cron',(select decrypted_secret from vault.decrypted_secrets where name='radar_cron_token')),
  body := '{}'::jsonb, timeout_milliseconds := 25000
 );
$job$);
