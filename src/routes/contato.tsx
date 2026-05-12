import { createFileRoute, Link } from "@tanstack/react-router";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/contato")({
  component: ContatoPage,
  head: () => ({
    meta: [
      { title: "contato · anonimate" },
      { name: "description", content: "Fale com a equipe por trás do Anonimate." },
    ],
  }),
});

function ContatoPage() {
  return (
    <>
      <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col px-6 py-16">
        <Link to="/" className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]">
          ← anonimate
        </Link>
        <h1 className="mt-12 font-display text-3xl text-neon">contato</h1>
        <div className="mt-10 space-y-6 font-mono text-sm leading-relaxed text-[color:var(--foreground)]/80">
          <p>se algo precisa ser dito, escreva para:</p>
          <a
            href="mailto:hello@anonimate.app"
            className="inline-block border-b border-[color:var(--neon)]/60 pb-1 text-[color:var(--neon)] hover:border-[color:var(--neon)]"
          >
            hello@anonimate.app
          </a>
          <p className="pt-6 text-[color:var(--muted-foreground)]">
            respondemos quando podemos. nada urgente sobrevive.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
