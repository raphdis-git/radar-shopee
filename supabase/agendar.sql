-- Habilite Cron no painel. Rode com a conta administrativa do SQL Editor.
select public.radar_selecionar();
select cron.schedule('radar-selecao-diaria', '0 10 * * *', 'select public.radar_selecionar()');
