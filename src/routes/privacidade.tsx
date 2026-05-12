import { createFileRoute, Link } from "@tanstack/react-router";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/privacidade")({
  component: PrivPage,
  head: () => ({
    meta: [
      { title: "privacidade · anonimate" },
      { name: "description", content: "Como o Anonimate trata seus dados: criptografia, anonimato e destruição automática." },
    ],
  }),
});

function PrivPage() {
  return (
    <>
      <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col px-6 py-16">
        <Link to="/" className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]">
          ← anonimate
        </Link>
        <h1 className="mt-12 font-display text-3xl text-neon">privacidade</h1>
        <ul className="mt-10 space-y-5 font-mono text-sm leading-relaxed text-[color:var(--foreground)]/80">
          <li>· mensagens são criptografadas com AES-256-GCM antes de tocar o banco.</li>
          <li>· a chave de decifragem só existe no link da conversa — nunca no servidor.</li>
          <li>· o IP do remetente é apenas hasheado, para limitar abuso. nunca armazenado em texto.</li>
          <li>· mensagens e a sala inteira são deletadas fisicamente assim que o tempo expira.</li>
          <li>· não há cadastro, não há cookies de rastreio, não há analytics.</li>
          <li>· emails de convite são enviados via provedor seguro e não ficam guardados aqui.</li>
        </ul>
        <p className="mt-12 font-mono text-xs italic text-[color:var(--muted-foreground)]">
          o que não é guardado, não pode ser revelado.
        </p>
      </main>
      <Footer />
    </>
  );
}
