
-- Extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================
-- conversations
-- =========================
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  duration_seconds integer NOT NULL,
  channel text NOT NULL DEFAULT 'email',
  status text NOT NULL DEFAULT 'pending',
  delivery_status text NOT NULL DEFAULT 'queued',
  participant_count integer NOT NULL DEFAULT 0,
  invite_recipient_hash text,
  sender_ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  expires_at timestamptz,
  destroyed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_conversations_token ON public.conversations(token);
CREATE INDEX IF NOT EXISTS idx_conversations_expires_at ON public.conversations(expires_at);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations public read" ON public.conversations;
CREATE POLICY "conversations public read"
  ON public.conversations FOR SELECT
  USING (true);

-- =========================
-- participants
-- =========================
CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  anon_label text NOT NULL,
  session_token_hash text NOT NULL,
  ip_hash text,
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_participants_conversation ON public.participants(conversation_id);

ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
-- No public policies: only service role accesses participants.

-- =========================
-- chat_messages
-- =========================
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_label text NOT NULL,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON public.chat_messages(conversation_id, created_at);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_messages public stream" ON public.chat_messages;
CREATE POLICY "chat_messages public stream"
  ON public.chat_messages FOR SELECT
  USING (true);

-- =========================
-- last_words (anonymous gravestones)
-- =========================
CREATE TABLE IF NOT EXISTS public.last_words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  duration_seconds integer NOT NULL,
  destroyed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.last_words ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "last_words public read" ON public.last_words;
CREATE POLICY "last_words public read"
  ON public.last_words FOR SELECT
  USING (true);

-- =========================
-- rate_limits
-- =========================
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL,
  count integer NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_ip ON public.rate_limits(ip_hash, window_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
-- No public policies: only service role accesses rate_limits.

-- =========================
-- Realtime
-- =========================
ALTER TABLE public.conversations REPLICA IDENTITY FULL;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages';
  END IF;
END $$;

-- =========================
-- purge function
-- =========================
CREATE OR REPLACE FUNCTION public.purge_expired_conversations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.conversations
  WHERE (expires_at IS NOT NULL AND expires_at < now())
     OR (destroyed_at IS NOT NULL AND destroyed_at < now())
     OR (created_at < now() - interval '24 hours' AND started_at IS NULL);
END;
$$;

-- =========================
-- pg_cron job (every minute)
-- =========================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-expired-conversations') THEN
    PERFORM cron.unschedule('purge-expired-conversations');
  END IF;
  PERFORM cron.schedule(
    'purge-expired-conversations',
    '* * * * *',
    $cron$ SELECT public.purge_expired_conversations(); $cron$
  );
END $$;
