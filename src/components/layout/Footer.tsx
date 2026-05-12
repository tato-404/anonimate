import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="relative z-10 mt-24 border-t border-[color:var(--border)]/40 px-6 py-8">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]/70">
          anonimate · nada permanece
        </p>
        <nav className="flex gap-6 font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]/70">
          <Link to="/sobre" className="hover:text-[color:var(--neon)]">sobre</Link>
          <Link to="/privacidade" className="hover:text-[color:var(--neon)]">privacidade</Link>
          <Link to="/contato" className="hover:text-[color:var(--neon)]">contato</Link>
        </nav>
      </div>
    </footer>
  );
}
