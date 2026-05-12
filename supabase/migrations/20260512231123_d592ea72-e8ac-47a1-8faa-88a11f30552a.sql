
-- Drop old single-message model in favor of conversations
DROP TABLE IF EXISTS public.messages CASCADE;

-- Conversations: a private temporary room between exactly two people
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text UNIQUE NOT NULL,
  duration_seconds integer NOT NULL,
  channel text NOT NULL DEFAULT 'email',
  invite_recipient_hash text,
  sender_ip_hash text,
  status text NOT NULL DEFAULT 'pending', -- pending | active | expired
  delivery_status text NOT NULL DEFAULT 'queued',
  participant_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  expires_at timestamptz,
  destroyed_at timestamptz
);
CREATE INDEX conversations_token_idx ON public.conversations(token);
CREATE INDEX conversations_expires_idx ON public.conversations(expires_at);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
-- No public policies. All access via service role server functions.

-- Participants
CREATE TABLE public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  anon_label text NOT NULL CHECK (anon_label IN ('a','b')),
  session_token_hash text NOT NULL,
  ip_hash text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(conversation_id, anon_label)
);
CREATE INDEX participants_conv_idx ON public.participants(conversation_id);
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;

-- Ephemeral messages
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_label text NOT NULL CHECK (sender_label IN ('a','b')),
  ciphertext text NOT NULL,
  iv text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_conv_idx ON public.chat_messages(conversation_id, created_at);
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
-- Public read policy needed so realtime can stream rows to clients (ciphertext is opaque without token)
CREATE POLICY "chat_messages public stream" ON public.chat_messages FOR SELECT USING (true);
CREATE POLICY "conversations public read" ON public.conversations FOR SELECT USING (true);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.conversations REPLICA IDENTITY FULL;

-- Cleanup function: physically delete expired conversations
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
