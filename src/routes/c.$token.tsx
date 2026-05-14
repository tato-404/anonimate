import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/ui/GlassCard";
import { TypingText } from "@/components/effects/TypingText";
import { EphemeralShield } from "@/components/effects/EphemeralShield";
import { ParticleField } from "@/components/effects/ParticleField";
import { useAtmosphere } from "@/hooks/use-atmosphere";
import { playOpen, playExpire } from "@/components/audio/AmbientAudio";
import {
  joinConversation,
  listMessages,
  sendMessage,
  destroyConversation,
} from "@/lib/conversations.functions";

export const Route = createFileRoute("/c/$token")({
  component: ConversationPage,
  head: () => ({
    meta: [
      { title: "conversa · anonimate" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Msg = { id: string; mine: boolean; content: string; createdAt: string };

function ConversationPage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const join = useServerFn(joinConversation);
  const list = useServerFn(listMessages);
  const send = useServerFn(sendMessage);
  const destroy = useServerFn(destroyConversation);

  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | {
        kind: "ready";
        conversationId: string;
        sessionToken: string;
        label: "a" | "b";
        startedAt: string | null;
        expiresAt: string | null;
        durationSeconds: number;
        partnerPresent: boolean;
      }
  >({ kind: "loading" });

  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState(Date.now());

  // Initial join
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = typeof window !== "undefined" ? localStorage.getItem(`anonimate.s.${token}`) : null;
        const res = await join({ data: { token, existingSession: stored ?? undefined } });
        if (cancelled) return;
        try {
          localStorage.setItem(`anonimate.s.${token}`, res.sessionToken);
        } catch {}
        setState({
          kind: "ready",
          conversationId: res.conversationId,
          sessionToken: res.sessionToken,
          label: res.label,
          startedAt: res.startedAt,
          expiresAt: res.expiresAt,
          durationSeconds: res.durationSeconds,
          partnerPresent: res.partnerPresent,
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "falha ao abrir.";
        if (msg.includes("não existe mais") || msg.includes("expirada")) {
          navigate({ to: "/expirada" });
          return;
        }
        setState({ kind: "error", message: msg });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, join, navigate]);

  // Load + subscribe to realtime
  const refetch = useCallback(async () => {
    if (state.kind !== "ready") return;
    const res = await list({ data: { token, sessionToken: state.sessionToken } });
    setMessages(res.messages);
  }, [state, list, token]);

  useEffect(() => {
    if (state.kind !== "ready") return;
    void refetch();
    const channel = supabase
      .channel(`conv:${state.conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${state.conversationId}` },
        () => void refetch(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "conversations", filter: `id=eq.${state.conversationId}` },
        (payload) => {
          const next = payload.new as { participant_count?: number; expires_at?: string | null; started_at?: string | null; destroyed_at?: string | null; status?: string };
          setState((prev) =>
            prev.kind === "ready"
              ? {
                  ...prev,
                  partnerPresent: (next.participant_count ?? 0) >= 2,
                  startedAt: next.started_at ?? prev.startedAt,
                  expiresAt: next.expires_at ?? prev.expiresAt,
                }
              : prev,
          );
          if (next.destroyed_at) navigate({ to: "/expirada" });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [state, refetch, navigate]);

  // Tick clock
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // Auto-expire detection → cinematic dissolve before destroy
  const [phase, setPhase] = useState<"alive" | "dissolving">("alive");
  useEffect(() => {
    if (state.kind !== "ready" || !state.expiresAt) return;
    if (phase === "dissolving") return;
    if (new Date(state.expiresAt).getTime() <= now) {
      setPhase("dissolving");
      try { playExpire(); } catch {}
      const t = setTimeout(async () => {
        try {
          await destroy({ data: { token, sessionToken: state.sessionToken } });
        } catch {}
        navigate({ to: "/expirada" });
      }, 3200);
      return () => clearTimeout(t);
    }
  }, [now, state, navigate, destroy, token, phase]);

  // Open chime when partner joins
  const announcedRef = useRef(false);
  useEffect(() => {
    if (state.kind === "ready" && state.partnerPresent && !announcedRef.current) {
      announcedRef.current = true;
      try { playOpen(); } catch {}
    }
  }, [state]);

  const remaining = useMemo(() => {
    if (state.kind !== "ready" || !state.expiresAt) return null;
    return Math.max(0, (new Date(state.expiresAt).getTime() - now) / 1000);
  }, [state, now]);

  const ratio = state.kind === "ready" && remaining !== null ? remaining / state.durationSeconds : 1;
  const stress = phase === "dissolving" ? 1 : 1 - ratio; // 0 → 1 as time runs out

  const { heavyEffects } = useAtmosphere();

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (state.kind !== "ready" || !draft.trim() || phase === "dissolving") return;
    const content = draft.trim();
    setDraft("");
    try {
      await send({ data: { token, sessionToken: state.sessionToken, content } });
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDestroy() {
    if (state.kind !== "ready") return;
    try {
      await destroy({ data: { token, sessionToken: state.sessionToken } });
    } catch {}
    navigate({ to: "/expirada" });
  }

  if (state.kind === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-6">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
          <TypingText text="estabelecendo conexão segura…" />
        </p>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.4em] text-[color:var(--danger)]">// acesso negado</p>
        <p className="mt-4 font-mono text-sm text-[color:var(--muted-foreground)]">{state.message}</p>
      </main>
    );
  }

  return (
    <>
      {heavyEffects && <ParticleField density={40} intensity={Math.max(0, 1 - stress * 1.2)} />}
      <EphemeralShield token={token} />
      <main
        className="ephemeral-protected relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-6"
        style={{
          userSelect: "none",
          WebkitUserSelect: "none",
          filter:
            phase === "dissolving"
              ? "blur(6px) brightness(0.4) saturate(0.3)"
              : stress > 0.7
                ? `contrast(${1 - (stress - 0.7) * 0.4}) saturate(${1 - (stress - 0.7) * 0.6}) blur(${(stress - 0.7) * 2}px)`
                : undefined,
          transition: "filter 800ms ease",
          opacity: phase === "dissolving" ? 0.4 : 1,
        }}
      >
        <ConversationHeader
          remaining={remaining}
          total={state.durationSeconds}
          partnerPresent={state.partnerPresent}
          onDestroy={handleDestroy}
        />

        {!state.partnerPresent ? (
          <WaitingRoom token={token} />
        ) : (
          <>
            <MessageList messages={messages} stress={stress} dissolving={phase === "dissolving"} />
            <form onSubmit={handleSend} className="mt-4 flex gap-2 border-t border-[color:var(--border)] pt-4">
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={phase === "dissolving" ? "esse momento já passou…" : "diga algo que não vai durar…"}
                maxLength={2000}
                disabled={phase === "dissolving"}
                className="flex-1 bg-transparent font-mono text-sm text-[color:var(--foreground)] outline-none placeholder:text-[color:var(--muted-foreground)]/50"
              />
              <button
                type="submit"
                disabled={!draft.trim() || phase === "dissolving"}
                className="border border-[color:var(--neon)]/60 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--neon)] disabled:opacity-30 hover:bg-[color:var(--neon)]/10"
              >
                enviar
              </button>
            </form>
          </>
        )}
      </main>
    </>
  );
}

function ConversationHeader({
  remaining,
  total,
  partnerPresent,
  onDestroy,
}: {
  remaining: number | null;
  total: number;
  partnerPresent: boolean;
  onDestroy: () => void;
}) {
  const display =
    remaining === null
      ? "—"
      : remaining > 60
        ? `${Math.floor(remaining / 60).toString().padStart(2, "0")}:${Math.floor(remaining % 60).toString().padStart(2, "0")}`
        : `${remaining.toFixed(1)}s`;
  const ratio = remaining !== null ? Math.max(0, Math.min(1, remaining / total)) : 1;
  return (
    <header className="flex items-center justify-between border-b border-[color:var(--border)]/50 pb-3">
      <span className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
        // conversa anônima
      </span>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span
            className="block h-1.5 w-1.5 rounded-full"
            style={{ background: partnerPresent ? "var(--neon)" : "var(--muted-foreground)" }}
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
            {partnerPresent ? "dois presentes" : "aguardando"}
          </span>
        </div>
        <div className="relative h-7 w-7">
          <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90">
            <circle cx="12" cy="12" r="10" stroke="var(--border)" strokeWidth="1.5" fill="none" />
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="var(--neon)"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${ratio * 62.83} 62.83`}
              style={{ filter: "drop-shadow(0 0 4px var(--neon))", transition: "stroke-dasharray 200ms linear" }}
            />
          </svg>
        </div>
        <span className="font-mono text-xs text-[color:var(--neon)] tabular-nums">{display}</span>
        <button
          onClick={onDestroy}
          title="destruir agora"
          className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)] hover:text-[color:var(--danger)]"
        >
          destruir
        </button>
      </div>
    </header>
  );
}

function WaitingRoom({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/c/${token}` : "";
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
        // sala aberta
      </p>
      <h2 className="max-w-md font-display text-2xl text-[color:var(--foreground)]">
        <TypingText text="aguardando a outra pessoa entrar…" />
      </h2>
      <p className="max-w-md font-mono text-xs text-[color:var(--muted-foreground)]">
        o convite foi enviado. o tempo só começa quando ela chegar.
      </p>
      <GlassCard className="w-full max-w-md">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
          link da sala
        </p>
        <div className="mt-3 flex items-center gap-2">
          <code className="flex-1 truncate border border-[color:var(--border)] px-3 py-2 text-[11px] text-[color:var(--neon)]">
            {link}
          </code>
          <button
            onClick={() => {
              navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="border border-[color:var(--neon)]/60 px-3 py-2 text-[10px] uppercase tracking-[0.3em] text-[color:var(--neon)] hover:bg-[color:var(--neon)]/10"
          >
            {copied ? "copiado" : "copiar"}
          </button>
        </div>
      </GlassCard>
    </div>
  );
}

function MessageList({ messages, stress, dissolving }: { messages: Msg[]; stress: number; dissolving?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  return (
    <div ref={ref} className="flex-1 overflow-y-auto py-6">
      {messages.length === 0 && (
        <p className="text-center font-mono text-xs text-[color:var(--muted-foreground)]/60">
          o silêncio é onde tudo começa.
        </p>
      )}
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{
                opacity: dissolving ? 0 : 1 - stress * 0.3,
                y: 0,
                filter: `blur(${dissolving ? 8 : stress > 0.7 ? (stress - 0.7) * 4 : 0}px)`,
                letterSpacing: dissolving ? "0.4em" : "normal",
              }}
              transition={{ duration: dissolving ? 2.4 : 0.5 }}
              className={`flex ${m.mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[78%] whitespace-pre-wrap break-words border px-4 py-2.5 font-mono text-sm leading-relaxed ${
                  m.mine
                    ? "border-[color:var(--neon)]/50 bg-[color:var(--neon)]/5 text-[color:var(--foreground)]"
                    : "border-[color:var(--neon-soft)]/40 bg-[color:var(--neon-soft)]/5 text-[color:var(--foreground)]"
                }`}
              >
                {m.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
