CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT cron.schedule(
  'anonimate-purge-expired',
  '* * * * *',
  $$ SELECT public.purge_expired_conversations(); $$
);