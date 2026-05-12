import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CountdownRing } from "@/components/ui/CountdownRing";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlitchText } from "@/components/effects/GlitchText";
import { DissolveText } from "@/components/effects/DissolveText";
import { destroyMessage, revealMessage } from "@/lib/messages.functions";
import { playOpen, playExpire } from "@/components/audio/AmbientAudio";

export const Route = createFileRoute("/m/$token")({
  component: ViewMessage,
  head: () => ({
    meta: [
      { title: "você recebeu uma mensagem anônima — Anonimate" },
      { name: "description", content: "uma mensagem anônima temporária. abra com cuidado." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type State =
  | { kind: "loading" }
  | { kind: "ready"; message: string; destroyAt: string; durationSeconds: number }
  | { kind: "dissolving"; message: string }
  | { kind: "expired" };

function ViewMessage() {
  const { token } = Route.useParams();
  const reveal = useServerFn(revealMessage);
  const destroy = useServerFn(destroyMessage);
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (revealed) return;
    setRevealed(true);
    (async () => {
      try {
        const res = await reveal({ data: { token } });
        if (cancelled) return;
        if (res.status === "expired") {
          setState({ kind: "expired" });
          setTimeout(() => navigate({ to: "/expirada" }), 600);
          return;
        }
        playOpen();
        setState({
          kind: "ready",
          message: res.message,
          destroyAt: res.destroyAt!,
          durationSeconds: res.durationSeconds,
        });
      } catch (err) {
        console.error(err);
        if (!cancelled) setState({ kind: "expired" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, reveal, navigate, revealed]);

  if (state.kind === "loading") return <Loading />;
  if (state.kind === "expired") return <Loading text="sinal perdido" />;

  if (state.kind === "dissolving") {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-2xl text-center">
          <DissolveText text={state.message} className="font-display text-2xl text-[color:var(--neon)] sm:text-3xl" />
        </div>
      </main>
    );
  }

  const onComplete = async () => {
    playExpire();
    setState({ kind: "dissolving", message: state.message });
    try {
      await destroy({ data: { token } });
    } catch {}
    setTimeout(() => navigate({ to: "/expirada" }), 1700);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <Link to="/" className="font-mono text-xs uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]">
          anonimate
        </Link>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--neon)] flicker">
          ● lendo transmissão
        </span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-10 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
          alguém anônimo te escreveu
        </p>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.9 }}
          className="w-full"
        >
          <GlassCard className="scanlines">
            <p className="font-display text-xl leading-relaxed text-[color:var(--foreground)] sm:text-2xl">
              <GlitchText intensity={0.02}>{state.message}</GlitchText>
            </p>
          </GlassCard>
        </motion.div>

        <CountdownRing
          destroyAt={state.destroyAt}
          total={state.durationSeconds}
          onComplete={onComplete}
        />

        <p className="max-w-md font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
          quando o tempo zerar, a mensagem se desfaz · não há cópia
        </p>
      </section>
    </main>
  );
}

function Loading({ text = "decifrando transmissão" }: { text?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border border-[color:var(--neon)]/40 border-t-[color:var(--neon)]" />
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
          {text}
        </p>
      </div>
    </main>
  );
}
