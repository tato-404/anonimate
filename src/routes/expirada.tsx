import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { GlitchText } from "@/components/effects/GlitchText";

export const Route = createFileRoute("/expirada")({
  component: ExpiredPage,
  head: () => ({
    meta: [
      { title: "a mensagem desapareceu — Anonimate" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function ExpiredPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 12, filter: "blur(12px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 1 }}
        className="text-center"
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.5em] text-[color:var(--muted-foreground)]">
          fim de transmissão
        </p>
        <h1 className="mt-6 font-display text-3xl text-[color:var(--foreground)] sm:text-4xl">
          <GlitchText>a mensagem desapareceu.</GlitchText>
        </h1>
        <p className="mt-4 max-w-md text-sm text-[color:var(--muted-foreground)]">
          o conteúdo foi apagado. nenhum servidor, nenhum log, nenhum traço.
        </p>
        <Link
          to="/"
          className="mt-10 inline-block border border-[color:var(--neon)]/60 px-5 py-2 font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--neon)] transition hover:bg-[color:var(--neon)]/10"
        >
          enviar a sua
        </Link>
      </motion.div>
    </main>
  );
}
