import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { DissolveText } from "@/components/effects/DissolveText";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/expirada")({
  component: ExpiradaPage,
  head: () => ({ meta: [{ title: "expirada · anonimate" }] }),
});

function ExpiradaPage() {
  return (
    <>
      <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.5em] text-[color:var(--muted-foreground)]">
          // sinal interrompido
        </p>
        <h1 className="mt-8 font-display text-3xl sm:text-5xl text-neon">
          <DissolveText text="essa conversa não existe mais." />
        </h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 1.6, duration: 1.2 }}
          className="mt-10 font-mono text-xs italic text-[color:var(--muted-foreground)]"
        >
          nada permanece.
        </motion.p>
        <Link
          to="/enviar"
          className="mt-16 border border-[color:var(--neon)]/50 px-6 py-3 font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--neon)] hover:bg-[color:var(--neon)]/10"
        >
          começar outra
        </Link>
      </main>
      <Footer />
    </>
  );
}
