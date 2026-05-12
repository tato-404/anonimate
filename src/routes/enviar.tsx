import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { z } from "zod";
import { GlassCard } from "@/components/ui/GlassCard";
import { NeonButton } from "@/components/ui/NeonButton";
import { CyberInput } from "@/components/ui/CyberInput";
import { TypingText } from "@/components/effects/TypingText";
import { createInvite } from "@/lib/conversations.functions";

export const Route = createFileRoute("/enviar")({
  component: EnviarPage,
  head: () => ({
    meta: [
      { title: "convidar · anonimate" },
      { name: "description", content: "convide alguém para uma conversa anônima e temporária." },
    ],
  }),
});

type Channel = "email" | "whatsapp" | "sms";
type Step = "channel" | "details" | "transmitting";

const DURATIONS = [
  { value: 60, label: "1 minuto" },
  { value: 300, label: "5 minutos" },
  { value: 600, label: "10 minutos" },
  { value: 900, label: "15 minutos" },
  { value: 1800, label: "30 minutos" },
];

function EnviarPage() {
  const [step, setStep] = useState<Step>("channel");
  const [channel, setChannel] = useState<Channel>("email");
  const [email, setEmail] = useState("");
  const [duration, setDuration] = useState(300);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ token: string; sessionToken: string; link: string; delivery: { status: string; provider: string } } | null>(null);

  const navigate = useNavigate();
  const create = useServerFn(createInvite);

  async function handleSubmit() {
    setError(null);
    const valid = z.string().email().safeParse(email);
    if (!valid.success) {
      setError("email inválido.");
      return;
    }
    setStep("transmitting");
    try {
      const res = await create({ data: { channel: "email", recipient: email, durationSeconds: duration } });
      // Persist session locally so the creator can re-enter the room
      try {
        localStorage.setItem(`anonimate.s.${res.token}`, res.sessionToken);
      } catch {}
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "falha ao transmitir.");
      setStep("details");
    }
  }

  // After transmission completes, wait a beat and redirect to the room
  useEffect(() => {
    if (!result) return;
    if (result.delivery.status === "sent") {
      const t = setTimeout(() => navigate({ to: "/c/$token", params: { token: result.token } }), 2400);
      return () => clearTimeout(t);
    }
  }, [result, navigate]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-6 py-12">
      <button
        onClick={() => navigate({ to: "/" })}
        className="self-start font-mono text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]"
      >
        ← voltar
      </button>

      <div className="mt-12 flex flex-1 flex-col">
        <AnimatePresence mode="wait">
          {step === "channel" && (
            <StepShell key="channel" title="como entregar o convite?">
              <div className="space-y-3">
                <ChannelOption
                  label="Email"
                  hint="ativo · entrega imediata"
                  enabled
                  selected={channel === "email"}
                  onClick={() => setChannel("email")}
                />
                <ChannelOption
                  label="WhatsApp"
                  hint="em breve"
                  locked
                />
                <ChannelOption
                  label="SMS"
                  hint="indisponível no beta"
                  locked
                />
              </div>
              <div className="mt-10 flex justify-end">
                <NeonButton onClick={() => setStep("details")} disabled={!channel}>
                  continuar →
                </NeonButton>
              </div>
            </StepShell>
          )}

          {step === "details" && (
            <StepShell key="details" title="para quem · por quanto tempo?">
              <div className="space-y-8">
                <div>
                  <label className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
                    email do destinatário
                  </label>
                  <CyberInput
                    autoFocus
                    type="email"
                    inputMode="email"
                    placeholder="alguem@dominio.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
                    duração da conversa
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {DURATIONS.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDuration(d.value)}
                        className={`px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] transition border ${
                          duration === d.value
                            ? "border-[color:var(--neon)] text-[color:var(--neon)] glow-neon"
                            : "border-[color:var(--border)] text-[color:var(--muted-foreground)] hover:border-[color:var(--neon)]/40 hover:text-[color:var(--foreground)]"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                {error && (
                  <p className="font-mono text-xs text-[color:var(--danger)]">{error}</p>
                )}
              </div>
              <div className="mt-10 flex items-center justify-between">
                <button
                  onClick={() => setStep("channel")}
                  className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)] hover:text-[color:var(--neon)]"
                >
                  ← canal
                </button>
                <NeonButton onClick={handleSubmit} disabled={!email}>
                  transmitir →
                </NeonButton>
              </div>
            </StepShell>
          )}

          {step === "transmitting" && (
            <TransmissionScreen result={result} onEnter={() => result && navigate({ to: "/c/$token", params: { token: result.token } })} />
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

function StepShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
      transition={{ duration: 0.5 }}
    >
      <h1 className="mb-10 font-display text-2xl text-[color:var(--foreground)] sm:text-3xl">{title}</h1>
      <GlassCard>{children}</GlassCard>
    </motion.div>
  );
}

function ChannelOption({
  label,
  hint,
  enabled,
  locked,
  selected,
  onClick,
}: {
  label: string;
  hint: string;
  enabled?: boolean;
  locked?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      className={`group flex w-full items-center justify-between border px-5 py-4 text-left transition ${
        locked
          ? "cursor-not-allowed border-[color:var(--border)] opacity-50"
          : selected
            ? "border-[color:var(--neon)] glow-neon"
            : "border-[color:var(--border)] hover:border-[color:var(--neon)]/50"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className={`font-display text-base ${selected ? "text-[color:var(--neon)]" : "text-[color:var(--foreground)]"}`}>
          {label}
        </span>
        {locked && <span className="font-mono text-xs text-[color:var(--muted-foreground)]">🔒</span>}
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[color:var(--muted-foreground)]">
        {hint}
      </span>
    </button>
  );
}

function TransmissionScreen({
  result,
  onEnter,
}: {
  result: null | { token: string; sessionToken: string; link: string; delivery: { status: string; provider: string } };
  onEnter: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const lines = [
    "$ estabelecendo conexão temporária…",
    "$ gerando rota cifrada…",
    "$ silenciando metadados…",
    "$ enviando convite…",
  ];
  return (
    <motion.div
      key="tx"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <GlassCard className="font-mono">
        <p className="text-[10px] uppercase tracking-[0.4em] text-[color:var(--muted-foreground)]">// transmissão</p>
        <div className="mt-6 space-y-2 text-sm text-[color:var(--neon)]/90">
          {lines.map((l, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.5 }}
            >
              {l}
            </motion.div>
          ))}
          {result && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.8 }}
              className="pt-4 text-[color:var(--foreground)]"
            >
              <TypingText
                text={
                  result.delivery.status === "sent"
                    ? "$ convite entregue. abrindo sala…"
                    : "$ provedor offline. modo protótipo ativado."
                }
                speed={28}
              />
            </motion.div>
          )}
        </div>

        {result && result.delivery.status !== "sent" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.4 }}
            className="mt-8 space-y-4 border-t border-[color:var(--border)] pt-6"
          >
            <p className="text-xs text-[color:var(--muted-foreground)]">
              entregue manualmente este link ao destinatário:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--neon)]">
                {result.link}
              </code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(result.link);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="border border-[color:var(--neon)]/60 px-3 py-2 text-[10px] uppercase tracking-[0.3em] text-[color:var(--neon)] hover:bg-[color:var(--neon)]/10"
              >
                {copied ? "copiado" : "copiar"}
              </button>
            </div>
            <NeonButton onClick={onEnter} className="w-full">
              entrar na sala →
            </NeonButton>
          </motion.div>
        )}
      </GlassCard>
    </motion.div>
  );
}
