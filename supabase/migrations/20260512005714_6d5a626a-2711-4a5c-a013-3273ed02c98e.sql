
CREATE TABLE public.messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  token text NOT NULL UNIQUE,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp','sms','link')),
  recipient text,
  duration_seconds integer NOT NULL,
  expires_at timestamptz NOT NULL,
  opened_at timestamptz,
  destroy_at timestamptz,
  sender_ip_hash text,
  delivery_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_messages_token ON public.messages(token);
CREATE INDEX idx_messages_expires_at ON public.messages(expires_at);
CREATE INDEX idx_messages_destroy_at ON public.messages(destroy_at);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.rate_limits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_hash text NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 1
);

CREATE INDEX idx_rate_limits_ip ON public.rate_limits(ip_hash, window_start DESC);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.last_words (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  destroyed_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL
);

CREATE INDEX idx_last_words_destroyed_at ON public.last_words(destroyed_at DESC);

ALTER TABLE public.last_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "last_words public read"
  ON public.last_words FOR SELECT
  USING (true);
