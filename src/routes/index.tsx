import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { TypingText } from "@/components/effects/TypingText";
import { GlitchText } from "@/components/effects/GlitchText";
import { NeonButton } from "@/components/ui/NeonButton";
import { getLastWords } from "@/lib/messages.functions";

const PHRASES = [
  "tudo que é digital eventualmente esquece.",
  "o silêncio também é uma mensagem.",
  "as melhores confissões nunca tiveram remetente.",
  "memória é uma forma de prisão.",
  "o que desaparece, liberta.",
  "anonimato é a última liberdade.",
];

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Anonimate — mensagens anônimas que se autodestroem" },
      {
        name: "description",
        content:
          "Envie mensagens anônimas via WhatsApp, SMS ou link. Cifradas, temporárias, irrecuperáveis.",
      },
    ],
  }),
});

function Landing() {
  const [phrase] = useState(() => PHRASES[Math.floor(Math.random() * PHRASES.length)]);
  const [showCta, setShowCta] = useState(false);
  const fetchLastWords = useServerFn(getLastWords);
  const { data } = useQuery({ queryKey: ["last-words"], queryFn: () => fetchLastWords() });

  useEffect(() => {
    const t = setTimeout(() => setShowCta(true), 2400);
    return () => clearTimeout(t);
  }, []);

  return (
    <main className="relative mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-between px-6 py-10">
      <header className="flex w-full items-center justify-between">
        <Link to="/" className="font-mono text-xs uppercase tracking-[0.4em] text-[color:var(--neon)]">
          anonimate<span className="text-[color:var(--muted-foreground)]">_</span>
        </Link>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)] flicker">
          ● transmissão segura
        </span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center text-center">
        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="font-mono text-[10px] uppercase tracking-[0.5em] text-[color:var(--muted-foreground)]"
        >
          // mensagens anônimas autodestrutivas
        </motion.p>

        <h1 className="mt-8 max-w-3xl text-balance font-display text-3xl leading-tight sm:text-5xl md:text-6xl">
          <GlitchText className="text-[color:var(--foreground)]">
            algumas mensagens
          </GlitchText>
          <br />
          <span className="text-neon">
            <TypingText text="nunca deveriam durar para sempre." speed={45} />
          </span>
        </h1>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: showCta ? 1 : 0, y: showCta ? 0 : 12 }}
          transition={{ duration: 0.6 }}
          className="mt-12 flex flex-col items-center gap-6"
        >
          <Link to="/enviar">
            <NeonButton className="text-base">
              enviar mensagem
              <span className="ml-1 inline-block translate-y-[1px]">→</span>
            </NeonButton>
          </Link>
          <p className="max-w-md text-xs text-[color:var(--muted-foreground)]">
            sem cadastro · sem rastros · sem segunda chance
          </p>
        </motion.div>
      </section>

      <footer className="w-full space-y-4 pt-10">
        {data && data.items.length > 0 && (
          <div className="overflow-hidden">
            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
              className="flex gap-10 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]/70"
            >
              {[...data.items, ...data.items].map((it, i) => (
                <span key={i}>
                  <span className="text-[color:var(--neon)]/60">●</span> última palavra ·{" "}
                  {new Date(it.destroyed_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · durou {formatDuration(it.duration_seconds)}
                </span>
              ))}
            </motion.div>
          </div>
        )}
        <p className="text-center font-mono text-[10px] italic text-[color:var(--muted-foreground)]/60">
          " {phrase} "
        </p>
      </footer>
    </main>
  );
}

function formatDuration(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}min`;
  return `${Math.round(s / 3600)}h`;
}
