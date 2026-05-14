import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { TypingText } from "@/components/effects/TypingText";
import { GlitchText } from "@/components/effects/GlitchText";
import { NeonButton } from "@/components/ui/NeonButton";
import { Footer } from "@/components/layout/Footer";
import { getLastWords } from "@/lib/conversations.functions";

const PHRASES = [
  "duas pessoas. um momento. nada permanece.",
  "o silêncio também é uma mensagem.",
  "as melhores conversas nunca tiveram remetente.",
  "memória é uma forma de prisão.",
  "o que desaparece, liberta.",
  "anonimato é a última liberdade.",
];

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Anonimate — conversas anônimas que desaparecem" },
      {
        name: "description",
        content:
          "Convide alguém para uma conversa anônima e temporária. Sem nomes, sem perfis, sem histórico. Apenas dois desconhecidos compartilhando um momento.",
      },
      { property: "og:title", content: "Anonimate — conversas que desaparecem" },
      {
        property: "og:description",
        content: "duas pessoas. um momento. nada permanece.",
      },
    ],
  }),
});

function Landing() {
  const [phrase, setPhrase] = useState<string | null>(null);
  const [showCta, setShowCta] = useState(false);
  const navigate = useNavigate();
  const fetchLastWords = useServerFn(getLastWords);
  const { data } = useQuery({ queryKey: ["last-words"], queryFn: () => fetchLastWords() });

  useEffect(() => {
    setPhrase(PHRASES[Math.floor(Math.random() * PHRASES.length)]);
    const t = setTimeout(() => setShowCta(true), 2400);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <main className="relative mx-auto flex min-h-[90vh] max-w-4xl flex-col items-center justify-between px-6 py-10">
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
            // conversa anônima e temporária
          </motion.p>

          <h1 className="mt-8 max-w-3xl text-balance font-display text-3xl leading-tight sm:text-5xl md:text-6xl">
            <GlitchText className="text-[color:var(--foreground)]">duas pessoas.</GlitchText>
            <br />
            <span className="text-neon">
              <TypingText text="um momento que desaparecerá." speed={45} />
            </span>
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: showCta ? 1 : 0, y: showCta ? 0 : 12 }}
            transition={{ duration: 0.6 }}
            className="mt-12 flex flex-col items-center gap-6"
          >
            <NeonButton className="text-base" onClick={() => navigate({ to: "/enviar" })}>
              convidar alguém
              <span className="ml-1 inline-block translate-y-[1px]">→</span>
            </NeonButton>
            <p className="max-w-md text-xs text-[color:var(--muted-foreground)]">
              sem cadastro · sem nomes · sem histórico · sem segunda chance
            </p>
          </motion.div>
        </section>

        <div className="w-full space-y-4 pt-10">
          {data && data.items.length > 0 && (
            <div className="overflow-hidden">
              <motion.div
                animate={{ x: ["0%", "-50%"] }}
                transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                className="flex gap-10 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]/70"
              >
                {[...data.items, ...data.items].map((it, i) => (
                  <span key={i}>
                    <span className="text-[color:var(--neon)]/60">●</span> conversa encerrada ·{" "}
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
          <p className="text-center font-mono text-[10px] italic text-[color:var(--muted-foreground)]/60 min-h-[1em]">
            {phrase ? `" ${phrase} "` : "\u00a0"}
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}

function formatDuration(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}min`;
  return `${Math.round(s / 3600)}h`;
}
