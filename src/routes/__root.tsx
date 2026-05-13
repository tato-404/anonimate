import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { ParticleField } from "@/components/effects/ParticleField";
import { CustomCursor } from "@/components/effects/CustomCursor";
import { NightMode } from "@/components/effects/NightMode";
import { MuteToggle } from "@/components/audio/AmbientAudio";

function NotFound() {
  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <p className="font-mono text-xs uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">
          sinal perdido
        </p>
        <h1 className="mt-3 text-6xl font-display text-neon">404</h1>
        <p className="mt-3 text-sm text-[color:var(--muted-foreground)]">
          essa transmissão não existe — ou já se desfez.
        </p>
        <Link
          to="/"
          className="mt-8 inline-block border border-[color:var(--neon)]/60 px-5 py-2 font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--neon)] hover:bg-[color:var(--neon)]/10"
        >
          voltar
        </Link>
      </div>
    </div>
  );
}

function ErrorBoundary({ error }: { error: Error; reset: () => void }) {
  console.error(error);
  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-xl font-mono text-[color:var(--danger)]">instabilidade detectada</h1>
        <p className="mt-2 text-sm text-[color:var(--muted-foreground)]">{error.message}</p>
        <a
          href="/"
          className="mt-6 inline-block border border-[color:var(--border)] px-4 py-2 font-mono text-xs uppercase tracking-[0.3em] hover:border-[color:var(--neon)]/60 hover:text-[color:var(--neon)]"
        >
          recomeçar
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Anonimate — conversas anônimas que desaparecem" },
      {
        name: "description",
        content:
          "Convide alguém para uma conversa anônima e temporária. Sem nomes, sem perfis, sem histórico.",
      },
      { name: "author", content: "Anonimate" },
      { property: "og:title", content: "Anonimate — conversas anônimas que desaparecem" },
      {
        property: "og:description",
        content: "duas pessoas. um momento. nada permanece.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Anonimate — conversas anônimas que desaparecem" },
      { name: "description", content: "Anonimate is a temporary anonymous messaging app with a dark, cyberpunk aesthetic." },
      { property: "og:description", content: "Anonimate is a temporary anonymous messaging app with a dark, cyberpunk aesthetic." },
      { name: "twitter:description", content: "Anonimate is a temporary anonymous messaging app with a dark, cyberpunk aesthetic." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/65465c2d-6bcb-4be2-86fe-902fb4641a59/id-preview-579b7eb1--baf47e4b-a17e-44cf-80ef-031a794fc34c.lovable.app-1778633502575.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/65465c2d-6bcb-4be2-86fe-902fb4641a59/id-preview-579b7eb1--baf47e4b-a17e-44cf-80ef-031a794fc34c.lovable.app-1778633502575.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500&family=Space+Grotesk:wght@300;400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorBoundary,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <NightMode />
      <ParticleField />
      <CustomCursor />
      <div className="relative z-10 min-h-screen">
        <Outlet />
      </div>
      <MuteToggle />
    </QueryClientProvider>
  );
}
