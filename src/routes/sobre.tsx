import { createFileRoute, Link } from "@tanstack/react-router";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/sobre")({
  component: SobrePage,
  head: () => ({
    meta: [
      { title: "sobre · anonimate" },
      { name: "description", content: "Anonimate é uma experiência de conversas anônimas e temporárias entre pessoas desconhecidas." },
    ],
  }),
});

function SobrePage() {
  return (
    <>
      <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col px-6 py-16">
        <Link to="/" className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]">
          ← anonimate
        </Link>
        <h1 className="mt-12 font-display text-3xl text-neon">sobre</h1>
        <div className="mt-10 space-y-6 font-mono text-sm leading-relaxed text-[color:var(--foreground)]/80">
          <p>anonimate é uma experiência de conversas temporárias entre pessoas desconhecidas.</p>
          <p>nenhum nome. nenhum perfil. nenhuma foto. nenhum histórico.</p>
          <p>duas pessoas compartilham um momento — e ele desaparece para sempre.</p>
          <p className="text-[color:var(--muted-foreground)]">nada permanece.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}
